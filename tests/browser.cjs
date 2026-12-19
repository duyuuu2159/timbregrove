#!/usr/bin/env node
/* Optional release QA. Uses externally supplied Playwright Core, never the network. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const T = require('../src/engine.js');
const {presets} = require('../src/presets.js');
const {pack} = require('../src/pack.js');

async function run() {
  const {chromium} = require('playwright-core');
  const input = process.env.STUDIO_PATH || path.resolve(__dirname, '../index.html');
  const out = process.env.QA_OUT;
  if (!out || !path.isAbsolute(out)) throw new Error('QA_OUT must be an absolute directory');
  if (!path.isAbsolute(input) || !fs.statSync(input).isFile()) throw new Error('Expected a local STUDIO_PATH');
  fs.mkdirSync(out, {recursive: true});
  const result = {offline: true, widths: [], checks: [], downloads: [], screenshots: []};
  const problems = [];
  const resources = new Set();
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined, headless: true, args: ['--disable-lcd-text']
  });
  try {
    const context = await browser.newContext({offline: true, acceptDownloads: true,
      viewport: {width: 1440, height: 920}, locale: 'en-US', reducedMotion: 'reduce'});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const at = s => page.locator(s);
    const text = s => at(s).textContent();
    const number = async s => Number(await at(s).inputValue());
    const click = s => at(s).click();
    const fill = async (s, v) => {
      await at(s).fill(String(v));
      await at(s).press('Enter');
    };
    const snap = async (name, fullPage = true) => {
      await page.screenshot({path: path.join(out, name), fullPage, animations: 'disabled'});
      result.screenshots.push(name);
    };
    const download = async (s, name) => {
      const [file] = await Promise.all([page.waitForEvent('download', {timeout: 20000}), click(s)]);
      assert.ok(file.suggestedFilename().endsWith(path.extname(name)), 'download extension');
      await file.saveAs(path.join(out, name));
      const bytes = fs.readFileSync(path.join(out, name));
      assert.ok(bytes.length > 100, 'non-empty download');
      result.downloads.push({name, bytes: bytes.length});
      return bytes;
    };
    const view = async (width, height) => {
      await page.setViewportSize({width, height});
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const issues = await page.evaluate(() => {
        const selectors = 'html,body,.panel,.field,nav,button,.layer,.transport,.player,.variations,.knobs,.editors,.time';
        const overflow = [...document.querySelectorAll(selectors)].filter(el =>
          el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2);
        const invalid = [...document.querySelectorAll('canvas')].some(canvas => {
          const scan = document.createElement('canvas');
          scan.width = canvas.width;
          scan.height = canvas.height;
          const ctx = scan.getContext('2d', {willReadFrequently: true});
          ctx.drawImage(canvas, 0, 0);
          return scan.width < 100 || scan.height < 50 ||
            !ctx.getImageData(0, 0, scan.width, scan.height).data.some(x => x > 100);
        });
        if (invalid) overflow.push(document.querySelector('canvas'));
        return overflow.map(el => el.id || el.className || el.tagName).join(',');
      });
      assert.equal(issues, '', 'layout at ' + width + ': ' + issues);
      if (!result.widths.includes(width)) result.widths.push(width);
    };

    page.on('pageerror', error => problems.push('page error: ' + error.message));
    page.on('console', msg => {
      if (['error', 'warning'].includes(msg.type())) problems.push(msg.type() + ': ' + msg.text());
    });
    page.on('request', request => {
      if (request.url().startsWith('file:')) resources.add(request.url());
      if (!/^(file|blob|data):/.test(request.url())) problems.push('nonlocal request');
    });
    page.on('requestfailed', request => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') problems.push('failed resource');
    });

    const url = pathToFileURL(input).href;
    await page.goto(url);
    assert.equal(page.url(), url);
    assert.ok((await page.title()).startsWith('TimbreGrove'));
    assert.equal(await text('#title'), 'Firefly Hollow');
    assert.equal(await at('.pick').count(), 24);
    assert.equal(await page.locator('img').evaluateAll(images =>
      images.every(img => img.complete && img.naturalWidth > 0)), true);
    await view(1440, 920);
    result.localResources = resources.size;
    if (!(await at('script[src]').count())) assert.equal(resources.size, 1, 'HTML is self-contained');
    await snap('cover.png');
    result.checks.push('local boot, 24 scenes, canvas');

    const original = await download('#wav', 'firefly-hollow.wav');
    assert.ok(original.equals(T.wav(T.render(presets[0].data))), 'WAV matches offline engine');
    await click('#loop');
    assert.equal(await at('#loop').getAttribute('aria-pressed'), 'true');
    await click('#play');
    await page.waitForFunction(() => Number(document.querySelector('#elapsed').textContent) > 0.08);
    assert.ok(await at('#head').isVisible());
    await click('#play');
    assert.equal(await text('#elapsed'), '0.00');
    await click('#loop');
    await click('#seek');
    assert.ok(Number(await text('#elapsed')) > 1, 'seek moved preview position');
    await click('#mute');
    assert.equal(await at('#mute').getAttribute('aria-pressed'), 'true');
    await at('#volume').press('ArrowRight');
    assert.equal(await at('#mute').getAttribute('aria-pressed'), 'false');
    result.checks.push('Web Audio clock, stop, loop, seek, volume');
    await click('#language');
    await click('#play');
    await click('#play');
    assert.equal(await text('#title'), '萤火幽谷');
    await snap('studio-zh.png');
    await at('#search').fill('雨落');
    assert.equal(await at('.pick').count(), 1);
    await click('.heart');
    await at('#search').fill('');
    await click('#favorites');
    assert.equal(await at('.pick').count(), 1);
    await click('.pick');
    assert.equal(await text('#title'), '雨落石滩');
    await click('#favorites');
    await click('#language');
    await at('#group').selectOption('2');
    assert.equal(await at('.pick').count(), 6);
    await click('[data-preset="aurora-shelf"]');
    assert.equal(await text('#title'), 'Aurora Shelf');
    await at('#group').selectOption('-1');
    await click('[data-preset="firefly-hollow"]');
    await at('#search').fill('no-such-patch');
    await click('.empty button');
    assert.equal(await at('.pick').count(), 24);
    result.checks.push('language, search, favorite, collection, empty recovery');

    await fill('#seed', 0);
    await click('#vary');
    const varied = T.variation({...presets[0].data, seed: 0});
    assert.equal(await number('#seed'), varied.seed);
    await click('#undo');
    assert.equal(await number('#seed'), 0);
    await click('#redo');
    assert.equal(await number('#seed'), varied.seed);
    await click('#reset');
    assert.equal(await number('#seed'), 41621);
    await fill('#seed', 4294967296);
    assert.equal(await number('#seed'), 41621);
    await click('#add');
    assert.equal(await at('.layer').count(), 4);
    await at('.layer-more').last().click();
    await click('#duplicate');
    assert.equal(await at('.layer').count(), 5);
    await at('.layer-more').last().click();
    await click('#delete');
    assert.equal(await at('.layer').count(), 4);
    await at('.layer-more').last().click();
    await at('#layer-name').fill('Sub tone');
    await at('#layer-solo').check();
    await click('#layer-form button');
    assert.equal(await at('.choose span').last().textContent(), 'Sub tone');
    await at('[data-mode="solo"]').last().click();
    await at('[data-mode="mute"]').last().click();
    assert.equal(await at('.layer').last().getAttribute('data-muted'), 'true');
    await click('#reset');
    result.checks.push('seed bounds, deterministic variant, history, layer editing, mixer');

    await at('#voice').selectOption('noise');
    await fill('#v-start', 611);
    await at('#s-start').press('ArrowRight');
    assert.equal(await number('#v-start'), 612);
    await fill('#v-pan', -39);
    await at('#s-depth').click();
    await fill('#v-delay', 120);
    await fill('#v-release', 640);
    const rect = await at('#curve').boundingBox();
    const x = rect.x + 13 + (rect.width - 26) * 510 / 3270;
    await page.mouse.move(x, rect.y + 13);
    await page.mouse.down();
    await page.mouse.move(x + 30, rect.y + 13, {steps: 5});
    await page.mouse.up();
    assert.ok((await number('#v-attack')) > 450, 'envelope handle changed attack');
    await click('#undo');
    assert.equal(await number('#v-attack'), 390, 'single undo restores entire drag');
    await click('#redo');
    await click('[data-open="rename"]');
    await at('#name').fill('Hollow Study');
    await click('#name-form button');
    const json = await download('.mast [data-action="save"]', 'hollow-study.json');
    const patch = T.parse(json.toString());
    assert.equal(patch.name, 'Hollow Study');
    assert.equal(patch.layers[0].pan, -39);
    assert.equal(patch.layers[0].voice, 'noise');
    assert.equal(patch.layers[0].start, 612);
    const wav = await download('#wav', 'hollow-study.wav');
    assert.ok(wav.equals(T.wav(T.render(patch))), 'edited bytes match patch');
    assert.ok(!wav.equals(original), 'edits change waveform');
    await click('[data-preset="seed-found"]');
    await at('#import').setInputFiles(path.join(out, 'hollow-study.json'));
    await page.waitForFunction(() => document.querySelector('#title').textContent === 'Hollow Study');
    const reopened = await download('#wav', 'reopened.wav');
    assert.ok(wav.equals(reopened), 'round-trip WAV bytes');
    await at('#import').setInputFiles({name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}')});
    await page.waitForFunction(() => document.querySelector('#notice').textContent.startsWith('Invalid patch'));
    assert.equal(await text('#title'), 'Hollow Study');
    await click('#more');
    await at('#count').fill('3');
    const zip = await download('#zip', 'hollow-study.zip');
    assert.ok(zip.equals(pack(patch, 3)), 'browser and engine ZIPs agree');
    result.checks.push('pitch, pan, envelope drag, undo, rename, import rejection, exact WAV/JSON/ZIP');

    await page.reload();
    assert.equal(await text('#title'), 'Firefly Hollow');
    for (const w of [1600, 1280, 1024, 951, 950, 820, 781, 768, 711, 710, 600, 430, 390, 375, 320]) {
      await view(w, w >= 951 ? 800 : 844);
    }
    await view(390, 900);
    await snap('mobile.png');
    await click('#browse');
    await at('#group').selectOption('3');
    await snap('mobile-library.png', false);
    await click('[data-preset="seed-found"]');
    assert.equal(await text('#title'), 'Seed Found');
    assert.ok(!(await at('#library').isVisible()));
    await at('.choose').nth(1).click();
    assert.equal(await at('#voice').inputValue(), 'sine');
    await click('#language');
    assert.equal(await text('#title'), '拾取种子');
    await click('#more');
    const short = await download('#exports [data-action="wav"]', 'seed-found.wav');
    assert.ok(short.equals(T.wav(T.render(presets[18].data))), 'mobile download');
    await click('[data-open="project"]');
    await click('#project [data-open="guide"]');
    assert.ok(await at('#guide').isVisible());
    await page.keyboard.press('Escape');
    await click('#title');
    await snap('mobile-zh.png');
    await view(320, 680);
    await view(1440, 920);
    result.checks.push('responsive layout, mobile drawer, layer select, Chinese guide and WAV');
    const phone = await browser.newPage({offline: true, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
      viewport: {width: 390, height: 844}});
    phone.setDefaultTimeout(8000);
    phone.on('pageerror', e => problems.push('mobile: ' + e.message));
    phone.on('console', msg => {
      if (['error', 'warning'].includes(msg.type())) problems.push('mobile: ' + msg.text());
    });
    phone.on('request', r => {
      if (!/^(file|blob|data):/.test(r.url())) problems.push('mobile nonlocal request');
    });
    await phone.goto(url);
    await phone.tap('#browse');
    await phone.tap('[data-preset="reed-warbler"]');
    assert.equal(await phone.textContent('#title'), 'Reed Warbler');
    await phone.tap('#vary');
    assert.notEqual(await phone.inputValue('#seed'), '38117');
    await phone.tap('#undo');
    assert.equal(await phone.inputValue('#seed'), '38117');
    await phone.tap('.layer-more');
    await phone.tap('#layer-mute');
    await phone.tap('#layer-form button');
    assert.equal(await phone.locator('.layer').first().getAttribute('data-muted'), 'true');
    await phone.tap('#more');
    assert.ok(await phone.isVisible('#zip'));
    await phone.close();
    result.checks.push('2x touch emulation: library, variant, undo, mixer, export');
    assert.equal(problems.length, 0, problems.slice(0, 4).join('; '));
    result.browserErrors = 0;
    fs.writeFileSync(path.join(out, 'browser-report.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
  } finally {
    await browser.close();
  }
}
run().catch(error => {
  // Failure summaries also omit environment-specific local paths.
  const detail = String(error.message).split('\n')[0];
  console.error('Browser QA failed: ' + (/[:\\/]/.test(detail) && /[a-z]:[\\/]|\/[\w.-]+\//i.test(detail)
    ? 'check local configuration' : detail));
  process.exitCode = 1;
});
