/* Bilingual labels, icons and DOM helpers shared across the studio. */
const UI = (() => {
  'use strict';
  const words = {
    title: ['TimbreGrove — Foley studio', 'TimbreGrove — 拟音工坊'],
    guide: ['Studio guide', '使用指南'], open: ['Open', '打开'], save: ['Save patch', '保存配方'],
    wav: ['Export WAV', '导出 WAV'], export: ['Export', '导出'], exports: ['Export audio', '导出音频'],
    project: ['Project', '项目'], library: ['Sound library', '声音库'], close: ['Close', '关闭'],
    search: ['Search presets', '搜索预设'], collection: ['Collection', '分类'], all: ['All collections', '全部分类'],
    favorites: ['Favorites only', '只看收藏'], favorite: ['Favorite', '收藏'], noResults: ['No matching sounds', '没有匹配的声音'],
    unfilter: ['Clear filters', '清除筛选'], rename: ['Rename sound', '重命名音效'], done: ['Done', '完成'],
    play: ['Play · Space', '播放 · 空格'], stop: ['Stop · Space', '停止 · 空格'], loop: ['Loop preview', '循环试听'],
    seek: ['Playback position', '播放位置'], mute: ['Mute preview', '试听静音'], monitor: ['Preview volume', '试听音量'],
    seed: ['Seed', '种子'], vary: ['Variation', '生成变体'], layers: ['Sound layers', '声音分层'],
    add: ['Add layer', '添加声部'], undo: ['Undo', '撤销'], redo: ['Redo', '重做'],
    reset: ['Restore loaded patch', '恢复载入时的配方'], source: ['Source', '声源'],
    envelope: ['Amplitude envelope', '振幅包络'], drag: ['Drag the handles to shape the envelope', '拖动节点调整包络'],
    start: ['Start pitch', '起始频率'], end: ['End pitch', '结束频率'], gain: ['Level', '音量'], pan: ['Pan', '声像'],
    rate: ['Rate', '速率'], depth: ['Depth', '深度'], density: ['Events / s', '每秒事件'], scatter: ['Scatter', '离散度'],
    delay: ['Delay', '延迟'], attack: ['Attack', '起音'], decay: ['Decay', '衰减'], sustain: ['Sustain', '保持电平'],
    hold: ['Hold', '保持时间'], release: ['Release', '释音'], peak: ['Peak', '峰值'], silent: ['Silent mix', '混音无声'],
    sine: ['Sine', '正弦波'], triangle: ['Triangle', '三角波'], pulse: ['Pulse', '方波'], saw: ['Sawtooth', '锯齿波'],
    glass: ['Glass', '玻璃泛音'], wind: ['Wind noise', '风噪'], noise: ['Focused noise', '窄带噪声'], bell: ['Bells', '铃音'],
    grain: ['Crackle', '碎响'], drop: ['Droplets', '水滴'], chirp: ['Chirps', '啁啾'],
    format: ['48 kHz  ·  Stereo  ·  16-bit PCM', '48 kHz  ·  立体声  ·  16 位 PCM'],
    pack: ['Variation pack', '变体音效包'], zip: ['Download ZIP', '下载 ZIP'],
    takes: ['Takes (2–12)', '音效数量（2–12）'],
    packHelp: ['Take 01 is your current sound. Each take includes a stereo WAV and an editable JSON patch.',
      '第一条是当前音效，其余为种子变体。每条都含有立体声 WAV 和可重新编辑的 JSON 配方。'],
    rendering: ['Rendering', '正在合成'], badCount: ['Enter a number from 2 to 12.', '请输入 2 到 12 之间的整数。'],
    layerOptions: ['Layer settings', '声部设置'], layerName: ['Layer name', '声部名称'],
    muteLayer: ['Mute', '静音'], solo: ['Solo', '独奏'], duplicate: ['Duplicate', '复制声部'], remove: ['Remove', '删除声部'],
    badName: ['Enter a name.', '请输入名称。'], badSeed: ['Enter a seed from 0 to 4294967295.', '种子应为 0 到 4294967295 的整数。'],
    badFile: ['Invalid patch. Open a TimbreGrove JSON file (≤ 64 KiB).', '配方无效。请打开不超过 64 KiB 的 TimbreGrove JSON 文件。'],
    loaded: ['Patch opened', '已打开配方'], audioError: ['Preview unavailable. Try exporting WAV.', '当前无法试听，请尝试导出 WAV。'],
    exportError: ['Export failed. Try fewer takes.', '导出失败，请减少音效数量。'],
    guideLibrary: ['Pick a sound, then press Play. Click the waveform to cue playback. Variation changes the seed, tuning, pan and timings; Undo restores the previous take. The loop and volume controls affect preview only.',
      '选择预设后按播放，点击波形可定位试听。生成变体会调整种子、音高、声像与时间参数，可撤销。循环与试听音量不影响导出。'],
    guideSource: ['Select a layer, then choose its voice. M mutes a layer; S isolates it. Open the ⋯ menu to rename, copy or remove it. Start and End sweep pitch or noise center frequency. Rate and Depth control tremolo; event voices use density and scatter instead. A density of zero triggers once.',
      '选择声部后切换声源。M 静音，S 独奏，点击 ⋯ 重命名、复制或删除。起始与结束频率控制音高或噪声中心频率。速率与深度控制震音；事件类声源可调每秒次数与离散度，次数为零时只触发一次。'],
    guideEnvelope: ['Drag the dots or enter exact values. Delay positions the layer. Attack rises to full level, Decay falls to Sustain, Hold sets its duration, and Release fades out. The longest layer sets the file length, even when muted.',
      '拖动节点或输入精确数值。延迟控制起点，起音升至峰值，衰减至保持电平，保持结束后释音。最长声部决定文件长度，静音时也会计入。'],
    guideExport: ['Save patch downloads editable JSON. Open it to restore the mix. The export arrow also offers a ZIP of variations. Everything runs locally; save your patch before closing.',
      '保存配方会下载可编辑的 JSON，重新打开即可还原混音。导出菜单还支持下载 ZIP 变体包。所有操作均在本地完成；关闭前请先保存。'],
    keys: ['Space: play / stop   ·   Ctrl/⌘ Z: undo   ·   Shift Ctrl/⌘ Z: redo',
      '空格：播放或停止　Ctrl/⌘ Z：撤销　Shift Ctrl/⌘ Z：重做']
  };

  const paths = {
    question: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.4c-1.5.9-2 1.1-2 2.6 M12 17h.01',
    open: 'M3 18V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2v1 M3 18l2.7-7H22l-3 8H4q-1 0-1-1',
    save: 'M4 3h12l5 5v12q0 1-1 1H4q-1 0-1-1V4q0-1 1-1 M7 3v6h9V3 M7 21v-8h10v8',
    download: 'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
    down: 'M6 9l6 6 6-6', next: 'M9 6l6 6-6 6',
    menu: 'M3 6h18M3 12h18M3 18h18', close: 'M6 6l12 12M6 18 18 6',
    heart: 'M12 21C10 19 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-8 11-10 13Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    library: 'M3 4v16M8 4v16M13 4v16M17 5l4 14',
    edit: 'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z M14 5l5 5',
    play: 'M7 4.5v15L20 12Z', stop: 'M5 5h14v14H5Z',
    loop: 'M3 11V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3M21 13v2a3 3 0 0 1-3 3H5m3-3-3 3 3 3',
    speaker: 'M3 9h4l5-5v16l-5-5H3Z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
    muted: 'M3 9h4l5-5v16l-5-5H3Z M16 9l6 6 M22 9l-6 6',
    shuffle: 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3 M3 18h2c2 0 3-1 5-3.5 M14 9c1-2 2-3 4-3h3m-3-3 3 3-3 3',
    undo: 'M9 4 3 10l6 6 M3 10h10q8 0 8 9',
    redo: 'M15 4l6 6-6 6 M21 10H11q-8 0-8 9',
    reset: 'M3 4v6h6 M3 10a9 9 0 1 1 2 8',
    plus: 'M12 4v16M4 12h16',
    sound: 'M3 10v4 M7 5v14 M12 3v18 M17 7v10 M21 9v6',
    box: 'M4 4h16v5H4Z M5 9v11h14V9 M10 13h4',
    trash: 'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    copy: 'M8 8h13v13H8Z M4 16H3V3h13v1',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    sine: 'M1 12C4-1 9-1 12 12S20 25 23 12',
    triangle: 'M1 15 6 5l10 14 7-12',
    pulse: 'M1 17h4V6h9v11h7V6h2',
    saw: 'M1 18 11 5v13L22 5v13',
    wind: 'M2 8h9a3 3 0 1 0-3-3 M2 12h17a3 3 0 1 0-3-3 M5 16h9a3 3 0 1 1-3 3',
    noise: 'M1 14l3-6 2 11L9 4l3 16 3-14 2 11 3-9 3 5',
    chirp: 'M2 18V9 M6 15V6 M10 11V3 M15 21v-7 M19 17V9 M23 12V6',
    drop: 'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12Z M9 14q0 3 3 3',
    bell: 'M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z M19 3v4 M17 5h4',
    glass: 'M7 3h10l4 6-9 12L3 9Z M3 9h18 M7 3l5 18 5-18',
    grain: 'M3 14v2 M7 5v12 M12 9v11 M17 3v8 M21 11v5'
  };

  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  function icon(key) {
    // Icons are selected from internal constants, never from free text.
    const fill = ['play', 'stop'].includes(key) ? 'currentColor' : 'none';
    return '<svg viewBox="0 0 24 24" fill="' + fill + '" stroke="currentColor" stroke-width="' +
      (key === 'more' ? 4 : 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      paths[key] + '"/></svg>';
  }
  const read = key => {
    try { return localStorage.getItem('tg.' + key); } catch { return null; }
  };
  const write = (key, value) => {
    try { localStorage.setItem('tg.' + key, value); } catch { /* File storage may be disabled. */ }
  };
  const linkedLocale = globalThis.location?.search && new URLSearchParams(location.search).get('lang')?.toLowerCase();
  const linkedLanguage = ['zh', 'zh-cn', 'zh-hans'].includes(linkedLocale) ? 'zh'
    : linkedLocale === 'en' ? 'en' : null;
  const savedLang = linkedLanguage ?? read('lang');
  let lang;
  if (savedLang === 'zh') lang = 1;
  else if (savedLang === 'en') lang = 0;
  else lang = /^zh(?:-|$)/i.test(navigator.language || '') ? 1 : 0;
  const t = key => words[key][lang];
  const label = item => lang ? item.nameZh : item.name;
  const group = index => GroveBank.groups[index][lang];
  function tip(el, value) {
    el.title = value;
    el.setAttribute('aria-label', value);
  }
  function translate(toggle = false) {
    if (toggle) {
      lang = 1 - lang;
      write('lang', lang ? 'zh' : 'en');
    }
    document.documentElement.lang = lang ? 'zh-CN' : 'en';
    document.title = t('title');
    $('#language').textContent = lang ? 'EN' : '中文';
    $('#language').lang = lang ? 'en' : 'zh-CN';
    $('#search').placeholder = t('search');
    tip($('#search'), t('search'));
    for (const el of all('[data-t]')) el.textContent = t(el.dataset.t);
    for (const el of all('[data-tip]')) tip(el, t(el.dataset.tip));
  }
  for (const el of all('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  return {$, all, t, tip, label, group, icon, read, write, translate, zh: () => !!lang};
})();
