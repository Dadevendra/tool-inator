/* La luce del laboratorio si accende e si spegne. Va caricato prima dei fogli di stile, così la pagina nasce già con la
   luce giusta. Senza una scelta salvata decide il sistema. L'interruttore sta nella barra della homepage o, per uno
   strumento aperto da solo, in alto a destra; dentro la homepage lo strumento segue la sua luce. */
(() => {
  'use strict';
  const root = document.documentElement, system = matchMedia('(prefers-color-scheme: dark)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : system.matches;
  let key = null, running = null;
  window.labTheme = {dark};
  function show() {
    key?.setAttribute('aria-pressed', String(dark()));
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark() ? '#2b2b2d' : '#ebe9e6');
  }
  function set(theme) { if (theme === 'light' || theme === 'dark') { root.dataset.theme = theme; show(); } }
  try { set(localStorage.getItem('tool-inator-theme')); } catch { /* memoria non disponibile: resta la scelta del sistema */ }

  const tell = frame => { if (root.dataset.theme) frame.contentWindow.postMessage({type: 'tool-inator:theme', theme: root.dataset.theme}, '*'); };
  function flip() {
    const theme = dark() ? 'light' : 'dark', frames = [...document.querySelectorAll('.tool-frame')];
    try { localStorage.setItem('tool-inator-theme', theme); } catch { /* vale fino alla chiusura della pagina */ }
    /* lo strumento aperto cambia con un messaggio: gli si lascia il tempo di farlo prima della fotografia */
    const change = () => { set(theme); frames.forEach(tell); return frames.length ? new Promise(done => setTimeout(done, 80)) : null; };
    if (!document.startViewTransition || calm.matches) { change(); return; }
    const box = key.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    root.style.setProperty('--lamp-x', `${x}px`); root.style.setProperty('--lamp-y', `${y}px`);
    root.style.setProperty('--lamp-far', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.45}px`);
    root.dataset.lamp = theme;
    const mine = running = document.startViewTransition(change);
    mine.ready.catch(() => {}); /* un secondo clic interrompe la prima animazione */
    mine.finished.finally(() => { if (running === mine) delete root.dataset.lamp; });
  }

  system.addEventListener('change', show);
  addEventListener('message', ({data, source}) => { if (source === parent && parent !== window && data?.type === 'tool-inator:theme') set(data.theme); });
  document.addEventListener('load', event => { if (event.target.matches?.('.tool-frame')) tell(event.target); }, true);
  document.addEventListener('DOMContentLoaded', () => {
    if (parent !== window) return;
    key = document.createElement('button');
    key.type = 'button'; key.className = 'key lamp-key'; key.title = 'Accendi o spegni la luce';
    key.setAttribute('aria-label', 'Modalità scura');
    key.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v5M4.5 15a7.5 7.5 0 0 1 15 0z"/><path class="bulb" d="M9.4 15a2.6 2.6 0 0 0 5.2 0z"/><path class="rays" d="m6.6 18.6-1.2 1.9M12 20v2M17.4 18.6l1.2 1.9"/></svg>';
    key.addEventListener('click', flip);
    const bar = document.querySelector('.topbar');
    bar ? bar.append(key) : document.querySelector('.lab-home').after(key);
    show();
  });
})();
