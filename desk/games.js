/* Jenny Aquaro - the desk's game box. Three small games, no libraries.
   desk.js calls DeskGames[id](body, win, sound) when a game window opens.
   Each game returns a stop() that desk.js calls when the window closes. */
(function () {
  'use strict';

  const h = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (n) => Math.floor(Math.random() * n);

  // best scores live in this browser only, and nothing breaks if storage is blocked
  const BEST = 'desk-games';
  function best(key, val, lower) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(BEST)) || {}; } catch (e) { /* fine */ }
    if (val == null) return all[key];
    const old = all[key];
    if (old == null || (lower ? val < old : val > old)) {
      all[key] = val;
      try { localStorage.setItem(BEST, JSON.stringify(all)); } catch (e) { /* fine */ }
      return true;
    }
    return false;
  }

  /* ---------- the game box ---------- */

  function games(body) {
    const box = h('div', 'gbox');
    box.appendChild(h('p', 'gbox-note', 'Nobody needs these. They\'re here anyway.'));
    const list = h('ul', 'gbox-list');
    [
      ['mines', 'Spoiler sweeper', 'Clear the shelf without hitting a spoiler.', 'i-g-mines'],
      ['cards', 'Solitaire', 'Klondike, draw one. Tap a card and it goes where it can.', 'i-g-cards'],
      ['moths', 'Night moths', 'The moths want the lamp. Keep them off it.', 'i-g-moths']
    ].forEach(([id, name, line, icon]) => {
      const li = h('li');
      const b = h('button', 'gbox-game');
      b.type = 'button';
      b.dataset.open = id;
      b.innerHTML = '<svg class="ic" aria-hidden="true" focusable="false"><use href="#' + icon + '"/></svg>';
      const txt = h('span');
      txt.appendChild(h('b', null, name));
      txt.appendChild(h('small', null, line));
      const top = best(id === 'mines' ? 'mines' : id === 'cards' ? 'cards' : 'moths');
      if (top != null) txt.appendChild(h('em', null, id === 'moths' ? 'Best: ' + top : 'Best: ' + top + 's'));
      b.appendChild(txt);
      li.appendChild(b);
      list.appendChild(li);
    });
    box.appendChild(list);
    body.appendChild(box);
    return null;
  }

  /* ---------- Spoiler sweeper ---------- */

  function mines(body) {
    const COLS = 9, ROWS = 9, COUNT = 10;
    const wrap = h('div', 'mines');
    const top = h('div', 'mines-top');
    const left = h('span', 'mines-count');
    const face = h('button', 'mines-face');
    face.type = 'button';
    face.setAttribute('aria-label', 'New game');
    const clock = h('span', 'mines-clock');
    top.append(left, face, clock);
    const grid = h('div', 'mines-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', 'Shelf of covered books');
    grid.style.setProperty('--cols', COLS);
    const foot = h('div', 'mines-foot');
    const flagBtn = h('button', 'mines-flag');
    flagBtn.type = 'button';
    flagBtn.setAttribute('aria-pressed', 'false');
    flagBtn.textContent = 'Bookmark mode';
    const tip = h('span', 'mines-tip', 'Right-click or long-press to bookmark a spoiler.');
    foot.append(flagBtn, tip);
    wrap.append(top, grid, foot);
    body.appendChild(wrap);

    let cells, started, over, opened, timer, t0, flagging = false;

    function reset() {
      clearInterval(timer);
      cells = [];
      started = false;
      over = false;
      opened = 0;
      grid.innerHTML = '';
      face.textContent = '🙂';
      clock.textContent = '0s';
      for (let i = 0; i < COLS * ROWS; i++) {
        const b = h('button', 'mc');
        b.type = 'button';
        b.dataset.i = i;
        b.setAttribute('aria-label', 'Covered');
        grid.appendChild(b);
        cells.push({ el: b, mine: false, n: 0, open: false, flag: false });
      }
      count();
    }

    function around(i) {
      const x = i % COLS, y = Math.floor(i / COLS), out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) out.push(ny * COLS + nx);
      }
      return out;
    }

    // the first book you open is never a spoiler, and neither are its neighbours
    function lay(safe) {
      const keep = new Set([safe].concat(around(safe)));
      let put = 0;
      while (put < COUNT) {
        const i = rand(COLS * ROWS);
        if (cells[i].mine || keep.has(i)) continue;
        cells[i].mine = true;
        put++;
      }
      cells.forEach((c, i) => { c.n = around(i).filter((j) => cells[j].mine).length; });
      started = true;
      t0 = Date.now();
      timer = setInterval(() => { clock.textContent = Math.floor((Date.now() - t0) / 1000) + 's'; }, 250);
    }

    function count() {
      left.textContent = '🔖 ' + (COUNT - cells.filter((c) => c.flag).length);
    }

    function reveal(i) {
      const c = cells[i];
      if (c.open || c.flag) return;
      c.open = true;
      opened++;
      c.el.classList.add('is-open');
      if (c.n) {
        c.el.textContent = c.n;
        c.el.dataset.n = c.n;
        c.el.setAttribute('aria-label', c.n + ' spoilers nearby');
      } else {
        c.el.setAttribute('aria-label', 'Clear');
        around(i).forEach(reveal);
      }
    }

    function lose(i) {
      over = true;
      clearInterval(timer);
      face.textContent = '😱';
      cells.forEach((c, j) => {
        if (c.mine) {
          c.el.classList.add('is-open', 'is-spoiler');
          c.el.textContent = '!';
          c.el.setAttribute('aria-label', 'Spoiler');
        } else if (c.flag) c.el.classList.add('is-wrong');
      });
      cells[i].el.classList.add('is-boom');
      tip.textContent = 'Spoiled. Tap the face to try again.';
    }

    function win() {
      over = true;
      clearInterval(timer);
      const s = Math.max(1, Math.round((Date.now() - t0) / 1000));
      face.textContent = '😎';
      cells.forEach((c) => { if (c.mine && !c.flag) { c.flag = true; c.el.classList.add('is-flag'); } });
      count();
      tip.textContent = best('mines', s, true) ? 'No spoilers, ' + s + 's. A new best.' : 'No spoilers, ' + s + 's. Go read.';
    }

    function press(i, flag) {
      if (over) return;
      const c = cells[i];
      if (flag) {
        if (c.open) return;
        c.flag = !c.flag;
        c.el.classList.toggle('is-flag', c.flag);
        c.el.setAttribute('aria-label', c.flag ? 'Bookmarked' : 'Covered');
        count();
        return;
      }
      if (c.flag) return;
      if (!started) lay(i);
      if (c.open && c.n) {
        // tapping a number with all its spoilers bookmarked opens the rest around it
        const near = around(i);
        if (near.filter((j) => cells[j].flag).length === c.n) {
          for (const j of near) {
            if (cells[j].flag || cells[j].open) continue;
            if (cells[j].mine) return lose(j);
            reveal(j);
          }
        }
      } else {
        if (c.mine) return lose(i);
        reveal(i);
      }
      if (opened === COLS * ROWS - COUNT) win();
    }

    let held = null;
    grid.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.mc');
      if (!b || e.button === 2) return;
      held = { i: +b.dataset.i, done: false, t: setTimeout(() => { held.done = true; press(held.i, true); if (navigator.vibrate) navigator.vibrate(12); }, 420) };
      if (!over) face.textContent = '😮';
    });
    const unhold = () => { if (held) clearTimeout(held.t); if (!over) face.textContent = '🙂'; };
    grid.addEventListener('pointerup', unhold);
    grid.addEventListener('pointerleave', unhold);
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('.mc');
      if (!b) return;
      if (held && held.done && held.i === +b.dataset.i) { held = null; return; }
      held = null;
      press(+b.dataset.i, flagging);
    });
    grid.addEventListener('contextmenu', (e) => {
      const b = e.target.closest('.mc');
      if (!b) return;
      e.preventDefault();
      press(+b.dataset.i, true);
    });
    // arrow keys move between books, space bookmarks
    grid.addEventListener('keydown', (e) => {
      const b = e.target.closest('.mc');
      if (!b) return;
      const i = +b.dataset.i;
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (move != null) {
        e.preventDefault();
        const j = i + move;
        if (j >= 0 && j < cells.length) cells[j].el.focus();
      } else if (e.key === ' ' || e.key === 'f') {
        e.preventDefault();
        press(i, true);
      }
    });
    face.addEventListener('click', reset);
    flagBtn.addEventListener('click', () => {
      flagging = !flagging;
      flagBtn.setAttribute('aria-pressed', String(flagging));
    });

    reset();
    return () => clearInterval(timer);
  }

  /* ---------- Solitaire ---------- */

  function cards(body, win, sound) {
    const SUITS = [['♥', 'r'], ['♦', 'r'], ['♣', 'k'], ['♠', 'k']];
    const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

    const wrap = h('div', 'sol');
    const bar = h('div', 'sol-bar');
    const again = h('button', 'sol-btn', 'New deal');
    again.type = 'button';
    const undo = h('button', 'sol-btn', 'Undo');
    undo.type = 'button';
    const info = h('span', 'sol-info');
    bar.append(again, undo, info);
    const table = h('div', 'sol-table');
    wrap.append(bar, table);
    body.appendChild(wrap);

    let st, hist, sel, t0, moves, timer, done;

    // card size follows the window: seven columns and their gaps across the table
    function fit() {
      const cw = Math.max(36, Math.min(84, Math.floor((table.clientWidth - 48) / 7)));
      const ch = Math.round(cw * 1.4);
      table.style.setProperty('--cw', cw + 'px');
      table.style.setProperty('--ch', ch + 'px');
      table.style.setProperty('--fan', Math.round(ch * 0.27) + 'px');
      table.style.setProperty('--fan-down', Math.round(ch * 0.12) + 'px');
    }
    const ro = new ResizeObserver(fit);
    ro.observe(table);

    function deal() {
      const deck = [];
      SUITS.forEach((s, si) => { for (let r = 1; r <= 13; r++) deck.push({ s: si, r, up: false }); });
      for (let i = deck.length - 1; i > 0; i--) { const j = rand(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      const tab = [];
      for (let c = 0; c < 7; c++) {
        tab.push(deck.splice(0, c + 1));
        tab[c][c].up = true;
      }
      st = { stock: deck, waste: [], found: [[], [], [], []], tab };
      hist = [];
      sel = null;
      moves = 0;
      done = false;
      t0 = Date.now();
      clearInterval(timer);
      timer = setInterval(tick, 1000);
      draw();
      if (sound) sound.paper();
    }

    function tick() {
      if (done) return;
      info.textContent = moves + ' moves · ' + Math.floor((Date.now() - t0) / 1000) + 's';
    }

    const red = (c) => SUITS[c.s][1] === 'r';
    const save = () => hist.push(JSON.stringify(st));

    function canFound(c, f) {
      const pile = st.found[f];
      if (!pile.length) return c.r === 1 && c.s === f;
      const top = pile[pile.length - 1];
      return top.s === c.s && c.r === top.r + 1;
    }
    function canTab(c, t) {
      const pile = st.tab[t];
      if (!pile.length) return c.r === 13;
      const top = pile[pile.length - 1];
      return top.up && red(top) !== red(c) && c.r === top.r - 1;
    }

    // where a picked-up run came from: { from: 'waste'|'tab'|'found', pile, index }
    function take(src) {
      if (src.from === 'waste') return [st.waste[st.waste.length - 1]];
      if (src.from === 'found') return [st.found[src.pile][st.found[src.pile].length - 1]];
      return st.tab[src.pile].slice(src.index);
    }
    function lift(src) {
      if (src.from === 'waste') st.waste.pop();
      else if (src.from === 'found') st.found[src.pile].pop();
      else {
        st.tab[src.pile].splice(src.index);
        const p = st.tab[src.pile];
        if (p.length && !p[p.length - 1].up) p[p.length - 1].up = true;
      }
    }
    function moveTo(src, dest) {
      const run = take(src);
      if (!run.length || !run[0]) return false;
      if (dest.to === 'found') {
        if (run.length !== 1 || !canFound(run[0], dest.pile)) return false;
        save(); lift(src); st.found[dest.pile].push(run[0]);
      } else {
        if (src.from === 'tab' && src.pile === dest.pile) return false;
        if (!canTab(run[0], dest.pile)) return false;
        save(); lift(src); st.tab[dest.pile].push(...run);
      }
      moves++;
      return true;
    }

    // tap a card: foundation first if it's a single card, then the best tableau spot
    function auto(src) {
      const run = take(src);
      if (!run[0]) return false;
      if (run.length === 1 && src.from !== 'found') {
        for (let f = 0; f < 4; f++) if (canFound(run[0], f)) return moveTo(src, { to: 'found', pile: f });
      }
      // prefer a pile with cards over an empty one, so kings don't hop around
      const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (st.tab[a].length ? 0 : 1) - (st.tab[b].length ? 0 : 1));
      for (const t of order) {
        if (src.from === 'tab' && t === src.pile) continue;
        if (src.from === 'tab' && src.index === 0 && !st.tab[t].length && run[0].r === 13) continue;
        if (canTab(run[0], t)) return moveTo(src, { to: 'tab', pile: t });
      }
      return false;
    }

    function flip() {
      save();
      if (st.stock.length) {
        const c = st.stock.pop();
        c.up = true;
        st.waste.push(c);
      } else {
        st.stock = st.waste.reverse().map((c) => ({ ...c, up: false }));
        st.waste = [];
      }
      moves++;
    }

    function card(c, src) {
      const el = h('button', 'pc' + (c.up ? (red(c) ? ' is-red' : '') : ' is-back'));
      el.type = 'button';
      if (c.up) {
        el.innerHTML = '<span class="c-tl">' + RANK[c.r] + '<i>' + SUITS[c.s][0] + '</i></span><span class="c-mid">' + SUITS[c.s][0] + '</span>';
        el.setAttribute('aria-label', RANK[c.r] + ' of ' + ['hearts', 'diamonds', 'clubs', 'spades'][c.s]);
      } else {
        el.setAttribute('aria-label', 'Face-down card');
        el.tabIndex = -1;
      }
      if (src) el._src = src;
      return el;
    }
    function slot(label, dest) {
      const el = h('button', 'pslot');
      el.type = 'button';
      el.setAttribute('aria-label', label);
      if (dest) el._dest = dest;
      return el;
    }

    function draw() {
      table.innerHTML = '';
      const row = h('div', 'sol-row');
      const stock = st.stock.length ? card(st.stock[st.stock.length - 1]) : slot('Turn the waste back over');
      stock.classList.add('sol-stock');
      stock._stock = true;
      if (st.stock.length) { stock.setAttribute('aria-label', 'Draw a card, ' + st.stock.length + ' left'); stock.tabIndex = 0; }
      else stock.innerHTML = '<span class="slot-mark">↻</span>';
      row.appendChild(stock);
      const waste = st.waste.length ? card(st.waste[st.waste.length - 1], { from: 'waste' }) : slot('Empty waste');
      row.appendChild(waste);
      row.appendChild(h('span', 'sol-gap'));
      st.found.forEach((p, f) => {
        const el = p.length ? card(p[p.length - 1], { from: 'found', pile: f }) : slot('Empty ' + ['hearts', 'diamonds', 'clubs', 'spades'][f] + ' pile');
        if (!p.length) el.innerHTML = '<span class="slot-mark' + (f < 2 ? ' is-red' : '') + '">' + SUITS[f][0] + '</span>';
        el._dest = { to: 'found', pile: f };
        row.appendChild(el);
      });
      table.appendChild(row);

      const tabs = h('div', 'sol-tabs');
      st.tab.forEach((p, t) => {
        const col = h('div', 'sol-col');
        col._dest = { to: 'tab', pile: t };
        if (!p.length) {
          const s = slot('Empty column', { to: 'tab', pile: t });
          col.appendChild(s);
        }
        p.forEach((c, i) => {
          const el = card(c, c.up ? { from: 'tab', pile: t, index: i } : null);
          el._dest = { to: 'tab', pile: t };
          el.style.setProperty('--i', i);
          el.style.setProperty('--down', p.slice(0, i).filter((x) => !x.up).length);
          col.appendChild(el);
        });
        tabs.appendChild(col);
      });
      table.appendChild(tabs);

      if (sel) {
        $$cards().forEach((el) => {
          if (el._src && same(el._src, sel)) el.classList.add('is-sel');
        });
      }
      undo.disabled = !hist.length;
      tick();
      const won = st.found.every((p) => p.length === 13);
      if (won && !done) finish();
    }
    const $$cards = () => Array.from(table.querySelectorAll('.pc'));
    const same = (a, b) => a.from === b.from && a.pile === b.pile && (a.from !== 'tab' || a.index >= b.index);

    function finish() {
      done = true;
      clearInterval(timer);
      const s = Math.round((Date.now() - t0) / 1000);
      const isBest = best('cards', s, true);
      info.textContent = (isBest ? 'New best: ' : 'Done in ') + s + 's, ' + moves + ' moves';
      if (calm.matches) return;
      // the foundation cards hop, one after another
      table.querySelectorAll('.sol-row .pc').forEach((el, i) => {
        el.style.animationDelay = (i * 0.12) + 's';
        el.classList.add('is-hop');
      });
    }

    // once everything is face up and the stock is empty, the cards put themselves away
    function tidy() {
      if (st.stock.length || st.waste.length) return;
      if (st.tab.some((p) => p.some((c) => !c.up))) return;
      let n = 0;
      const step = () => {
        for (let t = 0; t < 7; t++) {
          const p = st.tab[t];
          if (!p.length) continue;
          const c = p[p.length - 1];
          for (let f = 0; f < 4; f++) {
            if (canFound(c, f)) {
              p.pop(); st.found[f].push(c); moves++; n++;
              draw();
              if (!done) setTimeout(step, calm.matches ? 0 : 70);
              return;
            }
          }
        }
      };
      step();
    }

    table.addEventListener('click', (e) => {
      if (done) return;
      const el = e.target.closest('.pc, .pslot');
      const col = e.target.closest('.sol-col');
      if (el && el._stock) { sel = null; flip(); draw(); return; }
      const dest = (el && el._dest) || (col && col._dest);
      if (sel && dest) {
        const from = sel;
        sel = null;
        if (moveTo(from, dest)) { draw(); tidy(); return; }
      }
      if (el && el._src) {
        if (auto(el._src)) { sel = null; draw(); tidy(); return; }
        sel = el._src;
        draw();
        return;
      }
      sel = null;
      draw();
    });
    table.addEventListener('dblclick', (e) => e.preventDefault());
    again.addEventListener('click', deal);
    undo.addEventListener('click', () => {
      if (!hist.length) return;
      st = JSON.parse(hist.pop());
      sel = null;
      done = false;
      draw();
    });

    fit();
    deal();
    return () => { clearInterval(timer); ro.disconnect(); };
  }

  /* ---------- Night moths ---------- */

  function moths(body, win) {
    const wrap = h('div', 'moths');
    const cv = h('canvas', 'moths-cv');
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Night moths. Move the lamp with the arrow keys or by dragging, and press space or hold to send sparks up at the moths.');
    const hud = h('div', 'moths-hud');
    const msg = h('div', 'moths-msg');
    wrap.append(cv, hud, msg);
    body.appendChild(wrap);
    const ctx = cv.getContext('2d');

    let W = 0, H = 0, dpr = 1;
    function size() {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(240, r.width);
      H = Math.max(300, r.height);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
    }
    const ro = new ResizeObserver(size);
    ro.observe(wrap);
    size();

    const stars = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, p: Math.random() * 6 }));
    const keys = {};
    let state = 'title', lamp, sparks, bugs, glows, wave, score, lives, t = 0, last = 0, fireAt = 0, raf = 0, drag = null, hold = false, hurtAt = -9;

    function start() {
      lamp = { x: W / 2 };
      sparks = []; glows = []; wave = 0; score = 0; lives = 3;
      nextWave();
      state = 'play';
      msg.textContent = '';
      msg.hidden = true;
      cv.focus();
    }

    // moths line up in rows, sway together, and every so often one loops down at the lamp
    function nextWave() {
      wave++;
      bugs = [];
      const rows = Math.min(5, 2 + Math.ceil(wave / 2));
      const cols = Math.max(5, Math.min(8, Math.floor((W - 40) / 46)));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        bugs.push({
          hx: (c - (cols - 1) / 2) * 44, hy: 56 + r * 36,
          x: W / 2 + (c - (cols - 1) / 2) * 44, y: -40 - r * 30,
          kind: r === 0 && wave > 1 ? 2 : r < 2 ? 1 : 0,
          hp: r === 0 && wave > 1 ? 2 : 1,
          mode: 'in', dive: 0, ph: Math.random() * 6
        });
      }
    }

    function shoot() {
      if (t - fireAt < 0.24 || sparks.length > 3) return;
      fireAt = t;
      sparks.push({ x: lamp.x, y: H - 54 });
    }

    function step(dt) {
      t += dt;
      if (state !== 'play') return;
      const speed = 300;
      if (keys.ArrowLeft || keys.a) lamp.x -= speed * dt;
      if (keys.ArrowRight || keys.d) lamp.x += speed * dt;
      if (drag != null) lamp.x += (drag - lamp.x) * Math.min(1, dt * 14);
      lamp.x = Math.max(22, Math.min(W - 22, lamp.x));
      if (keys[' '] || hold) shoot();

      sparks.forEach((s) => { s.y -= 520 * dt; });
      sparks = sparks.filter((s) => s.y > -10);

      const sway = Math.sin(t * 0.9) * 26;
      const diving = bugs.filter((b) => b.mode === 'dive').length;
      if (diving < 1 + Math.floor(wave / 2) && Math.random() < dt * (0.5 + wave * 0.15)) {
        const ready = bugs.filter((b) => b.mode === 'home');
        if (ready.length) {
          const b = ready[rand(ready.length)];
          b.mode = 'dive';
          b.dive = 0;
          b.sx = b.x; b.sy = b.y;
          b.side = b.x < W / 2 ? 1 : -1;
          b.tx = lamp.x;
        }
      }

      bugs.forEach((b) => {
        const hx = W / 2 + b.hx + sway, hy = b.hy;
        if (b.mode === 'in') {
          b.x += (hx - b.x) * Math.min(1, dt * 2.5);
          b.y += (hy - b.y) * Math.min(1, dt * 2.5);
          if (Math.abs(b.y - hy) < 2) b.mode = 'home';
        } else if (b.mode === 'home') {
          b.x = hx; b.y = hy;
        } else {
          // a loop out to the side, then a swoop down toward where the lamp was
          b.dive += dt * (0.42 + wave * 0.03);
          const k = b.dive;
          const loop = Math.min(1, k * 2.2);
          const lx = b.sx + b.side * 60 * Math.sin(loop * Math.PI);
          const ly = b.sy - 50 * Math.sin(loop * Math.PI);
          const fall = Math.max(0, k - 0.45) / 0.55;
          b.x = lx + (b.tx - lx) * fall + Math.sin(k * 9) * 18;
          b.y = ly + (H + 40 - ly) * fall;
          if (b.y > H + 30) { b.mode = 'in'; b.x = hx; b.y = -30; }
        }
        b.ph += dt * (b.mode === 'dive' ? 22 : 12);
      });

      // sparks meet moths
      for (const s of sparks) {
        for (const b of bugs) {
          if (b.dead) continue;
          if (Math.abs(s.x - b.x) < 16 && Math.abs(s.y - b.y) < 14) {
            s.y = -99;
            b.hp--;
            if (b.hp <= 0) {
              b.dead = true;
              score += (b.mode === 'dive' ? 2 : 1) * (b.kind === 2 ? 30 : b.kind === 1 ? 15 : 10);
              glows.push({ x: b.x, y: b.y, life: 1, vx: (Math.random() - 0.5) * 40 });
            } else b.kind = 1;
            break;
          }
        }
      }
      bugs = bugs.filter((b) => !b.dead);

      // a moth that reaches the lamp dims it
      if (t - hurtAt > 1.4) {
        for (const b of bugs) {
          if (b.mode === 'dive' && Math.abs(b.x - lamp.x) < 20 && Math.abs(b.y - (H - 34)) < 22) {
            lives--;
            hurtAt = t;
            b.mode = 'in'; b.y = -30;
            if (navigator.vibrate) navigator.vibrate(40);
            if (lives <= 0) end();
            break;
          }
        }
      }

      glows.forEach((g) => { g.life -= dt * 0.6; g.y -= 30 * dt; g.x += g.vx * dt; });
      glows = glows.filter((g) => g.life > 0);
      if (!bugs.length) nextWave();
    }

    function end() {
      state = 'over';
      const isBest = best('moths', score);
      msg.hidden = false;
      msg.innerHTML = '';
      msg.appendChild(h('b', null, 'Lights out'));
      msg.appendChild(h('span', null, score + ' points, wave ' + wave + (isBest ? '. A new best.' : '.')));
      const b = h('button', 'moths-go', 'Again');
      b.type = 'button';
      b.addEventListener('click', start);
      msg.appendChild(b);
    }

    function moth(b) {
      const flap = Math.abs(Math.sin(b.ph));
      ctx.save();
      ctx.translate(b.x, b.y);
      const col = b.kind === 2 ? '#e6ad52' : b.kind === 1 ? '#c9b48e' : '#a89478';
      ctx.fillStyle = col;
      ctx.strokeStyle = '#2a1a16';
      ctx.lineWidth = 1.4;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.ellipse(s * 8, -2, 9, 6 + flap * 3, s * (0.5 - flap * 0.4), 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(s * 6, 5, 5, 4, s * 0.8, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      });
      ctx.fillStyle = '#5a4438';
      ctx.beginPath();
      ctx.ellipse(0, 1, 3, 8, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#5a4438';
      ctx.beginPath();
      ctx.moveTo(-1, -7); ctx.quadraticCurveTo(-5, -14, -8, -13);
      ctx.moveTo(1, -7); ctx.quadraticCurveTo(5, -14, 8, -13);
      ctx.stroke();
      if (b.kind === 2) {
        ctx.fillStyle = '#8c2f2a';
        [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(s * 9, -3, 2, 0, Math.PI * 2); ctx.fill(); });
      }
      ctx.restore();
    }

    function lampArt() {
      const x = lamp.x, y = H - 24;
      const hurt = t - hurtAt < 1.4 && Math.floor(t * 10) % 2;
      const g = ctx.createRadialGradient(x, y - 22, 4, x, y - 22, 110);
      g.addColorStop(0, 'rgba(244,208,131,' + (0.16 + lives * 0.06) + ')');
      g.addColorStop(1, 'rgba(244,208,131,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - 22, 110, 0, Math.PI * 2); ctx.fill();
      if (hurt) return;
      ctx.strokeStyle = '#2a1a16';
      ctx.lineWidth = 1.6;
      ctx.fillStyle = '#6a422b';
      ctx.fillRect(x - 3, y - 14, 6, 16);
      ctx.beginPath(); ctx.ellipse(x, y + 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e6ad52';
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 32); ctx.lineTo(x + 9, y - 32); ctx.lineTo(x + 17, y - 13); ctx.lineTo(x - 17, y - 13); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath(); ctx.arc(x, y - 11, 4, 0, Math.PI * 2); ctx.fill();
    }

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#121d27');
      sky.addColorStop(1, '#2a1c1a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      stars.forEach((s) => {
        ctx.fillStyle = 'rgba(243,226,191,' + (0.35 + 0.35 * Math.sin(t * 1.3 + s.p)) + ')';
        ctx.beginPath(); ctx.arc(s.x * W, s.y * H * 0.8, s.r, 0, Math.PI * 2); ctx.fill();
      });
      if (state === 'title') return;
      glows.forEach((g) => {
        const r = 10 + (1 - g.life) * 10;
        const gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
        gr.addColorStop(0, 'rgba(255,236,170,' + g.life + ')');
        gr.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, Math.PI * 2); ctx.fill();
      });
      sparks.forEach((s) => {
        ctx.fillStyle = '#fff1c4';
        ctx.beginPath(); ctx.ellipse(s.x, s.y, 2, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(244,208,131,.35)';
        ctx.beginPath(); ctx.ellipse(s.x, s.y + 7, 2.5, 8, 0, 0, Math.PI * 2); ctx.fill();
      });
      bugs.forEach(moth);
      lampArt();
      hud.textContent = 'Wave ' + wave + '   ·   ' + score + '   ·   ' + '💡'.repeat(Math.max(0, lives));
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (win.classList.contains('is-min') || document.hidden) { last = now; return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      step(dt);
      render();
    }

    function title() {
      msg.hidden = false;
      msg.innerHTML = '';
      msg.appendChild(h('b', null, 'Night moths'));
      msg.appendChild(h('span', null, 'Moths keep diving at the lamp. Send sparks up and turn them into faelights.'));
      msg.appendChild(h('small', null, '← → or drag to move · space or hold to fire'));
      const b = h('button', 'moths-go', 'Start');
      b.type = 'button';
      b.addEventListener('click', start);
      msg.appendChild(b);
      const top = best('moths');
      if (top) msg.appendChild(h('small', null, 'Best: ' + top));
    }

    const down = (e) => {
      if (state !== 'play') return;
      if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd'].includes(e.key)) {
        e.preventDefault();
        keys[e.key] = true;
      }
    };
    const up = (e) => { keys[e.key] = false; };
    cv.addEventListener('keydown', down);
    cv.addEventListener('keyup', up);
    cv.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    const at = (e) => e.clientX - cv.getBoundingClientRect().left;
    cv.addEventListener('pointerdown', (e) => {
      if (state !== 'play') return;
      cv.setPointerCapture(e.pointerId);
      drag = at(e);
      hold = true;
      shoot();
    });
    cv.addEventListener('pointermove', (e) => { if (drag != null) drag = at(e); });
    const release = () => { drag = null; hold = false; };
    cv.addEventListener('pointerup', release);
    cv.addEventListener('pointercancel', release);

    title();
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }

  window.DeskGames = { games, mines, cards, moths };
})();
