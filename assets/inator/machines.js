/* Le macchine delle schede. Chiave = nome dello strumento, senza -inator; ogni altro nome riceve `prototype`.
   Ogni macchina restituisce {root, tick(t, dt), poke(), paint()}; i pezzi con `tap` rispondono da soli al clic, `hint` lo dice
   a chi guarda e `key(tasto)` fa lo stesso dalla tastiera. `poke` è il clic su tutto il resto. root poggia su y = 0 e guarda verso +z;
   `ex` è lo spostamento da cui un pezzo arriva al suo posto. `view` è il punto da cui è stato disegnato il progetto:
   angoli, centro del foglio e quante unità stanno nella sua larghezza; coincide con l'immagine della homepage.
   `close` è quanto ci si avvicina a macchina finita. */
window.LabMachines = (() => {
  'use strict';
  const {lathe, cyl, pipe, ball, torus, box, prism, rounded, circle, gear, tube, ring, quad, moved} = window.LabEngine.shapes;
  const {PI, sin, cos, max, min, abs, floor, round, pow} = Math, TAU = PI * 2, FLAT = [-PI / 2, 0, 0], SIDE = [0, 0, -PI / 2], TURN = [0, PI / 2, 0];
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const span = (n, make) => Array.from({length: n}, (_, i) => make(i));

  /* ---------- materiali ---------- */
  const enamel = c => ({c, rough: .2}), metal = (c, rough) => ({c, rough, metal: 1});
  const RED = enamel('#d2301c'), CREAM = enamel('#eee4cc'), PETROL = enamel('#125468'), MUSTARD = enamel('#e09a12'), GREEN = enamel('#2c6a4c'), BLUE = enamel('#1f56a8'), PLUM = enamel('#74407a'), WHITE = enamel('#f3f1ea');
  const BLACK = {c: '#17181a', rough: .42}, RUBBER = {c: '#1b1c1d', rough: .85}, FELT = {c: '#21483d', rough: .95}, PAPER = {c: '#f5f0e3', rough: .9};
  const BRASS = metal('#dcaa4c', .22), OLDBRASS = metal('#b8893c', .36), STEEL = metal('#c4cacd', .3), CHROME = metal('#e9edee', .09), IRON = metal('#61676a', .48), COPPER = metal('#cf7b4d', .26);
  const WALNUT = {c: '#6d3f22', rough: .38, kind: 2}, MARBLE = {c: '#e9e7e1', rough: .14};
  const GLASS = {glass: true, c: '#e2f4ee', a: 0}, PRINT = {kind: 1, rough: .55}, LIT = {kind: 1, rough: .3, glow: .16}, DECAL = {decal: true, kind: 1, rough: .4, a: 1};
  const lamp = c => ({c, rough: .25, glow: .5}), liquid = c => ({glass: true, c, a: .72});

  const face = '"Instrument Sans","Bahnschrift","DIN Alternate",sans-serif';
  const type = (g, text, x, y, size, {color = '#16201d', weight = 700, align = 'center', stretch = 'normal', width} = {}) => {
    if ('fontStretch' in g) g.fontStretch = stretch;
    g.font = `${weight} ${size}px ${face}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
    width ? g.fillText(text, x, y, width) : g.fillText(text, x, y);
  };
  const fill = (g, color, x, y, w, h, r = 0) => { g.fillStyle = color; g.beginPath(); r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
  /* targhetta d'ottone con il nome */
  const badge = (k, parent, name, p, r = [0, 0, 0], w = 1) => {
    const label = k.screen(512, 80, (g, W, H) => { fill(g, '#d9ab54', 0, 0, W, H); g.strokeStyle = '#5b3d12'; g.lineWidth = 4; g.strokeRect(9, 9, W - 18, H - 18); type(g, name, W / 2, H / 2 + 3, 42, {color: '#3a2508', weight: 700, stretch: 'expanded', width: W - 60}); });
    k.part(parent, {p, r, tex: label}, [[box(w + .03, w * .156 + .03, .02, .008), OLDBRASS, [0, 0, -.011]], [quad(w, w * .156), {kind: 1, rough: .32, metal: .1}, [0, 0, .001]]]);
    return label;
  };
  const feet = (x, z, h = .1, r = .11) => [[-x, z], [x, z], [-x, -z], [x, -z]].map(([a, b]) => [cyl(r, h), RUBBER, [a, 0, b]]);
  const knob = (r, h, body = BLACK) => [[cyl(r, h * .55, .01), CHROME], [prism(span(48, i => { const a = i / 48 * TAU, q = r * (i % 2 ? .9 : .82); return [q * cos(a), q * sin(a)]; }), h, .012), body, [0, h * .7, 0], [PI / 2, 0, 0]], [box(r * .12, .012, r * .7, .004), WHITE, [0, h * 1.21, r * .4]]];
  const screws = list => list.map(([x, y, z]) => [cyl(.028, .018, .006, 14), CHROME, [x, y, z], [PI / 2, 0, 0]]);

  /* ================= Spelling: telescrivente che compita ================= */
  const CITIES = 'Ancona,Bologna,Cremona,Domodossola,Empoli,Firenze,Genova,Acca,Imola,Jolly,Kappa,Livorno,Milano,Napoli,Otranto,Palermo,Quadro,Roma,Sassuolo,Torino,Umbria,Verona,Doppia v,Xilofono,Yogurt,Zurigo'.split(',');
  function spelling(k) {
    const root = k.part(), base = k.part(root, {}, [
      [prism(rounded([[1.2, .1], [1.2, .36], [.08, .84, .1], [-.02, 1.02, .08], [-1.12, 1.02], [-1.12, .1]], .09), 3.1, .035), RED, [0, 0, 0], [0, -PI / 2, 0]],
      [box(3.16, .05, 2.36, .02), CHROME, [0, .13, .04]], ...feet(1.3, .95),
      [box(1.1, .03, .5, .01), BLACK, [0, 1.025, -.8]]
    ]);
    const plate = badge(k, root, 'Spelling-inator', [-.86, .245, 1.206], [0, 0, 0], .9);
    /* tastiera */
    const board = k.part(root, {p: [0, .605, .62], r: [.405, 0, 0], ex: [0, .9, 1.1]}, [[box(2.72, .06, .98, .03), BLACK, [0, .01, 0]], [cyl(.055, .06), CHROME, [-.62, .02, .43]], [cyl(.055, .06), CHROME, [.62, .02, .43]], [box(1.3, .07, .15, .035), CREAM, [0, .12, .43]]]);
    const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], keys = {};
    const letters = k.screen(640, 192, g => rows.forEach((row, y) => [...row].forEach((letter, x) => { fill(g, y === 1 && x === 0 ? '#e09a12' : '#f3ecd9', x * 64, y * 64, 64, 64); type(g, letter, x * 64 + 32, y * 64 + 34, 40, {weight: 600}); })));
    rows.forEach((row, y) => [...row].forEach((letter, x) => {
      keys[letter] = k.part(board, {p: [(x - (row.length - 1) / 2) * .258 + (y - 1) * .04, .13, -.33 + y * .25], tex: letters}, [
        [cyl(.034, .12), STEEL, [0, -.12, 0]], [lathe([[0, 0], [.1, 0], [.112, .02], [.108, .05], [.09, .056]], 28), CHROME], [ring(0, .094, 28), {kind: 1, rough: .22}, [0, .05, 0], FLAT, 1, [x / 10, y / 3, (x + 1) / 10, (y + 1) / 3]]]);
      keys[letter].tap = () => strike(letter);
    }));
    /* tabellone a palette */
    const tower = k.part(root, {p: [0, 1.0, -.52], r: [-.1, 0, 0], ex: [0, 1.3, -.2]}, [
      [prism(rounded([[-1.36, 0], [1.36, 0], [1.36, 1.18], [-1.36, 1.18]], .16), .74, .04), CREAM, [0, .02, 0]],
      [prism(rounded([[-1.24, 0], [1.24, 0], [1.24, .96], [-1.24, .96]], .07), .06, .02), BLACK, [0, .13, .38]],
      ...span(9, i => [box(.012, .5, .03, .004), BLACK, [1.365, .62, -.24 + i * .06]]), ...screws([[-1.3, .08, .37], [1.3, .08, .37], [-1.3, 1.14, .37], [1.3, 1.14, .37]])]);
    let shown = 'I', word = 'IMOLA', flip = 1, before = {shown: ' ', word: ''};
    const flap = (g, text, x, y, w, h, size, v) => {
      fill(g, '#1f2224', x, y, w, h, 7); fill(g, '#2a2e30', x, y, w, h / 2, 7);
      g.save(); g.translate(x + w / 2, y + h / 2); g.scale(1, max(.06, abs(cos(v * PI)))); type(g, text, 0, size * .05, size, {color: '#f6efdc', weight: 600}); g.restore();
      fill(g, '#0a0b0b', x, y + h / 2 - 1.5, w, 3);
    };
    const display = k.screen(1024, 400, g => {
      fill(g, '#0d0e0f', 0, 0, 1024, 400);
      const letter = flip < .5 ? before.shown : shown;
      flap(g, letter, 24, 24, 250, 352, 270, flip < 1 ? flip : 0);
      type(g, 'come', 300, 92, 72, {color: '#e8b23c', weight: 500, align: 'left'});
      span(11, i => {
        const local = clamp(flip * 2.2 - i * .1), target = word[i] || ' ', old = before.word[i] || ' ';
        const glyph = local >= 1 ? target : local <= 0 ? old : 'AQEKOMRTSI'[floor(local * 9 + i) % 10];
        flap(g, glyph, 298 + i * 64.5, 190, 58, 150, 66, local > 0 && local < 1 ? local * 3 % 1 : 0);
      });
    });
    k.part(tower, {p: [0, .61, .415], tex: display}, [[quad(2.36, .9), {kind: 1, rough: .35, glow: .07}]]);
    k.part(tower, {p: [0, .61, .43]}, [[quad(2.36, .9), {glass: true, c: '#ffffff', a: .01}]]);
    /* giostra dei sette alfabeti */
    const colors = [RED, MUSTARD, GREEN, PETROL, WHITE, COPPER, BLACK];
    k.part(root, {p: [.45, 2.2, -.55], ex: [.5, 1.9, 0]}, [[box(.07, .52, .3, .03), BRASS, [-.62, .18, 0]], [box(.07, .52, .3, .03), BRASS, [.62, .18, 0]], [cyl(.035, 1.5, .01), CHROME, [-.75, .3, 0], SIDE], [ball(.085), RED, [.8, .3, 0]]]);
    const discs = colors.map((color, i) => k.part(root, {p: [-.03 + i * .16, 2.5, -.55], ex: [.5 + (i - 3) * .12, 1.9, 0]}, [[gear(26, .32, .055), color, [0, 0, 0], TURN], [cyl(.12, .1), BRASS, [-.05, 0, 0], SIDE]]));
    /* tromba */
    const bell = [...span(15, i => { const t = i / 14; return [.05 + .1 * t + .5 * pow(t, 4.5), t * 1.18]; })];
    const horn = k.part(root, {p: [-1.05, 1.98, -.35], r: [.92, -.42, 0], ex: [-1.1, 1.6, .3]}, [
      [lathe([...bell, [.665, 1.19], [.655, 1.205]], 56), BRASS], [lathe([...bell.map(([r, y]) => [r - .012, y + .004])].reverse(), 56), BRASS], [torus(.655, .02, 56), BRASS, [0, 1.19, 0]], [torus(.075, .022, 24), RED, [0, .1, 0]]]);
    k.part(root, {ex: [-1.1, 1.6, .3]}, [[tube([[-1.05, 1.98, -.35], [-1.0, 1.86, -.5], [-1.02, 1.7, -.62], [-1.2, 1.5, -.72], [-1.5, 1.35, -.72], [-1.62, 1.12, -.7], [-1.62, .8, -.66], [-1.52, .62, -.6]], .05), BRASS], [cyl(.12, .1), OLDBRASS, [-1.63, .62, -.6], [0, 0, -PI / 2]]]);
    /* ruotismi sul fianco */
    const wheels = [[.42, 28, .5, -.35, 1], [.21, 14, 1.0, .06, -2], [.3, 20, .52, .37, 2.8]].map(([r, teeth, y, z, speed]) => ({speed, node: k.part(root, {p: [1.64, y, z], ex: [.9, 0, 0]}, [[gear(teeth, r, .06), BRASS, [0, 0, 0], TURN], [cyl(.045, .14), STEEL, [-.08, 0, 0], SIDE]])}));
    /* nastro di carta stampato */
    k.part(root, {ex: [0, 1.6, -.6]}, [[cyl(.2, .5, .01), PAPER, [-.25, 1.28, -1.16], SIDE], [cyl(.04, .72), CHROME, [-.36, 1.28, -1.16], SIDE]]);

    let index = 0, next = .6, press = null, pressed = 0, clock = 0, spin = 0, say = 'INATOR';
    const speak = letter => { before = {shown, word}; shown = letter; word = CITIES[letter.charCodeAt(0) - 65].toUpperCase(); flip = 0; press = letter; pressed = clock; };
    /* chi preme un tasto ha il tempo di leggerlo prima che la macchina riprenda da sola */
    const strike = letter => { speak(letter); next = clock + 9; };
    return {
      root, hint: 'Clicca o digita una lettera, trascina per girarla', key(letter) { keys[letter] && strike(letter); }, paint() { letters.redraw(); display.redraw(); plate.redraw(); },
      poke() { next = clock; },
      tick(t, dt) {
        clock = t;
        if (dt && t >= next) { speak(say[index++ % say.length]); next = t + 2.3; }
        if (flip < 1) { flip = min(1, flip + dt / .7); display.redraw(); }
        const since = t - pressed;
        for (const letter in keys) keys[letter].p[1] = .13 - (letter === press ? .055 * (since < .08 ? since / .08 : max(0, 1 - (since - .16) / .12)) : 0);
        spin += dt * (.25 + 5 * max(0, 1 - since / .7));
        wheels.forEach(({node, speed}) => { node.r = [spin * speed, 0, 0]; });
        discs.forEach((disc, i) => { disc.r = [spin * (i % 2 ? -.7 : .7) + i, 0, 0]; });
        const beat = press ? max(0, 1 - since / .9) * sin(since * 38) : 0;
        horn.s = [1 + beat * .035, 1 - beat * .02, 1 + beat * .035];
      }
    };
  }

  /* ================= Crono: scheletrato sotto campana, segna l'ora vera ================= */
  function crono(k) {
    const root = k.part(), turned = [[0, 0], [1.36, 0], [1.42, .05], [1.42, .13], [1.34, .18], [1.3, .24], [1.34, .29], [1.33, .36], [1.26, .4], [0, .4]];
    k.part(root, {}, [[lathe(turned, 72), {...WALNUT, rough: .22}, [0, .08, 0]], [torus(1.3, .025, 72), BRASS, [0, .49, 0]], ...span(4, i => [ball(.11), BRASS, [cos(i * PI / 2 + PI / 4) * 1.15, .09, sin(i * PI / 2 + PI / 4) * 1.15]]), [cyl(1.16, .03, .01, 64), FELT, [0, .47, 0]]]);
    const plate = badge(k, root, 'Crono-inator', [0, .235, 1.44], [0, 0, 0], .74);
    /* castello: due platine, quattro colonnine */
    const outline = rounded([[-.62, 0], [.62, 0], [.5, .62, .2], [.62, 1.5, .3], [0, 2.02, .3], [-.62, 1.5, .3], [-.5, .62, .2]], .06, 8);
    for (const [z, ex] of [[-.3, -.9], [.1, .35]]) k.part(root, {p: [0, .52, z], ex: [0, .2, ex]}, [
      [tube(outline.map(([x, y]) => [x, y, 0]), .035, {closed: true, straight: true}), BRASS], [box(1.12, .06, .04, .012), BRASS, [0, .5, 0]], [box(1.2, .06, .04, .012), BRASS, [0, 1.12, 0]], [box(.06, 1.94, .04, .012), BRASS, [0, .98, 0]], ...screws([[0, .5, .03], [0, 1.12, .03], [-.5, 1.12, .03], [.5, 1.12, .03]])]);
    k.part(root, {p: [0, .52, 0], ex: [0, .2, -.2]}, [[-.55, .06], [.55, .06], [-.52, 1.5], [.52, 1.5]].map(([x, y]) => [lathe([[0, 0], [.04, 0], [.04, .05], [.025, .08], [.045, .2], [.025, .32], [.04, .35], [.04, .4], [0, .4]], 20), CHROME, [x, y, -.3], [PI / 2, 0, 0]]));
    /* treno del tempo: raggi e denti reali, ognuna ingrana con la successiva */
    const train = [[0, .34, .46, 40, -.2, 1], [.34, .82, .13, 11, -.2, -40 / 11], [.34, .82, .36, 30, -.08, -40 / 11], [-.08, 1.05, .12, 10, -.08, 120 / 11], [-.08, 1.05, .32, 28, .0, 120 / 11], [-.3, 1.42, .11, 10, .0, -120 / 11 * 2.8]].map(([x, y, r, teeth, z, ratio], i) => ({ratio, node: k.part(root, {p: [x, .52 + y, z], ex: [x * .9, .2 + (y - .8) * .5, -.35 + i * .12]}, [[gear(teeth, r, .045, 5), i % 2 ? STEEL : BRASS], [cyl(.022, .46, .004, 14), STEEL, [0, 0, -.2], [PI / 2, 0, 0]], [cyl(.035, .03, .008, 14), RED, [0, 0, .03], [PI / 2, 0, 0]]])}));
    const escape = k.part(root, {p: [-.3, 1.94, .0], ex: [-.4, .8, 0]}, [[prism(span(45, i => { const a = i / 45 * TAU - (i % 3 === 0 ? .06 : 0), r = i % 3 === 0 ? .24 : .17; return [r * cos(a), r * sin(a)]; }), .035, .006, .12), COPPER], [box(.26, .03, .025, .006), COPPER], [box(.03, .26, .025, .006), COPPER]]);
    const anchor = k.part(root, {p: [0, 2.36, .02], ex: [0, .9, 0]}, [[tube([[-.34, -.2, 0], [-.26, -.06, 0], [0, .02, 0], [.12, -.1, 0], [.14, -.24, 0]], .022), STEEL], [cyl(.05, .1), RED, [0, 0, -.05], [PI / 2, 0, 0]]]);
    /* pendolo */
    const pendulum = k.part(root, {p: [0, 2.36, -.42], ex: [0, .3, -.9]}, [[cyl(.014, 1.55, .003, 12), CHROME, [0, -1.55, 0]], [lathe([[0, -.045], [.17, -.03], [.21, 0], [.17, .03], [0, .045]], 40), BRASS, [0, -1.52, 0], [PI / 2, 0, 0]], [torus(.2, .014, 40), RED, [0, -1.52, 0], [PI / 2, 0, 0]]]);
    /* quadrante ad anello e anello delle 24 ore */
    const hours = k.screen(768, 768, (g, W) => {
      g.clearRect(0, 0, W, W); fill(g, '#f7f3e6', 0, 0, W, W);
      g.translate(W / 2, W / 2);
      span(60, i => { g.save(); g.rotate(i / 60 * TAU); fill(g, '#16201d', i % 5 ? -2 : -5, -372, i % 5 ? 4 : 10, i % 5 ? 18 : 30); g.restore(); });
      span(12, i => { const a = (i + 1) / 12 * TAU; type(g, i + 1, sin(a) * 292, -cos(a) * 292 + 3, 78, {weight: 600}); });
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    const dial = k.part(root, {p: [0, 1.98, .3], ex: [0, .5, 1.1], tex: hours}, [[ring(.42, .72, 72), {kind: 1, rough: .18}, [0, 0, .012]], [prism(circle(.735, 72), .03, .008, .41), BRASS, [0, 0, -.008]], [torus(.735, .022, 72), BRASS, [0, 0, .01], [PI / 2, 0, 0]], [torus(.42, .014, 60), BRASS, [0, 0, .012], [PI / 2, 0, 0]], [box(.05, .3, .03, .01), BRASS, [0, -.86, -.06]]]);
    const zones = k.screen(1024, 1024, (g, W) => {
      fill(g, '#125468', 0, 0, W, W); g.beginPath(); g.fillStyle = '#0a2b38'; g.moveTo(W / 2, W / 2); g.arc(W / 2, W / 2, W / 2, 0, PI); g.fill();
      g.translate(W / 2, W / 2);
      span(24, i => { const a = i / 24 * TAU + PI; g.save(); g.rotate(a); type(g, i, 0, -466, 46, {color: '#f3ecd9', weight: 600}); fill(g, '#dcaa4c', 58, -500, 5, 60); g.restore(); });
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    const outer = k.part(root, {p: [0, 1.98, .3], ex: [0, .5, 1.6], tex: zones}, [[ring(.79, .95, 90), {kind: 1, rough: .2}, [0, 0, .012]], [prism(circle(.96, 90), .03, .008, .78), BRASS, [0, 0, -.008]]]);
    k.part(root, {p: [0, 2.98, .33], ex: [0, .5, 1.6]}, [[prism([[-.06, .05], [0, -.05], [.06, .05]], .03, .006), RED]]);
    const hand = (length, width, color, z) => k.part(dial, {p: [0, 0, z]}, [[prism(rounded([[-width / 2, -.12], [width / 2, -.12], [width * .36, length], [-width * .36, length]], width * .15), .016, .004), color], [cyl(width * .9, .02, .004, 24), color, [0, 0, -.01], [PI / 2, 0, 0]]]);
    const hour = hand(.4, .06, BLACK, .05), minute = hand(.63, .045, BLACK, .075), second = hand(.68, .016, RED, .1);
    k.part(dial, {p: [0, 0, .11]}, [[ball(.035), BRASS]]);
    k.part(root, {ex: [0, 2.2, 0]}, [[lathe([...span(4, i => [1.2, i * .5]), ...span(17, i => [1.2 * cos(i / 16 * PI / 2), 1.62 + 1.1 * sin(i / 16 * PI / 2)])], 64), GLASS, [0, .5, 0]], [ball(.09), BRASS, [0, 3.28, 0]], [cyl(.045, .06), BRASS, [0, 3.2, 0]]]);
    let drive = 0, rush = 0;
    return {
      root, paint() { hours.redraw(); zones.redraw(); plate.redraw(); }, poke() { rush = 1; },
      tick(t, dt) {
        const now = new Date(), ms = now.getMilliseconds() / 1000, snap = ms < .12 ? ms / .12 - 1 : 0, s = now.getSeconds() + snap, m = now.getMinutes() + s / 60, h = now.getHours() + m / 60;
        rush = max(0, rush - dt / 2.4);
        const extra = ease(rush) * 12;
        second.r = [0, 0, -s / 60 * TAU]; minute.r = [0, 0, -(m / 60 + extra) * TAU]; hour.r = [0, 0, -(h + extra) / 12 * TAU]; outer.r = [0, 0, (h + extra) / 24 * TAU + PI];
        drive += dt * (.05 + rush * 1.2);
        train.forEach(({node, ratio}) => { node.r = [0, 0, drive * ratio]; });
        const swing = sin(t * PI) * .13;
        pendulum.r = [0, 0, swing]; anchor.r = [0, 0, swing * 1.1]; escape.r = [0, 0, -(floor(t) + ease(clamp((t % 1) * 5))) * TAU / 15];
      }
    };
  }

  /* ================= Convert: bilancia analitica ================= */
  const EQUALS = [['1 kg', '2,205 lb'], ['1 km', '0,621 mi'], ['1 l', '0,264 gal'], ['100 °C', '212 °F'], ['1 cv', '0,735 kW'], ['1 GB', '1000 MB']];
  function convert(k) {
    const root = k.part();
    k.part(root, {}, [[box(3.3, .34, 1.7, .05), WALNUT, [0, .27, 0]], [box(3.42, .07, 1.82, .025), WALNUT, [0, .12, 0]], [box(3.1, .05, 1.5, .02), MARBLE, [0, .465, 0]], ...feet(1.45, .72, .09), [box(1.34, .24, .03, .02), BLACK, [-.72, .28, .85]], [box(1.0, .2, .05, .02), {...WALNUT, c: '#82502d'}, [.98, .28, .84]], [ball(.045), BRASS, [.98, .28, .89]]]);
    const plate = badge(k, root, 'Convert-inator', [.98, .13, .92], [0, 0, 0], .55);
    let step = 0, mix = 1;
    const tubes = k.screen(1024, 176, g => {
      fill(g, '#0c0a09', 0, 0, 1024, 176);
      const [a, b] = EQUALS[step % EQUALS.length], text = `${a} = ${b}`;
      g.shadowColor = '#ff7a1c'; g.shadowBlur = 26; g.globalAlpha = .25 + .75 * mix;
      type(g, text, 512, 94, 108, {color: '#ffb469', weight: 300, width: 960}); g.shadowBlur = 0; g.globalAlpha = 1;
    });
    k.part(root, {p: [-.72, .28, .868], tex: tubes}, [[quad(1.24, .2), {kind: 1, rough: .15, glow: .42}]]);
    /* colonna */
    k.part(root, {ex: [0, .3, -.3]}, [[lathe([[0, 0], [.34, 0], [.36, .04], [.3, .09], [.2, .12], [.12, .2], [.095, .3], [.085, 1.2], [.1, 1.34], [.15, 1.38], [.15, 1.44], [.09, 1.5], [.075, 1.72], [.12, 1.8], [.12, 1.9], [0, 1.9]], 40), BRASS, [0, .49, -.1]], ...span(10, i => { const a = i / 10 * TAU; return [cyl(.012, .9, .003, 8), OLDBRASS, [cos(a) * .092, .82, sin(a) * .092 - .1]]; })]);
    const scale = k.screen(512, 128, g => { fill(g, '#f6f0df', 0, 0, 512, 128); span(41, i => { const a = (i - 20) * .034; g.save(); g.translate(256, 620); g.rotate(a); fill(g, i === 20 ? '#d2301c' : '#16201d', i % 5 ? -1.5 : -3, -590, i % 5 ? 3 : 6, i % 5 ? 28 : 50); g.restore(); }); });
    k.part(root, {p: [0, 1.02, .04], ex: [0, .2, .8], tex: scale}, [[quad(.72, .18), PRINT, [0, 0, .016]], [box(.76, .22, .03, .01), BRASS]]);
    /* giogo: traliccio */
    const beam = k.part(root, {p: [0, 2.36, -.02], ex: [0, 1.1, 0]}, [
      ...[-1, 1].flatMap(d => [[tube([[0, .2, 0], [d * .7, .1, 0], [d * 1.3, .01, 0]], t => .032 - .012 * t), BRASS], [tube([[0, -.12, 0], [d * .7, -.05, 0], [d * 1.3, 0, 0]], t => .03 - .012 * t), BRASS], ...span(5, i => { const x = .14 + i * .22; return [tube([[d * x, -.1 + i * .02, 0], [d * (x + .11), .17 - i * .028, 0], [d * (x + .22), -.085 + i * .02, 0]], .013, {straight: true, seg: 8}), BRASS]; }), [cyl(.05, .16), STEEL, [d * 1.3, 0, -.08], [PI / 2, 0, 0]], [cyl(.05, .1), CHROME, [d * 1.36, 0, 0], [0, 0, -d * PI / 2]]]),
      [cyl(.13, .14, .02), BRASS, [0, .02, -.07], [PI / 2, 0, 0]], [cyl(.07, .18, .02), RED, [0, .02, -.09], [PI / 2, 0, 0]], [prism([[-.016, 0], [0, -1.3], [.016, 0]], .012, .002), BLACK, [0, 0, .11]], [ball(.06), BRASS, [0, .3, 0]], [cyl(.015, .12), BRASS, [0, .2, 0]]]);
    /* piatti: restano verticali mentre il giogo oscilla */
    const pan = side => k.part(root, {p: [side * 1.3, 2.36, -.02], ex: [side * .7, .5, 0]}, [
      [torus(.05, .012, 20), STEEL, [0, -.03, 0], [PI / 2, 0, 0]], [cyl(.035, .06), BRASS, [0, -.14, 0]],
      ...span(3, i => { const a = i / 3 * TAU + .5; return [tube([[0, -.12, 0], [cos(a) * .5, -1.34, sin(a) * .5]], .009, {straight: true, seg: 6}), OLDBRASS]; }),
      [lathe([[0, -1.44], [.3, -1.43], [.5, -1.37], [.54, -1.33], [.52, -1.335], [.3, -1.4], [0, -1.41]], 48), BRASS]]);
    const left = pan(-1), right = pan(1);
    const mass = (r, h, tone = BRASS) => lathe([[0, 0], [r, 0], [r * 1.03, h * .06], [r * 1.03, h * .56], [r * .9, h * .64], [r * .32, h * .69], [r * .24, h * .78], [r * .42, h * .86], [r * .42, h * .94], [r * .2, h], [0, h]], 32);
    k.part(left, {p: [0, -1.4, 0]}, [[mass(.2, .5), BRASS, [0, 0, 0]]]);
    const stamp = k.screen(256, 128, g => { fill(g, '#125468', 0, 0, 128, 128); fill(g, '#d2301c', 128, 0, 128, 128); type(g, 'lb', 64, 68, 76, {color: '#f3ecd9'}); type(g, 'lb', 192, 68, 76, {color: '#f3ecd9'}); });
    k.part(right, {p: [0, -1.4, 0], tex: stamp}, [[box(.27, .27, .27, .03), {kind: 1, rough: .3}, [-.17, .135, .05], [0, .3, 0], 1, [0, 0, .5, 1]], [box(.27, .27, .27, .03), {kind: 1, rough: .3}, [.17, .135, -.02], [0, -.25, 0], 1, [.5, 0, 1, 1]], [box(.13, .13, .13, .02), MUSTARD, [0, .335, 0], [0, .6, 0]]]);
    /* pesiera e cilindro graduato */
    k.part(root, {ex: [-.4, .1, .9]}, [[box(1.16, .1, .3, .02), WALNUT, [-.95, .54, .52]], ...span(6, i => [mass(.095 - i * .012, .27 - i * .032), i % 2 ? CHROME : BRASS, [-1.4 + i * .185, .585, .52]])]);
    const marks = k.screen(64, 256, g => { g.clearRect(0, 0, 64, 256); span(16, i => fill(g, '#ffffff', 0, 12 + i * 15, i % 5 ? 26 : 48, 3)); });
    k.part(root, {p: [1.2, .49, .42], ex: [.6, .1, .8]}, [[cyl(.19, .05), WHITE], [pipe(.135, .115, .86, 32), GLASS, [0, .05, 0]]]);
    const level = k.part(root, {p: [1.2, .55, .42], ex: [.6, .1, .8]}, [[cyl(.113, 1, .01, 28), liquid('#d2301c')]]);
    k.part(root, {p: [1.2, .97, .56], ex: [.6, .1, .8], tex: marks}, [[quad(.12, .7), DECAL]]);

    let tilt = .1, speed = 0, next = 3.2, clock = 0;
    const change = () => { step++; mix = 0; speed += step % 2 ? .75 : -.75; next = clock + 4.2; };
    return {
      root, paint() { [tubes, scale, stamp, marks, plate].forEach(item => item.redraw()); }, poke: change,
      tick(t, dt) {
        clock = t;
        if (dt && t > next) change();
        if (mix < 1) { mix = min(1, mix + dt * 2.5); tubes.redraw(); }
        speed += (-tilt * 9 - speed * .75) * dt; tilt += speed * dt;
        beam.r = [0, 0, tilt];
        left.p = [-1.3 * cos(tilt), 2.36 - 1.3 * sin(tilt), -.02]; right.p = [1.3 * cos(tilt), 2.36 + 1.3 * sin(tilt), -.02];
        left.r = [0, 0, -speed * .09]; right.r = [0, 0, -speed * .09];
        level.s = [1, .45 + .22 * sin(t * .5) + tilt * .3, 1];
      }
    };
  }

  /* ================= Qreator: plotter che disegna il QR vero del sito ================= */
  const QR = '1fc4c47f 105e0441 175f555d 175eb85d 174b535d 104e5141 1fd5557f 1f0000 1058cace 14ace6b6 1d68fd30 ca65778 18cc1761 1ea86f73 156ba81c 171846f5 1e78a0c 12aebe77 1e6c2e19 14b77050 15c009f7 136d18 1fca3b5c 10413312 1744d7fa 174bbd8d 174d28fe 104042dd 1fdcbab4'
    .split(' ').map(row => parseInt(row, 16).toString(2).padStart(29, '0'));
  function qreator(k) {
    const root = k.part(), lean = .62;
    k.part(root, {}, [...[-1, 1].flatMap(d => [[tube([[d * 1.38, .06, 1.0], [d * 1.38, .12, .2], [d * 1.38, .1, -.95]], .05), IRON], [tube([[d * 1.38, .1, -.9], [d * 1.38, 1.55, -.72]], .05, {straight: true}), IRON], [tube([[d * 1.38, .1, .9], [d * 1.38, .42, .92]], .05, {straight: true}), IRON], [ball(.075), RUBBER, [d * 1.38, .07, 1.0]], [ball(.075), RUBBER, [d * 1.38, .07, -.95]], [cyl(.1, .1), MUSTARD, [d * 1.44, 1.52, -.72], [0, 0, d * PI / 2]]]), [tube([[-1.38, .5, -.86], [1.38, .5, -.86]], .035, {straight: true}), IRON]]);
    const deck = k.part(root, {p: [0, 1.06, .08], r: [lean, 0, 0], ex: [0, .5, 0]}, [
      [prism(rounded([[-1.62, -1.2], [1.62, -1.2], [1.62, 1.2], [-1.62, 1.2]], .16, 6), .2, .035), MUSTARD, [0, 0, 0], FLAT], [box(2.6, .03, 2.0, .01), BLACK, [0, .1, -.05]], ...[[-1.5, 1.08], [1.5, 1.08], [-1.5, -1.08], [1.5, -1.08]].map(([x, z]) => [cyl(.04, .02, .006, 16), CHROME, [x, .1, z]])]);
    /* foglio */
    const cell = 12, quiet = 4, size = (29 + quiet * 2) * cell;
    let drawn = 0;
    const sheet = k.screen(size, size, (g, W, H, from, to) => {
      if (from === undefined) { fill(g, '#faf7ee', 0, 0, W, H); from = 0; to = drawn; }
      for (let i = from; i < to; i++) { const y = floor(i / 29), x = y % 2 ? 28 - i % 29 : i % 29; if (QR[y][x] === '1') fill(g, '#14181b', (x + quiet) * cell, (y + quiet) * cell, cell + .5, cell + .5); }
    });
    const paper = k.part(deck, {p: [0, .122, -.02], ex: [0, .5, 0], tex: sheet}, [[quad(1.86, 1.86), {kind: 1, rough: .92}, [0, .004, 0], FLAT], [box(1.86, .006, 1.86, .002), PAPER]]);
    k.part(deck, {ex: [0, .6, 0]}, [[-.86, -.88], [.86, -.88], [-.86, .84], [.86, .84]].map(([x, z]) => [box(.2, .02, .09, .008), STEEL, [x, .137, z], [0, x * z > 0 ? .78 : -.78, 0]]));
    /* rotaie, viti e motori */
    k.part(deck, {ex: [0, 1.1, 0]}, [...[-1, 1].flatMap(d => [[cyl(.035, 2.14, .008), CHROME, [d * 1.36, .28, -1.07], [PI / 2, 0, 0]], [box(.16, .3, .1, .02), IRON, [d * 1.36, .22, -1.08]], [box(.16, .3, .1, .02), IRON, [d * 1.36, .22, 1.06]], [box(.02, .03, 2.0, .004), RUBBER, [d * 1.48, .24, 0]]]), [box(.26, .26, .24, .03), BLACK, [-1.36, .34, -1.24]], [box(.27, .27, .05, .02), STEEL, [-1.36, .34, -1.12]], [box(.26, .26, .24, .03), BLACK, [1.36, .34, -1.24]], [box(.27, .27, .05, .02), STEEL, [1.36, .34, -1.12]]]);
    const pulleys = [-1, 1].map(d => k.part(deck, {p: [d * 1.48, .3, -1.06], ex: [0, 1.1, 0]}, [[gear(16, .1, .05), BRASS, [0, 0, 0], TURN]]));
    const bridge = k.part(deck, {p: [0, 0, 0], ex: [0, 1.7, 0]}, [
      ...[-1, 1].flatMap(d => [[box(.26, .24, .34, .04), CREAM, [d * 1.36, .32, 0]], [cyl(.05, .3), BRASS, [d * 1.36, .28, -.15], [PI / 2, 0, 0]]]),
      [cyl(.026, 2.6, .006), CHROME, [-1.3, .42, -.09], SIDE], [cyl(.026, 2.6, .006), CHROME, [-1.3, .42, .09], SIDE], [box(2.5, .07, .03, .006), RUBBER, [0, .53, 0]], [box(.24, .24, .2, .03), BLACK, [1.42, .58, 0]], [box(.05, .25, .21, .02), STEEL, [1.29, .58, 0]]]);
    /* catena portacavi */
    const chain = span(15, () => k.part(bridge, {}, [[box(.115, .07, .13, .015), BLACK], [box(.05, .076, .05, .01), IRON]]));
    const head = k.part(bridge, {}, [[box(.36, .2, .34, .035), CREAM, [0, .44, 0]], [box(.3, .3, .08, .02), RED, [0, .42, .2]], ...screws([[-.11, .52, .245], [.11, .52, .245], [-.11, .32, .245], [.11, .32, .245]]), [cyl(.012, .28), COPPER, [.12, .52, -.06]]]);
    const pens = ['#14181b', '#d2301c', '#125468'].map((c, i) => k.part(head, {p: [-.09 + i * .09, .2, .3]}, [[lathe([[0, -.09], [.008, -.08], [.03, 0], [.034, .02], [.034, .3], [.02, .34], [0, .34]], 18), {c, rough: .3}], [cyl(.037, .05, .006, 18), CHROME, [0, .05, 0]]]));
    /* pannello comandi */
    k.part(deck, {ex: [0, .2, .7]}, [[box(2.9, .1, .1, .03), CREAM, [0, .12, 1.12]]]);
    const plate = badge(k, deck, 'Qreator-inator', [-.8, .0, 1.206], [0, 0, 0], .8);
    k.part(deck, {p: [1.2, 0, 1.2], r: [PI / 2, 0, 0], s: .7}, knob(.12, .1)); k.part(deck, {p: [.88, 0, 1.2], r: [PI / 2, 0, 0], s: .7}, knob(.12, .1, RED));
    const busy = k.part(deck, {p: [.6, 0, 1.2]}, [[ball(.05), lamp('#7dff9a')]]);
    /* rotolo di riserva */
    const roll = k.part(root, {p: [0, 1.86, -1.02], ex: [0, .8, -.6]}, [[pipe(.2, .06, 2.0), PAPER, [-1.0, 0, 0], SIDE], [cyl(.05, 2.6), CHROME, [-1.3, 0, 0], SIDE], [ball(.08), RED, [1.34, 0, 0]], [ball(.08), RED, [-1.34, 0, 0]]]);
    k.part(root, {ex: [0, .8, -.6]}, [-1, 1].map(d => [tube([[d * 1.2, 1.5, -.74], [d * 1.2, 1.7, -.98], [d * 1.2, 1.86, -1.02]], .03), IRON]));
    const module = 1.86 / 37;
    let progress = 0, hold = 0;
    return {
      root, paint() { sheet.redraw(); plate.redraw(); }, poke() { if (progress < 841) progress = min(841, progress + 87); else hold = 99; },
      tick(t, dt) {
        if (!dt && !progress) { drawn = progress = 841; sheet.redraw(); }
        if (progress < 841) progress = min(841, progress + dt * 62); else hold += dt;
        const now = floor(progress);
        if (now > drawn) { sheet.redraw(drawn, now); drawn = now; }
        const leave = clamp((hold - 6) / 1.1);
        paper.p = [0, .122, -.02 + ease(leave) * 2.3]; paper.hidden = leave >= 1;
        if (hold > 7.6) { hold = 0; progress = drawn = 0; sheet.redraw(); }
        const row = min(28, floor(progress / 29)), along = progress >= 841 ? 28 : progress % 29, x = (row % 2 ? 28 - along : along) - 14, park = clamp(hold * 1.5);
        const tx = (x * module) * (1 - park) + 1.02 * park, tz = ((row + (progress < 841 ? ease((along - 27) / 2) : 0) - 14) * module - .32) * (1 - park) - .92 * park;
        bridge.p = [0, 0, tz]; head.p = [tx, 0, 0];
        const ink = progress < 841 && QR[row][min(28, max(0, floor(x + 14)))] === '1';
        pens.forEach((pen, i) => { pen.p[1] = i === 0 && ink ? .215 : .255; });
        pulleys.forEach(p => { p.r = [tz * 9, 0, 0]; });
        roll.r = [ease(leave) * 7, 0, 0];
        busy.glow = [0, 0, 0, progress < 841 ? .7 + .5 * sin(t * 9) : .1];
        /* la catena si piega a U seguendo la testina */
        const reach = tx - -1.15, top = clamp((1.75 - reach) / 2, 0, 1.6), r = .12, total = 1.75 + PI * r;
        chain.forEach((link, i) => {
          let s = i / 14 * total;
          const lower = clamp(total - PI * r - top, .02, 9), start = -1.15;
          if (s < lower) { link.p = [start + s, .6, -.2]; link.r = [0, 0, 0]; }
          else if (s < lower + PI * r) { const a = (s - lower) / r; link.p = [start + lower + sin(a) * r, .6 + r - cos(a) * r, -.2]; link.r = [0, 0, a]; }
          else { link.p = [start + lower - (s - lower - PI * r), .6 + r * 2, -.2]; link.r = [0, 0, PI]; }
        });
      }
    };
  }

  /* ================= Subnet: centralino con 32 levette, una per bit ================= */
  const NETS = [[192, 168, 10, 77, 26], [10, 0, 42, 9, 8], [172, 16, 5, 130, 20], [192, 168, 1, 14, 30], [100, 64, 200, 3, 12]];
  function subnet(k) {
    const root = k.part();
    k.part(root, {}, [[box(3.1, 2.5, 1.2, .1, 4), PETROL, [0, 1.37, -.3]], [box(3.2, .08, 1.3, .03), CHROME, [0, .13, -.3]], ...feet(1.35, .4, .1).map(([g, m, p]) => [g, m, [p[0], p[1], p[2] - .3]]), [prism(rounded([[-1.42, -.86], [1.42, -.86], [1.42, .86], [-1.42, .86]], .06), .05, .015), CREAM, [0, 1.58, .3]], ...screws([[-1.36, 2.38, .33], [1.36, 2.38, .33], [-1.36, .78, .33], [1.36, .78, .33]]), ...span(12, i => [box(.02, .9, .03, .006), BLACK, [-1.555, 1.5, -.72 + i * .07]]), ...span(12, i => [box(.02, .9, .03, .006), BLACK, [1.555, 1.5, -.72 + i * .07]])]);
    const plate = badge(k, root, 'Subnet-inator', [-.92, .5, .305], [0, 0, 0], .84);
    let net = 0, prefix = 26, text = '';
    const readout = k.screen(1024, 160, g => {
      fill(g, '#06120e', 0, 0, 1024, 160); const [a, b, c, d] = NETS[net], bits = ((a << 24 | b << 16 | c << 8 | d) & (prefix ? -1 << 32 - prefix : 0)) >>> 0;
      const address = [24, 16, 8, 0].map(s => bits >>> s & 255).join('.');
      type(g, `${address}/${prefix}`, 30, 84, 86, {color: '#7dffb0', weight: 500, align: 'left', width: 620});
      type(g, `${(prefix > 30 ? 2 : 2 ** (32 - prefix) - 2).toLocaleString('it-IT')} host`, 994, 86, 60, {color: '#46b87a', weight: 400, align: 'right', width: 330});
    });
    k.part(root, {p: [0, 2.22, .34], ex: [0, .5, 1.3], tex: readout}, [[quad(2.6, .3), {kind: 1, rough: .15, glow: .4}, [0, 0, .012]], [box(2.7, .38, .03, .015), BLACK, [0, 0, -.006]]]);
    const print = k.screen(1024, 512, g => {
      g.clearRect(0, 0, 1024, 512);
      span(4, y => { span(8, x => type(g, 128 >> x, 118 + x * 113, 108 + y * 126, 26, {weight: 500, color: '#3a4a45'})); fill(g, '#16201d', 60, 118 + y * 126, 890, 0); });
    });
    k.part(root, {p: [0, 1.4, .33], tex: print}, [[quad(2.72, 1.36), DECAL]]);
    const bits = span(32, i => {
      const x = -1.047 + (i % 8) * .3, y = 1.9 - floor(i / 8) * .335, group = i % 8;
      const node = k.part(root, {p: [x, y, .33], ex: [(group - 3.5) * .06, (1.4 - y) * -.3, 1.0 + floor(i / 8) * .12]}, [[pipe(.05, .036, .03, 20), CHROME, [0, .06, 0], [PI / 2, 0, 0]], [prism(circle(.052, 6), .03, .005), CHROME, [0, -.075, .01]]]);
      const light = k.part(node, {p: [0, .06, .02]}, [[ball(.038, 14), lamp('#ff9a2e')]]);
      const lever = k.part(node, {p: [0, -.075, .02]}, [[lathe([[.012, 0], [.014, .06], [.026, .11], [.026, .13], [0, .142]], 14), CHROME, [0, 0, 0], [PI / 2, 0, 0]]]);
      return {light, lever, state: 0};
    });
    /* manopola del prefisso */
    k.part(root, {p: [1.12, .52, .3], ex: [.3, -.1, 1.2]}, [[ring(0, .2, 40), CREAM, [0, 0, .006]], [torus(.2, .015, 40), CHROME, [0, 0, .01], [PI / 2, 0, 0]]]);
    const dial = k.part(root, {p: [1.12, .52, .31], ex: [.3, -.1, 1.4]}, [[prism(rounded([[-.05, -.15], [.05, -.15], [.035, .16], [-.035, .16]], .02), .06, .012), RED, [0, 0, .06]], [cyl(.1, .06), BLACK, [0, 0, 0], [PI / 2, 0, 0]]]);
    /* prese e cordoni */
    const jacks = span(7, i => [-.32 + i * .17, .52, .3]);
    k.part(root, {}, jacks.map(p => [torus(.045, .016, 20, 8), BRASS, p, [PI / 2, 0, 0]]));
    const cord = (a, b, color, drop) => {
      const from = jacks[a], to = jacks[b], material = {c: color, rough: .55};
      k.part(root, {ex: [0, -.05, 1.6]}, [[tube([[from[0], from[1], .42], [from[0], from[1] - .04, .56], [(from[0] + to[0]) / 2, .52 - drop, .74], [to[0], to[1] - .04, .56], [to[0], to[1], .42]], .02), material], ...[from, to].map(p => [cyl(.034, .16), material, [p[0], p[1], .3], [PI / 2, 0, 0]])]);
    };
    cord(0, 3, '#d2301c', .3); cord(1, 5, '#e09a12', .36); cord(2, 6, '#f3f1ea', .26);
    /* sfiati e antenne sul tetto */
    const fans = [-.95, -.2].map(x => k.part(root, {p: [x, 2.69, -.3], ex: [0, .9, 0]}, [[pipe(.3, .27, .09, 40), CHROME, [0, -.03, 0]], [cyl(.27, .01), BLACK, [0, -.05, 0]]]) && k.part(root, {p: [x, 2.68, -.3], ex: [0, 1.1, 0]}, [[cyl(.07, .07), RED], ...span(5, i => [box(.2, .012, .1, .004), STEEL, [cos(i / 5 * TAU) * .15, .035, -sin(i / 5 * TAU) * .15], [.45, i / 5 * TAU, 0]])]));
    k.part(root, {ex: [0, 1.2, 0]}, [[.62, 1.0, -.12], [.85, .74, .1], [1.08, 1.16, .16]].flatMap(([x, h, a]) => [[cyl(.05, .1), BLACK, [x, 2.62, -.3]], [cyl(.013, h * .8, .003, 10), CHROME, [x, 2.66, -.3], [0, 0, -a]], [ball(.04), RED, [x + sin(a) * h * .8, 2.66 + cos(a) * h * .8, -.3]]]));
    let next = 3, clock = 0, aim = prefix;
    const change = () => { net = (net + 1) % NETS.length; aim = NETS[net][4]; next = clock + 5; };
    return {
      root, paint() { [readout, print, plate].forEach(item => item.redraw()); }, poke: change,
      tick(t, dt) {
        clock = t;
        if (dt && t > next) change();
        prefix += clamp(aim - prefix, -dt * 16, dt * 16);
        const shown = round(prefix), [a, b, c, d] = NETS[net], address = (a << 24 | b << 16 | c << 8 | d) >>> 0;
        if (`${net}/${shown}` !== text) { text = `${net}/${shown}`; const keep = prefix; prefix = shown; readout.redraw(); prefix = keep; }
        bits.forEach((bit, i) => {
          const on = i < shown, one = address >>> 31 - i & 1;
          bit.state += clamp((on ? 1 : 0) - bit.state, -dt * 9, dt * 9); if (!dt) bit.state = on ? 1 : 0;
          bit.lever.r = [.55 - 1.1 * bit.state, 0, 0];
          bit.light.glow = on ? [0, 0, 0, one ? 1.5 : .12] : [-.75, .7, .25, one && sin(t * 7 + i * 1.7) > -.2 ? .5 : .05];
        });
        dial.r = [0, 0, 2.3 - prefix / 32 * 4.6];
        fans.forEach((fan, i) => { fan.r = [0, t * (5 + i), 0]; });
      }
    };
  }

  /* ================= Diff: comparatore ottico ================= */
  const LINES = [[.8, 0], [.62, 0], [.74, 2], [.5, 0], [.68, 0], [.42, 1], [.77, 0], [.55, 2], [.7, 0], [.36, 0], [.64, 3], [.5, 0]];
  function diff(k) {
    const root = k.part(), lean = .78;
    k.part(root, {}, [[prism(rounded([[1.08, .1], [1.08, .3], [-.62, 1.86, .12], [-1.0, 1.86, .12], [-1.0, .1]], .08), 3.0, .035), GREEN, [0, 0, 0], [0, -PI / 2, 0]], [box(3.08, .06, 2.16, .02), CHROME, [0, .12, .04]], ...feet(1.3, .85), ...span(6, i => [cyl(.04, .03), BLACK, [1.5, .5 + i * .14, -.7], SIDE])]);
    const plate = badge(k, root, 'Diff-inator', [-1.0, .2, 1.086], [0, 0, 0], .62);
    const desk = k.part(root, {p: [0, 1.12, .25], r: [lean, 0, 0]});
    k.part(desk, {ex: [0, .2, 0]}, [[box(2.8, .08, 1.96, .03), CREAM, [0, .06, 0]]]);
    let seen = 0;
    const docs = k.screen(1024, 640, g => {
      for (const right of [0, 1]) {
        fill(g, '#fbf8ef', right * 512, 0, 512, 640); type(g, right ? 'dopo' : 'prima', right * 512 + 44, 52, 40, {weight: 600, align: 'left'});
        LINES.forEach(([w, change], i) => {
          const y = 98 + i * 43, x = right * 512 + 44, gone = change === 1 && right || change === 2 && !right, tint = i < seen && change ? (change === 3 ? '#f0b429' : right ? '#5fbd7c' : '#ee7a5f') : null;
          if (tint) fill(g, tint, right * 512 + 26, y - 9, 460, 37, 6);
          if (!gone) { fill(g, '#25302c', x, y, 410 * w * (change === 3 && right ? 1.3 : 1), 11, 5); if (w > .6) fill(g, '#8b958f', x, y + 17, 410 * w * .55, 5, 2); }
        });
      }
    });
    k.part(desk, {p: [0, .108, 0], ex: [0, .5, 0], tex: docs}, [[quad(1.24, 1.55), {kind: 1, rough: .8}, [-.68, 0, .02], FLAT, 1, [0, 0, .5, 1]], [quad(1.24, 1.55), {kind: 1, rough: .8}, [.68, 0, .02], FLAT, 1, [.5, 0, 1, 1]]]);
    k.part(desk, {ex: [0, .8, 0]}, [-.68, .68].flatMap(x => [[box(1.36, .03, .05, .01), BRASS, [x, .125, -.79]], [box(1.36, .03, .05, .01), BRASS, [x, .125, .83]], [box(.05, .03, 1.66, .01), BRASS, [x - .655, .125, .02]], [box(.05, .03, 1.66, .01), BRASS, [x + .655, .125, .02]]]));
    k.part(desk, {ex: [0, .8, 0]}, [[box(2.6, .012, 1.6, .004), {...GLASS, a: .02}, [0, .14, .02]]]);
    /* carrello con barra luminosa */
    const carriage = k.part(desk, {ex: [0, 1.4, 0]}, [...[-1, 1].flatMap(d => [[box(.16, .26, .3, .04), BLACK, [d * 1.44, .2, 0]], [cyl(.05, .1), BRASS, [d * 1.53, .2, 0], [0, 0, -d * PI / 2]]]), [cyl(.035, 2.86), CHROME, [-1.43, .3, .07], SIDE], [box(2.8, .07, .1, .025), BLACK, [0, .28, -.03]]]);
    const beam = k.part(carriage, {}, [[box(2.6, .02, .035, .008), lamp('#ffe9b0'), [0, .238, -.03]]]);
    k.part(desk, {}, [-1, 1].map(d => [cyl(.025, 1.9), STEEL, [d * 1.44, .12, -.95], [PI / 2, 0, 0]]));
    const screwL = k.part(desk, {p: [-1.44, .12, .98]}, [[gear(16, .12, .05), BRASS]]), screwR = k.part(desk, {p: [1.44, .12, .98]}, [[gear(16, .12, .05), BRASS]]);
    /* torre ottica: due obiettivi, prismi e binocolo */
    k.part(root, {ex: [0, 1.2, -.2]}, [[cyl(.11, 1.2), CHROME, [0, 1.82, -.78]], [cyl(.2, .12), BRASS, [0, 1.84, -.78]], [box(.42, .3, .42, .05), BLACK, [0, 2.86, -.72]], [cyl(.06, .3), BRASS, [.2, 2.86, -.72], SIDE], [ball(.07), RED, [.55, 2.86, -.72]]]);
    const optics = k.part(root, {p: [0, 2.86, -.5], ex: [0, 1.7, .3]}, [
      [box(1.7, .2, .26, .05), BLACK, [0, 0, .16]], [box(.4, .28, .4, .05), GREEN, [0, .08, .16]],
      ...[-1, 1].flatMap(d => [[lathe([[0, 0], [.1, 0], [.12, .02], [.12, .1], [.16, .13], [.16, .34], [.13, .37], [.13, .5], [0, .5]], 32), BRASS, [d * .68, -.1, .2], [PI - .62, 0, 0]], [torus(.165, .014, 32), BLACK, [d * .68, -.27, .32], [PI - .62, 0, 0]], [lathe([[.055, 0], [.07, .02], [.075, .3], [.1, .33], [.1, .44], [.085, .46], [.05, .46]], 28), BLACK, [d * .12, .16, .22], [.75, 0, 0]], [torus(.086, .012, 28), BRASS, [d * .12, .405, .45], [.75, 0, 0]]])]);
    const lenses = k.part(optics, {}, [-1, 1].map(d => [ball(.12, 20), {glass: true, c: '#9fd8d0', a: .25}, [d * .68, -.5, .49], [0, 0, 0], [1, .5, 1]]));
    /* contatori */
    const counts = k.screen(384, 128, g => {
      const total = kind => LINES.slice(0, seen).filter(line => line[1] === kind).length;
      [['#8fd0a0', '+', total(2)], ['#ef9a86', '−', total(1)], ['#f2c14e', '~', total(3)]].forEach(([color, sign, n], i) => { fill(g, '#121516', i * 128, 0, 128, 128); type(g, sign + n, i * 128 + 64, 70, 80, {color, weight: 500}); });
    });
    k.part(root, {p: [.86, .2, 1.09], tex: counts}, [[quad(.72, .17), {kind: 1, rough: .2, glow: .3}, [0, 0, .012]], [box(.78, .2, .03, .01), BLACK, [0, 0, -.006]]]);
    let phase = 0;
    return {
      root, paint() { docs.redraw(); counts.redraw(); plate.redraw(); }, poke() { phase = 0; },
      tick(t, dt) {
        if (!dt && !phase) phase = 5.2;
        phase = (phase + dt) % 11;
        const down = clamp(phase / 5), back = clamp((phase - 8.6) / 1.6), at = phase < 8.6 ? down : 1 - ease(back), z = -.74 + at * 1.52;
        const now = phase < 8.6 ? clamp(floor((z + .74 - .22) / .1045 + 1), 0, LINES.length) : LINES.length * (back < 1 ? 1 : 0);
        if (now !== seen) { seen = now; docs.redraw(); counts.redraw(); }
        carriage.p = [0, 0, z]; screwL.r = [0, 0, z * 14]; screwR.r = [0, 0, -z * 14];
        beam.glow = [0, 0, 0, phase < 5 ? 1.6 : .15];
        optics.r = [.05 * sin(at * PI), 0, 0];
      }
    };
  }

  /* ================= Passw: serratura a otto tamburi ================= */
  const SIGNS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!?@#%&*+=';
  const random = n => { const box = new Uint32Array(1), limit = floor(2 ** 32 / n) * n; do crypto.getRandomValues(box); while (box[0] >= limit); return box[0] % n; };
  function passw(k) {
    const root = k.part(), STONE = {c: '#d9cfb8', rough: .32};
    k.part(root, {}, [[box(3.3, .3, 1.7, .08, 3), CREAM, [0, .25, 0]], [box(3.38, .05, 1.78, .02), CHROME, [0, .12, 0]], ...feet(1.4, .66), [box(2.5, .04, .9, .015), BLACK, [0, .41, 0]]]);
    const plate = badge(k, root, 'Passw-inator', [-1.0, .25, .866], [0, 0, 0], .78);
    /* fiancate */
    const cheek = rounded([[-.74, 0], [.74, 0], [.62, .5, .2], [.5, 1.7, .35], [-.5, 1.7, .35], [-.62, .5, .2]], .06, 8);
    for (const d of [-1, 1]) k.part(root, {p: [d * 1.36, .4, 0], ex: [d * 1.0, .1, 0]}, [[prism(cheek, .2, .035), CREAM, [0, 0, 0], TURN], [cyl(.3, .05), BRASS, [d * .1, 1.0, 0], [0, 0, -d * PI / 2]], ...[[.42, .2], [-.42, .2], [.36, 1.5], [-.36, 1.5]].map(([z, y]) => [cyl(.045, .03), CHROME, [d * .1, y, z], [0, 0, -d * PI / 2]])]);
    k.part(root, {p: [0, 1.4, 0]}, [[cyl(.07, 2.9), STEEL, [-1.45, 0, 0], SIDE]]);
    /* tamburi */
    const wheel = 14, codes = span(8, () => span(wheel, () => SIGNS[random(SIGNS.length)]));
    const skin = k.screen(1120, 640, g => {
      fill(g, '#f1e9d5', 0, 0, 1120, 640);
      span(8, c => { span(wheel, i => { g.save(); g.translate((i + .5) * 80, 640 - (c + .5) * 80); g.rotate(-PI / 2); type(g, codes[c][i], 0, 4, 58, {weight: 600}); g.restore(); fill(g, '#b9ad92', i * 80 - 1, c * 80, 2, 80); }); });
    });
    const R = .62, drums = span(8, i => {
      const axle = k.part(root, {p: [-1.06 + i * .303, 1.4, 0], r: SIDE, ex: [(i - 3.5) * .16, .25, 0]});
      return k.part(axle, {tex: skin}, [[lathe([[R, -.118], [R, .118]], 84), {kind: 1, rough: .4}, undefined, undefined, undefined, [0, 1 - (i + 1) / 8, 1, 1 - i / 8]], [lathe([[.2, -.12], [R - .02, -.12], [R, -.118]], 56), STONE], [lathe([[R, .118], [R - .02, .12], [.2, .12]], 56), STONE], [prism(span(112, j => { const a = j / 112 * TAU, r = R + (j % 2 ? .035 : .012); return [r * cos(a), r * sin(a)]; }), .045, .008, .4), BRASS, [0, .15, 0], [PI / 2, 0, 0]]]);
    });
    /* mirino */
    const sight = k.part(root, {p: [0, 1.4, 0], r: [-.2, 0, 0], ex: [0, 0, .9]}, [[box(2.56, .05, .06, .015), BRASS, [0, .17, .69]], [box(2.56, .05, .06, .015), BRASS, [0, -.17, .69]], [box(.06, .39, .06, .015), BRASS, [-1.27, 0, .69]], [box(.06, .39, .06, .015), BRASS, [1.27, 0, .69]], ...[-1, 1].map(d => [prism([[-.07, .07], [-.07, -.07], [.06, 0]], .04, .008), BLUE, [d * 1.36, 0, .69], [0, 0, d > 0 ? PI : 0]])]);
    /* arco del lucchetto */
    const shackle = k.part(root, {p: [0, 2.0, -.05], ex: [0, 1.5, 0]}, [[tube([[-.95, -.3, 0], [-.95, .3, 0], [-.88, .72, 0], [-.55, 1.02, 0], [0, 1.12, 0], [.55, 1.02, 0], [.88, .72, 0], [.95, .3, 0], [.95, -.3, 0]], .11, {seg: 20, steps: 10}), CHROME], ...[-1, 1].map(d => [torus(.115, .02, 24), BRASS, [d * .95, -.12, 0]])]);
    k.part(root, {ex: [0, .7, 0]}, [[box(2.55, .16, .5, .05, 3), BLUE, [0, 2.1, -.05]], [cyl(.17, .08), BRASS, [-.95, 2.15, -.05]], [cyl(.17, .08), BRASS, [.95, 2.15, -.05]], ...[-.45, .45].map(x => [cyl(.03, .03), CHROME, [x, 2.17, .1]])]);
    const pilot = k.part(root, {p: [0, 2.2, -.05], ex: [0, .8, 0]}, [[ball(.075), lamp('#7dff9a')]]);
    k.part(root, {p: [0, 2.17, -.05], ex: [0, .7, 0]}, [[torus(.08, .022, 24), CHROME]]);
    /* volantino e ingranaggi */
    const crank = k.part(root, {p: [1.62, 1.4, 0], ex: [1.5, 0, 0]}, [[torus(.42, .035, 48), CHROME, [0, 0, 0], SIDE], ...span(3, i => [box(.05, .84, .05, .02), CHROME, [0, 0, 0], [i / 3 * PI, 0, 0]]), [cyl(.1, .14), BLUE, [-.06, 0, 0], SIDE], [lathe([[0, 0], [.04, 0], [.06, .1], [.045, .26], [0, .28]], 20), BLACK, [.02, .42, 0], SIDE]]);
    const cogs = [[.34, 24, 1.0, 1], [.2, 14, .42, -24 / 14]].map(([r, teeth, y, ratio]) => ({ratio, node: k.part(root, {p: [-1.54, .4 + y, 0], ex: [-1.4, 0, 0]}, [[gear(teeth, r, .06), BRASS, [0, 0, 0], TURN], [cyl(.05, .12), STEEL, [-.06, 0, 0], SIDE]])}));
    /* catenacci */
    const bolts = [.62, .9].map(z => k.part(root, {p: [0, .25, z - .76]}, [[cyl(.07, .5), CHROME, [1.3, 0, 0], SIDE]]));
    const at = i => -.2 - (i + .5) / wheel * TAU, turn = drums.map(() => at(random(wheel))), goal = [...turn], from = [...turn];
    let begun = -9, clock = 0;
    const roll = () => { begun = clock; goal.forEach((_, i) => { from[i] = goal[i] % TAU; goal[i] = at(random(wheel)) + TAU * (3 + i % 3); }); };
    return {
      root, paint() { skin.redraw(); plate.redraw(); }, poke: roll,
      tick(t, dt) {
        clock = t;
        if (dt && t - begun > 7) roll();
        const since = t - begun, rolling = since < 3.1;
        drums.forEach((drum, i) => { const p = clamp(since / (1.3 + i * .22)); drum.r = [0, from[i] + (goal[i] - from[i]) * (1 - pow(1 - p, 3)), 0]; });
        crank.r = [-ease(since / 3) * TAU * 2, 0, 0];
        cogs.forEach(({node, ratio}) => { node.r = [ease(since / 3) * TAU * 2 * ratio, 0, 0]; });
        const shut = ease((since - 3.1) / .22), up = 1 - ease(since / .35);
        shackle.p = [0, 2.0 + .3 * (1 - max(shut, up)), -.05];
        bolts.forEach(b => { b.p[0] = .28 * max(shut, up); });
        pilot.glow = rolling ? [1.2, -.7, -.5, .6 + .6 * sin(t * 16)] : [0, 0, 0, 1.3];
      }
    };
  }

  /* ================= Valut: registratore di cassa, ogni tasto è un anno della lira ================= */
  /* quanti euro del 2025 valgono 1.000 lire del 1960, 1962… 2000: stessi dati e stesso conto di Valut-inator */
  const LIRE = '16.42 15.37 13.50 12.62 12.02 11.15 10.06 7.62 5.59 4.26 3.06 2.23 1.75 1.52 1.38 1.22 1.09 1.00 0.92 0.88 0.84'.split(' ');
  function valut(k) {
    const root = k.part(), OLIVE = enamel('#6f6c22');
    k.part(root, {}, [[box(2.9, .06, 1.9, .02), WALNUT, [0, .13, 0]], [box(2.9, .4, .06, .02), WALNUT, [0, .34, -.92]], [box(.07, .4, 1.9, .02), WALNUT, [-1.415, .34, 0]], [box(.07, .4, 1.9, .02), WALNUT, [1.415, .34, 0]], [box(3, .07, 2, .025), WALNUT, [0, .565, 0]], [box(2.86, .05, 1.86, .02), MARBLE, [0, .625, 0]], ...feet(1.25, .78)]);
    /* cassetto: scomparti e monete */
    const coin = (r, tone, x, z, n) => span(n, i => [cyl(r, .028, .006, 28), tone, [x + sin(i * 2.4) * .01, -.13 + i * .029, z + cos(i * 2.4) * .01]]);
    const drawer = k.part(root, {p: [0, .345, 0], ex: [0, 0, 1.3]}, [[box(2.72, .32, .06, .02), {...WALNUT, c: '#82502d'}, [0, 0, .93]], [box(2.62, .03, 1.7, .01), OLDBRASS, [0, -.15, .06]], ...[-1.3, -.65, 0, .65, 1.3].map(x => [box(.03, .2, 1.68, .01), WALNUT, [x, -.05, .06]]), [box(2.62, .2, .03, .01), WALNUT, [0, -.05, -.78]], [box(2.62, .2, .03, .01), WALNUT, [0, -.05, .42]],
      ...coin(.16, COPPER, -1.12, .67, 5), ...coin(.16, COPPER, -.8, .72, 3), ...coin(.18, BRASS, -.33, .67, 6), ...coin(.17, CHROME, .2, .66, 6), ...coin(.17, CHROME, .47, .73, 2), ...coin(.2, BRASS, .97, .67, 4), ...coin(.2, CHROME, .97, .1, 5), ...coin(.18, BRASS, -.33, .1, 4),
      [tube([[-.24, .02, .96], [-.2, 0, 1.03], [.2, 0, 1.03], [.24, .02, .96]], .022, {seg: 8}), BRASS]]);
    const plate = badge(k, drawer, 'Valut-inator', [-.86, 0, .963], [0, 0, 0], .74);
    /* cassa: fianchi curvi, tastiera inclinata */
    const side = rounded([[.8, 0], [.8, .24], [.2, .86], [.2, 1.08], [-.78, 1.08], [-.78, 0]], .09), slope = -Math.atan2(.6, .62) + PI / 2;
    k.part(root, {p: [0, .65, 0], ex: [0, .7, -.4]}, [[prism(side, 2.4, .035), OLIVE, [0, 0, 0], [0, -PI / 2, 0]], [box(2.44, .05, 1.62, .015), BRASS, [0, .03, 0]], [box(2.36, .035, .03, .01), BRASS, [0, .1, .8]]]);
    const labels = k.screen(896, 384, g => span(21, i => { const x = i % 7 * 128, y = floor(i / 7) * 128; fill(g, i === picked ? '#e8b23c' : '#f3ecd9', x, y, 128, 128); type(g, `’${String(1960 + i * 2).slice(2)}`, x + 60, y + 68, 60, {weight: 600}); }));
    const board = k.part(root, {p: [0, 1.2, .5], r: [PI / 2 - slope, 0, 0], ex: [0, .8, .9]}, [[box(2.16, .03, .74, .012), BLACK]]);
    let picked = 7;
    const keys = span(21, i => k.part(board, {p: [(i % 7 - 3) * .295, .07, (floor(i / 7) - 1) * .235], tex: labels}, [[cyl(.03, .1), STEEL, [0, -.09, 0]], [lathe([[0, 0], [.096, 0], [.106, .02], [.102, .045], [.086, .05]], 28), CHROME], [ring(0, .09, 28), {kind: 1, rough: .22}, [0, .045, 0], FLAT, 1, [i % 7 / 7, floor(i / 7) / 3, (i % 7 + 1) / 7, (floor(i / 7) + 1) / 3]]]));
    keys.forEach((key, i) => { key.tap = () => strike(i); });
    /* vetrina con le bandierine: la somma di allora e quanto vale adesso */
    const top = 1.73, z = -.34;
    k.part(root, {p: [0, top, z], ex: [0, 1.1, 0]}, [[box(2.44, .1, .72, .03), OLIVE, [0, .05, 0]], [box(2.44, .1, .72, .03), OLIVE, [0, .93, 0]], [box(2.3, .035, .6, .012), BRASS, [0, .995, 0]], ...[[-1.18, .32], [1.18, .32], [-1.18, -.32], [1.18, -.32]].map(([x, y]) => [cyl(.035, .84), CHROME, [x, .08, y]]), [lathe([[0, 0], [.17, 0], [.175, .03], [.15, .1], [.08, .15], [.02, .165], [.02, .19], [0, .195]], 32), CHROME, [.86, 1.01, 0]]]);
    const text = k.screen(1024, 360, g => {
      fill(g, '#f4efe1', 0, 0, 1024, 360); fill(g, '#5b3d12', 510, 0, 4, 360);
      [[256, '1.000 lire', `del ${1960 + shown * 2}`], [768, `${LIRE[shown].replace('.', ',')} €`, 'del 2025']].forEach(([x, big, small]) => { type(g, big, x, 142, 98, {weight: 600, width: 440}); type(g, small, x, 262, 64, {weight: 500, color: '#6b675d'}); });
    });
    let shown = picked;
    const flags = [-1, 1].map(d => k.part(root, {p: [d * .56, top + .5, z + .1], ex: [d * .3, 1.5, 0], tex: text}, [[quad(1.02, .66), {kind: 1, rough: .5}, [0, 0, .016], [0, 0, 0], 1, d < 0 ? [0, 0, .5, 1] : [.5, 0, 1, 1]], [box(1.06, .7, .025, .01), CREAM], [cyl(.016, .8), STEEL, [0, -1.1, -.02]]]));
    k.part(root, {p: [0, top + .5, z + .34], ex: [0, .5, 1]}, [[quad(2.3, .78), GLASS]]);
    /* manovella */
    const crank = k.part(root, {p: [1.26, 1.2, -.3], ex: [1.2, 0, 0]}, [[cyl(.13, .08), BRASS, [0, 0, 0], SIDE], [box(.05, .62, .09, .02), CHROME, [.1, .27, 0]], [cyl(.022, .36), STEEL, [.1, .54, 0], SIDE], [lathe([[0, 0], [.045, .01], [.07, .1], [.06, .24], [.035, .28], [0, .285]], 24), BLACK, [.16, .54, 0], SIDE]]);

    let begun = -.9, clock = 0, next = 6;
    const strike = i => { picked = i; begun = clock; next = clock + 9; labels.redraw(); };
    return {
      view: {turn: .32, tilt: .28, at: [0, 1.5, .1], span: 4.6}, root, hint: 'Tocca un anno: 1.000 lire di allora in euro', paint() { labels.redraw(); text.redraw(); plate.redraw(); }, poke() { strike((picked + 5) % 21); },
      tick(t, dt) {
        clock = t;
        if (dt && t > next) { strike((picked + 5) % 21); next = t + 6.5; }
        const since = t - begun, down = since < .5 ? ease(since / .22) : 1 - ease((since - .5) / .3);
        if (since > .25 && shown !== picked) { shown = picked; text.redraw(); }
        flags.forEach(flag => { flag.p[1] = top + .5 - .78 * down; });
        keys.forEach((key, i) => { key.p[1] = .07 - (i === picked ? .045 * (since < .3 ? sin(clamp(since / .3) * PI) : 0) : 0); });
        crank.r = [ease(since / .7) * TAU, 0, 0];
        drawer.p[2] = .62 * ease((since - .55) / .25) * (1 - ease((since - 3.6) / .8));
      }
    };
  }

  /* ================= Layer: banco ottico con le lastre dei livelli ================= */
  function layer(k) {
    const root = k.part(null, {r: [0, -.62, 0]});
    k.part(root, {}, [[box(4.0, .16, .86, .05), {c: '#2b2f31', rough: .35}, [0, .2, 0]], ...[-1.7, 1.7].flatMap(x => [[box(.24, .12, 1.3, .04), BLACK, [x, .1, 0]], [cyl(.07, .1), BRASS, [x, .12, .54]], [cyl(.07, .1), BRASS, [x, .12, -.54]]]), [cyl(.045, 3.9), CHROME, [-1.95, .36, .24], SIDE], [cyl(.045, 3.9), CHROME, [-1.95, .36, -.24], SIDE]]);
    const rule = k.screen(1024, 32, g => { fill(g, '#dcaa4c', 0, 0, 1024, 32); span(101, i => fill(g, '#3a2508', i * 10.2, 0, 2, i % 10 ? (i % 5 ? 10 : 16) : 24)); });
    k.part(root, {p: [0, .2, .435], tex: rule}, [[quad(3.9, .12), {kind: 1, rough: .35, metal: .6}]]);
    const plate = badge(k, root, 'Layer-inator', [1.35, .21, .45], [0, 0, 0], .62);
    const rider = (x, ex, solids, options = {}) => k.part(root, {p: [x, .36, 0], ex, ...options}, [[box(.2, .14, .66, .03), BLACK, [0, .06, 0]], [cyl(.035, .5), CHROME, [0, .1, 0]], [cyl(.045, .1), BRASS, [0, .06, .33], [PI / 2, 0, 0]], ...solids]);
    /* lanterna */
    rider(-1.72, [-1.3, .2, 0], [[box(.62, .86, .74, .06, 3), PLUM, [-.02, 1.06, 0]], [pipe(.2, .15, .26), BLACK, [-.02, 1.46, 0]], [cyl(.26, .05), BLACK, [-.02, 1.72, 0]], [pipe(.25, .2, .22), BRASS, [.28, 1.06, 0], SIDE], ...span(5, i => [box(.4, .02, .02, .004), BLACK, [-.02, .8 + i * .08, .376]])]);
    const bulb = k.part(root, {p: [-1.34, 1.42, 0], ex: [-1.3, .2, 0]}, [[ball(.17), lamp('#ffe2a0')]]);
    rider(-1.02, [-.8, .3, 0], [[torus(.4, .045, 48), BRASS, [0, 1.06, 0], SIDE]]);
    k.part(root, {p: [-1.02, 1.42, 0], ex: [-.8, .3, 0]}, [[ball(.38, 28), {glass: true, c: '#cfeee6', a: .1}, [0, 0, 0], [0, 0, 0], [.28, 1, 1]]]);
    /* quattro lastre dipinte: insieme fanno la fotografia */
    const S = 512, art = k.screen(S * 2, S * 2, g => {
      g.clearRect(0, 0, S * 2, S * 2);
      const cell = (x, y, paint) => { g.save(); g.beginPath(); g.rect(x * S, y * S, S, S); g.clip(); g.translate(x * S, y * S); paint(); g.restore(); };
      const hill = (color, points) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, S); g.lineTo(0, points[0]); points.slice(1).forEach((y, i) => { const x = (i + 1) / (points.length - 1) * S, px = i / (points.length - 1) * S; g.bezierCurveTo(px + S / points.length / 2, points[i], x - S / points.length / 2, y, x, y); }); g.lineTo(S, S); g.fill(); };
      cell(0, 0, () => { const sky = g.createLinearGradient(0, 0, 0, S); sky.addColorStop(0, '#2e8fa8'); sky.addColorStop(.75, '#f3d9a0'); g.fillStyle = sky; g.fillRect(0, 0, S, S); g.fillStyle = '#e8542f'; g.beginPath(); g.arc(350, 170, 66, 0, TAU); g.fill(); });
      cell(1, 0, () => { hill('#4d7f86', [330, 210, 300, 190, 320]); hill('#2f5f5f', [370, 330, 270, 340, 300]); });
      cell(0, 1, () => { hill('#2c6a4c', [420, 380, 410, 370, 400]); g.fillStyle = '#184a36'; [[70, 390, 1.1], [130, 400, .8], [440, 380, 1], [392, 392, .7]].forEach(([x, y, s]) => { g.beginPath(); g.ellipse(x, y - 60 * s, 22 * s, 74 * s, 0, 0, TAU); g.fill(); }); });
      /* il soggetto: una moka */
      cell(1, 1, () => {
        const shape = (color, points) => { g.fillStyle = color; g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
        shape('#dfe3e2', [[196, 490], [316, 490], [300, 376], [212, 376]]); shape('#f7f8f6', [[196, 490], [240, 490], [240, 376], [212, 376]]); shape('#aab2b2', [[286, 490], [316, 490], [300, 376], [280, 376]]);
        fill(g, '#8d9797', 206, 356, 100, 24, 6);
        shape('#dfe3e2', [[214, 356], [298, 356], [326, 226], [160, 210], [196, 250]]); shape('#f7f8f6', [[214, 356], [242, 356], [232, 222], [160, 210], [196, 250]]); shape('#aab2b2', [[276, 356], [298, 356], [326, 226], [292, 224]]);
        shape('#c6cdcd', [[190, 222], [326, 226], [266, 186]]); g.fillStyle = '#17181a'; g.beginPath(); g.arc(262, 178, 15, 0, TAU); g.fill();
        g.strokeStyle = '#17181a'; g.lineWidth = 22; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(326, 244); g.lineTo(388, 250); g.lineTo(366, 348); g.stroke();
      });
    });
    const slides = span(4, i => {
      const node = rider(0, [-.35 + i * .3, .5, 0], [...[-1, 1].flatMap(d => [[box(.05, .05, 1.36, .015), BRASS, [0, 1.14 + d * .66, 0]], [box(.05, 1.36, .05, .015), BRASS, [0, 1.14, d * .66]]])]);
      const u = i % 2 / 2, v = floor(i / 2) / 2;
      k.part(node, {p: [0, 1.14, 0], tex: art}, [[quad(1.28, 1.28), {glass: true, kind: 1, a: .05, rough: .1, glow: .06}, [0, 0, 0], TURN, 1, [u, v, u + .5, v + .5]], [quad(1.28, 1.28), {glass: true, kind: 1, a: .05, rough: .1, glow: .06}, [-.002, 0, 0], [0, -PI / 2, 0], 1, [u + .5, v, u, v + .5]]]);
      return node;
    });
    let phase = 0;
    return {
      root, view: {turn: .32, tilt: .13, at: [0, 1.55, 0], span: 4.79}, paint() { art.redraw(); rule.redraw(); plate.redraw(); }, poke() { phase = phase < 3.6 ? 3.6 : 0; },
      tick(t, dt) {
        phase = (phase + dt) % 9;
        const apart = dt || phase ? ease(phase / 1.4) - ease((phase - 5) / 1.2) : 1;
        slides.forEach((slide, i) => { const pull = ease(apart * 1.45 - (3 - i) * .15); slide.p[0] = .62 + i * .055 + (i - 1.35) * .66 * pull - .12 * pull; });
        bulb.glow = [0, 0, 0, 1 + .06 * sin(t * 23)];
      }
    };
  }

  /* ================= prototipo: per gli strumenti senza una macchina propria ================= */
  function prototype(k, name) {
    const root = k.part();
    k.part(root, {}, [[box(2.6, .22, 1.6, .05), WALNUT, [0, .22, 0]], ...feet(1.1, .6, .11), [box(1.5, 1.1, 1.0, .1, 4), CREAM, [-.35, .9, -.1]], [cyl(.32, .06), CHROME, [-.35, .98, .39], [PI / 2, 0, 0]]]);
    const plate = badge(k, root, name, [0, .22, .806], [0, 0, 0], 1);
    const gauge = k.screen(256, 256, g => { fill(g, '#f7f3e6', 0, 0, 256, 256); span(21, i => { g.save(); g.translate(128, 128); g.rotate((i - 10) * .22); fill(g, i > 15 ? '#d2301c' : '#16201d', -3, -114, 6, i % 5 ? 14 : 26); g.restore(); }); type(g, '?', 128, 178, 60); });
    k.part(root, {p: [-.35, .98, .456], ex: [0, 0, .8], tex: gauge}, [[ring(0, .28, 48), {kind: 1, rough: .2}]]);
    const needle = k.part(root, {p: [-.35, .98, .47], ex: [0, 0, .9]}, [[prism([[-.014, -.05], [.014, -.05], [0, .23]], .012, .003), RED], [cyl(.03, .02), BLACK, [0, 0, 0], [PI / 2, 0, 0]]]);
    const cogs = [[.42, 28, .75, .8, 1], [.24, 16, 1.18, 1.3, -28 / 16]].map(([r, teeth, x, y, ratio]) => ({ratio, node: k.part(root, {p: [x, y, .1], ex: [.5, .2, .4]}, [[gear(teeth, r, .08), BRASS], [cyl(.05, .4), STEEL, [0, 0, -.3], [PI / 2, 0, 0]]])}));
    k.part(root, {ex: [0, .8, 0]}, [[tube(span(90, i => [-.75 + cos(i * .7) * .13, 1.45 + i * .009, -.1 + sin(i * .7) * .13]), .018, {straight: true, seg: 6}), COPPER], [cyl(.06, .95), BLACK, [-.75, 1.42, -.1]], [ball(.13), CHROME, [-.75, 2.42, -.1]]]);
    const light = k.part(root, {p: [.05, 1.52, -.1], ex: [0, .6, 0]}, [[ball(.12), lamp('#ff8a3a')]]);
    return {
      root, paint() { plate.redraw(); gauge.redraw(); }, poke() {},
      tick(t) { cogs.forEach(({node, ratio}) => { node.r = [0, 0, t * .6 * ratio]; }); needle.r = [0, 0, -.6 + sin(t * 1.3) * .8 + sin(t * 7) * .06]; light.glow = [0, 0, 0, .8 + .7 * sin(t * 3)]; }
    };
  }

  /* ================= gli strumenti del Dott. Vesper: stesse misure dei suoi schizzi ================= */
  const OAK = {c: '#b07c4a', rough: .42, kind: 2}, ALU = metal('#cfd4d6', .32), PLASTER = {c: '#f4f1ea', rough: .75}, CLOTH = {c: '#c9503a', rough: .9}, LINEN = {c: '#ece6d8', rough: .92}, TILE = {c: '#a9c4c6', rough: .25};
  /* scatola nelle unità dello schizzo: centro x, base y, centro z, larghezza, altezza, profondità */
  const drawn = (s, up) => {
    const at = (x, y, z) => [x * s, up + y * s, z * s];
    return {at, block: (x, y, z, w, h, d, material, r = .018) => [box(w * s, h * s, d * s, r, 1), material, at(x, y + h / 2, z)], wire: (points, r, material, options) => [tube(points.map(p => at(...p)), r, options), material]};
  };

  /* plastico dell'appartamento: la porta si apre e il divano cerca posto */
  function planim(k) {
    const s = .027, {at, block, wire} = drawn(s, .07), root = k.part();
    const wall = (x, z, w, d, h = 17, y = 0) => [block(x, y, z, w, h - .8, d, PLASTER, .006), block(x, y + h - .8, z, w, .8, d, BLACK, .004)];
    k.part(root, {}, [block(0, -2, 0, 132, 2, 92, OAK), block(-46.5, 0, 26, 35, .25, 38, TILE, .003), block(32, 0, -33, 64, .2, 20, TILE, .003)]);
    k.part(root, {ex: [0, .5, -1.5]}, [...wall(-38, -45, 52, 2), ...wall(38, -45, 52, 2), block(0, 0, -45, 24, 5, 2, PLASTER, .006), block(0, 14, -45, 24, 3, 2, BLACK, .006), [quad(24 * s, 9 * s), {glass: true, c: '#cfe6ee', a: .12}, at(0, 9.5, -45)]]);
    k.part(root, {ex: [-1.5, .5, 0]}, [...wall(-65, -30, 2, 28), block(-65, 0, -6, 2, 5, 20, PLASTER, .006), block(-65, 14, -6, 2, 3, 20, BLACK, .006), ...wall(-65, 24, 2, 40), [quad(20 * s, 9 * s), {glass: true, c: '#cfe6ee', a: .12}, at(-65, 9.5, -6), TURN]]);
    k.part(root, {ex: [0, 1.6, 0]}, [...wall(0, -34, 2, 20), ...wall(0, -2, 2, 16), ...wall(-46, 6, 36, 2), ...wall(-8, 6, 16, 2)]);
    k.part(root, {ex: [1.4, .5, 0]}, wall(65, -34, 2, 20));
    k.part(root, {ex: [-.6, 1.5, 0]}, [block(-32, 0, -24, 34, 4, 30, WALNUT), block(-32, 3.4, -23, 32.5, 2.6, 27, LINEN, .06), block(-32, 5.4, -16, 33.4, 1, 14, CLOTH, .02), block(-40, 6, -34, 13, 2.6, 8, LINEN, .05), block(-24, 6, -34, 13, 2.6, 8, LINEN, .05), block(-55, 0, -37, 9, 7, 9, WALNUT)]);
    k.part(root, {ex: [.8, 1.5, -.3]}, [block(32, 0, -38, 58, 9, 11, WHITE), block(32, 9, -38, 58, 1, 11, {c: '#33383a', rough: .3}), ...[14, 23].map(x => [torus(3 * s, .012, 24, 8), CHROME, at(x, 10.2, -38)]), block(45, 9.6, -38, 14, .7, 7, CHROME, .01), wire([[45, 10, -41], [45, 14, -41], [45, 14, -38]], .014, CHROME)]);
    k.part(root, {ex: [.4, 1.7, .2]}, [[cyl(11 * s, .9 * s, .008), WALNUT, at(32, 7.1, -10)], [cyl(1.4 * s, 7 * s, .01), BLACK, at(32, 0, -10)], [cyl(5 * s, .8 * s, .008), BLACK, at(32, 0, -10)], ...[[18, -10], [46, -10], [32, 4]].map(([x, z]) => block(x, 0, z, 6, 5, 6, MUSTARD, .03))]);
    k.part(root, {ex: [-.6, 1.4, .8]}, [block(-50, 0, 34, 22, 7, 16, WHITE, .05), block(-50, 6.4, 34, 18, .8, 12, {c: '#7fc0cc', rough: .06}, .01), [cyl(4 * s, 6 * s, .02), WHITE, at(-22, 0, 38)], [cyl(3.4 * s, .6 * s, .006), CHROME, at(-22, 6, 38)]]);
    const door = k.part(root, {p: at(-28, 0, 6), ex: [0, 1.3, .6]}, [[box(12 * s, 15 * s, 1.2 * s, .006), MUSTARD, [6 * s, 7.5 * s, 0]], [ball(.7 * s), BRASS, [10.5 * s, 7 * s, 1.2 * s]]]);
    const sofa = k.part(root, {p: at(0, 0, 0), ex: [.9, 1.5, .6]}, [[52, 0, 28, 10, 6, 28], [58, 4, 28, 4, 7, 28], [37, 0, 38, 20, 6, 9]].map(([x, y, z, w, h, d]) => [box(w * s, h * s, d * s, .045, 2), CLOTH, [x * s, (y + h / 2) * s, z * s]]));
    k.part(root, {ex: [.3, 1.2, .9]}, [block(33, 0, 28, 48, .3, 28, PETROL, .004), block(30, .3, 24, 11, 3.7, 8, WALNUT)]);
    k.part(root, {ex: [0, 1.4, 1]}, [[lathe([[0, 0], [2.6 * s, 0], [3.4 * s, 4 * s], [2.9 * s, 4 * s], [2.6 * s, 3.4 * s], [0, 3.4 * s]], 24), COPPER, at(8, 0, 38)], ...span(9, i => [tube([[0, 0, 0], [cos(i * 2.4) * .06, .22 + i * .012, sin(i * 2.4) * .06], [cos(i * 2.4) * .19, .27 + i * .02, sin(i * 2.4) * .19]], q => .004 + .028 * sin(PI * min(1, q * 1.02)), {seg: 6, steps: 5}), GREEN, at(8, 3, 38)])]);
    /* metro laser: dalla parete destra al divano */
    let gap = 0;
    const reading = k.screen(384, 96, g => { fill(g, '#101314', 0, 0, 384, 96); type(g, `${(gap * 2.2 + .34).toFixed(2).replace('.', ',')} m`, 192, 52, 62, {color: '#ff7b5c', weight: 600}); });
    const beam = k.part(root, {p: at(64, 3.4, 30)}, [[box(1, .012, .012, .002, 1), lamp('#ff3a22'), [-.5, 0, 0]]]);
    const plate = badge(k, root, 'Planim-inator', [-1.05, .07, 1.262], [0, 0, 0], .62);
    k.part(root, {p: [1.1, .16, 1.42], r: [-.5, 0, 0], ex: [.4, .5, .8], tex: reading}, [[box(.78, .24, .12, .03), BLACK, [0, 0, -.065]], [quad(.66, .165), LIT, [0, 0, .001]]]);
    let shown = '';
    return {
      root, view: {turn: -.55, tilt: .78, at: [-.141, .109, -.131], span: 6.493, close: .84},
      notes: {at: [59, 22.5], words: [['4,20 m', 343, 257, 'center', -.407], ['3,10', 433, 101, 'center', .853], ['non passa dalla porta!', 8, 344]], lines: 'M200 318Q342 257 486 195M212 318L202 318L207 312M478 203L485 196L475 195M494 170Q433 102 372 32M490 161L494 171L484 166M381 36L372 31L375 41M112 322Q150 266 236 210M231 220L236 209L225 211'},
      paint() { reading.redraw(); plate.redraw(); }, poke() { gap = gap > .3 ? 0 : .55; },
      tick(t) {
        gap = t ? .3 - .3 * cos(t * .9) : 0;
        sofa.p[0] = -gap; door.r = [0, -PI / 2 * (.5 + .5 * cos(t * .7)), 0];
        beam.s = [max(.03, gap + .1), 1, 1]; beam.glow = [0, 0, 0, 1.6];
        const text = gap.toFixed(2); if (text !== shown) { shown = text; reading.redraw(); }
      }
    };
  }

  /* il portatile manda i file alla pila di apparati, uno alla volta */
  function filetrasf(k) {
    const s = .026, {at, block, wire} = drawn(s, .02), root = k.part(), SLATE = {c: '#30383d', rough: .38};
    k.part(root, {}, [block(-50, 0, 14, 46, 2.6, 32, ALU, .03), ...span(4, y => span(8, x => block(-67.5 + x * 5, 2.4, 3 + y * 3.6, 4.2, .9, 2.9, BLACK, .008))).flat(), block(-50, 2.3, 24, 14, .5, 8, metal('#b4babd', .4), .008)]);
    let sent = 0;
    const page = k.screen(800, 540, g => {
      fill(g, '#0f1b26', 0, 0, 800, 540); type(g, 'Copia in corso', 60, 92, 58, {color: '#f3f1ea', align: 'left', weight: 600}); type(g, `switch-${1 + floor(sent) % 3}, immagine ios`, 60, 176, 38, {color: '#8fb3c9', align: 'left', weight: 500});
      fill(g, '#22384a', 60, 250, 680, 92, 16); fill(g, '#e09a12', 60, 250, 40 + 640 * (sent % 1), 92, 16); type(g, sent % 1 > .85 ? 'checksum: torna' : `${floor(sent % 1 * 100)} %`, 60, 428, 48, {color: sent % 1 > .85 ? '#7dff9a' : '#f3f1ea', align: 'left', weight: 600});
    });
    k.part(root, {ex: [-.3, 1.4, -.5], tex: page}, [block(-50, 3, -3, 46, 31, 2, ALU, .025), [quad(42 * s, 27 * s), LIT, at(-50, 18.5, -1.9)], block(-50, 2.2, -2.6, 38, 1.2, 1.6, BLACK, .01)]);
    /* tre switch impilati, con porte e spie vere */
    const lights = [];
    [[0, 8, PETROL], [14, 10, CREAM], [28, 6, SLATE]].forEach(([y, ports, color], n) => {
      const body = k.part(root, {ex: [.5, .9 + n * .5, 0]}, [block(44, y, -2, 60, 11, 30, color, .03), ...span(ports, i => block(20.8 + i * 5, y + 3, 13, 3.6, 3.4, .5, BLACK, .006)), ...[21, 67].map(x => block(x, y - 1.6, -2, 4, 1.7, 24, RUBBER, .01))]);
      [7, 3].forEach((h, i) => lights.push(k.part(body, {}, [[ball(1.2 * s, 14), lamp(i ? '#ffb13a' : '#49e07a'), at(70, y + h, 13)]])));
      span(ports, i => lights.push(k.part(body, {}, [block(20.8 + i * 5, y + 7.2, 13, 1.6, .7, .6, lamp('#49e07a'), .004)])));
    });
    k.part(root, {ex: [-.2, 2, .4]}, [block(28, 42, -2, 20, 7, 16, MUSTARD, .04), wire([[22, 48, -6], [17, 66, -6]], .028, BLACK, {straight: true}), wire([[34, 48, -6], [39, 66, -6]], .028, BLACK, {straight: true}), ...[17, 39].map(x => [ball(.04), RED, at(x, 66, -6)]), block(28, 44, 6, 12, 2.4, .5, BLACK, .006)]);
    k.part(root, {ex: [.7, 2, -.3]}, [block(62, 42, -2, 15.4, 11.6, 13.4, {c: '#d8cdbb', rough: .9}, .01), ...span(3, y => span(3, x => { const from = max(-8, -10.6 + x * 5.6 + y % 2 * 2.8), to = min(8, -5.4 + x * 5.6 + y % 2 * 2.8); return to > from ? [[box((to - from) * s, 3.5 * s, 14 * s, .01, 1), {c: '#b5472f', rough: .8}, at(62 + (from + to) / 2, 43.9 + y * 4, -2)]] : []; })).flat(2)]);
    k.part(root, {ex: [0, .3, 1.2]}, [wire([[-27, 1.3, 18], [-14, .9, 34], [2, .9, 34], [12, 1.6, 24], [20, 4.6, 14.5]], .03, {c: '#e09a12', rough: .5}), block(20.8, 3.6, 14, 2.8, 2.4, 2.6, GLASS, .004)]);
    /* i file in viaggio */
    const letter = k.screen(168, 240, g => { fill(g, '#fbfaf5', 0, 0, 168, 240); [[84, '#1f56a8'], [122, '#25302c'], [104, '#25302c'], [122, '#8b958f'], [70, '#8b958f']].forEach(([w, c], i) => fill(g, c, 24, 34 + i * 40, w, 13, 6)); });
    const files = span(4, i => k.part(root, {ex: [-.4 + i * .2, 1, .8], tex: letter}, [[box(8.4 * s, 12 * s, .6 * s, .004, 1), PAPER], [quad(8.4 * s, 12 * s), PRINT, [0, 0, .35 * s]]]));
    const plate = badge(k, root, 'FileTrasf-inator', at(62.4, 5.4, 13.2), [0, 0, 0], .34);
    let burst = 0;
    return {
      root, view: {turn: -.5, tilt: .5, at: [.396, .476, -.067], span: 5.461, close: .84},
      notes: {at: [-4, 35.5], words: [['in fila, uno alla volta', 62, 32], ['checksum: torna!', 552, 274, 'right']], lines: 'M168 39Q205 64 252 78M242 79L252 77L246 69M479 254Q490 180 476 97M481 107L475 99L472 108'},
      paint() { page.redraw(); letter.redraw(); plate.redraw(); }, poke() { burst = 1; },
      tick(t, dt) {
        burst = max(0, burst - dt * .6);
        const before = floor(sent * 40); sent += dt * (.24 + burst); if (floor(sent * 40) !== before) page.redraw();
        files.forEach((file, i) => { const q = ((i + 1) / 5 + sent) % 1; file.p = at(-33.5 + 47.5 * q, 29 + 33 * q - 5 * q * q * q, 4); file.s = min(1, q * 9, (1 - q) * 7) + .001; file.r = [0, .12 * sin(t * 2 + i), .06 * sin(t * 1.6 + i * 2)]; });
        lights.forEach((light, i) => { light.glow = [0, 0, 0, sin(t * (5 + i % 4) + i * 2.1) > -.2 ? 1.5 : .1]; });
      }
    };
  }

  /* la rete che si scopre da sola: i pacchetti corrono sui cavi */
  function fabricip(k) {
    const s = .0265, {at, block, wire} = drawn(s, .02), root = k.part();
    const nodes = [[-12, 52, 0, 34], [26, 46, -10, 34], [-52, 24, 0, 24], [-4, 22, 6, 24], [46, 20, 0, 24]], leaves = [[-74, 0, 16, 2], [-54, 0, 24, 2], [-30, 0, 18, 3], [-6, 0, 26, 3], [22, 0, 22, 4], [48, 0, 26, 4], [72, 0, 16, 4]];
    const lamps = [], pairs = [];
    const link = (a, b, color) => pairs.push([[a[0], a[1] + 3, a[2]], [b[0], b[1] + 4, b[2]], color]);
    /* prima i terminali, poi gli apparati dal basso, infine i cavi */
    const views = k.screen(1024, 256, g => ['#1f56a8', '#2c6a4c', '#125468', '#d2301c'].forEach((c, i) => {
      fill(g, c, i * 256, 0, 256, 256); if (i > 2) type(g, '?', 896, 136, 210, {color: '#fff'}); else span(4, r => fill(g, r ? '#ffffff88' : '#ffffff', i * 256 + 30, 40 + r * 50, [150, 190, 120, 170][(r + i) % 4], 20, 8)); }));
    leaves.forEach(([x, y, z], i) => k.part(root, {ex: [x * .006, .7, .7], tex: views}, i % 3 === 2 && i !== 6
      ? [block(x, .4, z, 12, 8.6, 9, MUSTARD, .03), wire([[x - 3, 9, z], [x - 6, 18, z]], .02, BLACK, {straight: true}), wire([[x + 3, 9, z], [x + 6, 18, z]], .02, BLACK, {straight: true}), block(x, 2.6, z + 4.4, 8, 2, .5, BLACK, .005)]
      : [block(x, 0, z + 1, 7, .9, 6, ALU, .01), block(x, .8, z, 2, 4, 1.6, ALU, .008), block(x, 4, z, 15, 11, 1.8, BLACK, .015), [quad(13 * s, 8.8 * s), LIT, at(x, 9.5, z + .96), [0, 0, 0], 1, [(i === 6 ? 3 : i % 3) / 4, 0, ((i === 6 ? 3 : i % 3) + 1) / 4, 1]]]));
    [2, 3, 4, 0, 1].forEach(n => {
      const [x, y, z, w] = nodes[n], core = n < 2, ports = core ? 6 : 4, h = core ? 9 : 6.5;
      const body = k.part(root, {ex: [x * .01, 1.1, n === 1 ? -.7 : .3]}, [block(x, y, z, w, h, 15, core ? PETROL : CREAM, .03), ...span(ports, i => block(x - w / 2 + 4.2 + i * 5, y + 2, z + 7.4, 3.4, 2.8, .5, BLACK, .005)), [cyl(.022, y * s, .004, 12), CHROME, at(x, 0, z)], [cyl(.12, .04, .01, 28), BLACK, at(x, 0, z)]]);
      span(ports, i => lamps.push(k.part(body, {}, [block(x - w / 2 + 4.2 + i * 5, y + 5.4, z + 7.4, 1.5, .7, .6, lamp('#49e07a'), .004)])));
    });
    link(nodes[0], nodes[1], '#e09a12'); [2, 3, 4].forEach(i => { link(nodes[0], nodes[i], '#e09a12'); link(nodes[1], nodes[i], '#e09a12'); }); leaves.forEach((leaf, i) => link(nodes[leaf[3]], leaf, i === 6 ? '#d2301c' : '#1f56a8'));
    pairs.forEach(([a, b, color]) => k.part(root, {ex: [0, .5, -1]}, [wire([a, b], .017, {c: color, rough: .4}, {straight: true, seg: 8})]));
    const packets = pairs.map(([,, color]) => k.part(root, {}, [[ball(.036, 14), lamp(color === '#d2301c' ? '#ff6a4a' : '#fff2c4')]]));
    const plate = badge(k, root, 'FabricIP-inator', at(-12, 59.7, 7.6), [0, 0, 0], .36);
    let wave = 0;
    return {
      root, view: {turn: -.45, tilt: .6, at: [.372, .391, -.102], span: 4.932, close: .88},
      notes: {at: [9, 20.5], words: [['Gi0/1', 96, 86, 'right'], ['e questo chi è?', 552, 318, 'right']], lines: 'M74 93Q112 120 166 142M154 143L167 141L159 133M482 298Q480 235 500 172M503 183L500 172L492 180M532 165Q528 186 504 191Q468 188 465 160Q474 138 498 137Q528 138 531 172'},
      paint() { views.redraw(); plate.redraw(); }, poke() { wave = 1; },
      tick(t, dt) {
        wave = max(0, wave - dt * .5);
        packets.forEach((packet, i) => { const [a, b] = pairs[i], q = (t * (.32 + i % 3 * .07) + i * .37) % 1, way = i % 2 ? q : 1 - q; packet.p = at(...a.map((v, c) => v + (b[c] - v) * way)); packet.s = min(1, q * 8, (1 - q) * 8) * (1 + wave) + .001; packet.glow = [0, 0, 0, 1.6]; });
        lamps.forEach((light, i) => { light.glow = [0, 0, 0, wave > .1 || sin(t * (4 + i % 5) + i * 1.7) > -.1 ? 1.5 : .1]; });
      }
    };
  }

  /* calcio balilla: si gioca da solo finché non si tocca una stecca */
  function balilla(k) {
    const s = .0245, {at, block, wire} = drawn(s, 1), root = k.part();
    const turf = k.screen(1060, 520, (g, W, H) => { fill(g, '#2f7a4e', 0, 0, W, H); span(10, i => i % 2 || fill(g, '#2a7047', i * 106, 0, 106, H)); g.strokeStyle = '#f4f1e8'; g.lineWidth = 7; g.strokeRect(6, 6, W - 12, H - 12); g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(W / 2 + 90, H / 2); g.arc(W / 2, H / 2, 90, 0, TAU); g.stroke(); g.strokeRect(6, 150, 104, 220); g.strokeRect(W - 110, 150, 104, 220); });
    k.part(root, {ex: [0, .4, 0]}, [[-50, -24], [50, -24], [-50, 24], [50, 24]].flatMap(([x, z]) => [block(x, -40, z, 7, 40, 7, WALNUT, .02), block(x, -40.8, z, 5, 1, 5, RUBBER, .004)]).concat([-24, 24].map(z => block(0, -26, z, 94, 4, 3, WALNUT, .01))));
    k.part(root, {ex: [0, 1, 0], tex: turf}, [block(0, 0, 0, 116, 15, 62, OAK, .03), [quad(106 * s, 52 * s), {kind: 1, rough: .7}, at(0, 15.3, 0), FLAT]]);
    k.part(root, {ex: [0, 1.6, 0]}, [[0, -28.5, 116, 5], [0, 28.5, 116, 5]].map(([x, z, w, d]) => block(x, 15, z, w, 5, d, WALNUT, .02)).concat([-55.5, 55.5].map(x => block(x, 15, 0, 5, 5, 52, WALNUT, .02)), [-52.8, 52.8].map(x => block(x, 14.4, 0, .8, 5, 18, BLACK, .004))));
    const code = k.screen(330, 330, g => { fill(g, '#fff', 0, 0, 330, 330); span(29, y => span(29, x => QR[y][x] === '1' && fill(g, '#14181b', 20 + x * 10, 20 + y * 10, 10.5, 10.5))); });
    k.part(root, {ex: [0, .2, 1.1], tex: code}, [block(0, 2, 31, 13, 13, .8, BRASS, .008), [quad(11.4 * s, 11.4 * s), PRINT, at(0, 8.5, 31.45)]]);
    /* otto stecche, due squadre */
    const rows = [[-46, [0]], [-33, [-9, 9]], [-20, [-15, 0, 15]], [-6, [-18, -9, 0, 9, 18]], [7, [-18, -9, 0, 9, 18]], [20, [-15, 0, 15]], [33, [-9, 9]], [46, [0]]].map(([x, men], i) => {
      const near = i % 2 ? -1 : 1, shirt = near > 0 ? RED : BLUE, reach = min(17, 24 - max(...men));
      const node = k.part(root, {p: at(x, 24, 0), ex: [0, .9, near * .9]}, [[cyl(.02, (82 + reach) * s, .004, 14), CHROME, [0, 0, (near > 0 ? -31 - reach : -51) * s], [PI / 2, 0, 0]], [lathe([[0, 0], [.045, 0], [.055, .04], [.044, .14], [.055, .25], [.04, .28], [0, .28]], 20), BLACK, [0, 0, near * 56 * s - .14], [PI / 2, 0, 0]],
        ...men.flatMap(z => [[box(3 * s, 7 * s, 3.8 * s, .018), shirt, [0, .2 * s, z * s]], [box(1.8 * s, 4.6 * s, 2.6 * s, .01), {c: '#f0ece0', rough: .4}, [0, -5.2 * s, z * s]], [ball(1.6 * s, 16), {c: '#e8b48a', rough: .5}, [0, 5.4 * s, z * s]]])]);
      const row = {x, men, near, node, spin: 0, slide: 0, age: 9, lift: 0, reach};
      node.tap = () => { shooter = row; };
      return row;
    });
    const sphere = k.part(root, {p: at(0, 17.6, 8), ex: [0, 1.5, 0]}, [[ball(2.2 * s, 20), WHITE]]);
    k.part(root, {ex: [-.9, .5, 0]}, [wire([[-59.4, 19.5, -20], [-59.4, 19.5, 20]], .012, CHROME, {straight: true}), ...span(6, i => [ball(1.9 * s, 14), i > 3 ? RED : BLUE, at(-59.4, 19.5, -14 + i * 4.6 + (i > 3 ? 5 : 0))]), ...[-20, 20].map(z => block(-58.6, 18, z, 2.4, 3, 1.4, BRASS, .006))]);
    const plate = badge(k, root, 'Balilla-inator', at(-36, 7.5, 31.2), [0, 0, 0], .7);
    /* la partita, nelle unità dello schizzo. I rossi (near = 1) attaccano verso +x, i blu verso -x. La stecca toccata
       diventa `shooter`: la più vicina alla pallina gliela passa, lei la ferma, carica e tira in porta */
    const puck = {x: 0, z: 8, vx: 30, vz: 22};
    let shooter = null, loaded = 0, last = null, scored = 0, winner = 0;
    const closest = () => rows.reduce((best, row) => abs(row.x - puck.x) < abs(best.x - puck.x) ? row : best);
    const gap = row => row.men.reduce((best, m) => abs(puck.z - m) < abs(puck.z - best) ? m : best, row.men[0]);
    const send = (row, x, z, speed) => { const l = Math.hypot(x - puck.x, z - puck.z) || 1; puck.vx = (x - puck.x) / l * speed; puck.vz = (z - puck.z) / l * speed; row.age = 0; last = row; };
    const chance = size => (Math.random() - .5) * size;
    const roll = dt => {
      const speed = Math.hypot(puck.vx, puck.vz), near = closest(), away = puck.x - near.x, met = abs(gap(near) + near.slide - puck.z) < 4.1;
      if (shooter === near && abs(away) < (away * puck.vx < 0 ? 4 : 7.2)) {
        puck.vx = puck.vz = 0; loaded += dt;
        if (loaded > .24 && (met || loaded > .8)) { send(near, near.near * 52, chance(12), 135); shooter = null; loaded = 0; }
        return;
      }
      if (shooter && (shooter.x - puck.x) * puck.vx <= 0) send(near, shooter.x, clamp(puck.z, -14, 14), 85);
      else if (!shooter && near !== last && abs(away) < 4 && met) {
        /* le altre la giocano una volta su due; un tiro lo parano di rado, e solo gli avversari */
        if (Math.random() < (speed < 95 ? .5 : near.near * puck.vx < 0 ? .1 : 0)) send(near, puck.x + near.near * 40, puck.z + chance(56), 50 + chance(16));
        else { last = near; near.lift = .3; }
      }
      const pace = max(26, Math.hypot(puck.vx, puck.vz) * (1 - .3 * dt)) / (Math.hypot(puck.vx, puck.vz) || 1);
      puck.vx *= pace; puck.vz *= pace;
      if (abs(puck.vx) < 12) puck.vx = puck.vx < 0 ? -12 : 12;
      puck.x += puck.vx * dt; puck.z += puck.vz * dt;
      if (abs(puck.z) > 23.6) { puck.z = clamp(puck.z, -23.6, 23.6); puck.vz *= -1; }
      if (abs(puck.x) > 50.6) {
        if (abs(puck.z) < 8.6) { scored = 1.4; winner = puck.x > 0 ? 1 : -1; }
        else { puck.x = clamp(puck.x, -50.6, 50.6); puck.vx *= -1; last = null; }
      }
    };
    return {
      root, view: {turn: -.62, tilt: .62, at: [.04, 1.026, .006], span: 6.131, close: .68},
      notes: {at: [23, 18.5], words: [['qui c’è il QR', 14, 318], ['rullata: non vale', 552, 30, 'right']], lines: 'M73 297Q193 249 326 200M319 208L327 200L316 197M474 37Q400 42 318 46M327 40L319 46L328 51'},
      hint: 'Clicca una stecca, o premi da 1 a 8, per tirare', key(digit) { rows[digit - 1]?.node.tap(); },
      paint() { turf.redraw(); code.redraw(); plate.redraw(); }, poke() { shooter = closest(); },
      tick(t, dt) {
        if (scored > 0) {
          scored -= dt;
          if (scored <= 0) Object.assign(puck, {x: 0, z: -22, vx: -winner * 24, vz: 40}); /* rimette in gioco chi ha subito */
        } else for (let i = 0; i < 4; i++) dt && scored <= 0 && roll(dt / 4);
        sphere.hidden = scored > 0;
        sphere.p = at(puck.x, 17.6, puck.z); sphere.r = [puck.z * .4, 0, -puck.x * .4];
        rows.forEach(row => {
          const armed = row === shooter;
          row.age += dt; row.lift = max(0, row.lift - dt);
          row.slide += (clamp(puck.z - gap(row), -row.reach, row.reach) - row.slide) * min(1, dt * (armed ? 16 : 6));
          const pose = armed ? -1.1 : row.age < .34 ? 1.7 * sin(row.age / .34 * PI) : row.lift ? -.9 : 0;
          row.spin += (pose * row.near - row.spin) * min(1, dt * 26);
          /* chi segna fa girare le sue stecche */
          row.node.p = at(row.x, 24, row.slide); row.node.r = [0, 0, row.spin + (scored > 0 && row.near === winner ? ease(1 - scored / 1.4) * TAU * 2 * winner : 0)];
        });
      }
    };
  }

  /* ================= Cert: torchio a bilanciere che imprime il sigillo ================= */
  function cert(k) {
    const root = k.part(), WINE = enamel('#7b2340'), pitch = .44, drop = .55, desk = .56;
    k.part(root, {}, [[box(2.9, .12, 2.1, .03), WALNUT, [0, .16, 0]], [box(2.6, .3, 1.84, .05, 3), WINE, [0, .37, 0]], [box(2.42, .02, 1.66, .008), OLDBRASS, [0, .525, 0]], [cyl(.44, .025), STEEL, [0, .528, 0]], ...feet(1.25, .85)]);
    const plate = badge(k, root, 'Cert-inator', [0, .37, .932], [0, 0, 0], .9);
    /* incastellatura: due spalle e una traversa con la chiocciola d'ottone */
    [-1, 1].forEach(d => k.part(root, {p: [d * .98, .52, 0], ex: [d * 1.1, 0, 0]}, [[prism(rounded([[-.23, 0], [.23, 0], [.15, 1.5], [-.15, 1.5]], .07), .56, .015), WINE], [box(.56, .07, .68, .02), WINE, [0, .035, 0]], ...[-.24, .24].flatMap(z => [-.2, .2].map(x => [cyl(.035, .05, .008, 6), CHROME, [x, .07, z]]))]));
    k.part(root, {p: [0, 1.98, 0], ex: [0, .8, 0]}, [[prism(rounded([[-1.2, 0], [1.2, 0], [1.14, .2], [.42, .5], [-.42, .5], [-1.14, .2]], .1), .62, .018), WINE], [lathe([[.16, .48], [.3, .48], [.3, .53], [.25, .56], [.25, .64], [.16, .66]], 48), BRASS], [lathe([[.2, .02], [.26, .02], [.26, -.07], [.2, -.09]], 40), BRASS]]);
    /* vite a tre principi: un giro e un quarto bastano a scendere fino al foglio */
    const screw = k.part(root, {p: [0, 0, 0], ex: [0, 1.7, 0]}, [[cyl(.105, 1.62, .01), STEEL, [0, 1.6, 0]], ...span(3, i => [tube(span(41, j => { const a = i / 3 * TAU + j / 40 * 1.5 / pitch * TAU; return [.11 * cos(a), 1.65 + j / 40 * 1.5, -.11 * sin(a)]; }), .026, {seg: 6, steps: 2}), STEEL])]);
    k.part(screw, {ex: [0, .7, 0]}, [[lathe([[0, 3.12], [.2, 3.12], [.22, 3.16], [.22, 3.3], [.16, 3.36], [.07, 3.38], [.05, 3.44], [0, 3.46]], 40), BRASS], [cyl(.06, 2.6, .01), CHROME, [-1.3, 3.23, 0], SIDE], ...[-1, 1].flatMap(d => [[ball(.25, 36), WINE, [d * 1.42, 3.23, 0]], [torus(.1, .025, 28), BRASS, [d * 1.19, 3.23, 0], SIDE]]), [cyl(.028, .3), CHROME, [1.42, 2.74, 0]], [lathe([[0, 0], [.05, .01], [.075, .12], [.06, .3], [.035, .34], [0, .35]], 24), WALNUT, [1.42, 2.5, 0]]]);
    const ram = k.part(root, {p: [0, 0, 0], ex: [0, .1, 1.5]}, [[cyl(.17, .56, .02), STEEL, [0, 1.36, 0]], [torus(.17, .03, 36), BRASS, [0, 1.42, 0]], [lathe([[0, desk + drop], [.27, desk + drop], [.29, desk + drop + .02], [.29, desk + drop + .1], [.2, desk + drop + .2], [.16, desk + drop + .28], [0, desk + drop + .28]], 48), BRASS]]);
    /* i fogli: uno esce con il sigillo mentre quello nuovo entra sotto la pressa */
    const names = ['www.example.it', 'vpn.example.it', 'posta.example.it', '*.example.it'], out = .47, under = -.29;
    const sheets = span(2, i => {
      const state = {name: names[i], sealed: !i};
      const tex = k.screen(832, 672, (g, W, H) => {
        fill(g, '#f8f4e8', 0, 0, W, H); g.strokeStyle = '#7b2340'; g.lineWidth = 7; g.strokeRect(30, 30, W - 60, H - 60); g.lineWidth = 2; g.strokeRect(44, 44, W - 88, H - 88);
        type(g, 'CERTIFICATO', W / 2, 132, 74, {weight: 600, stretch: 'expanded', width: 620}); type(g, state.name, W / 2, 226, 52, {weight: 500, color: '#7b2340'});
        [[150, 532], [230, 372]].forEach(([x, w], n) => fill(g, '#cfc8b6', x, 286 + n * 30, w, 7, 3));
        if (!state.sealed) return;
        const x = W / 2, y = 486, circle = (r, width, color) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
        g.fillStyle = '#7b2340'; g.beginPath(); span(72, i => g.lineTo(x + (i % 2 ? 132 : 124) * cos(i / 72 * TAU), y + (i % 2 ? 132 : 124) * sin(i / 72 * TAU))); g.fill();
        circle(104, 5, '#d79aac'); g.setLineDash([3, 11]); circle(90, 10, '#d79aac'); g.setLineDash([]);
        g.strokeStyle = '#f8f4e8'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(x - 44, y + 2); g.lineTo(x - 13, y + 34); g.lineTo(x + 46, y - 34); g.stroke();
      });
      return {state, tex, node: k.part(root, {p: [0, desk, i ? under : out], ex: [0, .5, 1], tex}, [[box(1.3, .008, 1.05, .002), PAPER], [quad(1.3, 1.05), {kind: 1, rough: .8}, [0, .006, 0], FLAT]])};
    });
    let begun = -9, clock = 0, next = 5, count = 1, fresh = 1, hit = true;
    const strike = () => {
      if (clock - begun < 2.4) return;
      const sheet = sheets[fresh]; sheet.state.name = names[count % names.length]; sheet.state.sealed = false; sheet.tex.redraw(); begun = clock; next = clock + 8; hit = false;
    };
    return {
      view: {turn: .34, tilt: .3, at: [0, 1.74, .1], span: 5}, root, hint: 'Clicca per imprimere un sigillo', poke: strike, paint() { plate.redraw(); sheets.forEach(s => s.tex.redraw()); },
      tick(t, dt) {
        clock = t;
        if (dt && t > next) strike();
        const since = t - begun, fall = clamp((since - .55) / .42), low = since < 1.05 ? fall * fall : 1 - ease((since - 1.05) / .9);
        if (!hit && since > .97) { hit = true; const sheet = sheets[fresh]; sheet.state.sealed = true; sheet.tex.redraw(); fresh = 1 - fresh; count++; }
        ram.p[1] = screw.p[1] = -drop * low; screw.r = [0, drop * low / pitch * TAU, 0];
        /* fino al colpo `fresh` è il foglio che entra, dopo è quello che aspetta il suo turno, nascosto */
        const enter = sheets[hit ? 1 - fresh : fresh].node, leave = sheets[hit ? fresh : 1 - fresh].node, gone = clamp(since / .4);
        enter.p[2] = since < 1.5 ? under - .5 * (1 - ease(since / .5)) : under + (out - under) * ease((since - 1.5) / .8); enter.s = ease(since / .3);
        leave.p[2] = out + .7 * gone * gone; leave.s = 1 - ease(gone);
      }
    };
  }

  /* ================= Omissis: rullo inchiostratore che copre le righe riservate di un log ================= */
  function omissis(k) {
    const root = k.part(), INK = enamel('#3b434c'), slope = .62, long = 2.3, wide = 1.96, tall = 2.06;
    k.part(root, {}, [[box(2.9, .3, 2.2, .06, 3), INK, [0, .25, 0]], [box(2.74, .03, 2.04, .01), CHROME, [0, .41, 0]], ...feet(1.2, .85)]);
    const plate = badge(k, root, 'Omissis-inator', [0, .25, 1.105], [0, 0, 0], .95);
    /* due fianchi reggono il leggio */
    [-1, 1].forEach(d => k.part(root, {p: [d * 1.12, .42, 0], ex: [d, 0, 0]}, [[prism(rounded([[-.88, 0], [.88, 0], [.88, .14], [-.88, 1.38]], .06), .12, .015), INK, [0, 0, 0], [0, -PI / 2, 0]]]));
    const desk = k.part(root, {p: [0, 1.28, 0], r: [slope, 0, 0], ex: [0, .7, 0]}, [[box(2.56, .1, long, .03), CREAM], [box(2.2, .07, .07, .02), BRASS, [0, .08, long / 2 - .06]]]);
    /* il foglio: a sinistra quello che resta, sotto l'inchiostro quello che non deve uscire */
    const lines = [['10:22:31', 'fw-milano', 'accept', '443'], ['10:22:33', '10.20.30.40', 'deny', '22'], ['10:22:34', 'm.rossi', 'login', 'ok'], ['10:22:38', '192.168.1.7', 'accept', '53'], ['10:22:41', 'vpn-sede', 'timeout', '500'], ['10:22:45', 'g.bianchi', 'login', 'ko'], ['10:22:49', '10.20.30.41', 'deny', '3389'], ['10:22:52', 'srv-paghe', 'reset', '445']];
    let at = .6;
    const log = k.screen(784, 824, (g, W, H) => {
      fill(g, '#f8f4e8', 0, 0, W, H);
      lines.forEach(([time, secret, action, port], i) => {
        const y = 74 + i * 97, inked = y < at * H - 26;
        fill(g, '#ddd6c4', 36, y + 46, W - 72, 2);
        type(g, time, 40, y, 38, {align: 'left', weight: 500, color: '#6b6a62'}); type(g, action, 520, y, 38, {align: 'left', weight: 600}); type(g, port, 744, y, 38, {align: 'right', weight: 600});
        inked ? fill(g, '#121314', 212, y - 31, 284, 60, 5) : type(g, secret, 220, y, 40, {align: 'left', color: '#a3271a', width: 270});
      });
    });
    k.part(desk, {p: [0, .055, -.03], ex: [0, .9, .5], tex: log}, [[box(wide, .01, tall, .002), PAPER], [quad(wide, tall), {kind: 1, rough: .8}, [0, .008, 0], FLAT]]);
    [-1, 1].forEach(d => k.part(desk, {p: [d * 1.17, .24, -long / 2], ex: [d * .7, .5, 0]}, [[cyl(.035, long, .008), CHROME, [0, 0, 0], [PI / 2, 0, 0]], [box(.13, .24, .09, .02), INK, [0, -.08, .05]], [box(.13, .24, .09, .02), INK, [0, -.08, long - .05]]]));
    /* il carrello: rullo, vaschetta dell'inchiostro e impugnatura */
    const carriage = k.part(desk, {p: [0, .24, 0], ex: [0, 1.3, 0]}, [
      ...[-1, 1].flatMap(d => [[box(.15, .16, .34, .03), BRASS, [d * 1.17, 0, 0]], [box(.05, .3, .14, .02), BRASS, [d * 1.09, .13, 0]], [cyl(.03, .34, .006), CHROME, [d * .62, .3, 0]]]),
      [box(2.2, .15, .3, .05), INK, [0, .29, 0]], [cyl(.075, 1.5, .03), WALNUT, [-.75, .66, 0], SIDE], ...[-.8, .8].map(x => [ball(.09), BRASS, [x, .66, 0]])]);
    const roller = k.part(carriage, {p: [0, -.02, 0], ex: [0, -.2, .8]}, [[cyl(.15, 2.02, .02), RUBBER, [-1.01, 0, 0], SIDE], ...span(6, i => [box(1.96, .012, .02, .003), IRON, [0, .148 * cos(i / 6 * TAU), .148 * sin(i / 6 * TAU)], [i / 6 * TAU, 0, 0]])]);
    /* la ruota sul fianco gira con il carrello */
    const wheel = k.part(root, {p: [1.52, .95, .1], ex: [1, 0, 0]}, [[gear(26, .34, .07), BRASS, [0, 0, 0], TURN], [cyl(.05, .3), STEEL, [-.3, 0, 0], SIDE], [cyl(.03, .2), CHROME, [.02, .2, 0], SIDE], [ball(.06), RED, [.24, .2, 0]]]);
    const place = () => { carriage.p[2] = -.03 + (at - .5) * tall * .94; roller.r = [at * 13, 0, 0]; wheel.r = [at * 7, 0, 0]; };
    let goal = at, next = 6, clock = 0, drawn = at;
    const pass = () => { goal = goal > .5 ? 0 : 1; next = clock + 8; };
    carriage.tap = pass; place();
    return {
      view: {turn: .36, tilt: .34, at: [.08, 1.36, 0], span: 4.5}, root, hint: 'Clicca il rullo: copre i dati, poi li fa tornare', poke: pass, paint() { plate.redraw(); log.redraw(); },
      tick(t, dt) {
        clock = t;
        if (dt && t > next) pass();
        if (at === goal) return;
        at += clamp(goal - at, -dt * .75, dt * .75); place();
        if (floor(at * 34) !== floor(drawn * 34) || at === goal) { drawn = at; log.redraw(); }
      }
    };
  }

  const known = {Spelling: spelling, Crono: crono, Convert: convert, Qreator: qreator, Subnet: subnet, Diff: diff, Passw: passw, Layer: layer, Valut: valut, Planim: planim, FileTrasf: filetrasf, FabricIP: fabricip, Balilla: balilla, Cert: cert, Omissis: omissis};
  const view = {turn: .32, tilt: .13, at: [0, 1.86, 0], span: 4.79};
  return {build: (k, name) => ({view, ...(known[name.replace(/-inator$/, '')] || prototype)(k, name)})};
})();
