'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/engine.js');
const {presets, groups, blankLayer} = require('../src/presets.js');

function patch(overrides = {}) {
  return {...presets[0].data, layers: [{...blankLayer(1), ...overrides}]};
}
function rms(data, begin = 0, end = data.length) {
  let power = 0;
  for (let i = begin; i < end; i++) power += data[i] ** 2;
  return Math.sqrt(power / (end - begin));
}
function crossings(data, start, end) {
  let n = 0;
  for (let i = start + 1; i < end; i++) if (data[i] >= 0 && data[i - 1] < 0) n++;
  return n;
}
function measure(audio) {
  let difference = 0, max = 0, mean = 0;
  const {frames, left, right} = audio;
  for (let i = 0; i < frames; i++) {
    difference += Math.abs(left[i] - right[i]);
    mean += left[i] + right[i];
    max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
  }
  return {difference: difference / frames, max, dc: mean / (frames * 2)};
}

test('bank contains six bilingual patches in each collection', () => {
  assert.equal(presets.length, 24);
  assert.equal(groups.length, 4);
  groups.forEach((_, i) => assert.equal(presets.filter(x => x.group === i).length, 6));
  for (const field of ['name', 'nameZh', 'scene', 'seed']) {
    assert.equal(new Set(presets.map(x => x.data[field])).size, 24);
  }
  assert.equal(new Set(presets.map(x => x.id)).size, 24);
  assert.deepEqual(new Set(presets.flatMap(x => x.data.layers.map(l => l.voice))), new Set(T.VOICES));
});

for (const {id, data} of presets) {
  test(id + ': complete stereo render, bounded peak, no DC or hard seam', () => {
    const bytes = T.serialize(data);
    const audio = T.render(T.parse(bytes));
    assert.equal(T.serialize(data), bytes);
    assert.equal(audio.sampleRate, 48000);
    assert.equal(audio.frames, 48 * T.duration(data));
    const {difference, max, dc} = measure(audio);
    assert.ok(difference > 0.001, 'stereo motion');
    assert.ok(max > 0.2 && max < 0.940001);
    assert.ok(Math.abs(max - audio.peak) < 1e-6);
    assert.ok(Math.abs(dc) < 0.0015, 'small mean');
    for (const channel of [audio.left, audio.right]) {
      assert.equal(channel.length, audio.frames);
      assert.ok(channel[0] === 0 && channel.at(-1) === 0);
      assert.ok(rms(channel) > 0.012 && rms(channel) < 0.4);
    }
    const wav = Buffer.from(T.wav(audio));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.deepEqual([16, 24, 28, 40].map(p => wav.readUInt32LE(p)), [16, 48000, 192000, audio.frames * 4]);
    assert.deepEqual([20, 22, 32, 34].map(p => wav.readUInt16LE(p)), [1, 2, 4, 16]);
    assert.equal(wav.toString('ascii', 36, 40), 'data');
    assert.equal(wav.length, audio.frames * 4 + 44);
    for (let i = 0; i < audio.frames; i += 379) {
      for (const [j, channel] of [audio.left, audio.right].entries()) {
        const decoded = wav.readInt16LE(44 + i * 4 + j * 2) / 32767;
        assert.ok(Math.abs(decoded - channel[i]) <= 0.5001 / 32767, 'quantization error');
      }
    }
  });
}

test('known PCM samples are little-endian and interleaved', () => {
  const bytes = T.wav({left: [1, -1], right: [0.5, 0], frames: 2, sampleRate: 48000});
  assert.deepEqual([...bytes.slice(44)], [255, 127, 0, 64, 1, 128, 0, 0]);
});

test('piecewise ADSHR envelope has exact boundary values', () => {
  const l = patch({delay: 20, attack: 50, decay: 80, hold: 25, sustain: 40, release: 100}).layers[0];
  const expected = [[0, 0], [20, 0], [45, 0.5], [70, 1], [110, 0.55],
    [150, 0.4], [175, 0.4], [225, 0.1], [275, 0], [500, 0]];
  for (const [ms, value] of expected) assert.ok(Math.abs(T.envelope(l, ms) - value) < 1e-8);
  assert.equal(T.lengthMs(l), 275);
});

test('delayed attack contains exact leading silence and a voiced tail', () => {
  const {left} = T.render(patch({delay: 50}));
  assert.equal(rms(left, 0, 2400), 0);
  assert.ok(rms(left, 3000, 6000) > 0.1);
  assert.ok(rms(left, left.length - 200) < 0.01);
});

test('sine pitch and exponential sweep measured from zero crossings', () => {
  const held = {start: 440, end: 440, sustain: 100, hold: 1000, attack: 1, decay: 1, release: 5};
  const tone = T.render(patch(held));
  assert.ok(Math.abs(crossings(tone.left, 4800, 28800) - 220) <= 1);
  const sweep = T.render(patch({...held, start: 100, end: 1600}));
  assert.ok(crossings(sweep.left, 21600, 26400) >= 38);
  assert.ok(crossings(sweep.left, 21600, 26400) <= 42);
  assert.ok(crossings(sweep.left, 38400, 43200) > crossings(sweep.left, 4800, 9600) * 5);
});

test('noise filter center affects spectral crossing rate', () => {
  const low = T.render(patch({voice: 'noise', start: 180, end: 180}));
  const high = T.render(patch({voice: 'noise', start: 4900, end: 4900}));
  assert.ok(crossings(high.left, 0, high.frames) > crossings(low.left, 0, low.frames) * 3);
});

test('equal-power pan has a centered image and hard endpoints', () => {
  const center = T.render(patch({pan: 0}));
  const hardLeft = T.render(patch({pan: -100}));
  const hardRight = T.render(patch({pan: 100}));
  assert.deepEqual(center.left, center.right);
  assert.ok(rms(hardRight.left) < 1e-10);
  assert.equal(rms(hardLeft.right), 0);
  assert.ok(Math.abs(rms(center.left) * Math.SQRT2 - rms(hardLeft.left)) < 1e-6);
});

test('solo, mute, gain and stable id do not change a remaining noise stream', () => {
  const p = patch({voice: 'noise', gain: 12});
  const expected = T.wav(T.render(p));
  p.layers.unshift({...blankLayer(2), mute: true});
  assert.deepEqual(T.wav(T.render(p)), expected);
  p.layers[0].mute = false;
  p.layers[1].solo = true;
  assert.deepEqual(T.wav(T.render(p)), expected);
  p.layers[1].mute = true;
  assert.equal(T.render(p).peak, 0);
  p.layers[1].mute = false;
  p.layers[1].gain = 0;
  assert.equal(T.render(p).peak, 0);
  p.layers[0].hold = 1000;
  assert.equal(T.render(p).frames, T.lengthMs(p.layers[0]) * 48);
});

test('gain is linear below the ceiling and overload is attenuated', () => {
  const low = T.render(patch({gain: 20}));
  const high = T.render(patch({gain: 60}));
  assert.ok(Math.abs(rms(high.left) / rms(low.left) - 3) < 1e-5);
  const loud = patch();
  loud.layers = Array.from({length: 6}, (_, i) => ({...blankLayer(i + 1), gain: 100,
    voice: 'pulse', sustain: 100, pan: -100}));
  assert.ok(Math.abs(measure(T.render(loud)).max - 0.94) < 1e-6);
});

for (const voice of T.VOICES) {
  test(voice + ': deterministic rerender, distinct seed, finite high modulation', () => {
    const p = patch({voice, rate: 40, depth: 95, start: 9600, end: 20});
    p.seed = 0;
    const a = T.render(p);
    assert.ok(a.peak > 0.001 && a.peak <= 0.94);
    const bytes = Buffer.from(T.wav(a));
    assert.ok(bytes.equals(T.wav(T.render(T.parse(T.serialize(p))))));
    p.seed = 4294967295;
    assert.ok(!bytes.equals(T.wav(T.render(p))));
  });
}

test('event density zero means one attack; nonzero adds later events', () => {
  const single = patch({voice: 'drop', rate: 0});
  const multiple = patch({voice: 'drop', rate: 12});
  assert.ok(rms(T.render(single).left, 16000, 25000) < 0.0001);
  assert.ok(rms(T.render(multiple).left, 16000, 25000) > 0.005);
});

test('variation is indexed, reproducible, bounded and leaves base patch intact', () => {
  for (const {data} of presets) {
    const saved = T.serialize(data);
    const first = T.variation(data);
    assert.deepEqual(first, T.variation(data, 1));
    assert.notDeepEqual(first, T.variation(data, 2));
    const variants = Array.from({length: 16}, (_, i) => T.validate(T.variation(data, i + 1)));
    assert.equal(new Set(variants.map(p => p.seed)).size, 16);
    assert.equal(T.serialize(data), saved);
  }
  for (const n of [-1, 0, 1.4, 65536, Infinity]) assert.throws(() => T.variation(patch(), n));
});

test('JSON UTF-8 BOM, lengths, schema, identity, types and layer bounds', () => {
  const p = patch();
  assert.deepEqual(T.parse('\uFEFF' + T.serialize(p)), p);
  assert.throws(() => T.parse(' '.repeat(65537)));
  assert.throws(() => T.parse('{'));
  for (const value of [null, [], {}, {...p, seed: -1}, {...p, seed: 4294967296}, {...p, seed: 0.1},
    {...p, scene: 24}, {...p, format: 'future'}, {...p, name: '  '}, {...p, name: 'x'.repeat(41)},
    {...p, nameZh: 'bad\nname'}, {...p, extra: 1}, {...p, layers: []}, {...p, layers: [null]},
    {...p, layers: [...p.layers, ...p.layers]}, {...p, layers: Array(7).fill(p.layers[0])}]) {
    assert.throws(() => T.validate(value));
  }
  for (const overrides of [{voice: 'unknown'}, {gain: true}, {id: 7}, {solo: 1},
    {mute: 'false'}, {start: NaN}, {depth: Infinity}, {rate: 0.11}, {extra: 'field'}]) {
    assert.throws(() => T.render(patch(overrides)));
  }
});

for (const [key, [lo, hi, step]] of Object.entries(T.FIELDS)) {
  test(key + ': editor clamping and engine rejection agree', () => {
    for (const value of [lo, hi]) assert.doesNotThrow(() => T.validate(patch({[key]: value})));
    assert.equal(T.snap(key, hi + 1), hi);
    assert.equal(T.snap(key, lo - 1), lo);
    for (const value of [lo - step, hi + step, lo + step / 2, String(lo)]) {
      assert.throws(() => T.validate(patch({[key]: value})));
    }
  });
}
