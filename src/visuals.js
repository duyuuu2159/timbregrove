/* High-DPI meters. All positions are in CSS pixels and all times in ms. */
const Visuals = (() => {
  'use strict';
  const T = Timbre;
  const {$} = UI;

  function surface(canvas) {
    const {width, height} = canvas.getBoundingClientRect();
    const scale = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    return {ctx, width, height};
  }

  function wave(audio) {
    const {left, right, frames, peak} = audio;
    const {ctx, width, height} = surface($('#wave'));
    const mid = height / 2;
    const seconds = frames / audio.sampleRate;
    const ticks = width < 350 ? 4 : width < 550 ? 5 : 8;
    const ruler = $('#ruler');
    ruler.replaceChildren();
    for (let i = 0; i <= ticks; i++) {
      const label = document.createElement('span');
      label.textContent = (seconds * i / ticks).toFixed(seconds < 0.1 ? 3 : seconds < 1 ? 2 : 1) + 's';
      label.style.left = (100 * i / ticks) + '%';
      ruler.append(label);
    }
    ctx.fillStyle = 'rgba(206,255,236,.36)';
    ctx.fillRect(0, mid, width, 1);
    // Maxima preserve transients that simple point sampling can miss.
    const bars = Math.max(1, Math.floor(width / (width > 600 ? 3.3 : 2.85)));
    const step = width / bars;
    const top = height * 0.48;
    const color = ctx.createLinearGradient(0, 0, 0, height);
    color.addColorStop(0, '#e2ffca');
    color.addColorStop(0.48, '#93ffd5');
    color.addColorStop(1, '#61daa9');
    ctx.fillStyle = color;
    ctx.shadowColor = '#053027';
    ctx.shadowBlur = 3;
    for (let j = 0; j < bars; j++) {
      const start = Math.floor(j * frames / bars);
      const end = Math.floor((j + 1) * frames / bars);
      let max = 0;
      for (let k = start; k < end; k++) {
        max = Math.max(max, Math.abs(left[k]), Math.abs(right[k]));
      }
      const h = Math.max(0.88, top * (max / Math.max(0.18, peak)) ** 1.1);
      ctx.fillRect(j * step, mid - h, Math.max(1.5, step * 0.64), h * 2);
    }
  }

  const pad = 13;
  function points(l) {
    const a = l.delay, b = a + l.attack, c = b + l.decay, d = c + l.hold;
    return [[a, 0], [b, 1], [c, l.sustain / 100], [d, l.sustain / 100], [d + l.release, 0]];
  }
  function graph(layer, domain) {
    const canvas = $('#curve');
    const {ctx, width, height} = surface(canvas);
    const color = getComputedStyle(canvas).getPropertyValue('--accent').trim();
    const total = T.lengthMs(layer);
    const span = domain || total;
    const x = t => pad + (width - 2 * pad) * t / span;
    const y = value => pad + (height - 2 * pad) * (1 - value);
    $('#env-length').textContent = (total / 1000).toFixed(3) + ' s';
    ctx.fillStyle = '#213033';
    for (let i = 0; i <= 8; i++) ctx.fillRect(x(i / 8 * span), pad, 1, height - pad * 2);
    for (let i = 0; i <= 4; i++) ctx.fillRect(pad, y(i / 4), width - pad * 2, 1);
    const line = new Path2D();
    line.moveTo(x(0), y(0));
    const nodes = points(layer);
    const samples = nodes.map(([ms]) => ms);
    for (let i = 0; i <= width; i++) samples.push(span * i / width);
    for (const ms of samples.sort((a, b) => a - b)) line.lineTo(x(ms), y(T.envelope(layer, ms)));
    line.lineTo(x(span), y(0));
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, color + '66');
    grad.addColorStop(1, color + '09');
    ctx.fillStyle = grad;
    ctx.fill(line);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke(line);
    for (const [ms, v] of nodes) {
      ctx.beginPath();
      ctx.arc(x(ms), y(v), 4.2, 0, 2 * Math.PI);
      ctx.fillStyle = '#111b1d';
      ctx.fill();
      ctx.stroke();
    }
    return nodes.map(([ms, v]) => [x(ms), y(v)]);
  }

  function bindGraph(getLayer, update, commit) {
    const canvas = $('#curve');
    const keys = ['delay', 'attack', 'decay', 'hold', 'release'];
    let drag;
    canvas.onpointerdown = e => {
      if (drag || e.button !== 0) return;
      const layer = getLayer();
      const nodes = graph(layer);
      const dist = nodes.map(([x, y]) => Math.hypot(e.offsetX - x, e.offsetY - y));
      if (Math.min(...dist) > 25) return;
      const index = dist.indexOf(Math.min(...dist));
      drag = {index, original: {...layer}, x: e.clientX, y: e.clientY, id: e.pointerId};
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const {index, original, x, y} = drag;
      const key = keys[index];
      const span = T.lengthMs(original);
      const dt = (e.clientX - x) / (canvas.clientWidth - 2 * pad) * span;
      const values = {[key]: T.snap(key, original[key] + dt)};
      if (index === 2 || index === 3) {
        const delta = (y - e.clientY) / (canvas.clientHeight - 2 * pad) * 100;
        values.sustain = T.snap('sustain', original.sustain + delta);
      }
      update(values, span);
    };
    canvas.onlostpointercapture = end;
    canvas.onpointercancel = end;
    canvas.onpointerup = end;
    function end(e) {
      if (!drag || drag.id !== e.pointerId) return;
      drag = null;
      commit();
    }
  }

  return {wave, graph, bindGraph};
})();
