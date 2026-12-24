/* Schede: ogni strumento della homepage ne ha una. Il disegno della macchina si smonta, si rimonta e viene
   costruito dal basso; accanto c'è la spiegazione, presa da .more o, se manca, dalla descrizione della scheda. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
  const clamp = v => Math.max(0, Math.min(1, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;
  const make = (tag, props, ...kids) => { const item = Object.assign(document.createElement(tag), props); item.append(...kids); return item; };

  const canvas = make('canvas', {}), stage = make('div', {className: 'stage'}), about = make('div', {className: 'about'});
  const sheet = make('dialog', {className: 'sheet'}, stage, about);
  sheet.setAttribute('aria-labelledby', 'sheetTitle');
  document.body.append(sheet);
  window.labLight.watch(sheet);

  document.querySelectorAll('.tool-card').forEach(card => {
    const name = card.querySelector('h3').textContent.trim();
    if (!card.querySelector('img')) {
      /* scheda aggiunta dal generatore: il disegno ha il nome dello strumento, o è quello generico */
      const drawing = make('img', {alt: '', width: 560, height: 500, src: `./assets/inator/${encodeURIComponent(name.replace(/-inator$/, ''))}.webp`});
      drawing.addEventListener('error', () => { drawing.src = './assets/inator/Prototype.webp'; }, {once: true});
      card.prepend(make('div', {className: 'well'}, drawing));
    }
    const key = make('button', {type: 'button', className: 'key sheet-key', textContent: 'Scheda'});
    key.setAttribute('aria-label', `Scheda di ${name}`);
    key.addEventListener('click', () => open(card, name));
    if (card.matches('.card')) key.addEventListener('pointerenter', () => engine().catch(() => {}), {once: true});
    card.append(key);
  });

  function open(card, name) {
    const link = card.querySelector('.card-link').cloneNode(), more = card.querySelector('.more'), drawing = card.querySelector('img').cloneNode();
    link.className = 'key go'; link.textContent = `Apri ${name}`;
    link.addEventListener('click', event => {
      if (!link.matches('[data-tool]') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); sheet.close(); card.querySelector('.card-link').click();
    });
    const close = make('button', {type: 'button', className: 'key', textContent: 'Chiudi'});
    close.addEventListener('click', () => sheet.close());
    const local = card.matches('.card'), text = more ? [...more.cloneNode(true).children] : [make('p', {textContent: card.querySelector('p').textContent})];
    about.replaceChildren(make('h2', {id: 'sheetTitle', textContent: name}), ...text, ...(local ? [] : [card.querySelector('.where').cloneNode(true)]), make('div', {className: 'actions'}, link, close));
    sheet.classList.toggle('vesper', !local);
    drawing.loading = 'eager';
    stage.replaceChildren(drawing);
    sheet.showModal(); sheet.scrollTop = 0;
    if (local) assemble(name).catch(() => {}); /* senza WebGL2 resta il disegno */
  }
  sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => { run = null; });

  /* ---------- motore, scaricato alla prima scheda ---------- */
  let loading = null, kit = null, run = null;
  /* scheda grafica azzerata dal sistema: torna il disegno, che resta fino alla ricarica della pagina */
  canvas.addEventListener('webglcontextlost', () => { kit = false; run = null; canvas.remove(); });
  const engine = () => loading ||= ['engine', 'machines'].reduce((before, file) => before.then(() => new Promise((done, fail) => {
    document.head.append(make('script', {src: `./assets/inator/${file}.js`, onload: done, onerror: fail}));
  })), Promise.resolve()).catch(error => { loading = null; throw error; });

  async function assemble(name) {
    const mine = run = {};
    await Promise.all([engine(), document.fonts.ready]);
    if (run !== mine) return;
    kit ??= window.LabEngine.create(canvas, touch);
    if (!kit) return;
    kit.reset();
    const machine = window.LabMachines.build(kit, name);
    kit.part(machine.root, {}, [[window.LabEngine.shapes.quad(16, 16), {floor: true}, [0, .004, 0], [-Math.PI / 2, 0, 0]]]);
    kit.seal(); machine.paint(); machine.tick(0, 0);
    stage.append(canvas);
    const still = () => calm.matches || kit.slow;
    let clock = 0, work = 0, last = performance.now(), scale = 1, pace = .016, yaw = 0, pitch = 0, drag = null;
    if (still()) { clock = 9; for (; work < 2.5; work += .04) machine.tick(work, .04); }
    function draw() {
      const width = stage.clientWidth, height = stage.clientHeight, ratio = Math.min(devicePixelRatio || 1, 2) * scale, w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      /* il disegno si apre, si rimonta un pezzo alla volta, poi viene costruito dal basso */
      const explode = clock < .7 ? ease((clock - .1) / .6) : 1 - clamp((clock - .8) / 1.5), built = clamp((clock - 2.35) / 1.25), apart = ease(explode);
      const turn = .32 + .5 * apart + yaw, tilt = clamp(.15 + .06 * apart + pitch), far = 18, y = mix(1.66, 2.3, apart), half = mix(2.4, 3.9, apart) * Math.max(1, 1.02 * height / width);
      const box = stage.getBoundingClientRect(), side = (window.labLight.x - box.left - width / 2) / width;
      kit.render(machine.root, {eye: [Math.sin(turn) * Math.cos(tilt) * far, y + Math.sin(tilt) * far, Math.cos(turn) * Math.cos(tilt) * far], at: [0, y, 0], fov: 2 * Math.atan(half / far), reach: 6.5},
        {explode, sweep: built < 1 ? mix(-.2, 4.9, built) : 99, width: 1.25 * ratio, from: [Math.max(-1.1, Math.min(1.1, side * 1.3)), .85, .62]});
      canvas.classList.add('on');
    }
    function frame(now) {
      if (run !== mine || !canvas.isConnected) return;
      const lapse = (now - last) / 1000, dt = Math.min(.05, lapse);
      last = now; clock += dt;
      if (clock > 2) machine.tick(work += dt, dt);
      /* se il dispositivo fatica, meno pixel invece di scatti */
      if (lapse < .5) pace = pace * .9 + lapse * .1;
      if (pace > .03 && scale > .5) { scale *= .8; pace = .016; }
      draw();
      requestAnimationFrame(frame);
    }
    if (still()) draw(); else requestAnimationFrame(now => { last = now; frame(now); });
    canvas.onpointerdown = event => { drag = {x: event.clientX, y: event.clientY, yaw, pitch, moved: false}; canvas.setPointerCapture(event.pointerId); };
    canvas.onpointermove = event => {
      if (!drag) return;
      const x = event.clientX - drag.x, y = event.clientY - drag.y;
      drag.moved ||= Math.hypot(x, y) > 6;
      if (drag.moved) { yaw = drag.yaw - x * .008; pitch = Math.max(-.14, Math.min(.9, drag.pitch + y * .005)); if (still()) draw(); }
    };
    canvas.onpointerup = () => { if (drag && !drag.moved) { machine.poke(); if (still()) { for (let i = 0; i < 90; i++) machine.tick(work += .04, .04); draw(); } } drag = null; };
    canvas.onpointercancel = () => { drag = null; };
  }
})();
