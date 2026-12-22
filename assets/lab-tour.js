/* Visita del laboratorio: lo scorrimento muove la telecamera lungo il banco, da una macchina all'altra.
   Schede e indice nascono dai link della pagina: nessun elenco di strumenti qui. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
  const cards = [...document.querySelectorAll('#grid .card')], sheets = [...document.querySelectorAll('#extGrid .ext')];
  const nameOf = card => card.querySelector('h3').textContent.trim();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;

  /* ---------- cassettiera: un cassetto per strumento, con la ricerca ---------- */
  const drawers = [...cards, ...sheets].map((card, i) => {
    const item = document.createElement('li'), link = card.querySelector('.card-link').cloneNode(), label = document.createElement('span');
    link.className = i < cards.length ? '' : 'vesper';
    label.textContent = nameOf(card);
    link.append(label); item.append(link); $('index').append(item);
    return {item, link, card, i, text: `${card.textContent} ${card.dataset.search || ''}`.toLowerCase()};
  });
  const open = () => drawers.filter(({item}) => !item.hidden);
  $('search').addEventListener('input', event => {
    const words = event.target.value.toLowerCase().split(/\s+/).filter(Boolean), empty = $('empty');
    drawers.forEach(drawer => { drawer.item.hidden = !words.every(word => drawer.text.includes(word)); });
    empty.hidden = open().length > 0;
    document.querySelector('.count').hidden = !empty.hidden;
    if (empty.hidden) { look = words.length && open()[0].i < cards.length ? open()[0].i : null; return; }
    const link = Object.assign(document.createElement('a'), {href: '#requests', textContent: 'proponimelo'});
    empty.replaceChildren('Non l’ho ancora progettato. Prova con un’altra parola, oppure ', link, '.');
  });
  $('search').addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.value && open().length) open()[0].link.click(); });

  /* ---------- appunti di Vesper: si srotolano quando arrivano in vista ---------- */
  const mail = document.querySelector('.mail');
  if (!calm.matches) {
    mail.classList.add('waiting');
    sheets.forEach(sheet => {
      sheet.querySelectorAll('svg [data-l]').forEach((line, i, all) => { line.setAttribute('pathLength', 1); line.style.setProperty('--i', Math.round(i / all.length * 1500)); });
      sheet.addEventListener('animationend', event => { if (event.animationName === 'unroll') sheet.classList.add('done'); });
    });
    const arrive = new IntersectionObserver(entries => entries.forEach(({isIntersecting, target}) => {
      if (!isIntersecting) return;
      arrive.unobserve(target);
      target.classList.add(target === mail ? 'arrived' : 'open');
    }), {rootMargin: '0px 0px -18% 0px'});
    [mail, ...sheets].forEach(target => arrive.observe(target));
  }

  /* ---------- postazioni ---------- */
  const lab = document.querySelector('.lab'), stage = $('stage'), canvas = $('bench'), intro = $('intro'), controls = $('controls'), light = $('light'), explode = $('explode');
  cards.forEach(card => { const stop = document.createElement('div'); stop.className = 'stop'; card.replaceWith(stop); stop.append(card); });
  const PITCH = 6, FOV = .5, low = touch;
  const kit = window.LabEngine.create(canvas, {light: low, pitch: PITCH});
  if (!kit) { lab.classList.add('plain'); return; }
  canvas.addEventListener('webglcontextlost', () => { lab.classList.remove('live', 'lit'); lab.classList.add('plain'); ready = false; });
  lab.classList.add('live');
  light.hidden = controls.hidden = false;

  let still = calm.matches || kit.slow;
  calm.addEventListener('change', () => { still = calm.matches || kit.slow; last = performance.now(); request(); });
  let ready = false, queued = false, visible = true, last = 0, time = 0, cam = -1, look = null, focus = 0, active = -1, scale = 1, slow = 0, heavy = 0;
  let night = matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0, dark = night, built = 0, apart = 0, open3d = false;
  let yaw = 0, pitch = 0, aimYaw = 0, aimPitch = 0, drag = null, pointer = 0, sway = 0;
  let machines = [], signs = [], room = null;

  /* misure lette solo quando cambiano, non a ogni fotogramma */
  let size = null;
  function measure() {
    size = {stop: cards[0].parentElement.offsetHeight, title: intro.firstElementChild.offsetHeight, drawers: intro.lastElementChild.offsetHeight, cards: cards.map(card => ({right: card.offsetLeft + card.offsetWidth, height: card.offsetHeight}))};
    request();
  }
  /* inquadrature: la macchina sta a destra del cartello, o sopra se lo schermo è stretto */
  function frameFor(i, width, height) {
    const aspect = width / height, tan = Math.tan(FOV / 2), narrow = width < 760 || width < height;
    if (i < 0) {
      /* veduta d'insieme: spazio libero fra titolo e cassettiera */
      const top = size.title / height, bottom = 1 - size.drawers / height, free = Math.max(.2, bottom - top);
      const d = Math.max((narrow ? 5.7 : 5.5) / 2 / tan / free, (narrow ? 5.2 : 9.5) / 2 / tan / aspect);
      return {x: focus * PITCH + (narrow ? 0 : 1.2), y: narrow ? 2.35 : 2.3, d, yaw: narrow ? -.2 : -.42, pitch: .13, sx: 0, sy: -(1 - (top + bottom)), reach: narrow ? 8 : 15};
    }
    const card = size.cards[i], plate = narrow ? 0 : card.right / width, floorY = narrow ? 1 - (card.height + 40) / height : 1, head = narrow ? 64 / height : 0;
    const d = Math.max((narrow ? 5.6 : 4.6) / 2 / tan / aspect / (1 - plate), 5.7 / 2 / tan / (floorY - head));
    return {x: i * PITCH + (narrow ? .2 : 0), y: 2.05, d, yaw: narrow ? .14 : .26, pitch: .17, sx: -plate, sy: -(1 - (head + floorY)), reach: narrow ? 6 : 8};
  }
  /* postazioni percorse: 0 = cassettiera, i + 1 = fine della postazione i */
  const place = () => Math.max(0, stage.getBoundingClientRect().top - lab.getBoundingClientRect().top) / size.stop;
  function frame(now) {
    queued = false;
    if (!ready || !visible || !stage.clientHeight) return;
    const lapse = (now - last) / 1000, dt = still ? 0 : Math.min(.05, lapse);
    last = now; time += dt;
    /* se il dispositivo fatica, meno pixel invece di scatti */
    if (dt) { heavy = lapse > .25 ? heavy + 1 : 0; if (heavy > 4) kit.slow = still = true; slow = lapse > .25 ? slow : slow * .94 + lapse * .06; if (slow > .027) { if (scale > .5) { scale *= .85; slow = .016; } else if (slow > .06) still = true; } }
    const follow = rate => still ? 1 : 1 - Math.exp(-dt * rate);
    const x = place(), i = Math.min(cards.length - 1, Math.floor(x)), target = x <= 0 ? -1 : i - 1 + ease((x - i) / .42);
    cam = Math.abs(target - cam) > 1.6 ? target : mix(cam, target, follow(9));
    if (Math.abs(target - cam) < .0005) cam = target;
    intro.style.setProperty('--p', clamp(x / .3).toFixed(3));
    const near = Math.round(cam), on = cam > -.5 && x - i > .16;
    if (near !== active) { active = near; aimYaw = aimPitch = 0; if (open3d) toggle(false); if (near >= 0) $('hint').textContent = machines[near].hint || ''; }
    cards.forEach((card, k) => card.classList.toggle('on', on && k === i));
    controls.classList.toggle('on', on);

    /* nella veduta d'insieme si va alla macchina indicata, altrimenti si passeggia piano */
    const stroll = still ? 0 : (cards.length - 1) * (.5 - .5 * Math.cos(time * .045));
    focus = mix(focus, look ?? (cam < -.98 ? stroll : 0), follow(look === null ? .9 : 3.2));
    dark = Math.abs(night - dark) < .004 ? night : mix(dark, night, follow(5));
    apart = mix(apart, open3d ? 1 : 0, follow(6));
    built = still ? 9 : built + dt;
    yaw = mix(yaw, aimYaw, follow(10)); pitch = mix(pitch, aimPitch, follow(10)); sway = mix(sway, pointer, follow(4));

    const ratio = Math.min(devicePixelRatio || 1, kit.slow ? .75 : low ? 1.75 : 2) * scale, width = canvas.clientWidth, tall = canvas.clientHeight, w = Math.round(width * ratio), h = Math.round(tall * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const from = Math.floor(cam), part = cam - from, a = frameFor(from, width, tall), b = part ? frameFor(from + 1, width, tall) : a, v = {};
    for (const key in a) v[key] = mix(a[key], b[key], part);
    const arc = Math.sin(part * Math.PI), Y = v.yaw + yaw + sway * .07 + (from < 0 ? 0 : arc * .34), P = clamp(v.pitch + pitch + arc * .05, .02, 1.1), d = v.d + (from < 0 ? 0 : arc * 1.6);
    const eye = [v.x + Math.sin(Y) * Math.cos(P) * d, v.y + Math.sin(P) * d, Math.cos(Y) * Math.cos(P) * d], at = [v.x, v.y, 0];
    const roots = [{node: room.root}];
    [...room.root.kids, ...room.lamps.kids].forEach(kid => { kid.hidden = kid.p[0] !== 0 && Math.abs(kid.p[0] - v.x) > v.reach * 2; });
    machines.forEach((machine, k) => {
      if (Math.abs(k * PITCH - v.x) > v.reach + 3) return;
      machine.tick(time + 3.4, dt);
      /* ci si monta all'apertura e mentre la telecamera arriva */
      const start = 1.2 * Math.pow(1 - ease((built - .25 - Math.abs(k - focus) * .18) / 1.5), 2), arriving = from >= -1 && k === from + 1 && part ? Math.sin(Math.pow(part, .8) * Math.PI) * .75 : 0;
      roots.push({node: machine.root, explode: start + arriving + (k === near ? apart : 0)}, {node: signs[k].node});
    });
    room.bulbs.forEach(bulb => { bulb.glow[3] = .1 + 2.4 * dark; });
    /* nella veduta d'insieme le lampade si alzano per lasciare libero il titolo */
    room.lamps.p[1] = 4 * (1 - ease(cam + 1));
    kit.render(roots, {eye, at, fov: FOV, shift: [v.sx, v.sy], center: v.x, reach: v.reach}, {night: dark, time});
    if (!still) request();
  }
  function request() {
    if (queued || !ready || !visible) return;
    queued = true;
    /* senza scheda grafica si ridisegna solo a scorrimento finito */
    if (kit.slow) setTimeout(() => frame(performance.now()), 140); else requestAnimationFrame(frame);
  }

  /* ---------- comandi ---------- */
  function toggle(value) { open3d = value; explode.setAttribute('aria-pressed', value); explode.textContent = value ? 'Rimonta' : 'Smonta'; request(); }
  explode.addEventListener('click', () => toggle(!open3d));
  const shine = () => { root.classList.toggle('night', night === 1); light.setAttribute('aria-pressed', night === 0); request(); };
  light.addEventListener('click', () => { night = 1 - night; shine(); });
  shine();
  drawers.forEach(({link, i}) => {
    const show = () => { if (i < cards.length) { look = i; request(); } };
    link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(); });
    link.addEventListener('focus', show);
  });
  $('index').addEventListener('pointerleave', () => { look = null; });
  $('index').addEventListener('focusout', () => { look = null; });
  intro.addEventListener('focusin', () => { if (place() > .05) lab.scrollIntoView({behavior: 'instant'}); });
  canvas.addEventListener('pointerdown', event => { drag = {x: event.clientX, y: event.clientY, yaw: aimYaw, pitch: aimPitch, moved: false}; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') pointer = event.clientX / innerWidth * 2 - 1;
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (drag.moved) { aimYaw = clamp(drag.yaw - dx * .006, -1.15, 1.0); aimPitch = clamp(drag.pitch + dy * .004, -.12, .75); request(); }
  });
  canvas.addEventListener('pointerup', () => {
    if (drag && !drag.moved && active >= 0) {
      machines[active].poke();
      if (still) for (let k = 0; k < 90; k++) machines[active].tick(time += .05, .05);
      request();
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  /* la telescrivente ascolta la tastiera vera */
  addEventListener('keydown', event => {
    if (!visible || !ready || active < 0 || !machines[active].type || event.ctrlKey || event.metaKey || event.altKey || !/^[a-z]$/i.test(event.key) || event.target.closest('input,textarea,select')) return;
    machines[active].type(event.key.toUpperCase());
  });
  addEventListener('scroll', request, {passive: true});
  const watch = new ResizeObserver(measure);
  [stage, ...intro.children, ...cards].forEach(item => watch.observe(item));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = performance.now(); request(); }).observe(lab);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  /* ---------- costruzione, un pezzo alla volta per non bloccare la pagina ---------- */
  const pause = () => new Promise(done => setTimeout(done));
  (async () => {
    const fonts = Promise.all(['400', '600', '700', '800'].map(weight => document.fonts.load(`${weight} 40px Anybody`))).catch(() => {});
    await pause();
    room = window.LabMachines.room(kit, cards.length, PITCH);
    for (const [i, card] of cards.entries()) {
      const machine = window.LabMachines.build(kit, nameOf(card));
      machine.root.p = [i * PITCH, 0, 0];
      machines.push(machine);
      signs.push(window.LabMachines.sign(kit, nameOf(card).replace(/-inator$/, ''), i * PITCH, 5.4));
      await pause();
    }
    kit.seal();
    const paint = () => { [...machines, ...signs].forEach(item => item.paint()); request(); };
    await Promise.race([fonts, new Promise(done => setTimeout(done, 1800))]);
    paint(); measure();
    ready = true; last = performance.now();
    lab.classList.add('lit');
    request();
    document.fonts.ready.then(paint);
  })();
})();
