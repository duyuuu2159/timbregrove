/* Preview is the same Float32 buffer that feeds WAV export. */
const Preview = (() => {
  'use strict';
  const {$, icon, tip, t} = UI;
  let context, gain, source, buffer, data;
  let startTime = 0, position = 0, loop = false, muted = false;
  let frame, revision = 0;
  function paint() {
    const seconds = data ? data.frames / data.sampleRate : 0;
    $('#elapsed').textContent = position.toFixed(2);
    $('#duration').textContent = seconds.toFixed(2);
    const ratio = seconds ? position / seconds : 0;
    $('#head').hidden = ratio === 0 && !source;
    $('#head').style.left = (ratio * 100) + '%';
    $('#seek').value = Math.round(ratio * 1000);
    $('#seek').setAttribute('aria-valuetext', position.toFixed(2) + ' s');
  }
  function button() {
    const key = source ? 'stop' : 'play';
    $('#play').dataset.tip = key;
    tip($('#play'), t(key));
    $('#play').innerHTML = icon(key);
  }
  function animate() {
    if (!source) return;
    const elapsed = Math.max(0, context.currentTime - startTime);
    position = loop ? elapsed % buffer.duration : Math.min(buffer.duration, elapsed);
    paint();
    frame = requestAnimationFrame(animate);
  }
  function stop(reset = true) {
    revision++;
    cancelAnimationFrame(frame);
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
    if (reset) position = 0;
    button();
    paint();
  }
  function level() {
    const volume = Number($('#volume').value);
    $('#volume').style.setProperty('--amount', volume + '%');
    $('#mute').setAttribute('aria-pressed', muted);
    $('#mute').innerHTML = icon(muted || !volume ? 'muted' : 'speaker');
    if (gain) gain.gain.setTargetAtTime(muted ? 0 : volume / 100, context.currentTime, 0.008);
  }
  async function play() {
    stop(false);
    const request = revision;
    if (!context) {
      context = new AudioContext();
      gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(context.destination);
      level();
    }
    if (context.state !== 'running') await context.resume();
    if (request !== revision) return;
    if (!buffer) {
      buffer = context.createBuffer(2, data.frames, data.sampleRate);
      buffer.copyToChannel(data.left, 0);
      buffer.copyToChannel(data.right, 1);
    }
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(gain);
    source.onended = () => { if (revision === request) stop(); };
    if (position >= buffer.duration) position = 0;
    startTime = context.currentTime - position;
    source.start(0, position);
    button();
    animate();
  }

  function setup(getAudio, warn) {
    const start = () => play().catch(() => { stop(); warn('audioError'); });
    $('#play').onclick = () => {
      if (source) return stop();
      getAudio();
      start();
    };
    $('#loop').onclick = () => {
      loop = !loop;
      if (source) source.loop = loop;
      $('#loop').setAttribute('aria-pressed', loop);
    };
    $('#seek').oninput = e => {
      const ratio = e.target.valueAsNumber / 1000;
      getAudio();
      position = ratio * data.frames / data.sampleRate;
      if (source) start();
      else paint();
    };
    $('#mute').onclick = () => { muted = !muted; level(); };
    $('#volume').oninput = () => { muted = false; level(); };
    level();
  }
  function load(audio) {
    data = audio;
    buffer = null;
    stop();
    Visuals.wave(data);
  }
  return {setup, stop, load};
})();
