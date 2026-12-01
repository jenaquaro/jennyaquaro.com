/* Tap a picture to see it big (Jenny 12-01: "Should be able to tap images to expand on mobile.
   On all pages"). Works on the plain pages and inside the desk's windows; tap anywhere or
   press Escape to close. Small pictures (avatars) and pictures inside links are left alone. */
(function () {
  'use strict';
  const MIN = 120; // rendered width below this is an avatar or icon, not a screenshot
  let box = null;
  let last = null;

  function zoomable(img) {
    if (!(img instanceof HTMLImageElement)) return false;
    if (img.closest('a, button, .ats-bar, [data-no-zoom]')) return false;
    if (!img.closest('main, .win')) return false;
    return img.getBoundingClientRect().width >= MIN;
  }

  function isOpen() { return box && box.style.display !== 'none'; }

  function build() {
    box = document.createElement('div');
    box.className = 'zoom-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Picture, full size');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;' +
      'background:rgba(12,10,24,0.92);padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));' +
      'cursor:zoom-out;-webkit-tap-highlight-color:transparent;opacity:0;transition:opacity .18s ease;';
    const img = document.createElement('img');
    img.alt = '';
    img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.5);';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.style.cssText = 'position:absolute;top:max(12px,env(safe-area-inset-top));right:12px;font:600 15px/1 system-ui,sans-serif;' +
      'color:#fff;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.35);border-radius:999px;padding:10px 16px;cursor:pointer;';
    box.append(img, close);
    box.addEventListener('click', (e) => { e.stopPropagation(); hide(); });
    document.body.appendChild(box);
  }

  function show(src, alt) {
    if (!box) build();
    const img = box.querySelector('img');
    img.src = src;
    img.alt = alt || '';
    last = document.activeElement;
    box.style.display = 'flex';
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => { box.style.opacity = '1'; });
    box.querySelector('button').focus({ preventScroll: true });
  }

  function hide() {
    if (!isOpen()) return;
    box.style.opacity = '0';
    box.style.display = 'none';
    document.documentElement.style.overflow = '';
    if (last && last.focus) last.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const img = e.target;
    if (box && box.contains(img)) return;
    if (!zoomable(img)) return;
    e.preventDefault();
    e.stopPropagation();
    show(img.currentSrc || img.src, img.alt);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); hide(); }
  }, true);

  const style = document.createElement('style');
  style.textContent = 'main img, .win img { cursor: zoom-in; } main a img, .win a img, .ats-bar img { cursor: auto; }';
  document.head.appendChild(style);
})();
