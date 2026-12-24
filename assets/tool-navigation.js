(() => {
  'use strict';
  if (parent === window) return; // Standalone pages keep their ordinary Home link.
  document.documentElement.dataset.labEmbedded = 'true';
  const home = document.querySelector('[data-lab-home]');
  if (home) home.hidden = true;
  const notify = hash => parent.postMessage({type: 'tool-inator:view', hash}, '*');
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    notify(link.getAttribute('href'));
  });
  addEventListener('message', event => {
    if (event.source !== parent || (event.origin !== location.origin && !(location.protocol === 'file:' && event.origin === 'null'))) return;
    if (!event.data || event.data.type !== 'tool-inator:route' || typeof event.data.hash !== 'string') return;
    const hash = event.data.hash ? `#${event.data.hash.replace(/^#/, '')}` : '';
    if (location.hash !== hash) {
      history.replaceState(null, '', location.href.split('#')[0] + hash);
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
    resize();
  });
  addEventListener('hashchange', () => notify(location.hash));
  function resize() {
    const root = document.querySelector('.wrap');
    if (!root) return;
    const style = getComputedStyle(root);
    const height = root.getBoundingClientRect().bottom + scrollY + parseFloat(style.marginBottom || 0) + parseFloat(getComputedStyle(document.body).paddingBottom || 0);
    if (!height) return;
    parent.postMessage({type: 'tool-inator:height', height: Math.ceil(height)}, '*');
  }
  const root = document.querySelector('.wrap');
  if (root && window.ResizeObserver) new ResizeObserver(resize).observe(root);
  addEventListener('resize', resize);
  // The frame is as tall as its page: dialogs and toasts need the part that is actually on screen.
  const view = new IntersectionObserver(([{intersectionRect: seen}]) => {
    document.documentElement.style.setProperty('--view-top', `${seen.top}px`);
    document.documentElement.style.setProperty('--view-height', `${seen.height}px`);
  });
  const measure = () => { view.disconnect(); view.observe(document.documentElement); };
  ['pointerdown', 'pointerup', 'keydown', 'input'].forEach(type => addEventListener(type, measure, {capture: true, passive: true}));
  measure();
  resize();
})();
