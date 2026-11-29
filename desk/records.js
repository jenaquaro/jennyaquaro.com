/* Jenny Aquaro - the desk's record player. Every sound here is made in the browser:
   electric piano chords, a bass, soft drums and vinyl crackle, written fresh each bar.
   Nothing is sampled, so there's nothing to license. */
(function () {
  'use strict';

  const h = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // three records. Chords are MIDI note numbers, one chord to a bar.
  const RECORDS = [
    { name: 'Rain on the window', side: 'A', bpm: 72, color: '#3d5f5d',
      chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], bass: [45, 41, 38, 40] },
    { name: 'Tea is ready', side: 'B', bpm: 80, color: '#e6ad52',
      chords: [[53, 57, 60, 64], [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58]], bass: [41, 38, 43, 36] },
    { name: 'One more chapter', side: 'C', bpm: 68, color: '#8c2f2a',
      chords: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [57, 60, 64, 67]], bass: [38, 43, 36, 45] }
  ];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  let ac = null, out = null, crackle = null, crackleSrc = null, noiseBuf = null;
  let timer = null, rec = null, bar = 0, next = 0, beat = 0, playing = false, onBeat = null;

  function audio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      // everything goes through a warm low-pass and a soft limit, like an old speaker
      const warm = ac.createBiquadFilter();
      warm.type = 'lowpass';
      warm.frequency.value = 3600;
      warm.Q.value = 0.4;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      out = ac.createGain();
      out.gain.value = 0;
      out.connect(warm).connect(comp).connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // vinyl: a quiet hiss with a pop every so often
      const vb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
      const v = vb.getChannelData(0);
      for (let i = 0; i < v.length; i++) {
        v[i] = (Math.random() * 2 - 1) * 0.012;
        if (Math.random() < 0.00012) { const len = 40 + Math.random() * 120; for (let k = 0; k < len && i + k < v.length; k++) v[i + k] += (Math.random() * 2 - 1) * 0.35 * (1 - k / len); }
      }
      crackle = vb;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function env(t, peak, a, d) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(out);
    return g;
  }
  function osc(type, f, t, dur, dest, detune) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    if (detune) o.detune.value = detune;
    o.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  // electric piano: a sine and a quieter triangle a hair out of tune, with a slow wobble
  function keys(m, t, dur, vel) {
    const g = env(t, 0.07 * vel, 0.012, dur);
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1500;
    tone.connect(g);
    const f = hz(m);
    const a = osc('sine', f, t, dur, tone, -4);
    const b = ac.createGain();
    b.gain.value = 0.35;
    b.connect(tone);
    osc('triangle', f * 2, t, dur * 0.5, b, 5);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 4.2;
    const depth = ac.createGain();
    depth.gain.value = 3;
    lfo.connect(depth).connect(a.detune);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  function bass(m, t, dur) {
    const g = env(t, 0.16, 0.01, dur);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.connect(g);
    osc('sine', hz(m), t, dur, lp);
    osc('triangle', hz(m), t, dur * 0.6, lp);
  }
  function kick(t) {
    const g = env(t, 0.5, 0.004, 0.32);
    const o = osc('sine', 120, t, 0.35, g);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.18);
  }
  function hit(t, f, q, peak, dur, type) {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const fl = ac.createBiquadFilter();
    fl.type = type || 'bandpass';
    fl.frequency.value = f;
    fl.Q.value = q;
    s.connect(fl).connect(env(t, peak, 0.002, dur));
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }
  const snare = (t, v) => { hit(t, 1800, 0.8, 0.16 * v, 0.18); const g = env(t, 0.06 * v, 0.002, 0.08); osc('triangle', 190, t, 0.1, g); };
  const hat = (t, v) => hit(t, 8000, 1.2, 0.05 * v, 0.04, 'highpass');

  // schedule one sixteenth at a time, a little ahead of the clock
  function schedule() {
    const spb = 60 / rec.bpm;
    const six = spb / 4;
    while (next < ac.currentTime + 0.15) {
      const step = beat % 16;
      const chord = rec.chords[bar % rec.chords.length];
      const swing = step % 2 ? six * 0.18 : 0;
      const t = next + swing;
      const human = () => (Math.random() - 0.5) * 0.012;
      if (step === 0) {
        chord.forEach((m, i) => keys(m, t + i * 0.018 + human(), spb * 3.6, 0.9));
        bass(rec.bass[bar % rec.bass.length], t, spb * 1.4);
      }
      if (step === 10 && Math.random() < 0.7) bass(rec.bass[bar % rec.bass.length] + (Math.random() < 0.5 ? 7 : 12), t, spb * 0.8);
      if (step === 8 && Math.random() < 0.5) chord.slice(1).forEach((m, i) => keys(m, t + i * 0.02, spb * 1.8, 0.55));
      // a few melody notes from the chord, an octave up, not every bar
      if ((step === 6 || step === 12 || step === 14) && Math.random() < 0.3) keys(chord[1 + Math.floor(Math.random() * 3)] + 12, t + human(), spb * 1.2, 0.6);
      if (step === 0 || step === 7 || (step === 10 && Math.random() < 0.5)) kick(t + human());
      if (step === 4 || step === 12) snare(t + human(), 1);
      if (step % 2 === 0) hat(t + human(), step % 4 === 0 ? 1 : 0.6);
      else if (Math.random() < 0.15) hat(t + human(), 0.35);
      if (step % 4 === 0 && onBeat) {
        const at = t;
        setTimeout(() => onBeat && onBeat(step / 4), Math.max(0, (at - ac.currentTime) * 1000));
      }
      next += six;
      beat++;
      if (beat % 16 === 0) bar++;
    }
  }

  function start(r) {
    if (!audio()) return false;
    stopNow(true);
    rec = r;
    bar = 0;
    beat = 0;
    next = ac.currentTime + 0.25;
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setValueAtTime(0.0001, ac.currentTime);
    out.gain.linearRampToValueAtTime(0.9, ac.currentTime + 1.2);
    crackleSrc = ac.createBufferSource();
    crackleSrc.buffer = crackle;
    crackleSrc.loop = true;
    crackleSrc.connect(out);
    crackleSrc.start();
    timer = setInterval(schedule, 25);
    playing = true;
    return true;
  }
  function stopNow(quick) {
    clearInterval(timer);
    timer = null;
    playing = false;
    if (!ac) return;
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0.0001, t + (quick ? 0.05 : 0.8));
    if (crackleSrc) { try { crackleSrc.stop(t + (quick ? 0.06 : 0.85)); } catch (e) { /* done */ } crackleSrc = null; }
  }

  let current = -1; // survives the window closing, so the music can keep playing
  function records(body, win) {
    const wrap = h('div', 'rp');
    const deck = h('div', 'rp-deck');
    deck.innerHTML =
      '<svg class="rp-art" viewBox="0 0 320 240" aria-hidden="true" focusable="false">' +
      '<rect x="8" y="14" width="304" height="212" rx="14" fill="#96623f" stroke="#2a1a16" stroke-width="2.4"/>' +
      '<rect x="18" y="24" width="284" height="192" rx="9" fill="#6a422b" opacity=".55"/>' +
      '<g class="rp-disc"><circle cx="130" cy="120" r="88" fill="#1c1412" stroke="#2a1a16" stroke-width="2"/>' +
      '<circle cx="130" cy="120" r="76" fill="none" stroke="#3a2b27" stroke-width="1"/><circle cx="130" cy="120" r="64" fill="none" stroke="#3a2b27" stroke-width="1"/>' +
      '<circle cx="130" cy="120" r="52" fill="none" stroke="#3a2b27" stroke-width="1"/>' +
      '<path d="M78 70A74 74 0 0 1 182 70" fill="none" stroke="rgba(255,240,210,.12)" stroke-width="6" stroke-linecap="round"/>' +
      '<circle class="rp-label" cx="130" cy="120" r="30" fill="#3d5f5d"/><circle cx="130" cy="120" r="3" fill="#f5ecd9"/>' +
      '<path d="M114 112h32M118 128h24" stroke="#f5ecd9" stroke-width="2" stroke-linecap="round" opacity=".7"/></g>' +
      '<g class="rp-arm"><circle cx="262" cy="52" r="14" fill="#dccba8" stroke="#2a1a16" stroke-width="2.2"/>' +
      '<path d="M262 52 250 150 222 170" fill="none" stroke="#2a1a16" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M262 52 250 150 222 170" fill="none" stroke="#dccba8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="210" y="164" width="18" height="12" rx="2" fill="#e6ad52" stroke="#2a1a16" stroke-width="1.8" transform="rotate(-36 219 170)"/></g>' +
      '<g class="rp-meter">' + [0, 1, 2, 3].map((i) => '<rect x="' + (262 + i * 9) + '" y="190" width="6" height="16" rx="2" fill="#e6ad52" opacity=".25"/>').join('') + '</g>' +
      '</svg>';
    const now = h('p', 'rp-now', 'Pick a record.');
    const crates = h('div', 'rp-crate');
    const btns = RECORDS.map((r, i) => {
      const b = h('button', 'rp-rec');
      b.type = 'button';
      b.style.setProperty('--sleeve', r.color);
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span class="rp-sleeve" aria-hidden="true"></span>';
      const t = h('span');
      t.appendChild(h('b', null, r.name));
      t.appendChild(h('small', null, 'Side ' + r.side + ' · ' + r.bpm + ' bpm'));
      b.appendChild(t);
      b.addEventListener('click', () => toggle(i));
      crates.appendChild(b);
      return b;
    });
    const note = h('p', 'rp-note', 'Made from scratch in your browser every time it plays, so no two spins are quite the same.');
    wrap.append(deck, now, crates, note);
    body.appendChild(wrap);

    const label = deck.querySelector('.rp-label');
    const bars = Array.from(deck.querySelectorAll('.rp-meter rect'));
    function show() {
      wrap.classList.toggle('is-playing', playing);
      btns.forEach((b, i) => b.setAttribute('aria-pressed', String(playing && i === current)));
      if (playing) {
        label.setAttribute('fill', RECORDS[current].color);
        now.textContent = 'Now playing: ' + RECORDS[current].name;
      } else now.textContent = current < 0 ? 'Pick a record.' : 'Paused. Pick a record to play.';
    }
    onBeat = (q) => {
      if (calm.matches) return;
      bars.forEach((r, i) => r.setAttribute('opacity', i <= (q === 0 ? 3 : Math.floor(Math.random() * 4)) ? '.9' : '.25'));
    };
    function toggle(i) {
      if (playing && i === current) { stopNow(); }
      else { current = i; if (!start(RECORDS[i])) { now.textContent = 'This browser can\'t make sound.'; return; } }
      show();
    }
    show();
    // the music keeps going when the window closes; open it again to stop it
    return () => { onBeat = null; };
  }

  window.DeskGames = window.DeskGames || {};
  window.DeskGames.records = records;
})();
