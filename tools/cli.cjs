#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const T = require('../src/engine.js');
const {presets, groups} = require('../src/presets.js');
const {pack} = require('../src/pack.js');

const usage = `TimbreGrove
  timbregrove list
  timbregrove patch  <id|patch.json> <out.json> [--seed N] [--variant N]
  timbregrove render <id|patch.json> <out.wav>  [--seed N] [--variant N]
  timbregrove pack   <id|patch.json> <out.zip>  [--seed N] [--count 2..12]
Outputs must be new files. Seed: 0..4294967295. Variant: 1..65535.`;

function run(args) {
  const [command, source, dest, ...rest] = args;
  if (!command || command === '--help') return console.log(usage);
  if (command === 'list' && args.length === 1) {
    for (const {id, group, data} of presets) {
      console.log([id, data.name, data.nameZh, groups[group][0], T.duration(data) + 'ms'].join('\t'));
    }
    return;
  }
  const ext = {patch: '.json', render: '.wav', pack: '.zip'};
  if (!Object.hasOwn(ext, command) || !source || !dest || rest.length % 2) {
    throw new Error(usage);
  }
  if (!dest.toLowerCase().endsWith(ext[command])) throw new Error('Expected ' + ext[command]);
  if (fs.existsSync(dest)) throw new Error('Output already exists');
  const opts = new Map();
  for (let i = 0; i < rest.length; i += 2) {
    const key = rest[i];
    if (!['--seed', command === 'pack' ? '--count' : '--variant'].includes(key)
      || opts.has(key) || !/^\d+$/.test(rest[i + 1])) throw new Error(usage);
    opts.set(key, Number(rest[i + 1]));
  }
  const preset = presets.find(p => p.id === source);
  let patch;
  if (preset) patch = T.clone(preset.data);
  else {
    if (!source.toLowerCase().endsWith('.json')) throw new Error('Unknown preset; see list');
    const stat = fs.statSync(source);
    if (!stat.isFile() || stat.size > 65536) throw new Error('Invalid patch file');
    patch = T.parse(fs.readFileSync(source, 'utf8'));
  }
  if (opts.has('--seed')) patch.seed = opts.get('--seed');
  T.validate(patch);
  if (opts.has('--variant')) patch = T.variation(patch, opts.get('--variant'));
  const bytes = command === 'render' ? T.wav(T.render(patch)) :
    command === 'pack' ? pack(patch, opts.get('--count') ?? 4) : T.serialize(patch);
  fs.writeFileSync(dest, bytes, {flag: 'wx'});
  console.log(JSON.stringify({command, seed: patch.seed, bytes: Buffer.byteLength(bytes)}));
}

try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error.code || error.message);
  process.exitCode = 1;
}
