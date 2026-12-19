/* Small, deterministic ZIP writer. Only a fixed set of generated names is used. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.GrovePack = factory(root.Timbre);
})(globalThis, T => {
  'use strict';
  const encoder = new TextEncoder();
  const MAX_TAKES = 12;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let x = i;
    for (let bit = 0; bit < 8; bit++) x = (x >>> 1) ^ (x & 1 ? 0xedb88320 : 0);
    table[i] = x;
  }
  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }

  function zip(entries) {
    let length = 22;
    const items = entries.map(([filename, data]) => {
      const name = encoder.encode(filename);
      length += data.length + 76 + name.length * 2;
      return {name, data, crc: crc32(data)};
    });
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    let p = 0;
    const u16 = value => { view.setUint16(p, value, true); p += 2; };
    const u32 = value => { view.setUint32(p, value, true); p += 4; };
    const put = data => { bytes.set(data, p); p += data.length; };
    function record(item, central) {
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x800); u16(0); // UTF-8, STORE
      u16(0); u16(33); // 1980-01-01
      u32(item.crc); u32(item.data.length); u32(item.data.length);
      u16(item.name.length); u16(0);
      if (central) {
        u16(0); u16(0); u16(0); u32(0); u32(item.offset);
      }
      put(item.name);
    }
    for (const item of items) {
      item.offset = p;
      record(item, false);
      put(item.data);
    }
    const start = p;
    for (const item of items) record(item, true);
    const size = p - start;
    u32(0x06054b50); u16(0); u16(0);
    u16(items.length); u16(items.length); u32(size); u32(start); u16(0);
    return bytes;
  }

  function stem(patch) {
    const slug = patch.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return (slug || 'timbregrove') + '-' + patch.seed;
  }

  // A bundle always starts with the source patch. Subsequent variations derive
  // directly from that source rather than from each other.
  function* build(patch, count) {
    T.validate(patch);
    if (!Number.isInteger(count) || count < 2 || count > MAX_TAKES) {
      throw new RangeError('Take count must be 2–' + MAX_TAKES);
    }
    const base = T.clone(patch);
    const entries = [];
    const takes = [];
    for (let i = 0; i < count; i++) {
      const item = i === 0 ? base : T.variation(base, i);
      const name = 'take-' + String(i + 1).padStart(2, '0') + '-' + stem(item);
      entries.push([name + '.wav', T.wav(T.render(item))]);
      entries.push([name + '.json', encoder.encode(T.serialize(item))]);
      takes.push({wav: name + '.wav', patch: name + '.json', seed: item.seed,
        durationMs: T.duration(item)});
      yield i + 1;
    }
    entries.push(['manifest.json', encoder.encode(JSON.stringify({
      format: 'timbregrove-pack/1', sampleRate: T.SAMPLE_RATE, channels: 2, bits: 16, takes
    }, null, 2) + '\n')]);
    return zip(entries);
  }
  function pack(patch, count) {
    const job = build(patch, count);
    let step;
    do { step = job.next(); } while (!step.done);
    return step.value;
  }
  return {MAX_TAKES, stem, build, pack};
});
