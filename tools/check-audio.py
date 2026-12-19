#!/usr/bin/env python3
"""Independently audit TimbreGrove WAVs and packs with Python's standard library."""
import argparse
from array import array
from io import BytesIO
import json
import math
from pathlib import Path
import sys
import wave
import zipfile


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def audio(data, expected=None):
    with wave.open(BytesIO(data), 'rb') as f:
        check((f.getnchannels(), f.getframerate(), f.getsampwidth(), f.getcomptype())
              == (2, 48000, 2, 'NONE'), 'expected uncompressed stereo PCM16 at 48 kHz')
        frames = f.getnframes()
        check(0 < frames <= 14 * 48000, 'invalid frame count')
        if expected is not None:
            check(frames == expected * 48, 'manifest duration mismatch')
        samples = array('h', f.readframes(frames))
        check(len(samples) == frames * 2, 'truncated PCM data')
    if sys.byteorder == 'big':
        samples.byteswap()
    peak = max(map(abs, samples))
    check(peak > 0, 'silent output')
    check(peak <= 30802, 'peak above engine ceiling')
    check(not any(samples[:2] + samples[-2:]), 'nonzero first or last frame')
    rms = math.sqrt(sum(x * x for x in samples) / len(samples))
    return {'frames': frames, 'peak': peak, 'rmsDbFS': round(20 * math.log10(rms / 32768), 3)}


def bundle(data):
    with zipfile.ZipFile(BytesIO(data)) as z:
        names = z.namelist()
        check(5 <= len(names) <= 25 and len(names) == len(set(names)), 'bad ZIP entry count')
        check(all(i.compress_type == zipfile.ZIP_STORED and i.file_size < 3000000
                  for i in z.infolist()), 'unexpected compression or size')
        check(z.testzip() is None, 'ZIP CRC mismatch')
        meta = json.loads(z.read('manifest.json'))
        check(meta['format'] == 'timbregrove-pack/1' and meta['bits'] == 16
              and meta['sampleRate'] == 48000 and meta['channels'] == 2, 'bad manifest')
        takes = meta['takes']
        check(2 <= len(takes) <= 12, 'bad take count')
        expected = {'manifest.json'}
        seeds = set()
        summary = []
        for index, item in enumerate(takes, start=1):
            wav, patch = item['wav'], item['patch']
            check(wav.startswith(f'take-{index:02d}-') and wav.endswith('.wav')
                  and patch == wav[:-4] + '.json' and '/' not in wav and chr(92) not in wav,
                  'unexpected filename')
            expected.update((wav, patch))
            project = json.loads(z.read(patch))
            check(project['format'] == 'timbregrove/1', 'bad patch format')
            check(project['seed'] == item['seed'] and item['seed'] not in seeds, 'seed mismatch')
            seeds.add(item['seed'])
            duration = max(sum(layer[k] for k in ('delay', 'attack', 'decay', 'hold', 'release'))
                           for layer in project['layers'])
            check(duration == item['durationMs'], 'patch duration mismatch')
            summary.append(audio(z.read(wav), duration))
        check(expected == set(names), 'unreferenced files')
        return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', type=Path, nargs='+')
    args = parser.parse_args()
    for file in args.files:
        check(file.stat().st_size < 40000000, 'oversized input')
        data = file.read_bytes()
        stats = bundle(data) if file.suffix.lower() == '.zip' else audio(data)
        print(json.dumps({'file': file.name, 'audio': stats}))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, TypeError, OSError, KeyError, EOFError, zipfile.BadZipFile, wave.Error) as err:
        print('Invalid audio:', str(err), file=sys.stderr)
        sys.exit(1)
