/* Una sola luce per tutta la pagina: segue il mouse e le ombre girano di conseguenza. Sugli schermi touch
   resta ferma e sono i pezzi a passarle sotto scorrendo. surface.css legge --dx e --dy, il verso delle ombre.
   Uno strumento aperto nella homepage le passa la posizione del mouse, perché la luce resti una. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), lamp = document.querySelector('.lamp');
  const light = window.labLight = {x: innerWidth * .3, y: -60, watch}, aim = {x: light.x, y: light.y}, seen = new Set();
  let queued = false, last = 0;
  const sight = new IntersectionObserver(entries => {
    entries.forEach(({isIntersecting, target}) => isIntersecting ? seen.add(target) : seen.delete(target));
    request();
  }, {rootMargin: '80px'});
  function watch(item) { item.classList.add('lit'); sight.observe(item); }
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function frame(now) {
    queued = false;
    const step = calm.matches ? 1 : 1 - Math.exp(-Math.min(.05, (now - last) / 1000) * 7);
    last = now;
    light.x += (aim.x - light.x) * step; light.y += (aim.y - light.y) * step;
    /* con una scheda aperta si illumina solo quella: ridisegnare anche la pagina dietro rallenterebbe la macchina 3D */
    const sheet = document.querySelector('dialog[open]');
    if (!sheet) { lamp.style.setProperty('--x', `${light.x.toFixed(1)}px`); lamp.style.setProperty('--y', `${light.y.toFixed(1)}px`); }
    /* prima tutte le misure, poi tutte le scritture */
    [...seen].filter(item => !sheet || item === sheet).map(item => [item, item.getBoundingClientRect()]).forEach(([item, box]) => {
      const x = box.left + box.width / 2 - light.x, y = box.top + box.height / 2 - light.y, far = Math.hypot(x, y) || 1;
      const length = Math.min(1, .3 + far / 420) * (.75 + .5 * Math.min(1, far / 1300));
      item.style.setProperty('--dx', (x / far * length).toFixed(2)); item.style.setProperty('--dy', (y / far * length).toFixed(2));
      if (item.matches('dialog, .topbar')) { item.style.setProperty('--x', `${(light.x - box.left).toFixed(1)}px`); item.style.setProperty('--y', `${(light.y - box.top).toFixed(1)}px`); }
    });
    if (Math.abs(aim.x - light.x) + Math.abs(aim.y - light.y) > .6) request();
  }
  document.querySelectorAll('.topbar, .search, .tray, .card, .sender, .ext, .request-section, .panel, .rig').forEach(watch);
  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || calm.matches) return;
    if (!queued) last = performance.now();
    aim.x = event.clientX; aim.y = event.clientY; request();
    if (parent !== window) parent.postMessage({type: 'tool-inator:light', x: event.clientX, y: event.clientY}, '*');
  }, {passive: true});
  addEventListener('message', ({data, source}) => {
    if (data?.type !== 'tool-inator:light' || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
    const frame = [...document.querySelectorAll('.tool-frame')].find(item => item.contentWindow === source);
    if (!frame) return;
    if (!queued) last = performance.now();
    const box = frame.getBoundingClientRect();
    aim.x = box.left + data.x; aim.y = box.top + data.y; request();
  });
  addEventListener('scroll', request, {passive: true});
  addEventListener('resize', request);
})();
