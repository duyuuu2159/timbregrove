(() => {
  'use strict';
  const T = Timbre;
  const {$, all, t, tip, group, label, icon, zh, read, write} = UI;
  const {presets, groups, blankLayer} = GroveBank;
  const art = window.TG_ART || presets.map((_, i) => 'art/' + String(i).padStart(2, '0') + '.png');
  const drawer = matchMedia('(max-width: 950px)');
  const palette = ['#91f1c3', '#ffc786', '#c3a4ff', '#7edaf6', '#ff9eac', '#d2eb84'];
  const favorites = new Set((read('favorites') || '').split(',').filter(Boolean));
  const history = [], future = [];
  const controls = {};
  let patch, origin, selected, pending, audio, timer, noticeTimer;
  let onlyFavorites = false;
  const layer = () => patch.layers[selected];
  const accent = l => palette[l.id - 1];
  const compare = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const snapshot = () => T.clone({patch, origin, selected});
  const edited = () => !compare(patch, origin);

  function notify(key) {
    clearTimeout(noticeTimer);
    $('#notice').textContent = t(key);
    $('#notice').hidden = false;
    noticeTimer = setTimeout(() => { $('#notice').hidden = true; }, 3600);
  }

  function updatePeak() {
    if (!audio) return;
    $('#peak').textContent = audio.peak < 1 / 65534 ? t('silent') :
      t('peak') + '  ' + (20 * Math.log10(audio.peak)).toFixed(1) + ' dBFS';
  }
  function render() {
    clearTimeout(timer);
    if (audio) return audio;
    audio = T.render(patch);
    Preview.load(audio);
    updatePeak();
    return audio;
  }
  function invalidate() {
    if (audio) Preview.stop();
    audio = null;
    clearTimeout(timer);
    timer = setTimeout(render, 75);
  }

  // Group all input events of one drag into a single undoable edit.
  function remember(before) {
    if (compare(before.patch, patch) && compare(before.origin, origin)) return;
    history.push(before);
    if (history.length > 60) history.shift();
    future.length = 0;
  }
  function finish() {
    if (!pending) return;
    remember(pending);
    pending = null;
    reflect();
  }
  function change(fn) {
    $('#notice').hidden = true;
    finish();
    const before = snapshot();
    fn();
    remember(before);
    invalidate();
    reflect();
  }
  function travel(from, to) {
    finish();
    if (!from.length) return;
    to.push(snapshot());
    ({patch, origin, selected} = from.pop());
    invalidate();
    reflect();
  }
  function load(data) {
    patch = T.clone(data);
    origin = T.clone(data);
    selected = 0;
  }

  function option(select, value, text) {
    select.add(new Option(text, value));
  }
  function library() {
    const list = $('#presets');
    const scrollTop = list.scrollTop;
    list.replaceChildren();
    const query = $('#search').value.trim().toLowerCase();
    const collection = Number($('#group').value);
    let last = -1;
    for (const item of presets) {
      const {id, data} = item;
      if (onlyFavorites && !favorites.has(id)) continue;
      if (collection >= 0 && item.group !== collection) continue;
      if (![data.name, data.nameZh, id].some(v => v.toLowerCase().includes(query))) continue;
      if (last !== item.group) {
        last = item.group;
        const title = document.createElement('h3');
        title.textContent = group(last);
        list.append(title);
      }
      const line = document.createElement('div');
      line.className = 'preset';
      line.innerHTML = '<button class="pick"><img alt="" width="56" height="42"><span><strong></strong><small></small></span></button>' +
        '<button class="icon heart">' + icon('heart') + '</button>';
      const pick = line.querySelector('.pick');
      pick.querySelector('img').src = art[data.scene];
      pick.querySelector('strong').textContent = label(data);
      pick.querySelector('small').textContent = (T.duration(data) / 1000).toFixed(2) + ' s';
      pick.dataset.preset = id;
      pick.onclick = () => {
        change(() => load(data));
        if (drawer.matches) {
          setDrawer(false);
          window.scrollTo(0, 0);
        }
      };
      const heart = line.querySelector('.heart');
      tip(heart, t('favorite') + ' · ' + label(data));
      heart.setAttribute('aria-pressed', favorites.has(id));
      heart.onclick = () => {
        if (favorites.has(id)) favorites.delete(id);
        else favorites.add(id);
        write('favorites', [...favorites].join(','));
        heart.setAttribute('aria-pressed', favorites.has(id));
        if (onlyFavorites) library();
      };
      list.append(line);
    }
    if (last === -1) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = t('noResults');
      const clear = document.createElement('button');
      clear.className = 'quiet';
      clear.textContent = t('unfilter');
      clear.onclick = () => {
        $('#group').value = '-1';
        $('#search').value = '';
        onlyFavorites = false;
        $('#favorites').setAttribute('aria-pressed', false);
        library();
      };
      empty.append(clear);
      list.append(empty);
    }
    list.scrollTop = scrollTop;
    markActive();
  }
  function markActive() {
    for (const btn of all('.pick')) {
      btn.setAttribute('aria-current', btn.dataset.preset === presets[origin.scene].id &&
        compare(origin, presets[origin.scene].data));
    }
  }
  function setDrawer(open) {
    const shown = open && drawer.matches;
    const closing = document.body.classList.contains('drawer') && !shown;
    document.body.classList.toggle('drawer', shown);
    $('.veil').hidden = !shown;
    $('main').inert = shown;
    $('.mast').inert = shown;
    $('#library').inert = drawer.matches && !shown;
    $('#browse').setAttribute('aria-expanded', shown);
    if (shown) $('#close-library').focus();
    else if (drawer.matches && closing) $('#browse').focus({preventScroll: true});
  }

  function reflect() {
    const isEdited = edited();
    const title = label(patch);
    $('#title').textContent = title;
    $('#title').title = title;
    $('#subtitle').textContent = group(Math.floor(patch.scene / 6)) + '  ·  ' +
      patch.layers.length + (zh() ? ' 个声部' : patch.layers.length === 1 ? ' layer' : ' layers') +
      (isEdited ? (zh() ? '  ·  已编辑' : '  ·  Edited') : '');
    if ($('#landscape').dataset.scene !== String(patch.scene)) {
      $('#landscape').src = art[patch.scene];
      $('#landscape').dataset.scene = patch.scene;
    }
    $('#seed').value = patch.seed;
    $('#undo').disabled = !history.length;
    $('#redo').disabled = !future.length;
    $('#reset').disabled = !isEdited;
    $('#add').disabled = patch.layers.length >= T.MAX_LAYERS;
    markActive();
    layers();
    editor();
    updatePeak();
  }
  function layers() {
    const parent = $('#layers');
    const focus = document.activeElement;
    const oldIndex = [...parent.querySelectorAll('button')].indexOf(focus);
    parent.replaceChildren();
    for (const [i, l] of patch.layers.entries()) {
      const tab = document.createElement('div');
      tab.className = 'layer';
      tab.style.setProperty('--accent', accent(l));
      tab.dataset.active = i === selected;
      tab.dataset.muted = l.mute;
      tab.dataset.solo = l.solo;
      tab.innerHTML = '<button class="choose">' + icon(l.voice) + '<span></span></button>' +
        '<button class="mix-button" data-mode="mute">M</button>' +
        '<button class="mix-button" data-mode="solo">S</button>' +
        '<button class="icon layer-more">' + icon('more') + '</button>';
      const choose = tab.querySelector('.choose');
      choose.setAttribute('aria-pressed', selected === i);
      choose.querySelector('span').textContent = label(l);
      choose.title = label(l);
      choose.onclick = () => { finish(); selected = i; layers(); editor(); };
      for (const btn of tab.querySelectorAll('.mix-button')) {
        const key = btn.dataset.mode;
        btn.setAttribute('aria-pressed', l[key]);
        tip(btn, t(key === 'mute' ? 'muteLayer' : 'solo') + ' · ' + label(l));
        btn.onclick = () => change(() => { l[key] = !l[key]; });
      }
      const more = tab.querySelector('.layer-more');
      tip(more, t('layerOptions') + ' · ' + label(l));
      more.onclick = () => {
        selected = i;
        layers();
        editor();
        $('#layer-name').setCustomValidity('');
        $('#layer-name').value = label(l);
        $('#layer-mute').checked = l.mute;
        $('#layer-solo').checked = l.solo;
        $('#duplicate').disabled = patch.layers.length >= T.MAX_LAYERS;
        $('#delete').disabled = patch.layers.length <= 1;
        $('#layer-dialog').showModal();
      };
      parent.append(tab);
    }
    if (oldIndex >= 0) parent.querySelectorAll('button')[oldIndex]?.focus({preventScroll: true});
  }

  const pitched = k => k === 'start' || k === 'end';
  function sliderToValue(key, pos) {
    const [lo, hi] = T.FIELDS[key];
    const v = pitched(key) ? lo * (hi / lo) ** (pos / 1000) : lo + (hi - lo) * pos / 1000;
    return T.snap(key, v);
  }
  function sync(key, skipInput = false) {
    const {input, slider} = controls[key];
    const x = layer()[key];
    if (!skipInput) input.value = x;
    if (!slider) {
      input.style.width = (String(x).length + 0.4) + 'ch';
      return;
    }
    const [lo, hi] = T.FIELDS[key];
    const pos = pitched(key) ? Math.log(x / lo) / Math.log(hi / lo) : (x - lo) / (hi - lo);
    slider.value = Math.round(pos * 1000);
    slider.style.setProperty('--amount', (pos * 100) + '%');
    slider.setAttribute('aria-valuetext', x + ' ' + controls[key].unit.textContent);
  }
  function live(values, domain, skipInput) {
    if (!pending) pending = snapshot();
    Object.assign(layer(), values);
    for (const key of Object.keys(values)) sync(key, skipInput);
    if (Object.keys(values).some(k => !controls[k].slider)) Visuals.graph(layer(), domain);
    invalidate();
  }
  function makeFields() {
    for (const [key, bounds] of Object.entries(T.FIELDS)) {
      const [min, max, step] = bounds;
      const isKnob = ['start', 'end', 'gain', 'pan', 'rate', 'depth'].includes(key);
      const wrap = document.createElement('div');
      wrap.className = 'field';
      wrap.innerHTML = '<label for="v-' + key + '"></label><div class="value"><input id="v-' + key +
        '" type="number" required><span></span></div>';
      const input = wrap.querySelector('input');
      const unit = wrap.querySelector('span');
      const caption = wrap.querySelector('label');
      Object.assign(input, {min, max, step, inputMode: step < 1 ? 'decimal' : min < 0 ? 'text' : 'numeric'});
      unit.textContent = pitched(key) || key === 'rate' ? 'Hz' :
        ['depth', 'sustain', 'gain'].includes(key) ? '%' : key === 'pan' ? '' : 'ms';
      input.oninput = () => {
        if (input.validity.valid) live({[key]: input.valueAsNumber}, null, true);
      };
      input.onblur = () => {
        if (Number.isFinite(input.valueAsNumber)) {
          const x = T.snap(key, input.valueAsNumber);
          if (x !== layer()[key]) live({[key]: x});
        }
        sync(key);
        finish();
      };
      input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
      let slider;
      if (isKnob) {
        slider = document.createElement('input');
        Object.assign(slider, {type: 'range', min: 0, max: 1000, id: 's-' + key, className: 'slider'});
        slider.oninput = () => live({[key]: sliderToValue(key, slider.valueAsNumber)});
        slider.onkeydown = e => {
          if (!['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          const sign = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1;
          const delta = step * sign * (e.shiftKey ? 10 : 1);
          live({[key]: T.snap(key, layer()[key] + delta)});
          finish();
        };
        slider.onchange = finish;
        slider.onblur = finish;
        wrap.append(slider);
      }
      controls[key] = {input, unit, slider, caption};
      $(isKnob ? '#knobs' : '#timing').append(wrap);
    }
  }
  function editor() {
    const l = layer();
    const event = ['drop', 'chirp', 'bell', 'grain'].includes(l.voice);
    $('.editors').style.setProperty('--accent', accent(l));
    $('#voice').value = l.voice;
    $('#voice-icon').innerHTML = icon(l.voice);
    for (const [key, {caption, unit, slider}] of Object.entries(controls)) {
      const word = event && key === 'rate' ? 'density' : event && key === 'depth' ? 'scatter' : key;
      caption.textContent = t(word);
      if (key === 'rate') unit.textContent = event ? '' : 'Hz';
      if (slider) tip(slider, t(word));
      sync(key);
    }
    Visuals.graph(l);
  }

  function addLayer(copy) {
    if (patch.layers.length >= T.MAX_LAYERS) return;
    change(() => {
      const id = palette.map((_, i) => i + 1).find(i => !patch.layers.some(l => l.id === i));
      const next = copy ? {...layer(), id} : blankLayer(id);
      if (copy) {
        next.name = next.name.slice(0, 35) + ' copy';
        next.nameZh = next.nameZh.slice(0, 37) + ' 副本';
      }
      patch.layers.push(next);
      selected = patch.layers.length - 1;
    });
  }

  function save(data, type, ext) {
    const url = URL.createObjectURL(new Blob([data], {type}));
    const link = document.createElement('a');
    link.download = GrovePack.stem(patch) + ext;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function exportPack() {
    const count = $('#count').valueAsNumber;
    if (!$('#count').reportValidity()) return;
    const progress = $('#progress');
    const dialog = $('#exports');
    const job = GrovePack.build(patch, count);
    const btn = $('#zip');
    btn.disabled = true;
    dialog.querySelector('[data-action="wav"]').disabled = true;
    $('#count').disabled = true;
    progress.hidden = false;
    try {
      for (;;) {
        const step = job.next();
        if (step.done) {
          save(step.value, 'application/zip', '.zip');
          dialog.close();
          break;
        }
        progress.textContent = t('rendering') + '  ' + step.value + ' / ' + count;
        await new Promise(resolve => setTimeout(resolve, 18));
        if (!dialog.open) { job.return(); return; }
      }
    } catch {
      dialog.close();
      notify('exportError');
    } finally {
      btn.disabled = false;
      dialog.querySelector('[data-action="wav"]').disabled = false;
      $('#count').disabled = false;
      progress.hidden = true;
    }
  }
  async function importPatch(file) {
    if (!file) return;
    try {
      if (file.size > 65536) throw new Error('size');
      const data = T.parse(await file.text());
      change(() => load(data));
      notify('loaded');
    } catch {
      notify('badFile');
    }
  }
  function language(toggle) {
    UI.translate(toggle);
    const select = $('#group');
    const value = select.value || '-1';
    select.replaceChildren();
    option(select, '-1', t('all'));
    groups.forEach((_, i) => option(select, i, group(i)));
    select.value = value;
    $('#voice').replaceChildren();
    for (const v of T.VOICES) option($('#voice'), v, t(v));
    library();
    reflect();
  }

  function setup() {
    $('#notice').onclick = () => { $('#notice').hidden = true; };
    $('#search').oninput = library;
    $('#group').onchange = library;
    $('#favorites').onclick = () => {
      onlyFavorites = !onlyFavorites;
      $('#favorites').setAttribute('aria-pressed', onlyFavorites);
      library();
    };
    $('#browse').onclick = () => setDrawer(true);
    $('#close-library').onclick = $('.veil').onclick = () => setDrawer(false);
    drawer.onchange = () => setDrawer(false);
    $('#language').onclick = () => language(true);
    $('#voice').onchange = e => change(() => { layer().voice = e.target.value; });
    $('#vary').onclick = () => change(() => { patch = T.variation(patch); });
    $('#seed').onchange = e => {
      const text = e.target.value;
      if (!/^\d+$/.test(text) || Number(text) > 4294967295) {
        notify('badSeed');
        e.target.value = patch.seed;
      } else change(() => { patch.seed = Number(text); });
    };
    $('#seed').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
    $('#add').onclick = () => addLayer(false);
    $('#undo').onclick = () => travel(history, future);
    $('#redo').onclick = () => travel(future, history);
    $('#reset').onclick = () => change(() => load(origin));
    $('#zip').onclick = exportPack;
    $('#import').onchange = e => {
      importPatch(e.target.files[0]);
      e.target.value = '';
    };
    for (const btn of all('[data-action]')) btn.onclick = () => {
      btn.closest('dialog')?.close();
      const action = btn.dataset.action;
      if (action === 'open') $('#import').click();
      else if (action === 'save') save(T.serialize(patch), 'application/json', '.json');
      else save(T.wav(render()), 'audio/wav', '.wav');
    };
    for (const btn of all('[data-close]')) btn.onclick = () => btn.closest('dialog').close();
    for (const btn of all('[data-open]')) btn.onclick = () => {
      btn.closest('dialog')?.close();
      const dialog = $('#' + btn.dataset.open);
      dialog.showModal();
      if (dialog.id === 'rename') {
        $('#name').setCustomValidity('');
        $('#name').value = label(patch);
        $('#name').select();
      }
    };
    for (const form of all('form')) form.onsubmit = event => {
      event.preventDefault();
      const isPatch = form.id === 'name-form';
      const input = form.querySelector('input');
      const name = input.value.trim();
      if (!name || /[\u0000-\u001f\u007f]/.test(name)) {
        input.setCustomValidity(t('badName'));
        input.reportValidity();
        input.oninput = () => input.setCustomValidity('');
        return;
      }
      form.closest('dialog').close();
      change(() => {
        const item = isPatch ? patch : layer();
        if (label(item) !== name) item.name = item.nameZh = name;
        if (!isPatch) {
          item.mute = $('#layer-mute').checked;
          item.solo = $('#layer-solo').checked;
        }
      });
    };
    $('#duplicate').onclick = () => { $('#layer-dialog').close(); addLayer(true); };
    $('#delete').onclick = () => {
      $('#layer-dialog').close();
      change(() => {
        patch.layers.splice(selected, 1);
        selected = Math.min(selected, patch.layers.length - 1);
      });
    };
    document.addEventListener('keydown', e => {
      if ($('dialog[open]')) return;
      if (document.body.classList.contains('drawer')) {
        if (e.key === 'Escape') setDrawer(false);
        return;
      }
      if (e.target.matches('input,select,textarea')) return;
      if (e.code === 'Space' && !e.target.matches('button')) {
        e.preventDefault();
        if (!e.repeat) $('#play').click();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        $(e.shiftKey ? '#redo' : '#undo').click();
      }
    });
    Visuals.bindGraph(layer, live, () => { finish(); Visuals.graph(layer()); });
    Preview.setup(render, notify);
    new ResizeObserver(() => {
      Visuals.graph(layer());
      if (audio) Visuals.wave(audio);
    }).observe($('.editors'));
  }

  load(presets[0].data);
  makeFields();
  setup();
  language(false);
  $('#library').inert = drawer.matches;
  render();
})();
