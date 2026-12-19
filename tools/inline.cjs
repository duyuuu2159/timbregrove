#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function build(target) {
  if (!target || !path.isAbsolute(target) || path.extname(target).toLowerCase() !== '.html') {
    throw new Error('Expected a new absolute .html target');
  }
  const root = path.resolve(__dirname, '..');
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const images = Array.from({length: 24}, (_, index) => {
    const filename = String(index).padStart(2, '0') + '.png';
    return 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'art', filename)).toString('base64');
  });
  const html = read('index.html')
    .replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n<!--\n' + read('LICENSE') + '-->')
    .replace(/<link rel="stylesheet" href="(src\/[\w-]+\.css)">/g,
      (_, file) => '<style>\n' + read(file) + '</style>')
    .replace(/<script src="(src\/[\w-]+\.js)"><\/script>/g, (_, file) => {
      const setup = file === 'src/studio.js' ? 'window.TG_ART=' + JSON.stringify(images) + ';\n' : '';
      return '<script>\n' + setup + read(file).replace(/<\/script/gi, '<\\/script') + '</script>';
    });
  if (/<script src=|<link rel="stylesheet"/.test(html) || !html.includes('window.TG_ART=')) {
    throw new Error('Incomplete bundle');
  }
  fs.writeFileSync(target, html, {flag: 'wx'});
  return Buffer.byteLength(html);
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node tools/inline.cjs /absolute/new.html');
  console.log(JSON.stringify({format: 'html', bytes: build(process.argv[2]), scenes: 24}));
} catch (e) {
  console.error(e.code || e.message);
  process.exitCode = 1;
}
