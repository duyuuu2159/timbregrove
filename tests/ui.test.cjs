'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8');

function boot({language = 'en-US', stored, storageThrows = false, search = ''} = {}) {
  const controls = {
    language: {textContent: '', lang: ''},
    search: {placeholder: '', title: '', setAttribute(name, value) { this[name] = value; }}
  };
  const document = {
    documentElement: {lang: ''},
    title: '',
    querySelector(selector) { return controls[selector.slice(1)] || null; },
    querySelectorAll() { return []; }
  };
  const localStorage = {
    getItem(key) {
      if (storageThrows) throw new Error('storage denied');
      return stored?.[key.slice(3)] ?? null;
    },
    setItem(key, value) {
      if (storageThrows) throw new Error('storage denied');
      stored ||= {};
      stored[key.slice(3)] = value;
    }
  };
  const context = vm.createContext({document, localStorage, navigator: {language}, URLSearchParams, location:{search}});
  vm.runInContext(`${source}\n;globalThis.__UI = UI;`, context);
  return {ui: context.__UI, document, controls, stored};
}

test('first visit follows a Chinese browser locale and translates document metadata', () => {
  const {ui, document, controls} = boot({language: 'zh-Hant-TW'});
  ui.translate();
  assert.equal(ui.zh(), true);
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.equal(document.title, 'TimbreGrove — 拟音工坊');
  assert.equal(controls.language.textContent, 'EN');
  assert.equal(controls.search.placeholder, '搜索预设');
});

test('first visit remains English for a non-Chinese browser locale', () => {
  const {ui, document, controls} = boot({language: 'en-GB'});
  ui.translate();
  assert.equal(ui.zh(), false);
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(document.title, 'TimbreGrove — Foley studio');
  assert.equal(controls.language.textContent, '中文');
});

test('a saved language preference overrides the browser locale', () => {
  const zh = boot({language: 'en-US', stored: {lang: 'zh'}});
  zh.ui.translate();
  assert.equal(zh.ui.zh(), true);

  const en = boot({language: 'zh-CN', stored: {lang: 'en'}});
  en.ui.translate();
  assert.equal(en.ui.zh(), false);
});

test('blocked browser storage still uses the browser locale without throwing', () => {
  const {ui, controls} = boot({language: 'zh-CN', storageThrows: true});
  assert.doesNotThrow(() => ui.translate());
  assert.equal(ui.zh(), true);
  assert.doesNotThrow(() => ui.translate(true));
  assert.equal(ui.zh(), false);
  assert.equal(controls.language.textContent, '中文');
});

test('language links override without writing the saved preference', () => {
  const stored = {lang:'en'};
  const {ui,document} = boot({stored, search:'?x=1&lang=ZH-cn'});
  ui.translate();
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.equal(stored.lang, 'en');
  assert.equal(boot({stored, search:'?lang=invalid'}).ui.zh(), false);
  assert.equal(boot({language:'zh', stored:{lang:'zh'}, search:'?lang=en'}).ui.zh(), false);
});
