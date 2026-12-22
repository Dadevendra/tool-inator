/* Le macchine sul banco. Chiave = nome dello strumento; chi non ne ha una propria riceve `prototipo`.
   Ogni macchina restituisce {root, tick(t, dt), poke(), paint()}: root sta sul banco (y = 0) e guarda verso +z. */
window.LabMachines = (() => {
  'use strict';
  const {lathe, cyl, pipe, ball, torus, box, prism, rounded, circle, gear, tube, ring, quad, moved} = window.LabEngine.shapes;
  const {PI, sin, cos, max, min, abs, floor, round, pow} = Math, TAU = PI * 2, FLAT = [-PI / 2, 0, 0], SIDE = [0, 0, -PI / 2], TURN = [0, PI / 2, 0];
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const span = (n, make) => Array.from({length: n}, (_, i) => make(i));

  /* ---------- materiali ---------- */
  const enamel = c => ({c, rough: .2}), metal = (c, rough) => ({c, rough, metal: 1});
  const RED = enamel('#d2301c'), CREAM = enamel('#eee4cc'), PETROL = enamel('#125468'), MUSTARD = enamel('#e09a12'), GREEN = enamel('#2c6a4c'), WHITE = enamel('#f3f1ea');
  const BLACK = {c: '#17181a', rough: .42}, RUBBER = {c: '#1b1c1d', rough: .85}, FELT = {c: '#21483d', rough: .95}, PAPER = {c: '#f5f0e3', rough: .9};
  const BRASS = metal('#dcaa4c', .22), OLDBRASS = metal('#b8893c', .36), STEEL = metal('#c4cacd', .3), CHROME = metal('#e9edee', .09), IRON = metal('#61676a', .48), COPPER = metal('#cf7b4d', .26);
  const WALNUT = {c: '#6d3f22', rough: .38, kind: 2}, MARBLE = {c: '#e9e7e1', rough: .14, kind: 3};
  const GLASS = {glass: true, c: '#e2f4ee', a: 0}, PRINT = {kind: 1, rough: .55}, LIT = {kind: 1, rough: .3, glow: .16}, DECAL = {decal: true, kind: 1, rough: .4, a: 1};
  const lamp = c => ({c, rough: .25, glow: .5}), liquid = c => ({glass: true, c, a: .72});

  const face = '"Anybody","Bahnschrift","DIN Alternate",sans-serif';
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
    return {
      hint: matchMedia('(pointer: coarse)').matches ? 'Toccala: detta un’altra lettera' : 'Scrivi una lettera sulla tua tastiera',
      root, paint() { letters.redraw(); display.redraw(); plate.redraw(); },
      poke() { next = clock; },
      type(letter) { if (keys[letter]) { speak(letter); next = clock + 3; } },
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
      hint: 'Toccalo: le lancette corrono',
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
      hint: 'Toccala: cambia unità',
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
      hint: 'Inquadra il foglio, il QR è vero',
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
      hint: 'Toccalo: cambia rete',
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
      hint: 'Toccalo: rilegge i due fogli',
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
    const sight = k.part(root, {p: [0, 1.4, 0], r: [-.2, 0, 0], ex: [0, 0, .9]}, [[box(2.56, .05, .06, .015), BRASS, [0, .17, .69]], [box(2.56, .05, .06, .015), BRASS, [0, -.17, .69]], [box(.06, .39, .06, .015), BRASS, [-1.27, 0, .69]], [box(.06, .39, .06, .015), BRASS, [1.27, 0, .69]], ...[-1, 1].map(d => [prism([[-.07, .07], [-.07, -.07], [.06, 0]], .04, .008), RED, [d * 1.36, 0, .69], [0, 0, d > 0 ? PI : 0]])]);
    /* arco del lucchetto */
    const shackle = k.part(root, {p: [0, 2.0, -.05], ex: [0, 1.5, 0]}, [[tube([[-.95, -.3, 0], [-.95, .3, 0], [-.88, .72, 0], [-.55, 1.02, 0], [0, 1.12, 0], [.55, 1.02, 0], [.88, .72, 0], [.95, .3, 0], [.95, -.3, 0]], .11, {seg: 20, steps: 10}), CHROME], ...[-1, 1].map(d => [torus(.115, .02, 24), BRASS, [d * .95, -.12, 0]])]);
    k.part(root, {ex: [0, .7, 0]}, [[box(2.55, .16, .5, .05, 3), RED, [0, 2.1, -.05]], [cyl(.17, .08), BRASS, [-.95, 2.15, -.05]], [cyl(.17, .08), BRASS, [.95, 2.15, -.05]], ...[-.45, .45].map(x => [cyl(.03, .03), CHROME, [x, 2.17, .1]])]);
    const pilot = k.part(root, {p: [0, 2.2, -.05], ex: [0, .8, 0]}, [[ball(.075), lamp('#7dff9a')]]);
    k.part(root, {p: [0, 2.17, -.05], ex: [0, .7, 0]}, [[torus(.08, .022, 24), CHROME]]);
    /* volantino e ingranaggi */
    const crank = k.part(root, {p: [1.62, 1.4, 0], ex: [1.5, 0, 0]}, [[torus(.42, .035, 48), CHROME, [0, 0, 0], SIDE], ...span(3, i => [box(.05, .84, .05, .02), CHROME, [0, 0, 0], [i / 3 * PI, 0, 0]]), [cyl(.1, .14), RED, [-.06, 0, 0], SIDE], [lathe([[0, 0], [.04, 0], [.06, .1], [.045, .26], [0, .28]], 20), BLACK, [.02, .42, 0], SIDE]]);
    const cogs = [[.34, 24, 1.0, 1], [.2, 14, .42, -24 / 14]].map(([r, teeth, y, ratio]) => ({ratio, node: k.part(root, {p: [-1.54, .4 + y, 0], ex: [-1.4, 0, 0]}, [[gear(teeth, r, .06), BRASS, [0, 0, 0], TURN], [cyl(.05, .12), STEEL, [-.06, 0, 0], SIDE]])}));
    /* catenacci */
    const bolts = [.62, .9].map(z => k.part(root, {p: [0, .25, z - .76]}, [[cyl(.07, .5), CHROME, [1.3, 0, 0], SIDE]]));
    const at = i => -.2 - (i + .5) / wheel * TAU, turn = drums.map(() => at(random(wheel))), goal = [...turn], from = [...turn];
    let begun = -9, clock = 0;
    const roll = () => { begun = clock; goal.forEach((_, i) => { from[i] = goal[i] % TAU; goal[i] = at(random(wheel)) + TAU * (3 + i % 3); }); };
    return {
      hint: 'Toccala: genera un’altra password',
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

  /* ================= Layer: banco ottico con le lastre dei livelli ================= */
  function layer(k) {
    const root = k.part(null, {r: [0, -.62, 0]});
    k.part(root, {}, [[box(4.0, .16, .86, .05), {c: '#2b2f31', rough: .35}, [0, .2, 0]], ...[-1.7, 1.7].flatMap(x => [[box(.24, .12, 1.3, .04), BLACK, [x, .1, 0]], [cyl(.07, .1), BRASS, [x, .12, .54]], [cyl(.07, .1), BRASS, [x, .12, -.54]]]), [cyl(.045, 3.9), CHROME, [-1.95, .36, .24], SIDE], [cyl(.045, 3.9), CHROME, [-1.95, .36, -.24], SIDE]]);
    const rule = k.screen(1024, 32, g => { fill(g, '#dcaa4c', 0, 0, 1024, 32); span(101, i => fill(g, '#3a2508', i * 10.2, 0, 2, i % 10 ? (i % 5 ? 10 : 16) : 24)); });
    k.part(root, {p: [0, .2, .435], tex: rule}, [[quad(3.9, .12), {kind: 1, rough: .35, metal: .6}]]);
    const plate = badge(k, root, 'Layer-inator', [1.35, .21, .45], [0, 0, 0], .62);
    const rider = (x, ex, solids, options = {}) => k.part(root, {p: [x, .36, 0], ex, ...options}, [[box(.2, .14, .66, .03), BLACK, [0, .06, 0]], [cyl(.035, .5), CHROME, [0, .1, 0]], [cyl(.045, .1), BRASS, [0, .06, .33], [PI / 2, 0, 0]], ...solids]);
    /* lanterna */
    rider(-1.72, [-1.3, .2, 0], [[box(.62, .86, .74, .06, 3), RED, [-.02, 1.06, 0]], [pipe(.2, .15, .26), BLACK, [-.02, 1.46, 0]], [cyl(.26, .05), BLACK, [-.02, 1.72, 0]], [pipe(.25, .2, .22), BRASS, [.28, 1.06, 0], SIDE], ...span(5, i => [box(.4, .02, .02, .004), BLACK, [-.02, .8 + i * .08, .376]])]);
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
      hint: 'Toccalo: ricompone la fotografia',
      root, paint() { art.redraw(); rule.redraw(); plate.redraw(); }, poke() { phase = phase < 3.6 ? 3.6 : 0; },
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

  /* ================= stanza: muro a due tinte, banco, cassetti, lampade, oggetti ================= */
  function room(k, count, pitch) {
    const root = k.part(), x0 = -26, x1 = (count - 1) * pitch + 26, w = x1 - x0, x = (x0 + x1) / 2;
    const WALL = {c: '#a9c3b6', rough: .82, kind: 3}, DADO = {c: '#2f5a4b', rough: .3, kind: 3}, TOP = {c: '#c49a68', rough: .42, kind: 2}, FRONT = {c: '#234a3e', rough: .34}, FLOOR = {c: '#7e7466', rough: .6};
    k.part(root, {}, [[quad(w, 12), WALL, [x, 7.2, -2.7]], [quad(w, 6), DADO, [x, -1.8, -2.69]], [box(w, .09, .05, .015), {c: '#e9dfc6', rough: .4}, [x, 1.22, -2.68]],
      [box(w, .16, 4.4, .03), TOP, [x, -.08, -.45]], [box(w, .1, .06, .02), STEEL, [x, -.08, 1.77]], [quad(w, 3.4), FRONT, [x, -1.86, 1.6]], [quad(w, 34), FLOOR, [x, -3.5, 14], FLAT]]);
    for (let i = floor(x0 / 2); i * 2 < x1; i++) k.part(root, {p: [i * 2 + 1, 0, 1.6]}, [-.62, -1.5, -2.4].flatMap(y => [[box(1.88, .78, .08, .03), {c: '#28564a', rough: .3}, [0, y, .02]], [tube([[-.22, y - .1, .06], [-.2, y - .12, .16], [.2, y - .12, .16], [.22, y - .1, .06]], .022, {steps: 4}), CHROME], [box(.52, .2, .02, .008), BRASS, [0, y + .12, .07]], [box(.46, .14, .01, .003), PAPER, [0, y + .12, .078]]]));
    /* lampade a sospensione */
    const lamps = k.part(root), bulbs = span(count, i => {
      k.part(lamps, {p: [i * pitch, 6.0, .55]}, [[lathe([[.72, 0], [.7, .03], [.42, .3], [.16, .44], [.12, .6], [0, .62]], 48), RED], [lathe([[.12, .5], [.4, .28], [.69, .02], [.72, 0]], 48), WHITE], [cyl(.018, 7), BLACK, [0, .6, 0]]]).shadow = false;
      const bulb = k.part(lamps, {p: [i * pitch, 6.1, .55]}, [[ball(.16), lamp('#fff0c8')]]);
      bulb.shadow = false;
      return bulb;
    });
    /* oggetti da banco fra una macchina e l'altra */
    const pencil = (c, p, r) => [[cyl(.032, .78, .004, 6), {c, rough: .4}, p, r], [cyl(.033, .05, .004, 12), CHROME, p, r]];
    const flask = c => [[lathe([[0, .01], [.26, .01], [.3, .06], [.1, .5], [.085, .72], [.11, .75]], 36), GLASS], [lathe([[0, .02], [.25, .02], [.28, .06], [.2, .26], [0, .26]], 36), liquid(c)]];
    const sets = [
      p => { k.part(root, {p: [p, 0, .2]}, [[pipe(.19, .165, .42), WHITE], [torus(.12, .028, 24), WHITE, [.24, .21, 0], [PI / 2, 0, 0], [1, 1, 1.2]], ...pencil('#e09a12', [.05, .06, 0], [.12, 0, -.16]), ...pencil('#d2301c', [-.06, .06, .03], [-.1, 0, .14]), ...pencil('#125468', [0, .06, -.06], [-.22, .4, .05])]); k.part(root, {p: [p - .1, .012, 1.1], r: [0, .5, 0]}, [[box(1.1, .02, .12, .004), STEEL]]); },
      p => { k.part(root, {p: [p, 0, -.3]}, flask('#2f9e6e')); k.part(root, {p: [p + .42, 0, .25], s: .72}, flask('#e09a12')); },
      p => { k.part(root, {p: [p, 0, .1], r: [0, .3, 0]}, [[box(.86, .1, 1.1, .02), RED, [0, .05, 0]], [box(.82, .07, 1.07, .005), PAPER, [.02, .05, 0]], [box(.8, .09, 1.0, .02), PETROL, [.03, .15, .02], [0, .16, 0]]]); k.part(root, {p: [p - .2, .24, .2], r: [PI / 2, 0, 1.1]}, pencil('#17181a', [0, 0, 0])); },
      p => { k.part(root, {p: [p, 0, .3]}, [[pipe(.24, .21, .4), CREAM], [cyl(.208, .32), {c: '#2a160c', rough: .1}], [torus(.13, .03, 24), CREAM, [-.28, .2, 0], [PI / 2, 0, 0]]]); k.part(root, {p: [p + .3, 0, 1.0]}, [...span(4, i => [prism(circle(.07, 6), .05, .008, .035), CHROME, [i * .2 - .1, .027, (i * 7 % 3) * .1], [PI / 2, 0, i]])]); }
    ];
    span(count + 1, i => sets[i % sets.length]((i - .5) * pitch + (i % 2 ? .1 : -.1)));
    /* una presa e un cavo per macchina */
    span(count, i => k.part(root, {p: [i * pitch, 0, 0]}, [[box(.42, .3, .05, .03), WHITE, [2.35, .72, -2.66]], [cyl(.09, .1), BLACK, [2.35, .72, -2.64], [PI / 2, 0, 0]], [tube([[.9, .16, -1.0], [1.3, .05, -1.35], [1.8, .04, -1.2], [2.3, .04, -1.7], [2.35, .1, -2.3], [2.35, .5, -2.45], [2.35, .72, -2.55]], .03), BLACK]]));
    return {root, lamps, bulbs};
  }
  /* nome dipinto sul muro, largo quanto la postazione */
  function sign(k, name, x, width) {
    const size = k.light ? 1024 : 2048, art = k.screen(size, size * 560 / 2048, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      const size = H;
      let best = null;
      for (const stretch of ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded', 'extra-expanded']) {
        if ('fontStretch' in g) g.fontStretch = stretch;
        g.font = `800 ${size}px ${face}`;
        const w = g.measureText(name).width, error = abs(Math.log(W * .98 / w));
        if (!best || error < best.error) best = {stretch, w, error};
      }
      if ('fontStretch' in g) g.fontStretch = best.stretch;
      g.font = `800 ${size}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
      g.save(); g.translate(W / 2, H * .77); g.scale(clamp(W * .98 / best.w, .8, 1.25), 1); g.fillText(name, 0, 0); g.restore();
    });
    const node = k.part(null, {p: [x, 3.75, -2.685], tex: art}, [[quad(width, width * 560 / 2048), {decal: true, kind: 1, rough: .7, c: '#d2301c'}]]);
    return {node, paint: () => art.redraw()};
  }

  const known = {Spelling: spelling, Crono: crono, Convert: convert, Qreator: qreator, Subnet: subnet, Diff: diff, Passw: passw, Layer: layer};
  return {build: (k, name) => (known[name.replace(/-inator$/, '')] || prototype)(k, name), room, sign};
})();
