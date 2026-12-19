/* TimbreGrove | MIT | shared, dependency-free offline audio engine */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Timbre = factory();
})(globalThis, () => {
  'use strict';

  const SAMPLE_RATE = 48000;
  const MS = SAMPLE_RATE / 1000;
  const TAU = Math.PI * 2;
  const FORMAT = 'timbregrove/1';
  const VOICES = ['sine', 'triangle', 'saw', 'pulse', 'glass', 'wind', 'noise',
    'chirp', 'drop', 'grain', 'bell'];
  const MAX_LAYERS = 6;
  // [minimum, maximum, step]. Durations are integer milliseconds.
  const FIELDS = {
    start: [20, 9600, 1], end: [20, 9600, 1], gain: [0, 100, 1], pan: [-100, 100, 1],
    rate: [0, 40, 0.1], depth: [0, 100, 1], delay: [0, 3000, 1], attack: [1, 2000, 1],
    decay: [1, 2000, 1], sustain: [0, 100, 1], hold: [0, 4000, 1], release: [5, 3000, 1]
  };
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  function snap(key, x) {
    const [min, max, step] = FIELDS[key];
    const factor = 1 / step;
    return Math.round(clamp(x, min, max) * factor) / factor;
  }

  function check(ok, field) {
    if (!ok) throw new TypeError('Invalid ' + field);
  }
  function object(value, keys, field) {
    check(value && typeof value === 'object' && !Array.isArray(value), field);
    check(keys.every(key => Object.hasOwn(value, key)) &&
      Object.keys(value).length === keys.length, field + ' fields');
  }
  function names(item) {
    for (const key of ['name', 'nameZh']) {
      const text = item[key];
      check(typeof text === 'string' && text.trim() && text.length <= 40 &&
        !/[\u0000-\u001f\u007f]/.test(text), key);
    }
  }
  function validate(patch) {
    object(patch, ['format', 'name', 'nameZh', 'scene', 'seed', 'layers'], 'patch');
    check(patch.format === FORMAT, 'format');
    names(patch);
    check(Number.isInteger(patch.scene) && patch.scene >= 0 && patch.scene < 24, 'scene');
    check(Number.isInteger(patch.seed) && patch.seed >= 0 && patch.seed <= 4294967295, 'seed');
    check(Array.isArray(patch.layers) && patch.layers.length >= 1 &&
      patch.layers.length <= MAX_LAYERS, 'layer count');
    const ids = new Set();
    for (const layer of patch.layers) {
      object(layer, ['name', 'nameZh', 'id', 'mute', 'solo', 'voice', ...Object.keys(FIELDS)], 'layer');
      names(layer);
      check(Number.isInteger(layer.id) && layer.id > 0 && layer.id <= MAX_LAYERS &&
        !ids.has(layer.id), 'layer id');
      ids.add(layer.id);
      check(typeof layer.solo === 'boolean' && typeof layer.mute === 'boolean', 'mixer');
      check(VOICES.includes(layer.voice), 'voice');
      for (const key of Object.keys(FIELDS)) {
        const x = layer[key];
        check(Number.isFinite(x) && x === snap(key, x), key);
      }
    }
    return patch;
  }

  function parse(text) {
    check(typeof text === 'string' && text.length <= 65536, 'patch length');
    return validate(JSON.parse(text.replace(/^\uFEFF/, '')));
  }
  const serialize = patch => JSON.stringify(validate(patch), null, 2) + '\n';
  const lengthMs = l => l.delay + l.attack + l.decay + l.hold + l.release;
  const duration = patch => Math.max(...patch.layers.map(lengthMs));
  const clone = patch => JSON.parse(JSON.stringify(patch));

  // Separate streams by stable id. Muting or removing one voice never rerolls another.
  function random(seed) {
    let x = seed >>> 0;
    return () => {
      x = (x + 0x6D2B79F5) >>> 0;
      let a = Math.imul(x ^ (x >>> 15), 1 | x);
      a ^= a + Math.imul(a ^ (a >>> 7), 61 | a);
      return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
    };
  }
  function variation(patch, index = 1) {
    validate(patch);
    check(Number.isInteger(index) && index >= 1 && index <= 65535, 'variation index');
    const next = clone(patch);
    next.seed = (patch.seed + Math.imul(index, 0x9E3779B9)) >>> 0;
    const pitch = 2 ** ((random(next.seed)() - 0.5) * 0.31);
    for (const layer of next.layers) {
      const rnd = random(next.seed ^ Math.imul(layer.id, 0x4A39B70D));
      for (const key of ['start', 'end']) {
        layer[key] = snap(key, layer[key] * pitch * (0.95 + rnd() * 0.1));
      }
      for (const key of ['delay', 'attack', 'decay', 'release', 'gain', 'rate']) {
        layer[key] = snap(key, layer[key] * (0.87 + rnd() * 0.26));
      }
      layer.pan = snap('pan', layer.pan + rnd() * 20 - 10);
    }
    return next;
  }

  // The same piecewise envelope drives the graph and audio.
  function envelope(l, ms) {
    let t = ms - l.delay;
    if (t < 0) return 0;
    if (t < l.attack) return t / l.attack;
    t -= l.attack;
    const s = l.sustain / 100;
    if (t < l.decay) return s + (1 - s) * (1 - t / l.decay) ** 2;
    t -= l.decay;
    if (t < l.hold) return s;
    t -= l.hold;
    return t < l.release ? s * (1 - t / l.release) ** 2 : 0;
  }

  // Polynomial transition around the phase wrap for discontinuous oscillators.
  function edge(p, dt) {
    if (p < dt) return -((p / dt - 1) ** 2);
    if (p > 1 - dt) return ((p - 1) / dt + 1) ** 2;
    return 0;
  }
  function tone(kind, p, dt) {
    switch (kind) {
      case 'triangle': return 1 - 4 * Math.abs(p - 0.5);
      case 'saw': return 2 * p - 1 - edge(p, dt);
      case 'pulse': return ((p < 0.5 ? 1 : -1) + edge(p, dt) - edge((p + 0.5) % 1, dt)) * 0.78;
      default: return Math.sin(p * TAU);
    }
  }
  function glass(phase, frequency) {
    // Inharmonic partials taper out before Nyquist.
    return (Math.sin(phase) +
      Math.sin(phase * 2.73) * 0.36 * clamp((22800 - 2.73 * frequency) / 2000, 0, 1) +
      Math.sin(phase * 4.17) * 0.16 * clamp((22800 - 4.17 * frequency) / 2000, 0, 1)) * 0.78;
  }

  // A normalized, moving band-pass. Recompute coefficients every 16 samples.
  function bandpass(q) {
    let b = 0, c = 0, d = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x, f, update) => {
      if (update) {
        const omega = TAU * f / SAMPLE_RATE;
        const a = Math.sin(omega) / (2 * q);
        b = Math.sqrt(a / (1 + a)) * 0.75;
        c = 2 * Math.cos(omega) / (1 + a);
        d = (a - 1) / (1 + a);
      }
      const y = b * (x - x2) + c * y1 + d * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      return y;
    };
  }

  // Every grain has its own phase, pitch gesture and attack. Overlapping grains
  // accumulate instead of cutting each other off at high event densities.
  function events(l, n, rnd) {
    const data = new Float32Array(n);
    const kind = l.voice;
    const spread = l.depth / 100;
    const ratio = Math.log(l.end / l.start);
    const interval = SAMPLE_RATE / l.rate;
    let at = 0;
    do {
      const freq = l.start * Math.exp(ratio * at / n) * 2 ** ((rnd() - 0.5) * spread * 1.6);
      const dur = {chirp: 112, drop: 165, grain: 34, bell: 540}[kind];
      const span = Math.round((0.68 + rnd() * 0.64) * dur * MS);
      const gain = 0.58 + rnd() * 0.42;
      const filter = kind === 'grain' ? bandpass(2.8) : null;
      let p = 0;
      for (let j = 0; j < span && at + j < n; j++) {
        const t = j / span;
        let f = freq;
        if (kind === 'chirp') f *= 0.7 + 0.55 * t + 0.22 * Math.sin(t * TAU * 0.84);
        if (kind === 'drop') f *= 1 + 0.85 * (1 - Math.exp(-t * 7));
        f = clamp(f, 20, 16000);
        p += TAU * f / SAMPLE_RATE;
        const x = filter ? filter(2 * rnd() - 1, f, !(j & 15)) :
          kind === 'bell' ? glass(p, f) : Math.sin(p);
        const amp = kind === 'chirp' ? Math.sin(Math.PI * t) ** 2 :
          Math.min(1, j / (MS * 1.8)) * (1 - t) ** 4;
        data[at + j] += x * gain * amp;
      }
      at += Math.round(interval * (1 + (rnd() - 0.5) * spread * 1.24));
    } while (at < n);
    return data;
  }

  function mixLayer(l, seed, left, right) {
    const rnd = random(seed ^ Math.imul(l.id, 0x85EBCA6B));
    const offset = l.delay * MS;
    const n = lengthMs(l) * MS - offset;
    const angle = (l.pan + 100) * Math.PI / 400;
    const gl = Math.cos(angle) * l.gain / 100;
    const gr = Math.sin(angle) * l.gain / 100;
    const texture = ['grain', 'bell', 'drop', 'chirp'].includes(l.voice) ? events(l, n, rnd) : null;
    const filter = ['wind', 'noise'].includes(l.voice) ? bandpass(l.voice === 'wind' ? 0.68 : 2.2) : null;
    const bend = Math.exp(Math.log(l.end / l.start) / n);
    const speed = TAU * l.rate / SAMPLE_RATE;
    let phase = rnd();
    let f = l.start;
    const tremolo = rnd() * TAU;
    for (let j = 0; j < n; j++) {
      let x;
      if (texture) {
        x = texture[j];
      } else {
        const dt = f / SAMPLE_RATE;
        if (filter) x = filter(2 * rnd() - 1, f, !(j & 15));
        else if (l.voice === 'glass') x = glass(phase * TAU, f);
        else x = tone(l.voice, phase, dt);
        if (l.rate > 0) x *= 1 - (1 + Math.sin(j * speed + tremolo)) * l.depth / 200;
        phase += dt;
        if (l.voice !== 'glass' && phase >= 1) phase -= 1;
        f *= bend;
      }
      const value = x * envelope(l, (offset + j) / MS);
      left[offset + j] += value * gl;
      right[offset + j] += value * gr;
    }
  }

  function render(patch) {
    validate(patch);
    const frames = duration(patch) * MS;
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    const solo = patch.layers.some(l => l.solo);
    for (const layer of patch.layers) {
      if (!layer.mute && (!solo || layer.solo) && layer.gain) {
        mixLayer(layer, patch.seed, left, right);
      }
    }
    let peak = 0;
    for (const channel of [left, right]) {
      let last = 0, dc = 0;
      for (let i = 0; i < frames; i++) {
        dc = channel[i] - last + 0.999 * dc;
        last = channel[i];
        channel[i] = dc * Math.min(1, (frames - 1 - i) / (MS * 4));
        peak = Math.max(peak, Math.abs(channel[i]));
      }
    }
    // Attenuate only on overload, preserving quiet mix decisions.
    if (peak > 0.94) {
      const scale = 0.94 / peak;
      for (let i = 0; i < frames; i++) {
        left[i] *= scale;
        right[i] *= scale;
      }
      peak = 0.94;
    }
    return {left, right, frames, sampleRate: SAMPLE_RATE, peak};
  }

  function wav({left, right, frames, sampleRate}) {
    const bytes = new Uint8Array(44 + frames * 4);
    const view = new DataView(bytes.buffer);
    const str = (offset, text) => {
      for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
    };
    const u32 = (p, v) => view.setUint32(p, v, true);
    const u16 = (p, v) => view.setUint16(p, v, true);
    str(0, 'RIFF'); u32(4, bytes.length - 8); str(8, 'WAVEfmt ');
    u32(16, 16); u16(20, 1); u16(22, 2); u32(24, sampleRate);
    u32(28, sampleRate * 4); u16(32, 4); u16(34, 16);
    str(36, 'data'); u32(40, frames * 4);
    for (let i = 0; i < frames; i++) {
      view.setInt16(44 + i * 4, Math.round(clamp(left[i], -1, 1) * 32767), true);
      view.setInt16(46 + i * 4, Math.round(clamp(right[i], -1, 1) * 32767), true);
    }
    return bytes;
  }

  return {FORMAT, FIELDS, MAX_LAYERS, SAMPLE_RATE, VOICES, clamp, clone, duration,
    envelope, lengthMs, parse, render, serialize, snap, validate, variation, wav};
});
