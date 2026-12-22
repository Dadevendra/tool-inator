/* Modelli tecnici degli -inator per la homepage: solidi in proiezione ortogonale su canvas 2D.
   Ogni modello è una pila di parti, dal basso verso l'alto; `lift` è quanto sale la parte nella vista esplosa.
   Uno strumento senza modello proprio usa `default`. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const circle = (r, n = 64) => Array.from({length: n}, (_, i) => [r * Math.cos(i / n * TAU), r * Math.sin(i / n * TAU)]);
  const at = (points, y) => points.map(([x, z]) => [x, y, -z]);
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

  /* ---------- solidi: facce antiorarie viste da fuori ---------- */
  function box(x, y, z, w, h, d, o = {}) {
    const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2];
    const p = (i, j, k) => [X[i], Y[j], Z[k]];
    const top = m => ({...m, pts: m.pts.map(([u, v]) => [x + u, y + h, z + v])});
    const front = m => ({...m, pts: m.pts.map(([u, v]) => [x + u, y + v, z + d / 2])});
    return {...o, c: [x, y + h / 2, z], faces: [
      {pts: [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)]},
      {pts: [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)]},
      {pts: [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)]},
      {pts: [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)]},
      {pts: [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], marks: (o.front || []).map(front)},
      {pts: [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)], marks: (o.top || []).map(top)}
    ]};
  }
  /* estrude un profilo in pianta; `smooth` traccia solo il contorno apparente */
  function prism(x, y, z, profile, h, o = {}) {
    const k = o.taper || 1, n = profile.length;
    const low = profile.map(([u, v]) => [x + u, y, z - v]), high = profile.map(([u, v]) => [x + u * k, y + h, z - v * k]);
    const hole = o.hole && o.hole.map(([u, v]) => [x + u, y + h, z - v]);
    const holeLow = o.hole && o.hole.map(([u, v]) => [x + u, y, z - v]);
    const wall = (a, b, i, flip) => {
      const j = (i + 1) % a.length;
      return {smooth: o.smooth, pts: flip ? [a[j], a[i], b[i], b[j]] : [a[i], a[j], b[j], b[i]]};
    };
    const top = m => ({...m, pts: m.pts.map(([u, v]) => [x + u, y + h, z - v])});
    return {...o, c: [x, y + h / 2, z], faces: [
      ...(hole ? hole.map((_, i) => wall(holeLow, hole, i, true)) : []),
      ...low.map((_, i) => wall(low, high, i)),
      {pts: high, hole, marks: (o.top || []).map(top)}
    ], walls: hole ? [[0, hole.length], [hole.length, n]] : [[0, n]]};
  }
  const cyl = (x, y, z, r, h, o = {}) => prism(x, y, z, circle(r), h, {smooth: true, ...o});
  const ring = (x, y, z, r, inner, h, o = {}) => cyl(x, y, z, r, h, {hole: circle(inner), ...o});
  function gear(x, y, z, r, teeth, h, turn, o = {}) {
    const profile = [];
    for (let i = 0; i < teeth; i++) for (const [f, k] of [[0, .86], [.22, 1], [.5, 1], [.72, .86]]) {
      const a = (i + f) / teeth * TAU + turn;
      profile.push([r * k * Math.cos(a), r * k * Math.sin(a)]);
    }
    return prism(x, y, z, profile, h, {...o, hole: circle(r * .22, 20)});
  }
  const line = (pts, o = {}) => ({...o, c: pts[pts.length >> 1], line: pts});
  /* rullo coricato lungo x: contorno come tubo spesso */
  const tube = (pts, r, o = {}) => ({...o, c: pts[pts.length >> 1], line: pts, tube: r});

  /* segni disegnati sulle facce */
  const stroke = (pts, o = {}) => ({pts, ...o});
  const fill = (pts, o = {}) => ({pts, fill: true, closed: true, ...o});
  const ticks = (r1, r2, n, turn = 0) => Array.from({length: n}, (_, i) => {
    const a = i / n * TAU + turn, c = Math.cos(a), s = Math.sin(a);
    return stroke([[r1 * c, r1 * s], [r2 * c, r2 * s]]);
  });

  const STEEL = 'steel', BRASS = 'brass', GLASS = 'glass';

  /* QR reale dell'indirizzo del sito, una riga per numero esadecimale */
  const QR = '1fc4c47f 105e0441 175f555d 175eb85d 174b535d 104e5141 1fd5557f 1f0000 1058cace 14ace6b6 1d68fd30 ca65778 18cc1761 1ea86f73 156ba81c 171846f5 1e78a0c 12aebe77 1e6c2e19 14b77050 15c009f7 136d18 1fca3b5c 10413312 1744d7fa 174bbd8d 174d28fe 104042dd 1fdcbab4'
    .split(' ').map(row => parseInt(row, 16).toString(2).padStart(29, '0'));
  function qrMarks(size) {
    const u = size / 29, marks = [];
    QR.forEach((row, y) => { for (const run of row.matchAll(/1+/g)) marks.push(fill(rect(run.index * u - size / 2, y * u - size / 2, run[0].length * u, u), {plain: true})); });
    return marks;
  }
  const text = (x, w, rows, seed) => Array.from({length: rows}, (_, i) =>
    stroke([[x, -26 + i * 52 / (rows - 1)], [x + w * (.55 + .45 * Math.abs(Math.sin(i * 2.3 + seed))), -26 + i * 52 / (rows - 1)]]));

  const MODELS = {
    'Spelling-inator': {r: 44, parts: [
      {label: 'Tastiera d’ingresso', lift: 0, solids: () => [box(0, 0, 0, 76, 9, 58, {tone: STEEL,
        top: [...Array(3)].flatMap((_, j) => [...Array(9)].map((_, i) => stroke(circle(2.1, 12).map(([a, b]) => [a - 28 + i * 7, b + 12 + j * 6]), {closed: true}))),
        front: [stroke([[-32, 4.5], [32, 4.5]])]})]},
      ...[...Array(7)].map((_, i) => ({label: i === 3 ? 'Sette dischi, uno per alfabeto' : '', lift: 12 + i * 5, solids: t => [
        cyl(0, 11 + i * 4.6, -8, 19, 3, {tone: BRASS, top: ticks(15, 18, 26, t * (.25 + i * .07) * (i % 2 ? -1 : 1))})]})),
      {label: 'Testina di lettura', lift: 54, solids: () => [cyl(0, 44, -8, 5, 5, {tone: STEEL}), box(0, 49, -8, 34, 3, 7, {tone: STEEL})]},
      {label: 'Tromba', lift: 68, solids: () => [cyl(0, 52, -8, 4, 22, {tone: GLASS, taper: 5})]}
    ]},
    'Crono-inator': {r: 42, parts: [
      {label: 'Cassa', lift: 0, solids: () => [cyl(0, 0, 0, 40, 8, {tone: STEEL}), cyl(0, 8, 0, 3, 5, {tone: STEEL})]},
      {label: 'Ruotismo', lift: 20, solids: t => [gear(-11, 10, 5, 17, 20, 4, t * .3, {tone: BRASS}), gear(16.5, 10, -7, 13, 15, 4, -t * .4 + .1, {tone: BRASS})]},
      {label: 'Quadrante, segna l’ora vera', lift: 42, solids: () => {
        const now = new Date(), s = now.getSeconds() / 60, m = (now.getMinutes() + s) / 60, h = (now.getHours() % 12 + m) / 12;
        const hand = (turn, r, w, tone) => { const a = TAU / 4 - turn * TAU; return stroke([[-r * .15 * Math.cos(a), -r * .15 * Math.sin(a)], [r * Math.cos(a), r * Math.sin(a)]], {w, tone}); };
        return [cyl(0, 18, 0, 32, 3, {tone: STEEL, top: [...ticks(27, 31, 12), ...ticks(29.5, 31, 60), hand(h, 16, 3), hand(m, 25, 2), hand(s, 27, 1, BRASS)]})];
      }},
      {label: 'Anello dei fusi, 24 ore', lift: 62, solids: t => [ring(0, 22, 0, 41, 34, 4, {tone: GLASS, top: ticks(35, 40, 24, t * .05)})]}
    ]},
    'Convert-inator': {r: 46, parts: [
      {label: 'Base graduata', lift: 0, solids: () => [cyl(0, 0, 0, 25, 5, {tone: STEEL, top: ticks(20, 24, 40)})]},
      {lift: 16, labels: [['Un chilo', [-34, 20, 0]], ['2,2 libbre', [34, 20, 0]]], solids: t => {
        const tilt = Math.sin(t * .8) * 2.2, side = (x, y) => [
          line([[x * .72, y + 1, 0], [x, 60 + (x < 0 ? tilt : -tilt), 0], [x * 1.28, y + 1, 0]], {}), line([[x, y + 1, 11], [x, 60 + (x < 0 ? tilt : -tilt), 0], [x, y + 1, -11]], {}),
          cyl(x, y, 0, 13, 1.6, {tone: BRASS})];
        const l = 16 + tilt, r = 16 - tilt;
        return [cyl(0, 5, 0, 3, 56, {tone: STEEL}), ...side(-34, l), ...side(34, r),
          box(-34, l + 1.6, 0, 11, 11, 11, {tone: GLASS}),
          box(31, r + 1.6, -4, 8.5, 8.5, 8.5, {tone: GLASS}), box(37, r + 1.6, 4, 8.5, 8.5, 8.5, {tone: GLASS}), box(29, r + 1.6, 7, 2.5, 5, 4, {tone: GLASS})];
      }},
      {label: 'Giogo', lift: 26, solids: t => { const k = Math.sin(t * .8) * 2.2; return [tube([[-35, 61 + k, 0], [35, 61 - k, 0]], 2.6, {tone: STEEL}), cyl(0, 59, 0, 4.5, 7, {tone: BRASS})]; }}
    ]},
    'Qreator-inator': {r: 46, parts: [
      {label: 'Banco di stampa', lift: 0, solids: () => [box(0, 0, 0, 70, 8, 70, {tone: STEEL, front: [stroke([[-30, 4], [6, 4]]), stroke(rect(14, 2.5, 16, 3), {closed: true})]})]},
      {label: 'Rulli inchiostratori', lift: 18, solids: () => [-20, 0, 20].map(z => tube([[-31, 12, z], [31, 12, z]], 6, {tone: BRASS}))},
      {label: 'Foglio, provate a inquadrarlo', lift: 44, solids: () => [box(0, 17, 0, 66, .6, 66, {tone: 'sheet', top: qrMarks(54)})]}
    ]},
    'Subnet-inator': {r: 42, parts: [...Array(4)].map((_, i) => ({label: ['Ottetto 4: gli host', 'Ottetto 3: rete', 'Ottetto 2: rete', 'Ottetto 1: rete'][i], lift: i * 15, solids: t => [
      box(0, i * 13, 0, 72, 10, 44, {tone: STEEL,
        front: [...Array(8)].map((_, b) => fill(circle(2.3, 14).map(([x, y]) => [x - 28 + b * 7, y + 5]), {tone: i ? BRASS : GLASS, off: !i && Math.floor(t * 1.4) >> (7 - b) & 1})).concat([stroke([[29, 3], [29, 7]])]),
        top: i === 3 ? [...Array(7)].map((_, k) => stroke([[-24, -12 + k * 4], [24, -12 + k * 4]])) : []})]}))},
    'Diff-inator': {r: 44, parts: [
      {label: 'Testo modificato', lift: 0, solids: () => [box(0, 0, 0, 52, 1.2, 68, {tone: STEEL, top: [fill(rect(-22, -16, 44, 7), {tone: BRASS, soft: true}), fill(rect(-22, 12, 44, 7), {tone: BRASS, soft: true}), ...text(-20, 38, 10, 1)]})]},
      {label: 'Guida e lente di confronto', lift: 22, solids: t => { const z = Math.sin(t * .6) * 24; return [tube([[-30, 15, -34], [-30, 15, 34]], 1.6, {tone: STEEL}), tube([[30, 15, -34], [30, 15, 34]], 1.6, {tone: STEEL}), box(0, 13, z, 62, 4, 9, {tone: GLASS, alpha: .55})]; }},
      {label: 'Testo originale', lift: 46, solids: () => [box(0, 28, 0, 52, 1.2, 68, {tone: STEEL, alpha: .8, top: [fill(rect(-22, -16, 44, 7), {tone: GLASS, soft: true}), ...text(-20, 38, 10, 1.4)]})]}
    ]},
    'Passw-inator': {r: 34, parts: [
      {label: 'Corpo', lift: 0, solids: () => [cyl(0, 0, 0, 30, 9, {tone: STEEL}), cyl(0, 9, 0, 9, 4, {tone: STEEL})]},
      ...[...Array(4)].map((_, i) => ({label: i === 1 ? 'Ghiere casuali, da 8 a 128 caratteri' : '', lift: 14 + i * 10, solids: t => [
        ring(0, 11 + i * 7.5, 0, 28, 13, 6, {tone: BRASS, top: ticks(22, 27, 20, Math.floor(t * .5 + i * .25) * 1.7 * (i + 1) + Math.min(1, (t * .5 + i * .25) % 1 * 3) * 1.7 * (i + 1))})]})),
      {label: 'Testa e arco', lift: 62, solids: () => [cyl(0, 42, 0, 30, 7, {tone: STEEL}),
        tube([[-17, 49, 0], [-17, 62, 0], ...circle(17, 24).slice(0, 13).reverse().map(([x, y]) => [x, 62 + y, 0]), [17, 49, 0]], 4, {tone: GLASS})]}
    ]},
    'Layer-inator': {r: 46, parts: [
      {label: 'Sfondo', lift: 0, solids: () => [box(0, 0, 0, 78, 1.2, 56, {tone: STEEL, top: [stroke([[-39, 12], [-20, -8], [-8, 4], [10, -16], [39, 10]]), stroke(circle(5, 20).map(([a, b]) => [a - 24, b - 17]), {closed: true}), stroke([[-39, 20], [39, 20]])]})]},
      {label: 'Oggetti', lift: 20, solids: () => [box(0, 14, 0, 78, 1.2, 56, {tone: GLASS, alpha: .5, top: [stroke(rect(-28, 0, 16, 18), {closed: true}), stroke(rect(16, -8, 12, 26), {closed: true})]})]},
      {label: 'Soggetto', lift: 40, solids: () => [box(0, 28, 0, 78, 1.2, 56, {tone: BRASS, alpha: .5, top: [fill([...circle(7, 24).map(([a, b]) => [a, b - 12])], {tone: BRASS}), fill([[-15, 22], [-13, 6], [-6, -2], [6, -2], [13, 6], [15, 22]], {tone: BRASS})]})]},
      {label: 'Obiettivo', lift: 62, solids: () => [cyl(0, 42, 0, 15, 9, {tone: STEEL}), ring(0, 51, 0, 18, 11, 7, {tone: STEEL}), cyl(0, 52, 0, 10.6, 1, {tone: GLASS})]}
    ]},
    'default': {r: 38, parts: [
      {label: 'Base', lift: 0, solids: () => [box(0, 0, 0, 60, 8, 60, {tone: STEEL, front: [stroke([[-24, 4], [24, 4]])]})]},
      {label: 'Meccanismo', lift: 22, solids: t => [gear(0, 11, 0, 24, 24, 5, t * .3, {tone: BRASS}), cyl(0, 16, 0, 5, 16, {tone: STEEL})]},
      {label: 'Comando', lift: 46, solids: () => [ring(0, 34, 0, 24, 17, 5, {tone: GLASS})]}
    ]},

    /* schizzi degli appunti di Vesper */
    'Planim-inator': {r: 56, parts: [{lift: 0, solids: () => [
      box(0, -2, 0, 100, 2, 74, {top: [...Array(9)].map((_, i) => stroke([[-50, -37 + i * 9.2], [-2, -37 + i * 9.2]], {thin: true}))}),
      box(0, 0, -36, 100, 20, 2), box(-49, 0, 0, 2, 20, 70), box(0, 0, -20, 2, 20, 30), box(49, 0, -14, 2, 20, 42),
      box(-26, 0, -26, 34, 7, 14), box(-26, 7, -31, 34, 6, 4), box(-26, 0, 2, 16, 6, 11), box(26, 0, -18, 24, 6, 30), box(26, 6, -30, 20, 2, 6), cyl(24, 0, 20, 9, 8), cyl(38, 0, 20, 3, 5)]}]},
    'FileTrasf-inator': {r: 58, parts: [{lift: 0, solids: () => [
      box(-36, 0, 8, 36, 3, 26, {top: [...Array(4)].map((_, i) => stroke([[-14, -8 + i * 4], [14, -8 + i * 4]], {thin: true}))}), box(-36, 3, -5, 36, 25, 2, {front: [stroke(rect(-15, 3, 30, 19), {closed: true}), stroke([[-11, 17], [2, 17]]), stroke([[-11, 12], [8, 12]]), stroke([[-11, 7], [-3, 7]])]}),
      line([[-17, 2, 12], [-6, 0, 24], [6, 0, 22], [18, 3, 14]]),
      box(38, 0, 4, 42, 11, 24, {front: [...Array(6)].map((_, i) => stroke(rect(-18 + i * 6, 3, 4.4, 4.4), {closed: true}))}),
      box(38, 14, 4, 42, 11, 24, {front: [...Array(6)].map((_, i) => stroke(rect(-18 + i * 6, 3, 4.4, 4.4), {closed: true}))}),
      ...[0, 1, 2].map(i => box(-8 + i * 10, 22 + i * 7, 0, 9, 12, .6, {front: [stroke([[-3, 9], [3, 9]]), stroke([[-3, 6], [2, 6]]), stroke([[-3, 3], [3, 3]])]}))]}]},
    'FabricIP-inator': {r: 56, parts: [{lift: 0, solids: () => {
      const nodes = [[0, 44, 0], [-34, 20, -6], [34, 20, -6], [-48, 0, 14], [-16, 0, 14], [18, 0, 14], [50, 0, 14]], links = [[0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
      return [...links.map(([a, b]) => ({...line([nodes[a], nodes[b]].map(([x, y, z]) => [x, y + 3, z])), c: [0, 0, -200]})),
        ...nodes.map(([x, y, z], i) => box(x, y, z, i ? 20 : 30, i ? 6 : 10, 14, {front: [...Array(i ? 3 : 5)].map((_, k) => stroke(rect((i ? -7 : -12) + k * 5, 2, 3, 2.4), {closed: true}))}))];
    }}]},
    'Balilla-inator': {r: 56, parts: [{lift: 0, solids: () => [
      ...[[-44, -22], [44, -22], [-44, 22], [44, 22]].map(([x, z]) => box(x, -34, z, 6, 34, 6)),
      box(0, 0, 0, 104, 12, 58)]}, {lift: 0, solids: () => [
      box(0, 12, 0, 96, .4, 50, {top: [stroke([[0, -25], [0, 25]]), stroke(circle(9, 24), {closed: true}), stroke(rect(-48, -10, 10, 20), {closed: true}), stroke(rect(38, -10, 10, 20), {closed: true})]})]},
      {lift: 0, solids: () => [-33, -11, 11, 33].flatMap((x, i) => [...(i % 2 ? [-13, 0, 13] : [-9, 9]).map(z => box(x, 13, z, 3.4, 12, 3.4)), {...line([[x, 21, -44], [x, 21, 44]]), c: [x, 21, 60]}, box(x, 19.4, i % 2 ? 46 : -46, 3.4, 3.4, 9)])}]}
  };

  /* ---------- disegno ---------- */
  const LAB = {
    steel: [214, 224, 229], brass: [242, 180, 84], glass: [120, 205, 224], sheet: [240, 244, 246],
    ground: [31, 40, 46]
  };
  const rgb = c => `rgb(${c.map(Math.round)})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  function draw(canvas, name, view) {
    const model = MODELS[name] || MODELS.default;
    const width = canvas.clientWidth, height = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!width || !height) return [];
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    g.lineJoin = g.lineCap = 'round';
    const {yaw = .6, pitch = .5, explode = 0, time = 0, pen = null, right = 0, padX = 8, padY = 8} = view;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const parts = model.parts.map(part => ({...part, solids: part.solids(time), dy: part.lift * explode}));

    /* i disegni fermi (`still`) riempiono il riquadro; quelli che ruotano usano un ingombro costante, per non pulsare */
    let low = Infinity, high = -Infinity, left = Infinity, far = -Infinity, bottom = Infinity, top = -Infinity;
    parts.forEach(part => part.solids.forEach(solid => (solid.line || solid.faces.flatMap(face => face.pts)).forEach(([x, y, z]) => {
      const h = y + part.dy, a = x * cy + z * sy, v = h * cp - (z * cy - x * sy) * sp;
      low = Math.min(low, h); high = Math.max(high, h);
      left = Math.min(left, a); far = Math.max(far, a); bottom = Math.min(bottom, v); top = Math.max(top, v);
    })));
    const free = width - right, still = view.still;
    const wide = still ? far - left : 2 * model.r * 1.06, tall = still ? top - bottom : (high - low) * cp + 2 * model.r * sp;
    const scale = Math.min((free - padX * 2) / wide, (height - padY * 2) / tall);
    const offX = still ? (left + far) / 2 : 0, offY = still ? (bottom + top) / 2 : (high + low) / 2 * cp;
    const project = ([x, y, z], dy) => {
      const h = y + dy, a = x * cy + z * sy, b = z * cy - x * sy;
      return [free / 2 + scale * (a - offX), height / 2 - scale * (h * cp - b * sp - offY), h * sp + b * cp];
    };

    /* tratto a penna: due passate leggermente sfasate */
    let seed = 1;
    const noise = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 - .5; };
    function trace(points, closed, wobble) {
      const path = closed ? [...points, points[0]] : points;
      if (!wobble) { path.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); return; }
      const dense = path.length > 9;
      path.forEach((p, i) => {
        if (!i) { g.moveTo(p[0] + noise() * wobble, p[1] + noise() * wobble); return; }
        const q = path[i - 1], amount = dense ? wobble * .35 : wobble;
        g.quadraticCurveTo((p[0] + q[0]) / 2 + noise() * amount * 1.6, (p[1] + q[1]) / 2 + noise() * amount * 1.6, p[0] + noise() * amount, p[1] + noise() * amount);
      });
    }
    function ink(points, closed, color, w) {
      g.strokeStyle = color;
      for (let pass = 0; pass < (pen ? 2 : 1); pass++) {
        g.lineWidth = pen ? w * (pass ? .55 : .9) : w;
        g.beginPath(); trace(points, closed, pen ? 1.5 : 0); g.stroke();
      }
    }
    const light = view.thin ? .8 : 1;

    parts.forEach(part => {
      part.solids.map(solid => ({solid, depth: project(solid.c, part.dy)[2]})).sort((a, b) => a.depth - b.depth).forEach(({solid}) => {
        const tone = LAB[solid.tone || STEEL], edge = pen || rgb(mix(LAB.ground, tone, .92));
        if (solid.line) {
          const points = solid.line.map(p => project(p, part.dy));
          if (!solid.tube) { ink(points, false, pen || rgb(mix(LAB.ground, tone, .7)), light); return; }
          const w = solid.tube * 2 * scale;
          [[edge, w], [pen ? '#fff' : rgb(mix(LAB.ground, tone, .24)), Math.max(.5, w - 2.2 * light)]].forEach(([color, size]) => {
            g.strokeStyle = color; g.lineWidth = size; g.beginPath(); trace(points, false, 0); g.stroke();
          });
          return;
        }
        const faces = solid.faces.map(face => {
          const pts = face.pts.map(p => project(p, part.dy));
          const area = pts.reduce((sum, p, i) => { const q = pts[(i + 1) % pts.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
          return {...face, pts, front: area < -1e-6};
        });
        faces.forEach((face, i) => {
          if (!face.front) return;
          const top = i === faces.length - 1;
          let shade = .3;
          if (!top) { const [a, b] = face.pts, dx = b[0] - a[0], dy = b[1] - a[1]; shade = .08 + .13 * (1 - dx / (Math.hypot(dx, dy) || 1) * .6) * (dy > 0 ? .7 : 1.15); }
          if (solid.tone === 'sheet') shade = .92;
          g.beginPath(); trace(face.pts, true, 0);
          if (face.hole) trace(face.hole.map(p => project(p, part.dy)), true, 0);
          g.globalAlpha = solid.alpha || 1;
          g.fillStyle = pen ? view.paper : rgb(mix(LAB.ground, tone, shade));
          g.fill('evenodd');
          if (face.smooth && !pen) { g.strokeStyle = g.fillStyle; g.lineWidth = .7; g.stroke(); }
          g.globalAlpha = 1;
          if (!face.smooth) {
            ink(face.pts, true, edge, 1.15 * light);
            if (face.hole) ink(face.hole.map(p => project(p, part.dy)), true, edge, 1.15 * light);
          }
          (face.marks || []).forEach(mark => {
            const points = mark.pts.map(p => project(p, part.dy)), color = LAB[mark.tone || solid.tone || STEEL];
            if (mark.fill) {
              g.beginPath(); trace(points, true, 0);
              g.globalAlpha = mark.soft ? .32 : 1;
              g.fillStyle = mark.plain ? rgb(LAB.ground) : rgb(mix(LAB.ground, color, mark.off ? .25 : 1));
              g.fill(); g.globalAlpha = 1;
            } else ink(points, mark.closed, pen || rgb(mix(LAB.ground, color, .8)), (mark.w ? mark.w * Math.max(.6, scale / 4) : mark.thin ? .6 : .9) * light);
          });
        });
        /* contorno apparente dei solidi curvi e bordo inferiore visibile */
        (solid.smooth ? solid.walls.slice(-1) : []).forEach(([from, to]) => {
          const n = to - from;
          for (let i = 0; i < n; i++) {
            const face = faces[from + i], next = faces[from + (i + 1) % n];
            if (face.front !== next.front) ink([face.pts[1], face.pts[2]], false, edge, 1.15 * light);
          }
          const start = [...Array(n).keys()].find(i => faces[from + i].front && !faces[from + (i + n - 1) % n].front);
          if (start === undefined) return;
          const rim = [faces[from + start].pts[0]];
          for (let i = start; faces[from + i % n].front && rim.length <= n; i++) rim.push(faces[from + i % n].pts[1]);
          ink(rim, false, edge, 1.15 * light);
        });
      });
    });

    /* ancore delle etichette: bordo destro di ogni parte */
    return parts.flatMap(part => {
      if (part.labels) return part.labels.map(([label, p]) => ({label, at: project(p, part.dy)}));
      if (!part.label) return [];
      let best = null;
      part.solids.forEach(solid => (solid.line || solid.faces.flatMap(face => face.pts)).forEach(p => { const q = project(p, part.dy); if (!best || q[0] > best[0]) best = q; }));
      return [{label: part.label, at: best}];
    });
  }
  window.InatorViewer = {draw, has: name => name in MODELS};
})();
