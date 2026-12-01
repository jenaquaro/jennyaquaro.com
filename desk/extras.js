/* Jenny Aquaro - small extras for the desk: the real moon, a cat that watches you
   and naps on your windows, and a code that makes it snow. Loaded after desk.js. */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 699px)');

  /* ---------- the moon, in tonight's real phase ---------- */

  // days since a known new moon, wrapped to one synodic month
  function moonAge(date) {
    const SYN = 29.530588853;
    const known = Date.UTC(2000, 0, 6, 18, 14);
    const days = (date.getTime() - known) / 86400000;
    return ((days % SYN) + SYN) % SYN / SYN; // 0 new, .5 full
  }
  function phaseName(p) {
    const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    return names[Math.round(p * 8) % 8];
  }
  // the lit part of a disc: one half circle on the lit side, closed by the terminator ellipse
  function moonPath(cx, cy, r, p) {
    const waxing = p < 0.5;
    const rx = Math.abs(Math.cos(p * 2 * Math.PI)) * r;
    const gibbous = p > 0.25 && p < 0.75;
    const top = cx + ' ' + (cy - r), bottom = cx + ' ' + (cy + r);
    const outer = waxing ? 1 : 0;
    const inner = waxing ? (gibbous ? 1 : 0) : (gibbous ? 0 : 1);
    return 'M' + top + 'A' + r + ' ' + r + ' 0 0 ' + outer + ' ' + bottom + 'A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + inner + ' ' + top + 'Z';
  }
  function paintMoon() {
    const p = moonAge(new Date());
    $$('[data-moon]').forEach((path) => {
      const [cx, cy, r] = path.dataset.moon.split(' ').map(Number);
      path.setAttribute('d', moonPath(cx, cy, r, p));
      // the dark part of the moon, just barely there
      let ghost = path.previousElementSibling;
      if (!ghost || !ghost.classList.contains('moon-ghost')) {
        ghost = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        ghost.classList.add('moon-ghost');
        ghost.setAttribute('cx', cx);
        ghost.setAttribute('cy', cy);
        ghost.setAttribute('r', r);
        ghost.setAttribute('fill', 'rgba(244,227,181,.1)');
        path.parentNode.insertBefore(ghost, path);
      }
    });
    const clock = $('#clock');
    if (clock) clock.title = phaseName(p) + ' tonight, ' + Math.round((1 - Math.cos(p * 2 * Math.PI)) * 50) + '% lit';
  }
  paintMoon();
  setInterval(paintMoon, 30 * 60 * 1000);

  /* ---------- the cat peeks at you ---------- */

  const cat = $('#cat');
  const pupils = cat ? $$('.eyes-open ellipse[fill="#2a1a16"]', cat) : [];
  let peekOff = null;
  document.addEventListener('pointermove', (e) => {
    if (!cat || cat.classList.contains('is-away') || phone.matches || e.pointerType === 'touch') return;
    const r = cat.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width * 0.29, cy = r.top + r.height * 0.67;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 230) {
      cat.classList.add('is-peek');
      const k = Math.min(1, dist / 120);
      pupils.forEach((p) => { p.style.transform = 'translate(' + (dx / dist * 2.4 * k).toFixed(2) + 'px,' + (dy / dist * 1.6 * k).toFixed(2) + 'px)'; });
      clearTimeout(peekOff);
      peekOff = setTimeout(() => cat.classList.remove('is-peek'), 1600);
    }
  });

  /* ---------- left alone, the cat goes and naps on a window ---------- */

  let idleAt = Date.now(), napper = null;
  const busy = () => { idleAt = Date.now(); };
  ['pointermove', 'keydown', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, busy, { passive: true }));

  function topWin() {
    const wins = $$('#windows .win:not(.is-min)');
    return wins.sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0];
  }
  function goNap() {
    const w = topWin();
    if (!w || !cat || w.classList.contains('is-zoomed')) return;
    napper = document.createElement('button');
    napper.type = 'button';
    napper.className = 'cat cat-mini';
    napper.setAttribute('aria-label', 'The cat is napping on this window. Wake her up.');
    const art = $('svg', cat).cloneNode(true);
    napper.appendChild(art);
    napper._win = w;
    $('#windows').appendChild(napper);
    cat.classList.add('is-away');
    napper.addEventListener('click', (e) => { e.stopPropagation(); goHome(true); });
    follow();
  }
  // windows can be dragged, so the napping cat rides along on the title bar
  function follow() {
    if (!napper) return;
    const w = napper._win;
    // a window pushed up against the menu bar leaves no room above it, and the bar would
    // hide the cat's head, so she climbs onto her own layer above the bar (Jenny 11-29)
    const r = w.getBoundingClientRect();
    const bar = $('.menubar');
    const high = bar && r.top - 52 < bar.getBoundingClientRect().bottom;
    const home = high ? document.body : $('#windows');
    if (napper.parentNode !== home) home.appendChild(napper);
    napper.classList.toggle('is-high', !!high);
    napper.style.left = (high ? r.left : w.offsetLeft) + w.offsetWidth - 150 + 'px';
    napper.style.top = (high ? Math.max(2, r.top - 52) : w.offsetTop - 52) + 'px';
    napper.style.zIndex = high ? 901 : (+w.style.zIndex || 0) + 1;
    requestAnimationFrame(follow);
  }
  function goHome(woke) {
    if (!napper) return;
    const n = napper;
    napper = null;
    if (woke && !calm.matches) {
      n.classList.add('is-awake', 'is-leaving');
      setTimeout(() => n.remove(), 700);
    } else n.remove();
    cat.classList.remove('is-away');
  }
  setInterval(() => {
    if (napper && (!napper._win.isConnected || napper._win.classList.contains('is-min') || napper._win.classList.contains('is-zoomed'))) goHome();
    if (!napper && !phone.matches && Date.now() - idleAt > 45000 && !document.hidden) goNap();
  }, 2000);

  /* ---------- up up down down left right left right b a ---------- */

  const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0, snowing = null;
  document.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = k === CODE[pos] ? pos + 1 : (k === CODE[0] ? 1 : 0);
    if (pos === CODE.length) { pos = 0; snow(); }
  });
  // phones get it too: tap the moon in the menubar clock five times
  let taps = 0, tapT = null;
  const clock = $('#clock');
  if (clock) clock.addEventListener('click', () => {
    taps++;
    clearTimeout(tapT);
    tapT = setTimeout(() => { taps = 0; }, 1200);
    if (taps >= 5) { taps = 0; snow(); }
  });

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'desk-toast';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('is-gone'), 3200);
    setTimeout(() => t.remove(), 4000);
  }

  function snow() {
    if (snowing) { snowing(); return; }
    toast(calm.matches ? 'You found the code. Picture it snowing.' : 'You found the code. Let it snow.');
    if (cat) cat.click();
    if (calm.matches) return;
    const cv = document.createElement('canvas');
    cv.className = 'desk-snow';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    let W, H, dpr;
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
    };
    size();
    window.addEventListener('resize', size);
    const flakes = Array.from({ length: phone.matches ? 70 : 160 }, () => ({ x: Math.random(), y: Math.random() * -1, r: Math.random() * 2.4 + 0.8, v: Math.random() * 0.4 + 0.25, d: Math.random() * 6 }));
    const began = performance.now();
    let raf, last = began, piled = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const age = (now - began) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const fade = age > 24 ? Math.max(0, 1 - (age - 24) / 4) : 1;
      ctx.fillStyle = 'rgba(255,250,240,' + (0.9 * fade) + ')';
      flakes.forEach((f) => {
        f.y += f.v * dt * 0.18 * (H / 600) * 60 / 60;
        f.x += Math.sin(age * 0.8 + f.d) * 0.0006;
        if (f.y > 1.02) { if (age < 22) { f.y = -0.02; f.x = Math.random(); piled = Math.min(14, piled + 0.04); } }
        ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r, 0, Math.PI * 2); ctx.fill();
      });
      // a little snow builds up along the bottom of the screen
      if (piled > 0) {
        ctx.fillStyle = 'rgba(255,250,240,' + (0.85 * fade) + ')';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H - piled - Math.sin(x * 0.03) * piled * 0.4);
        ctx.lineTo(W, H);
        ctx.fill();
      }
      if (age > 28) stop();
    }
    function stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      cv.remove();
      snowing = null;
    }
    snowing = stop;
    raf = requestAnimationFrame(frame);
  }
})();

/* ---------- phones: size the desk to the room that's left under the icons ---------- */
(function () {
  'use strict';
  const phone = window.matchMedia('(max-width: 699px)');
  const root = document.documentElement;
  function fit() {
    if (!phone.matches) { ['--fit', '--fit-lamp', '--fit-plant'].forEach((v) => root.style.removeProperty(v)); const i = document.querySelector('.icons'); if (i) i.style.top = ''; return; }
    const icons = document.querySelector('.icons');
    if (!icons) return;
    // keep the icons clear of the hello line when it wraps to more lines on a narrow phone
    icons.style.top = '';
    const hello = document.querySelector('.hello-line');
    if (hello) {
      const gap = icons.getBoundingClientRect().top - hello.getBoundingClientRect().bottom;
      if (gap < 14) icons.style.top = (icons.offsetTop + 14 - gap) + 'px';
    }
    const deskTop = window.innerHeight - 76 * 0.84;
    const room = deskTop - icons.getBoundingClientRect().bottom - 10;
    const lamp = Math.max(80, Math.min(260, room * 0.96));
    root.style.setProperty('--fit-lamp', Math.round(lamp) + 'px');
    root.style.setProperty('--fit-plant', Math.round(Math.max(120, Math.min(300, room * 0.98))) + 'px');
    root.style.setProperty('--fit', Math.max(0.6, Math.min(1.05, room / 175)).toFixed(3));
  }
  // after sizing, let the desk re-measure its drawings so their line weights match the new size
  let quiet = false;
  function fitAndTell() {
    fit();
    quiet = true;
    window.dispatchEvent(new Event('resize'));
    quiet = false;
  }
  fitAndTell();
  window.addEventListener('resize', () => { if (!quiet) fit(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAndTell);
})();

/* ---------- notebook: pictures and videos aren't a whole number of lines tall, so pad each
   one down to the next rule and the writing after it lands back on the lines ---------- */
(function () {
  'use strict';
  const RULE = 30;
  const MEDIA = '.reels, .ig-pair, .shot, .demo, .screens, .web-shots, .numbers, .reviews, .app-shots';
  // (Jenny 11-29: "in the lines on every browser") each block starts AND ends on a rule,
  // sticky notes are whole lines tall, and margins count, so no browser's rounding drifts
  function snap(note) {
    const top = note.getBoundingClientRect().top + parseFloat(getComputedStyle(note).paddingTop);
    const off = (y) => (((y - top) % RULE) + RULE) % RULE;
    const up = (v) => Math.round(((RULE - v) % RULE) * 100) / 100;
    note.querySelectorAll('.reviews > figure').forEach((f) => {
      f.style.minHeight = '';
      f.style.gridRowEnd = '';
      const h = f.getBoundingClientRect().height;
      const lines = Math.ceil((h - 0.5) / RULE);
      f.style.minHeight = lines * RULE + 'px';
      // each note takes its own lines plus one blank one, so a short note doesn't leave a hole beside a long one
      f.style.gridRowEnd = 'span ' + (lines + 1);
    });
    note.querySelectorAll(MEDIA).forEach((m) => {
      if (m.parentElement.closest(MEDIA)) return;
      if (m.dataset.mt === undefined) m.dataset.mt = parseFloat(getComputedStyle(m).marginTop) || 0;
      m.style.marginTop = m.dataset.mt + 'px';
      m.style.paddingBottom = '';
      const t = off(m.getBoundingClientRect().top);
      if (t > 0.5 && RULE - t > 0.5) m.style.marginTop = (+m.dataset.mt + up(t)) + 'px';
      const mb = parseFloat(getComputedStyle(m).marginBottom) || 0;
      const b = off(m.getBoundingClientRect().bottom + mb);
      if (b > 0.5 && RULE - b > 0.5) m.style.paddingBottom = up(b) + 'px';
    });
  }
  const watched = new WeakSet();
  let raf = null;
  const ro = new ResizeObserver((entries) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => entries.forEach((e) => e.target.isConnected && snap(e.target)));
  });
  function look() {
    document.querySelectorAll('.win[data-app="notebook"] .note').forEach((n) => {
      if (watched.has(n)) return;
      watched.add(n);
      ro.observe(n);
      n.addEventListener('load', () => snap(n), true);
      snap(n);
    });
  }
  const wins = document.getElementById('windows');
  if (wins) new MutationObserver(look).observe(wins, { childList: true, subtree: true });
  look();
})();

/* ---------- phone: the icons always start below the "Start here" button. Their CSS top is a
   share of the screen height, and on a short screen (the Google app's toolbars) they ran
   into the button (Jenny 12-01: "Button looks cramped on Google on phone") ---------- */
(function () {
  'use strict';
  const GAP = 26;
  const phone = window.matchMedia('(max-width: 699px)');
  function place() {
    const icons = document.querySelector('.icons');
    const btn = document.querySelector('.hello-start');
    if (!icons || !btn) return;
    icons.style.top = '';
    if (!phone.matches || !btn.offsetParent) return;
    const want = btn.getBoundingClientRect().bottom + GAP;
    const top = icons.getBoundingClientRect().top;
    if (top < want) icons.style.top = (parseFloat(getComputedStyle(icons).top) + (want - top)) + 'px';
  }
  let raf = null;
  const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
  window.addEventListener('resize', soon);
  phone.addEventListener('change', soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  window.addEventListener('load', soon);
  soon();
})();
