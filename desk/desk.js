/* Jenny Aquaro - the desk. No build step, no libraries.
   Window text is read from the plain pages one folder up, so the two versions can't drift. */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const layer = $('#windows');
  const phone = window.matchMedia('(max-width: 699px)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MENUBAR = 32;

  // x and y are where a window likes to open, as a share of the free space
  // case-study pages and the window that opens each one
  const CASES = { 'moodreads.html': 'moodreads', 'autoshop.html': 'autoshop', 'coastal.html': 'coastal', 'marvin.html': 'marvincase' };

  const apps = {
    tbr:       { title: 'Case studies',       w: 960, h: 440, x: 0.2,  y: 0.3 },
    moodreads: { title: 'MoodReads',          w: 740, h: 0,   x: 0.4,  y: 0,    page: 'moodreads.html' },
    autoshop:  { title: 'Autoshop Solutions', w: 740, h: 0,   x: 0.48, y: 0,    page: 'autoshop.html' },
    coastal:   { title: 'Coastal Air Plus',   w: 740, h: 0,   x: 0.52, y: 0,    page: 'coastal.html' },
    marvincase:{ title: 'MARVIN',             w: 740, h: 0,   x: 0.56, y: 0,    page: 'marvin.html' },
    phone:     { title: 'Approval board',     w: 700, h: 690, x: 0.96, y: 0.3 },
    marvin:    { title: 'MARVIN',             w: 590, h: 500, x: 0.17, y: 0.55 },
    notebook:  { title: 'My work',           w: 620, h: 640, x: 0.9,  y: 0.25, page: 'index.html' },
    about:     { title: 'About me',           w: 440, h: 760, x: 0.8,  y: 0.2 },
    mail:      { title: 'Mail',               w: 560, h: 330, x: 0.93, y: 0.5,  page: 'index.html' },
    resume:    { title: 'Resume',             w: 430, h: 410, x: 0.7,  y: 0.35 },
    games:     { title: 'Game box',           w: 420, h: 360, x: 0.3,  y: 0.45 },
    mines:     { title: 'Minesweeper',        w: 380, h: 500, x: 0.35, y: 0.2 },
    cards:     { title: 'Solitaire',          w: 700, h: 600, x: 0.45, y: 0.1 },
    moths:     { title: 'Night moths',        w: 460, h: 620, x: 0.55, y: 0.1 },
    records:   { title: 'Record player',      w: 440, h: 560, x: 0.62, y: 0.2 }
  };

  const open = new Map();   // id -> { el, opener, stop }
  let z = 10;

  /* ---------- what the room remembers ---------- */

  // The lamp, the candle and the sound setting. Storage can be blocked, so nothing depends on it.
  const KEEP = 'desk-room-2'; // -2: sound became on by default (12-01), so old saved 'off' from lamp clicks doesn't stick
  const kept = (function () {
    try {
      const was = JSON.parse(window.localStorage.getItem(KEEP));
      return was && typeof was === 'object' ? was : {};
    } catch (e) {
      return {};
    }
  })();
  let lampOn = kept.lamp !== 0;
  let candleLit = kept.candle !== 0;
  let soundOn = kept.sound !== 0;

  function keep() {
    try {
      window.localStorage.setItem(KEEP, JSON.stringify({ lamp: +lampOn, candle: +candleLit, sound: +soundOn }));
    } catch (e) { /* the room still works, it just won't be remembered */ }
  }

  /* ---------- sounds ---------- */

  // On unless the visitor turned the Sound button off. Every sound is made here from noise and a
  // couple of oscillators, kept low and soft. The AudioContext isn't made until the first
  // press that needs it.
  const soundBtn = $('#sound');
  const live = new Set();
  let ac = null;
  let mix = null;
  let hiss = null;

  function audio() {
    if (!soundOn || document.hidden) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ac) {
        ac = new AC();
        mix = ac.createGain();
        mix.gain.value = 0.55;
        const soften = ac.createBiquadFilter();
        soften.type = 'lowpass';
        soften.frequency.value = 5200;
        mix.connect(soften);
        soften.connect(ac.destination);
        // two seconds of noise that every sound borrows from
        hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch (e) {
      return null;
    }
    return ac;
  }

  function track(src, t, dur) {
    live.add(src);
    src.onended = () => live.delete(src);
    src.start(t);
    src.stop(t + dur);
    return src;
  }

  function noise(a, t, dur) {
    const src = a.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    src.loopStart = Math.random();
    return track(src, t, dur);
  }

  function tone(a, t, dur, type, hz) {
    const osc = a.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    return track(osc, t, dur);
  }

  function filter(a, type, hz, q) {
    const f = a.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q || 0.7;
    return f;
  }

  // a gain that rises to its peak and dies away, already wired to the mix
  function swell(a, t, peak, rise, fall) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + rise + fall);
    g.connect(mix);
    return g;
  }

  const play = {
    // the lamp's pull chain: a small bead tick and the switch under it
    chain(on, soft) {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.01;
      const k = soft ? 0.5 : 1;
      noise(a, t, 0.08).connect(filter(a, 'bandpass', on ? 2000 : 1650, 2.2)).connect(swell(a, t, 0.5 * k, 0.002, 0.04));
      const thunk = tone(a, t, 0.12, 'sine', on ? 150 : 124);
      thunk.frequency.exponentialRampToValueAtTime(72, t + 0.07);
      thunk.connect(swell(a, t, 0.1 * k, 0.003, 0.08));
    },
    // the candle blown out: one short breath that closes down as it fades
    breath() {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.01;
      const low = filter(a, 'lowpass', 1500, 0.5);
      low.frequency.setValueAtTime(1500, t);
      low.frequency.exponentialRampToValueAtTime(380, t + 0.42);
      noise(a, t, 0.55).connect(filter(a, 'highpass', 240, 0.5)).connect(low).connect(swell(a, t, 0.3, 0.05, 0.4));
    },
    // relit: a little scratch, then the flame catching
    strike(wait) {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.01 + (wait || 0);
      noise(a, t, 0.1).connect(filter(a, 'bandpass', 2900, 0.9)).connect(swell(a, t, 0.14, 0.004, 0.06));
      noise(a, t + 0.05, 0.32).connect(filter(a, 'lowpass', 650, 0.5)).connect(swell(a, t + 0.05, 0.15, 0.04, 0.22));
    },
    // the cat: low noise and a hum, pulsed about 24 times a second, over two slow breaths
    purr() {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.02;
      const pulse = a.createGain();
      pulse.gain.value = 0.55;
      const beat = tone(a, t, 2.1, 'sine', 25);
      beat.frequency.linearRampToValueAtTime(22, t + 2);
      const depth = a.createGain();
      depth.gain.value = 0.45;
      beat.connect(depth);
      depth.connect(pulse.gain);
      noise(a, t, 2.1).connect(filter(a, 'lowpass', 300, 0.6)).connect(pulse);
      const hum = a.createGain();
      hum.gain.value = 0.35;
      tone(a, t, 2.1, 'triangle', 54).connect(hum);
      hum.connect(pulse);
      const body = a.createGain();
      body.gain.setValueAtTime(0.0001, t);
      body.gain.linearRampToValueAtTime(0.5, t + 0.3);
      body.gain.linearRampToValueAtTime(0.3, t + 0.95);
      body.gain.linearRampToValueAtTime(0.46, t + 1.3);
      body.gain.linearRampToValueAtTime(0.0001, t + 2.05);
      pulse.connect(body);
      body.connect(mix);
    },
    // a window opening: a very quiet slide of paper
    paper() {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.01;
      noise(a, t, 0.14).connect(filter(a, 'bandpass', 2300, 0.6)).connect(swell(a, t, 0.045, 0.015, 0.09));
    }
  };

  // stop whatever is playing. Used when sound is turned off and when the tab is hidden.
  function hush() {
    live.forEach((src) => { try { src.stop(); } catch (e) { /* already done */ } });
    live.clear();
    if (ac && ac.state === 'running') ac.suspend().catch(() => {});
  }

  soundBtn.setAttribute('aria-pressed', String(soundOn));
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    keep();
    // one soft tick, so turning it on tells you it worked
    if (soundOn) play.chain(true, true);
    else hush();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });

  /* ---------- the plain pages ---------- */

  const pages = {};

  function getPage(file) {
    if (!pages[file]) {
      const url = new URL('../' + file, location.href);
      pages[file] = fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(res.status);
          return res.text();
        })
        .then((html) => ({ doc: new DOMParser().parseFromString(html, 'text/html'), url }));
      pages[file].catch(() => { delete pages[file]; });
    }
    return pages[file];
  }

  // Copy a node out of a plain page: fix its links, open outside links in a new tab,
  // and keep the two case studies inside the desk.
  function adopt(node, base) {
    const copy = document.importNode(node, true);
    $$('script, style', copy).forEach((el) => el.remove());
    $$('[src]', copy).forEach((el) => el.setAttribute('src', new URL(el.getAttribute('src'), base).href));
    $$('[poster]', copy).forEach((el) => el.setAttribute('poster', new URL(el.getAttribute('poster'), base).href));
    const links = copy.matches && copy.matches('a[href]') ? [copy].concat($$('a[href]', copy)) : $$('a[href]', copy);
    links.forEach((a) => {
      const href = a.getAttribute('href');
      if (href.charAt(0) === '#') return;
      const to = new URL(href, base);
      a.setAttribute('href', to.href);
      const file = to.pathname.split('/').pop();
      if (to.origin === location.origin && !to.hash && CASES[file]) {
        a.dataset.open = CASES[file];
      } else if (to.origin !== location.origin && to.protocol !== 'mailto:') {
        a.target = '_blank';
        a.rel = 'noopener';
      }
    });
    return copy;
  }

  function fallback(body, file) {
    const p = document.createElement('p');
    p.className = 'fallback';
    p.textContent = "This window couldn't load. ";
    const a = document.createElement('a');
    a.href = '../' + file;
    a.textContent = 'Open the plain page';
    p.appendChild(a);
    body.replaceChildren(p);
  }

  /* ---------- what goes in each window ---------- */

  function fromTemplate(id) {
    return $('#t-' + id).content.cloneNode(true);
  }

  // Fill the bits of a template that quote the plain pages
  function hydrate(root) {
    $$('[data-dek]', root).forEach((el) => {
      getPage(el.dataset.dek).then((p) => {
        const dek = $('.case-head .dek', p.doc);
        if (dek) el.textContent = dek.textContent;
      }).catch(() => {});
    });
    $$('[data-from]', root).forEach((el) => {
      getPage(el.dataset.from).then((p) => {
        $$(el.dataset.pick, p.doc).forEach((node) => {
          const copy = adopt(node, p.url);
          const para = document.createElement('p');
          para.append(...copy.childNodes);
          el.appendChild(para);
        });
      }).catch(() => {});
    });
    $$('[data-meta]', root).forEach((el) => {
      getPage('index.html').then((p) => {
        const meta = $('meta[property="' + el.dataset.meta + '"]', p.doc);
        if (meta && meta.content) el.textContent = meta.content;
      }).catch(() => {});
    });
  }

  function buildCase(body, file) {
    return getPage(file).then((p) => {
      const page = document.createElement('div');
      page.className = 'page';
      ['.case-head', '.facts', '.case-body'].forEach((sel) => {
        const part = $(sel, p.doc);
        if (part) page.appendChild(adopt(part, p.url));
      });
      body.replaceChildren(page);
    });
  }

  function buildNotebook(body) {
    return getPage('index.html').then((p) => {
      const note = document.createElement('div');
      note.className = 'note';
      $$('main > *', p.doc).forEach((part) => {
        if (part.id !== 'contact') note.appendChild(adopt(part, p.url));
      });
      body.replaceChildren(note);
    });
  }

  const STAMP = '<div class="stamp" aria-hidden="true"><svg viewBox="0 0 52 64" focusable="false">' +
    '<path d="M31 14C22 17 17 26 20 35C23 44 32 49 41 46C34 45 28 40 27 32C26 25 28 18 31 14Z" fill="#f4e3b5"/>' +
    '<g fill="#f4e3b5"><use href="#spark" transform="translate(13 16) scale(.5)"/><use href="#spark" transform="translate(40 24) scale(.32)"/></g>' +
    '<path d="M0 64V54C10 48 18 52 27 54C36 56 44 50 52 52V64Z" fill="#0f1920"/></svg></div>';

  function buildMail(body) {
    return getPage('index.html').then((p) => {
      const contact = $('#contact', p.doc);
      const card = document.createElement('div');
      card.className = 'card';

      const msg = document.createElement('div');
      msg.className = 'card-msg';
      $$('#contact > h2, #contact > p', p.doc).forEach((part) => msg.appendChild(adopt(part, p.url)));

      const to = document.createElement('div');
      to.className = 'card-to';
      to.innerHTML = STAMP;
      const list = document.createElement('ul');
      list.className = 'card-links';
      $$('a[href]', contact).forEach((a) => {
        const href = a.getAttribute('href');
        if (href.indexOf('mailto:') !== 0 && href.indexOf('linkedin.com') === -1) return;
        const li = document.createElement('li');
        li.appendChild(adopt(a, p.url));
        list.appendChild(li);
      });
      to.appendChild(list);

      card.append(msg, to);
      body.replaceChildren(card);
    });
  }

  /* ---------- approval board: draft, edit, rule ---------- */

  // Real edits from the approval board, all live on moodreads.app (Jenny picked these 11-28)
  const EDITS = [
    { draft: 'no books have both of these tagged yet.',
      mine: 'no books have both of these tagged yet. @ your favorite author.',
      rule: 'Add a friendly line spoken straight to the reader. (4 edits)' },
    { draft: 'The 20 Goodreads Choice 2026 romantasy nominees, grouped by whether you can start with them. Spice levels and series order included where we have them.',
      mine: 'The 20 Goodreads Choice 2026 romantasy nominees are here! We grouped them by whether you can start with them. Spice levels and series order included.',
      rule: 'Split long sentences into shorter ones. (3 edits)' },
    { draft: '\u2026from the MoodReads catalog, which can be incomplete. When a detail is missing, the card says so.',
      mine: '\u2026from the MoodReads catalog.',
      rule: 'Cut hedges about missing catalog data. (3 edits)' },
  ];

  function runBoard(win) {
    const board = $('.board', win);
    let timers = [];
    let at = 0;
    const fill = () => {
      const e = EDITS[at % EDITS.length];
      $('.draft-line', win).textContent = e.draft;
      $('.edit-line', win).textContent = e.mine;
      $('.rule-line', win).textContent = e.rule;
    };
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    const play = () => {
      stop();
      fill();
      if (calm.matches) { board.dataset.step = '3'; return; }
      board.dataset.step = '0';
      [[1100, '1'], [2300, '2'], [3900, '3']].forEach((step) => {
        timers.push(setTimeout(() => { board.dataset.step = step[1]; }, step[0]));
      });
    };
    const replay = $('.board-replay', win);
    replay.addEventListener('click', () => { at += 1; play(); });
    play();
    return stop;
  }

  /* ---------- MARVIN: a made-up quiet shift ---------- */

  const RESTING = 'resting';
  const SHIFT = [
    { who: 'MARVIN', say: 'checking the seats' },
    { who: 'research', say: "checking this morning's new releases", on: 'research' },
    { who: 'drafting', say: 'drafting a reading guide', on: 'drafting', off: 'research' },
    { who: 'editing', say: 'editing against the voice profile', on: 'editing', off: 'drafting' },
    { who: 'review', say: "reading the draft for what's wrong", on: 'review', off: 'editing' },
    { who: 'review', say: 'sent notes back to drafting', off: 'review' },
    { who: 'drafting', say: 'fixing the notes', on: 'drafting' },
    { who: 'MARVIN', say: 'a decision for Jenny - sent to her phone', off: 'drafting', decision: true },
    { who: 'MARVIN', say: 'quiet. waiting for Jenny' }
  ];

  function runMarvin(win) {
    const log = $('.term-log', win);
    const decision = $('.term-decision', win);
    const seat = (name) => $('[data-seat="' + name + '"]', win);
    let timer = null;
    let i = 0;

    const rest = () => {
      $$('.seats li', win).forEach((li) => {
        li.classList.remove('is-on');
        $('.seat-status', li).textContent = RESTING;
      });
    };

    const tick = (step) => {
      if (step.off) {
        seat(step.off).classList.remove('is-on');
        $('.seat-status', seat(step.off)).textContent = RESTING;
      }
      if (step.on) {
        seat(step.on).classList.add('is-on');
        $('.seat-status', seat(step.on)).textContent = step.say;
      }
      if (step.decision) decision.hidden = false;
      const line = document.createElement('p');
      const who = document.createElement('span');
      who.className = 'who';
      who.textContent = step.who;
      line.append(who, '  ' + step.say);
      log.appendChild(line);
      while (log.children.length > 5) log.firstChild.remove();
    };

    const next = () => {
      if (i === SHIFT.length) {
        i = 0;
        log.replaceChildren();
        rest();
      }
      tick(SHIFT[i++]);
      timer = setTimeout(next, i === SHIFT.length ? 6000 : 1500);
    };

    rest();
    if (calm.matches) SHIFT.forEach(tick);
    else next();
    return () => clearTimeout(timer);
  }

  /* ---------- windows ---------- */

  function topWindow() {
    let best = null;
    open.forEach((w) => {
      if (w.el.classList.contains('is-min')) return;
      if (!best || +w.el.style.zIndex > +best.el.style.zIndex) best = w;
    });
    return best;
  }

  // On a phone the top sheet is the only thing you can reach
  function syncReach() {
    const top = topWindow();
    const sheet = phone.matches && !!top;
    $$('.menubar, .icons, .cat, .lamp-btn, .candle, .dock').forEach((el) => { el.inert = sheet; });
    open.forEach((w) => {
      w.el.classList.toggle('is-top', w === top);
      w.el.inert = sheet && w !== top;
      $('.win-bar', w.el).tabIndex = phone.matches ? -1 : 0;
      const body = $('.win-body', w.el);
      if (body.scrollHeight > body.clientHeight + 1) body.tabIndex = 0;
      else body.removeAttribute('tabindex');
    });
  }

  function raise(w) {
    w.el.style.zIndex = ++z;
    syncReach();
  }

  function clamp(el) {
    if (phone.matches || el.classList.contains('is-zoomed')) return;
    const maxLeft = window.innerWidth - 90;
    const minLeft = 90 - el.offsetWidth;
    const maxTop = window.innerHeight - 46;
    el.style.left = Math.round(Math.min(maxLeft, Math.max(minLeft, parseFloat(el.style.left) || 0))) + 'px';
    el.style.top = Math.round(Math.min(maxTop, Math.max(MENUBAR + 4, parseFloat(el.style.top) || 0))) + 'px';
  }

  function place(el, app) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(app.w, vw - 24);
    const h = Math.min(app.h || vh - MENUBAR - 130, vh - MENUBAR - 104); // clear the dock
    let left = Math.max(12, (vw - w) * app.x);
    let top = MENUBAR + 12 + Math.max(0, vh - MENUBAR - 110 - h) * app.y;
    // don't land exactly on a window that's already there
    open.forEach((other) => {
      if (Math.abs(parseFloat(other.el.style.left) - left) < 12 && Math.abs(parseFloat(other.el.style.top) - top) < 12) {
        left += 28;
        top += 28;
      }
    });
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function markDock(id, on) {
    const btn = $('[data-dock="' + id + '"]');
    if (btn) btn.classList.toggle('is-open', on);
  }

  // a dock icon hops once when it's pressed
  function hop(btn) {
    if (calm.matches) return;
    btn.classList.remove('is-hopping');
    void btn.offsetWidth;
    btn.classList.add('is-hopping');
    btn.addEventListener('animationend', () => btn.classList.remove('is-hopping'), { once: true });
  }

  function openApp(id, opener) {
    const app = apps[id];
    if (!app) return;

    const had = open.get(id);
    if (had) {
      had.el.classList.remove('is-min');
      raise(had);
      had.el.focus();
      return;
    }

    const el = $('#t-frame').content.firstElementChild.cloneNode(true);
    const title = $('.win-title', el);
    const body = $('.win-body', el);
    const bar = $('.win-bar', el);
    el.dataset.app = id;
    title.id = 'win-title-' + id;
    title.textContent = app.title;
    el.setAttribute('aria-labelledby', title.id);
    bar.setAttribute('aria-label', 'Move the ' + app.title + ' window with the arrow keys');

    const w = { el, opener: opener || null, stop: null };
    place(el, app);
    layer.appendChild(el);
    open.set(id, w);

    const done = () => { if (open.get(id) === w) syncReach(); };
    if (app.page && CASES[app.page] === id) buildCase(body, app.page).then(done, () => fallback(body, app.page));
    else if (id === 'notebook') buildNotebook(body).then(done, () => fallback(body, app.page));
    else if (id === 'mail') buildMail(body).then(done, () => fallback(body, app.page));
    else if (window.DeskGames && window.DeskGames[id]) w.stop = window.DeskGames[id](body, el, play);
    else {
      body.appendChild(fromTemplate(id));
      hydrate(body);
      if (id === 'phone') w.stop = runBoard(el);
      if (id === 'marvin') w.stop = runMarvin(el);
    }

    markDock(id, true);
    play.paper();
    if (!calm.matches) {
      el.classList.add('is-opening');
      el.addEventListener('animationend', () => el.classList.remove('is-opening'), { once: true });
    }
    raise(w);
    el.focus();
  }

  function closeApp(id) {
    const w = open.get(id);
    if (!w) return;
    if (w.stop) w.stop();
    w.el.remove();
    open.delete(id);
    markDock(id, false);
    syncReach();

    // hand focus back to whatever opened it, if that is still on screen
    const back = w.opener;
    const top = topWindow();
    if (back && back.isConnected && back.offsetParent !== null && !back.closest('[inert]')) back.focus();
    else if (top) top.el.focus();
    else {
      const icon = $('.icons [data-open="' + id + '"]') || $('.icons [data-open="tbr"]');
      icon.focus();
    }
  }

  function minimize(id) {
    const w = open.get(id);
    w.el.classList.add('is-min');
    syncReach();
    const dock = $('[data-dock="' + id + '"]');
    const top = topWindow();
    if (dock) dock.focus();
    else if (top) top.el.focus();
  }

  /* ---------- clicks, drags and keys ---------- */

  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) {
      e.preventDefault();
      if (opener.dataset.dock) hop(opener);
      openApp(opener.dataset.open, opener);
      return;
    }
    const light = e.target.closest('.light');
    if (!light) return;
    const el = light.closest('.win');
    const id = el.dataset.app;
    if (light.classList.contains('l-close')) closeApp(id);
    else if (light.classList.contains('l-min')) minimize(id);
    else {
      el.classList.toggle('is-zoomed');
      clamp(el);
      syncReach();
    }
  });

  layer.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.win');
    if (!el) return;
    const w = open.get(el.dataset.app);
    if (w && !el.classList.contains('is-top')) raise(w);

    const bar = e.target.closest('.win-bar');
    if (!bar || e.target.closest('.light') || e.button !== 0) return;
    if (phone.matches || el.classList.contains('is-zoomed')) return;

    const startX = e.clientX - el.offsetLeft;
    const startY = e.clientY - el.offsetTop;
    const move = (ev) => {
      el.style.left = (ev.clientX - startX) + 'px';
      el.style.top = (ev.clientY - startY) + 'px';
      clamp(el);
    };
    const drop = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', drop);
      bar.removeEventListener('pointercancel', drop);
    };
    bar.setPointerCapture(e.pointerId);
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
  });

  layer.addEventListener('dblclick', (e) => {
    const bar = e.target.closest('.win-bar');
    if (!bar || e.target.closest('.light') || phone.matches) return;
    bar.closest('.win').classList.toggle('is-zoomed');
    syncReach();
  });

  layer.addEventListener('focusin', (e) => {
    const el = e.target.closest('.win');
    const w = el && open.get(el.dataset.app);
    if (w && !el.classList.contains('is-top')) raise(w);
  });

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const top = topWindow();
      if (top) {
        e.preventDefault();
        closeApp(top.el.dataset.app);
      }
      return;
    }
    const dir = ARROWS[e.key];
    if (!dir || !e.target.classList || !e.target.classList.contains('win-bar')) return;
    const el = e.target.closest('.win');
    if (phone.matches || el.classList.contains('is-zoomed')) return;
    e.preventDefault();
    const step = e.shiftKey ? 96 : 24;
    el.style.left = (el.offsetLeft + dir[0] * step) + 'px';
    el.style.top = (el.offsetTop + dir[1] * step) + 'px';
    clamp(el);
  });

  window.addEventListener('resize', () => {
    open.forEach((w) => clamp(w.el));
    syncReach();
    tickClock();
    fitPen();
    measureRoom();
  });

  /* ---------- clock ---------- */

  const clock = $('#clock');

  function tickClock() {
    const now = new Date();
    const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const day = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
    clock.textContent = phone.matches ? time : day + '  ' + time;
    clock.dateTime = now.toISOString();
  }

  tickClock();
  setInterval(tickClock, 15000);

  /* ---------- one pen weight ---------- */

  // Each drawing is sized by the viewport, so tell it how many of its own units make one
  // screen pixel. The stylesheet multiplies its line widths by that.
  function fitPen() {
    $$('.scene > svg[viewBox], .nook-front, .pocket-window, .cat svg, .lamp-btn svg, .candle svg').forEach((svg) => {
      const wide = svg.getBoundingClientRect().width;
      if (wide) svg.style.setProperty('--u', (svg.viewBox.baseVal.width / wide).toFixed(3));
    });
  }

  fitPen();

  /* ---------- the cat (easter egg one) ---------- */

  const cat = $('#cat');
  let nap = null;

  cat.addEventListener('click', () => {
    clearTimeout(nap);
    const awake = !cat.classList.contains('is-awake');
    cat.classList.toggle('is-awake', awake);
    cat.setAttribute('aria-pressed', String(awake));
    if (awake) {
      play.purr();
      nap = setTimeout(() => {
        cat.classList.remove('is-awake');
        cat.setAttribute('aria-pressed', 'false');
      }, 5000);
    }
  });

  /* ---------- the lamp and the candle (easter egg two) ---------- */

  const room = document.body;
  const lamp = $('#lamp');
  const lampArt = $('.scene .lamp');
  const candle = $('#candle');

  function setRoom() {
    room.classList.toggle('lights-off', !lampOn);
    room.classList.toggle('candle-out', !candleLit);
    lamp.setAttribute('aria-pressed', String(lampOn));
    candle.setAttribute('aria-pressed', String(candleLit));
  }

  // play a one-shot animation class from the start, even if it's mid-run
  function replay(el, name) {
    el.classList.remove(name);
    if (calm.matches) return;
    void el.getBoundingClientRect();
    el.classList.add(name);
  }

  lamp.addEventListener('click', () => {
    lampOn = !lampOn;
    play.chain(lampOn);
    if (lampOn) {
      if (!candleLit) play.strike(0.22);
      candleLit = true;
      candle.classList.remove('is-puffing');
    }
    replay(lampArt, 'is-tugged');
    setRoom();
    keep();
  });

  candle.addEventListener('click', () => {
    candleLit = !candleLit;
    if (candleLit) {
      play.strike();
      candle.classList.remove('is-puffing');
    } else {
      play.breath();
      replay(candle, 'is-puffing');
    }
    setRoom();
    keep();
  });

  /* ---------- the sky by the visitor's clock ---------- */

  const TIMES = ['night', 'dawn', 'day', 'dusk'];
  // ?time=day and so on, for looking at one sky
  const fixedTime = new URLSearchParams(location.search).get('time');
  let sky = 'night';
  let skyTimer = null;

  function timeNow() {
    if (TIMES.indexOf(fixedTime) !== -1) return fixedTime;
    const h = new Date().getHours();
    if (h < 5 || h >= 21) return 'night';
    if (h < 10) return 'dawn';
    if (h < 17) return 'day';
    return 'dusk';
  }

  // The same four skies show above the dark when the lamp is off
  $('.nook-night .skies').append(...$$('.scene .skies > .sky').map((g) => g.cloneNode(true)));

  // Bring the new sky to the front and fade it in over the old one, then let the old one go
  function setSky(name, now) {
    if (name === sky) return;
    sky = name;
    room.dataset.time = name;
    clearTimeout(skyTimer);
    const settle = () => $$('.sky.is-on').forEach((g) => { if (g.dataset.sky !== sky) g.classList.remove('is-on'); });
    $$('.skies').forEach((set) => {
      const next = $('[data-sky="' + name + '"]', set);
      set.appendChild(next);
      void next.getBoundingClientRect();
      next.classList.add('is-on');
    });
    if (now || calm.matches) settle();
    else skyTimer = setTimeout(settle, 3400);
  }

  // Come back to the room as it was left, with no fade and no smoke
  room.classList.add('restoring');
  setSky(timeNow(), true);
  setRoom();
  requestAnimationFrame(() => requestAnimationFrame(() => room.classList.remove('restoring')));
  setInterval(() => {
    setSky(timeNow());
    if (calm.matches) stillFae();
  }, 20000);

  /* ---------- faelights ---------- */

  // Where each one lives, as a share of the room (or of the window, for the two outside),
  // and how far it wanders. One slow loop moves them all with transforms only.
  const ROOM = [
    { x: 0.50, y: 0.66, r: 70, curious: true },
    { x: 0.36, y: 0.15, r: 54 },
    { x: 0.67, y: 0.60, r: 60 },
    { x: 0.90, y: 0.47, r: 44 },
    { x: 0.30, y: 0.79, r: 46 }
  ];
  const POCKET = [
    { x: 0.50, y: 0.62, r: 44 },
    { x: 0.20, y: 0.37, r: 30 },
    { x: 0.80, y: 0.60, r: 30 },
    { x: 0.15, y: 0.71, r: 26 }
  ];
  // the two outside keep to the dark hours: both at night, one at dusk, one faint at dawn
  const OUTSIDE = [
    { x: 0.30, y: 0.50, r: 0.075, when: { night: 1, dusk: 0.85, dawn: 0.45 } },
    { x: 0.70, y: 0.49, r: 0.07, when: { night: 1 } }
  ];

  const faeRoom = $('.fae');
  const faeOut = $('.fae-out');
  const pointer = { x: 0, y: 0, at: -1e9 };
  let motes = [];
  let box = { w: 0, h: 0, ow: 0, oh: 0 };
  let faeFrame = 0;
  let faeLast = 0;
  let gain = 1;
  let visit = { on: false, next: 14, until: 0, k: 0, x: 0, y: 0 };

  function measureRoom() {
    box = { w: faeRoom.clientWidth, h: faeRoom.clientHeight, ow: faeOut.clientWidth, oh: faeOut.clientHeight };
    if (calm.matches) stillFae();
  }

  function makeMote(spec, parent, outside, i) {
    const el = document.createElement('i');
    el.className = 'mote';
    parent.appendChild(el);
    const seed = (n) => (Math.sin((i + 1) * 12.9898 * n + (outside ? 4.1 : 0)) * 43758.5453) % 1;
    const rnd = (n) => Math.abs(seed(n));
    return {
      el, spec, outside,
      k: outside ? spec.when[sky] || 0 : 1,
      size: 0.72 + rnd(1) * 0.5,
      // two slow sways and a small bob on each axis
      fx: 0.035 + rnd(2) * 0.03, fy: 0.03 + rnd(3) * 0.03,
      bx: 0.19 + rnd(4) * 0.12, by: 0.23 + rnd(5) * 0.12,
      px: rnd(6) * 6.28, py: rnd(7) * 6.28,
      // a long fade and a quick shimmer
      ff: 0.07 + rnd(8) * 0.06, pf: rnd(9) * 6.28,
      ft: 1.9 + rnd(10) * 1.6, pt: rnd(11) * 6.28
    };
  }

  function buildFae() {
    faeRoom.replaceChildren();
    faeOut.replaceChildren();
    const specs = phone.matches ? POCKET : ROOM;
    motes = specs.map((s, i) => makeMote(s, faeRoom, false, i));
    if (!phone.matches) motes = motes.concat(OUTSIDE.map((s, i) => makeMote(s, faeOut, true, i)));
    measureRoom();
  }

  function moteAt(m, t) {
    const w = m.outside ? box.ow : box.w;
    const h = m.outside ? box.oh : box.h;
    const r = m.outside ? m.spec.r * w : m.spec.r;
    return {
      x: m.spec.x * w + r * Math.sin(t * m.fx * 6.28 + m.px) + r * 0.3 * Math.sin(t * m.bx * 6.28 + m.py),
      y: m.spec.y * h + r * 0.7 * Math.sin(t * m.fy * 6.28 + m.py) + r * 0.22 * Math.sin(t * m.by * 6.28 + m.px)
    };
  }

  function drawFae(now) {
    faeFrame = requestAnimationFrame(drawFae);
    if (now - faeLast < 30) return;       // about 30 frames a second is plenty
    faeLast = now;
    const t = now / 1000;
    // brighter and a little bigger with the lights out
    gain += ((lampOn ? 1 : 1.45) - gain) * 0.05;

    // now and then the curious one goes to look at the cursor
    if (!visit.on && t > visit.next && t - pointer.at < 5 && !phone.matches) {
      visit.on = true;
      visit.until = t + 6;
      visit.x = pointer.x;
      visit.y = pointer.y;
    }
    if (visit.on && t > visit.until) {
      visit.on = false;
      visit.next = t + 22 + (t % 17);
    }
    visit.k += ((visit.on ? 1 : 0) - visit.k) * 0.022;
    visit.x += (pointer.x - 38 - visit.x) * 0.045;
    visit.y += (pointer.y - 34 - visit.y) * 0.045;

    motes.forEach((m) => {
      const p = moteAt(m, t);
      if (m.spec.curious && visit.k > 0.002) {
        p.x += (visit.x - p.x) * visit.k * 0.92;
        p.y += (visit.y - p.y) * visit.k * 0.92;
      }
      const fade = 0.5 + 0.5 * Math.sin(t * m.ff * 6.28 + m.pf);
      const shimmer = 0.86 + 0.14 * Math.sin(t * m.ft + m.pt);
      if (m.outside) m.k += ((m.spec.when[sky] || 0) - m.k) * 0.02;
      const glow = Math.min(1, (0.1 + 0.82 * fade * fade) * shimmer * (lampOn ? 0.86 : 1.15)) * m.k;
      m.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) scale(' + (m.size * gain).toFixed(3) + ')';
      m.el.style.opacity = glow.toFixed(3);
    });
  }

  // reduced motion: they hang still and dim
  function stillFae() {
    motes.forEach((m) => {
      const p = moteAt(m, 40);
      m.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) scale(' + m.size.toFixed(3) + ')';
      m.el.style.opacity = (0.38 * (m.outside ? m.spec.when[sky] || 0 : 1)).toFixed(2);
    });
  }

  function runFae() {
    cancelAnimationFrame(faeFrame);
    faeFrame = 0;
    if (calm.matches) stillFae();
    else if (!document.hidden) faeFrame = requestAnimationFrame(drawFae);
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.at = performance.now() / 1000;
  }, { passive: true });
  document.addEventListener('visibilitychange', runFae);
  calm.addEventListener('change', runFae);
  phone.addEventListener('change', () => { buildFae(); fitPen(); runFae(); });

  buildFae();
  runFae();

  /* ---------- lamp on ---------- */

  setTimeout(() => document.body.classList.remove('boot'), calm.matches ? 0 : 350);

  const warm = () => Object.keys(CASES).forEach((f) => getPage(f).catch(() => {}));
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm);
  else setTimeout(warm, 600);
})();
