/* Catalogue and routes are derived from homepage links, never from a tool list. */
(() => {
  'use strict';
  const home = document.getElementById('homeView');
  const panel = document.getElementById('toolView');
  const loading = document.getElementById('toolLoading');
  const catalogue = new Map();
  let active = null, homeScroll = 0, lastLink = null;
  document.querySelectorAll('a[data-tool]').forEach(link => {
    const url = new URL(link.getAttribute('href'), location.href);
    const file = decodeURIComponent(url.pathname.split('/').pop());
    if (!/^[^/\\]+-inator\.html$/.test(file)) return;
    catalogue.set(file, {url: url.href.split('#')[0], name: file.replace(/\.html$/, ''), frame: null});
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lastLink = link;
      navigate(file, url.hash);
    });
  });
  const count = document.querySelectorAll('.tool-card').length;
  document.getElementById('toolCount').textContent = `${String(count).padStart(2, '0')} invenzioni attualmente disponibili`;

  const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); /* «festivita» trova «Festività» */
  const empty = document.getElementById('empty');
  document.getElementById('search').addEventListener('input', event => {
    const words = plain(event.target.value).split(/\s+/).filter(Boolean);
    let found = 0;
    ['grid', 'extGrid'].forEach(id => {
      const grid = document.getElementById(id);
      let shown = 0;
      grid.querySelectorAll('.tool-card').forEach(card => {
        const text = plain(`${card.dataset.search || ''} ${card.textContent}`);
        card.hidden = !words.every(word => text.includes(word));
        shown += !card.hidden;
      });
      grid.closest('section').hidden = !shown;
      found += shown;
    });
    empty.hidden = found > 0;
    empty.innerHTML = found ? '' : 'Non ce l’ho ancora. <a href="#requests">Proponimi l’idea</a>';
  });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#home"], a[href="#tools"]');
    if (!active || !link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // Avoid native fragment navigation moving focus after the Home render.
    event.preventDefault();
    history.pushState(null, '', link.getAttribute('href'));
    render();
  });

  function navigate(file, view = '') {
    const params = new URLSearchParams({tool: file});
    if (view) params.set('view', view.replace(/^#/, ''));
    const hash = `#${params}`;
    if (location.hash === hash) return;
    history.pushState(null, '', hash);
    render();
  }
  function sendRoute(tool, view) {
    tool.frame.contentWindow.postMessage({type: 'tool-inator:route', hash: view}, '*');
  }
  function render() {
    const params = new URLSearchParams(location.hash.slice(1));
    const file = params.get('tool');
    const tool = catalogue.get(file);
    if (!tool) {
      const wasOpen = active !== null;
      active = null;
      home.hidden = false;
      panel.hidden = true;
      document.title = 'Tool-inator · Il laboratorio degli -inator';
      if (wasOpen) {
        window.scrollTo({top: homeScroll, behavior: 'instant'});
        if (lastLink) (lastLink.closest('.tool-card') || lastLink).focus({preventScroll: true});
      }
      return;
    }
    if (!active) homeScroll = window.scrollY;
    const changed = active !== file;
    active = file;
    home.hidden = true;
    panel.hidden = false;
    panel.setAttribute('aria-label', tool.name);
    document.title = `${tool.name} · Tool-inator`;
    const view = params.get('view') ? `#${params.get('view')}` : '';
    if (!tool.frame) {
      const frame = document.createElement('iframe');
      frame.className = 'tool-frame';
      frame.title = tool.name;
      frame.src = tool.url + view;
      tool.frame = frame;
      frame.addEventListener('load', () => {
        tool.loaded = true;
        if (active === file) {
          loading.hidden = true;
          sendRoute(tool, new URLSearchParams(location.hash.slice(1)).get('view') || '');
          panel.focus({preventScroll: true});
        }
      });
      document.getElementById('toolFrames').append(frame);
    } else {
      sendRoute(tool, view);
    }
    catalogue.forEach(item => { if (item.frame) item.frame.hidden = item !== tool; });
    loading.hidden = Boolean(tool.loaded);
    if (changed) {
      window.scrollTo({top: 0, behavior: 'instant'});
      panel.focus({preventScroll: true});
    }
  }
  window.addEventListener('message', event => {
    const tool = catalogue.get(active);
    if (!tool || event.source !== tool.frame.contentWindow) return;
    if (event.origin !== location.origin && !(location.protocol === 'file:' && event.origin === 'null')) return;
    const message = event.data;
    if (!message || typeof message !== 'object') return;
    if (message.type === 'tool-inator:view' && typeof message.hash === 'string' && message.hash.length < 200) {
      const wanted = message.hash.replace(/^#/, '');
      const current = new URLSearchParams(location.hash.slice(1)).get('view') || '';
      if (wanted !== current) navigate(active, wanted);
    }
    if (message.type === 'tool-inator:height' && Number.isFinite(message.height)) {
      tool.frame.style.height = `${Math.max(300, Math.min(30000, message.height))}px`;
    }
  });
  addEventListener('popstate', render);
  addEventListener('hashchange', render);
  render();
})();
