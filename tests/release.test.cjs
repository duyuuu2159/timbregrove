'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const T = require('../src/engine.js');
const {presets} = require('../src/presets.js');
const {stem, pack, build} = require('../src/pack.js');

const root = path.resolve(__dirname, '..');
const source = presets.find(p => p.id === 'soft-toggle').data;
const cli = path.join(root, 'tools', 'cli.cjs');
const inline = path.join(root, 'tools', 'inline.cjs');
function invoke(script, args, ok = true) {
  const result = spawnSync(process.execPath, [script, ...args], {encoding: 'utf8', cwd: root});
  assert.equal(result.status, ok ? 0 : 1, result.stderr + result.stdout);
  if (ok) assert.equal(result.stderr, '');
  else assert.ok(result.stderr.trim().length > 0);
  return result.stdout;
}
function workspace(t) {
  const dir = fs.mkdtempSync(path.join(__dirname, '.case-'));
  t.after(() => {
    for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, file));
    fs.rmdirSync(dir);
  });
  return file => path.join(dir, file);
}

// Parse the central directory independently of the writer, cross-checking the
// local file headers. The Python audit adds CRC, waveform and duration checks.
function entries(bytes) {
  const buf = Buffer.from(bytes);
  const end = buf.length - 22;
  const u16 = p => buf.readUInt16LE(p);
  const u32 = p => buf.readUInt32LE(p);
  assert.equal(u32(end), 0x06054b50);
  const count = u16(end + 10);
  let p = u32(end + 16);
  assert.equal(p + u32(end + 12), end);
  const items = new Map();
  for (let i = 0; i < count; i++) {
    assert.equal(u32(p), 0x02014b50);
    assert.equal(u16(p + 10), 0);
    const size = u32(p + 20);
    assert.equal(size, u32(p + 24));
    const n = u16(p + 28);
    const name = buf.toString('utf8', p + 46, p + 46 + n);
    const local = u32(p + 42);
    assert.equal(u32(local), 0x04034b50);
    assert.equal(u32(local + 14), u32(p + 16));
    assert.equal(u32(local + 18), size);
    assert.equal(u16(local + 26), n);
    assert.equal(buf.toString('utf8', local + 30, local + 30 + n), name);
    assert.match(name, /^[a-z0-9-]+\.(wav|json)$/);
    assert.ok(!items.has(name));
    const offset = local + 30 + n;
    items.set(name, buf.subarray(offset, offset + size));
    p += 46 + n;
  }
  assert.equal(p, end);
  return items;
}

test('bundle structure, seed sequence, manifest and every paired WAV', () => {
  const items = entries(pack(source, 5));
  assert.equal(items.size, 11);
  const manifest = JSON.parse(items.get('manifest.json'));
  assert.equal(manifest.takes.length, 5);
  assert.equal(manifest.sampleRate, 48000);
  for (const [i, take] of manifest.takes.entries()) {
    const data = T.parse(items.get(take.patch).toString());
    assert.deepEqual(data, i ? T.variation(source, i) : source);
    assert.equal(take.seed, data.seed);
    assert.equal(take.durationMs, T.duration(data));
    assert.ok(items.get(take.wav).equals(T.wav(T.render(data))));
  }
});

test('bundle stays deterministic and rejects invalid counts', () => {
  assert.deepEqual(pack(source, 2), pack(source, 2));
  for (const n of [1, 0, -1, 2.4, 13, NaN, Infinity, '2']) assert.throws(() => pack(source, n));
  assert.equal(entries(pack(source, 12)).size, 25);
});

test('generator snapshots patch, reports progress, and supports cancellation', () => {
  const data = T.clone(source);
  const job = build(data, 2);
  assert.deepEqual(job.next(), {value: 1, done: false});
  data.seed++;
  assert.deepEqual(job.next(), {value: 2, done: false});
  assert.deepEqual(job.next().value, pack(source, 2));
  const cancelled = build(data, 5);
  cancelled.next();
  cancelled.return();
  assert.equal(cancelled.next().done, true);
});

test('download filenames never derive paths from imported names', () => {
  const data = {...source, name: '../../Folder/CON:中文?*'};
  assert.equal(stem(data), 'folder-con-' + data.seed);
  assert.ok(entries(pack(data, 2)).has('manifest.json'));
  assert.equal(stem({...data, name: '中文'}), 'timbregrove-' + data.seed);
});

test('CLI lists all patches with Chinese names and durations', () => {
  const lines = invoke(cli, ['list']).trim().split('\n');
  assert.equal(lines.length, 24);
  for (const [i, row] of lines.entries()) {
    assert.ok(row.includes(presets[i].id) && row.includes(presets[i].data.nameZh));
  }
});

test('CLI JSON round-trip and seeded render reproduce engine bytes', t => {
  const file = workspace(t);
  const args = ['--seed', '0', '--variant', '9'];
  const expected = T.variation({...source, seed: 0}, 9);
  invoke(cli, ['patch', 'soft-toggle', file('配方.json'), ...args]);
  assert.deepEqual(T.parse(fs.readFileSync(file('配方.json'), 'utf8')), expected);
  invoke(cli, ['render', file('配方.json'), file('restored.wav')]);
  invoke(cli, ['render', 'soft-toggle', file('fresh.wav'), ...args]);
  for (const filename of ['restored.wav', 'fresh.wav']) {
    assert.ok(fs.readFileSync(file(filename)).equals(T.wav(T.render(expected))));
  }
  invoke(cli, ['pack', file('配方.json'), file('takes.zip'), '--count', '3']);
  assert.ok(fs.readFileSync(file('takes.zip')).equals(pack(expected, 3)));
});

test('CLI refuses overwrites, unknown presets, malformed patches and bad options', t => {
  const file = workspace(t);
  fs.writeFileSync(file('bad.json'), '{}');
  fs.writeFileSync(file('existing.wav'), 'untouched');
  for (const args of [
    ['render', 'missing', file('new.wav')],
    ['render', file('bad.json'), file('new.wav')],
    ['render', 'soft-toggle', file('existing.wav')],
    ['render', 'soft-toggle', file('new.wav'), '--seed', '4294967296'],
    ['render', 'soft-toggle', file('new.wav'), '--seed', '-2'],
    ['patch', 'soft-toggle', file('new.json'), '--seed', '1', '--seed', '2'],
    ['patch', 'soft-toggle', file('new.wav')],
    ['pack', 'soft-toggle', file('new.zip'), '--count', '13'],
    ['render', 'soft-toggle', file('new.wav'), '--variant', '0'],
    ['pack', 'soft-toggle', file('new.zip'), '--variant', '2']
  ]) invoke(cli, args, false);
  assert.equal(fs.readFileSync(file('existing.wav'), 'utf8'), 'untouched');
  for (const name of ['new.wav', 'new.json', 'new.zip']) assert.equal(fs.existsSync(file(name)), false);
});

test('single HTML includes license, seven scripts, styling and all 24 scenes', t => {
  const file = workspace(t);
  const output = file('TimbreGrove 独立版.html');
  const info = JSON.parse(invoke(inline, [output]));
  const html = fs.readFileSync(output, 'utf8');
  assert.equal(Buffer.byteLength(html), info.bytes);
  assert.ok(html.includes(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')));
  assert.ok(html.indexOf('<meta charset="utf-8">') < 512);
  assert.equal(html.match(/data:image\/png;base64,/g).length, 24);
  assert.equal(html.match(/<script>/g).length, 7);
  assert.ok(html.includes('<style>'));
  assert.doesNotMatch(html, /<script src|<link rel="stylesheet"|https?:\/\//);
  const second = file('second.html');
  invoke(inline, [second]);
  assert.equal(fs.readFileSync(second, 'utf8'), html);
  invoke(inline, [output], false);
  invoke(inline, ['relative.html'], false);
  invoke(inline, [file('wrong.txt')], false);
  assert.equal(fs.readFileSync(output, 'utf8'), html);
});
