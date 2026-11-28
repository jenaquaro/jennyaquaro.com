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
  const apps = {
    tbr:       { title: 'To-be-read stack',          w: 600, h: 440, x: 0.2,  y: 0.3 },
    moodreads: { title: 'MoodReads',          w: 740, h: 0,   x: 0.4,  y: 0,    page: 'moodreads.html' },
    autoshop:  { title: 'Autoshop Solutions', w: 740, h: 0,   x: 0.48, y: 0,    page: 'autoshop.html' },
    phone:     { title: 'Approval board',     w: 700, h: 566, x: 0.96, y: 0.3 },
    marvin:    { title: 'MARVIN',             w: 590, h: 500, x: 0.17, y: 0.55 },
    notebook:  { title: 'Notebook',           w: 620, h: 640, x: 0.9,  y: 0.25, page: 'index.html' },
    mail:      { title: 'Mail',               w: 560, h: 330, x: 0.93, y: 0.5,  page: 'index.html' },
    resume:    { title: 'Resume',             w: 430, h: 370, x: 0.7,  y: 0.35 }
  };

  const open = new Map();   // id -> { el, opener, stop }
  let z = 10;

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
    const links = copy.matches && copy.matches('a[href]') ? [copy].concat($$('a[href]', copy)) : $$('a[href]', copy);
    links.forEach((a) => {
      const href = a.getAttribute('href');
      if (href.charAt(0) === '#') return;
      const to = new URL(href, base);
      a.setAttribute('href', to.href);
      const file = to.pathname.split('/').pop();
      if (to.origin === location.origin && !to.hash && (file === 'moodreads.html' || file === 'autoshop.html')) {
        a.dataset.open = file.replace('.html', '');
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

  function runBoard(win) {
    const board = $('.board', win);
    let timers = [];
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    const play = () => {
      stop();
      if (calm.matches) { board.dataset.step = '3'; return; }
      board.dataset.step = '0';
      [[1100, '1'], [2300, '2'], [3900, '3']].forEach((step) => {
        timers.push(setTimeout(() => { board.dataset.step = step[1]; }, step[0]));
      });
    };
    const replay = $('.board-replay', win);
    replay.hidden = calm.matches;
    replay.addEventListener('click', play);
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
      timer = setTimeout(next, i === SHIFT.length ? 9000 : 2600);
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
    $$('.menubar, .icons, .cat, .dock').forEach((el) => { el.inert = sheet; });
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
    const h = Math.min(app.h || vh - MENUBAR - 130, vh - MENUBAR - 24);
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
    if (id === 'moodreads' || id === 'autoshop') buildCase(body, app.page).then(done, () => fallback(body, app.page));
    else if (id === 'notebook') buildNotebook(body).then(done, () => fallback(body, app.page));
    else if (id === 'mail') buildMail(body).then(done, () => fallback(body, app.page));
    else {
      body.appendChild(fromTemplate(id));
      hydrate(body);
      if (id === 'phone') w.stop = runBoard(el);
      if (id === 'marvin') w.stop = runMarvin(el);
    }

    markDock(id, true);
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

  /* ---------- the cat (the one easter egg) ---------- */

  const cat = $('#cat');
  let nap = null;

  cat.addEventListener('click', () => {
    clearTimeout(nap);
    const awake = !cat.classList.contains('is-awake');
    cat.classList.toggle('is-awake', awake);
    cat.setAttribute('aria-pressed', String(awake));
    if (awake) {
      nap = setTimeout(() => {
        cat.classList.remove('is-awake');
        cat.setAttribute('aria-pressed', 'false');
      }, 5000);
    }
  });

  /* ---------- lamp on ---------- */

  setTimeout(() => document.body.classList.remove('boot'), calm.matches ? 0 : 350);

  // keep the line under the name the same as the plain home page's headline
  getPage('index.html').then((p) => {
    const h1 = $('.intro h1', p.doc);
    if (h1) $('#hello-line').textContent = h1.textContent;
  }).catch(() => {});

  const warm = () => ['moodreads.html', 'autoshop.html'].forEach((f) => getPage(f).catch(() => {}));
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm);
  else setTimeout(warm, 600);
})();
