/* Schede: ogni strumento della homepage ne ha una. Il foglio di progetto si stende sul banco e la macchina ci si
   monta sopra, un pezzo alla volta, partendo dal disegno; accanto c'è la spiegazione, presa da .more o, se manca,
   dalla descrizione della scheda. */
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
    key.addEventListener('pointerenter', () => engine().catch(() => {}), {once: true});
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
    stage.style.setProperty('--ratio', drawing.width / drawing.height);
    stage.replaceChildren(drawing);
    sheet.showModal(); sheet.scrollTop = 0;
    assemble(name, drawing.width / drawing.height, !local).catch(() => {}); /* senza WebGL2 resta il disegno */
  }
  sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => { run = null; });
  /* le macchine che si toccano rispondono anche alla tastiera */
  sheet.addEventListener('keydown', event => { if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) run?.key?.(event.key.toUpperCase()); });

  /* ---------- motore, scaricato alla prima scheda ---------- */
  let loading = null, kit = null, run = null;
  /* scheda grafica azzerata dal sistema: torna il disegno, che resta fino alla ricarica della pagina */
  canvas.addEventListener('webglcontextlost', () => { kit = false; run = null; canvas.remove(); });
  const engine = () => loading ||= ['engine', 'machines'].reduce((before, file) => before.then(() => new Promise((done, fail) => {
    document.head.append(make('script', {src: `./assets/inator/${file}.js`, onload: done, onerror: fail}));
  })), Promise.resolve()).catch(error => { loading = null; throw error; });

  /* quello che sta sul foglio oltre al disegno: quadretti e nome, o le note in rosso di Vesper */
  function paper(g, width, height, name, {at, words, lines} = {}) {
    const unit = width / 684;
    g.clearRect(0, 0, width, height);
    if (at) {
      g.setTransform(unit * 1.125, 0, 0, unit * 1.125, unit * at[0], unit * at[1]);
      g.fillStyle = g.strokeStyle = '#b3301c'; g.lineWidth = 1.3; g.font = '20px "Nothing You Could Do"';
      g.stroke(new Path2D(lines));
      words.forEach(([text, x, y, align = 'left', angle = 0]) => { g.save(); g.translate(x, y); g.rotate(angle); g.textAlign = align; g.fillText(text, 0, angle ? 20 : 0); g.restore(); });
      g.setTransform(1, 0, 0, 1, 0, 0);
      return;
    }
    g.fillStyle = '#0b55c4';
    const step = 19 * unit;
    for (let i = 1; i * step < width; i++) { g.globalAlpha = i % 6 ? .1 : .24; g.fillRect(i * step, 0, unit, height); if (i * step < height) g.fillRect(0, i * step, width, unit); }
    g.globalAlpha = .75; g.font = `500 ${15 * unit}px "Instrument Sans", sans-serif`; g.fillText(name, 26 * unit, 33 * unit);
    g.globalAlpha = 1;
  }

  /* tempi, in secondi: il foglio si stende, i pezzi partono uno dopo l'altro, la macchina si accende */
  const LAY = .45, FIRST = 1.05, SPREAD = 2.4, EACH = 1.5, READY = FIRST + SPREAD + EACH;
  async function assemble(name, shape, vesper) {
    const mine = run = {};
    await Promise.all([engine(), document.fonts.ready]);
    if (run !== mine) return;
    kit ??= window.LabEngine.create(canvas, touch);
    if (!kit) return;
    kit.reset();
    const {quad, box} = window.LabEngine.shapes, machine = window.LabMachines.build(kit, name), {view} = machine;
    const scene = kit.part(), dark = window.labTheme.dark(), wide = view.span, tall = wide / shape, size = kit.fine ? 2048 : 1024, ink = vesper ? [.17, .25, .39, 1] : [.13, .14, .16, 1];
    scene.kids.push(machine.root);
    const floor = kit.part(scene, {fixed: true}, [[quad(16, 16), {floor: true}, [0, .004, 0], [-Math.PI / 2, 0, 0]]]);
    const upright = {p: view.at, r: [-view.tilt, view.turn, 0]}, lying = {p: [0, 0, vesper ? .1 : .45], r: [-Math.PI / 2, vesper ? -.1 : .05, 0]}, flat = {p: [], r: []};
    const print = kit.screen(size, Math.round(size / shape), (g, w, h) => paper(g, w, h, name, machine.notes)), [drawing, faded] = [0, 1].map(() => kit.trace(size, Math.round(size / shape)));
    const leaf = kit.part(scene, {fixed: true}, [[box(wide, tall, .02, .004, 1), {c: vesper ? dark ? '#898884' : '#fbfaf5' : dark ? '#a8a7a2' : '#f8f9f9', rough: .92}]]);
    const leaves = (vesper ? [faded, drawing, print] : [print, faded, drawing]).map((tex, i) => kit.part(leaf, {fixed: true, tex}, [[quad(wide, tall), {decal: true, kind: 1, rough: .92}, [0, 0, .011 + i * .002]]]));
    const tint = leaves.find(item => item.tex === drawing);
    kit.seal(); print.redraw(); machine.paint(); machine.tick(0, 0);
    /* lontano e con poco campo: una vista senza prospettiva, come nel disegno */
    const camera = (turn, tilt, at, half, far) => ({eye: [at[0] + Math.sin(turn) * Math.cos(tilt) * far, at[1] + Math.sin(tilt) * far, at[2] + Math.cos(turn) * Math.cos(tilt) * far], at, fov: 2 * Math.atan(half / far), reach: 6.5});
    [drawing, faded].forEach((tex, i) => tex.draw(scene, camera(view.turn, view.tilt, view.at, tall / 2, 100), {ink, width: size * .0024, hand: vesper ? size * .006 : 0, ...(i && {wash: .1})}));
    canvas.classList.remove('on'); stage.append(canvas); stage.dataset.hint = machine.hint || 'Trascina per girarla, clicca per azionarla';
    const still = () => calm.matches || kit.slow;
    let clock = 0, work = 0, last = performance.now(), sharp = 2, pace = .016, yaw = 0, pitch = 0, drag = null;
    if (still()) { clock = 99; for (; work < 2.5; work += .04) machine.tick(work, .04); }
    function draw() {
      const width = stage.clientWidth, height = stage.clientHeight, ratio = Math.min(devicePixelRatio || 1, sharp), w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const lay = ease((clock - LAY) / 1), near = ease((clock - LAY) / 2), end = ease((clock - LAY) / (READY - LAY)), busy = Math.sin(Math.PI * end);
      flat.p = upright.p.map((v, i) => mix(v, lying.p[i], lay)); flat.r = upright.r.map((v, i) => mix(v, lying.r[i], lay));
      leaf.p = flat.p; leaf.r = flat.r; floor.glow[3] = lay;
      tint.glow[3] = 1 - ease((clock - FIRST) / (SPREAD + .6)); /* i pezzi, alzandosi, si portano via il colore dal foglio */
      /* half: mezza altezza inquadrata; all'inizio il foglio occupa lo stesso posto dell'immagine */
      const half = wide / Math.min(.88 * width, .88 * height * shape) * height / 2;
      const turn = mix(view.turn, vesper ? view.turn + .12 : .42, end) - (vesper ? -.5 : .75) * busy + yaw, tilt = Math.max(.02, Math.min(1.35, mix(view.tilt, Math.max(.3, view.tilt - .12), end) + .2 * busy + pitch));
      const box = stage.getBoundingClientRect(), side = (window.labLight.x - box.left - width / 2) / width;
      kit.render(scene, camera(turn, tilt, [mix(view.at[0], 0, near), view.at[1] * mix(1, .84, near), mix(view.at[2], 0, near)], half * (1 + .3 * busy) * mix(1, view.close || 1, end), 1 / mix(.01, .085, near)), {
        plan: clock < READY ? {flat, upright, step: (i, n) => (clock - FIRST - SPREAD * i / Math.max(1, n - 1)) / EACH} : null,
        ink, hand: vesper ? 2 * ratio : 0, width: 1.25 * ratio, power: ease((clock - READY + .25) / .4), from: [Math.max(-1.1, Math.min(1.1, side * 1.3)), .85, .62]});
      canvas.classList.add('on');
    }
    function frame(now) {
      if (run !== mine || !canvas.isConnected) return;
      const lapse = (now - last) / 1000, dt = Math.min(.05, lapse);
      last = now; clock += dt;
      if (clock > READY - .2) machine.tick(work += dt, dt);
      /* se durante il montaggio fatica, gli schermi molto densi scendono a 1,5 pixel per punto. Mai sotto e mai dopo:
         cambiare risoluzione mentre si gira la macchina si vede */
      if (lapse < .5) pace = pace * .95 + lapse * .05;
      if (pace > .03 && clock < READY) sharp = 1.5;
      draw();
      requestAnimationFrame(frame);
    }
    if (still()) draw(); else requestAnimationFrame(now => { last = now; frame(now); });
    const act = move => {
      if (clock < READY) { clock = READY; return; } /* chi ha fretta salta il montaggio */
      move();
      if (still()) { for (let i = 0; i < 90; i++) machine.tick(work += .04, .04); draw(); }
    };
    const under = event => { const box = canvas.getBoundingClientRect(); return kit.pick((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height); };
    if (machine.key) mine.key = key => act(() => machine.key(key));
    canvas.onpointerdown = event => { drag = {x: event.clientX, y: event.clientY, yaw, pitch, moved: false}; canvas.setPointerCapture(event.pointerId); };
    canvas.onpointermove = event => {
      if (!drag) { canvas.style.cursor = clock > READY && under(event) ? 'pointer' : ''; return; }
      event.stopPropagation(); /* mentre si gira la macchina la luce resta ferma */
      const x = event.clientX - drag.x, y = event.clientY - drag.y;
      drag.moved ||= Math.hypot(x, y) > 6;
      if (drag.moved) { yaw = drag.yaw - x * .008; pitch = Math.max(-.5, Math.min(1, drag.pitch + y * .005)); if (still()) draw(); }
    };
    canvas.onpointerup = event => {
      if (drag && !drag.moved) act(() => { const piece = under(event); piece ? piece.tap() : machine.poke(); });
      drag = null;
    };
    canvas.onpointercancel = () => { drag = null; };
  }
})();
