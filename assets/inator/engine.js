/* Motore 3D delle schede: WebGL2 senza librerie, perché la homepage deve aprirsi anche da file locale.
   Lo carica tool-sheet.js alla prima scheda aperta. La stessa macchina si disegna in due modi, a linee come
   in un CAD o con materiali, luce e ombre, e si monta un pezzo alla volta partendo dal foglio di progetto. */
window.LabEngine = (() => {
  'use strict';
  const {PI, sin, cos, hypot, max, min, abs, atan2, ceil} = Math, TAU = PI * 2;

  /* ---------- matrici (colonne) ---------- */
  const mul = (a, b, o = new Float32Array(16)) => {
    for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[4 + r] * b[c + 1] + a[8 + r] * b[c + 2] + a[12 + r] * b[c + 3];
    return o;
  };
  const place = (p = [0, 0, 0], q = [0, 0, 0], s = 1, o = new Float32Array(16)) => {
    const ca = cos(q[0]), sa = sin(q[0]), cb = cos(q[1]), sb = sin(q[1]), cc = cos(q[2]), sc = sin(q[2]);
    const [u, v, w] = s.length ? s : [s, s, s];
    o[0] = (cb * cc + sb * sa * sc) * u; o[1] = ca * sc * u; o[2] = (-sb * cc + cb * sa * sc) * u; o[3] = 0;
    o[4] = (-cb * sc + sb * sa * cc) * v; o[5] = ca * cc * v; o[6] = (sb * sc + cb * sa * cc) * v; o[7] = 0;
    o[8] = sb * ca * w; o[9] = -sa * w; o[10] = cb * ca * w; o[11] = 0;
    o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1;
    return o;
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const look = (eye, at, up = [0, 1, 0]) => {
    const z = unit(sub(eye, at)), x = unit(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  };

  /* ---------- geometrie: {p, n, u, i} ---------- */
  let detail = 1; /* meno sfaccettature sui dispositivi leggeri */
  const geo = () => ({p: [], n: [], u: [], i: []});
  const vert = (g, p, n, u, v) => { g.p.push(...p); g.n.push(...n); g.u.push(u, v); return g.p.length / 3 - 1; };
  /* normali di una spezzata 2D: morbide sotto l'angolo limite, vive sopra */
  const bends = (pts, closed, limit = .72) => {
    const count = closed ? pts.length : pts.length - 1, normals = [];
    for (let i = 0; i < count; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      normals.push([(b[1] - a[1]) / l, (a[0] - b[0]) / l]);
    }
    const blend = (a, b) => {
      if (!b || a[0] * b[0] + a[1] * b[1] < limit) return a;
      const l = hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    return normals.map((n, i) => [blend(n, closed ? normals[(i + count - 1) % count] : normals[i - 1]), blend(n, closed ? normals[(i + 1) % count] : normals[i + 1])]);
  };
  /* solido di rivoluzione attorno a y; profilo [raggio, altezza] dal basso verso l'alto */
  const lathe = (profile, seg = 48) => {
    seg = max(10, Math.round(seg * detail));
    const g = geo(), normals = bends(profile, false);
    let length = 0;
    const total = profile.slice(1).reduce((sum, p, i) => sum + hypot(p[0] - profile[i][0], p[1] - profile[i][1]), 0);
    for (let k = 0; k < profile.length - 1; k++) {
      const a = profile[k], b = profile[k + 1], l = hypot(b[0] - a[0], b[1] - a[1]), start = g.p.length / 3;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg * TAU, c = cos(t), s = sin(t);
        [[a, normals[k][0], length], [b, normals[k][1], length + l]].forEach(([q, n, at]) => vert(g, [q[0] * s, q[1], q[0] * c], [n[0] * s, n[1], n[0] * c], j / seg, at / total));
        if (j < seg) { const o = start + j * 2; g.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
      }
      length += l;
    }
    return g;
  };
  const cyl = (r, h, bevel = min(r, h) * .12, seg = 40) => lathe([[0, 0], [r - bevel, 0], [r, bevel], [r, h - bevel], [r - bevel, h], [0, h]], seg);
  const pipe = (r, inner, h, seg = 40) => { const b = min(r - inner, h) * .15; return lathe([[inner, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [inner, h], [inner, 0]], seg); };
  const ball = (r, seg = 24, from = 0) => lathe(Array.from({length: seg / 2 + 1}, (_, i) => { const t = -PI / 2 + from + (PI - from) * i / (seg / 2); return [r * cos(t), r * sin(t)]; }), seg);
  const torus = (R, r, seg = 48, ring = 12) => lathe(Array.from({length: ring + 1}, (_, i) => { const t = i / ring * TAU; return [R + r * cos(t), r * sin(t)]; }), seg);
  /* scatola con spigoli arrotondati */
  const box = (w, h, d, r = .03, s = 2) => {
    if (detail < 1) s = ceil(s / 2);
    const g = geo(), half = [w / 2, h / 2, d / 2];
    r = max(.001, min(r, ...half));
    const line = a => { const out = []; for (let k = 0; k <= s; k++) out.push(-a + r * k / s); for (let k = s; k >= 0; k--) out.push(a - r * k / s); return out; };
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const a = (axis + 1) % 3, b = (axis + 2) % 3, la = line(half[a]), lb = line(half[b]), start = g.p.length / 3;
      la.forEach(x => lb.forEach(y => {
        const q = []; q[axis] = side * half[axis]; q[a] = x; q[b] = y;
        const core = q.map((v, i) => max(-(half[i] - r), min(half[i] - r, v))), n = unit(sub(q, core));
        /* coordinate di trama: la faccia frontale si legge dritta */
        const u = axis === 2 ? [x / w * side + .5, y / h + .5] : axis === 0 ? [.5 - y / d * side, x / h + .5] : [y / w + .5, .5 - x / d * side];
        vert(g, core.map((v, i) => v + n[i] * r), n, u[0], u[1]);
      }));
      const n = lb.length;
      for (let i = 0; i < la.length - 1; i++) for (let j = 0; j < n - 1; j++) {
        const o = start + i * n + j;
        side > 0 ? g.i.push(o, o + n, o + 1, o + 1, o + n, o + n + 1) : g.i.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
      }
    }
    /* i raccordi non hanno spigoli da disegnare: valgono i dodici della scatola viva */
    g.lines = [0, 1, 2].flatMap(axis => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([s, t]) => {
      const b = (axis + 1) % 3, c = (axis + 2) % 3, from = [], to = [], m = [0, 0, 0], q = [0, 0, 0];
      from[axis] = -half[axis]; to[axis] = half[axis]; from[b] = to[b] = s * half[b]; from[c] = to[c] = t * half[c]; m[b] = s; q[c] = t;
      return [from, to, m, q];
    }));
    return g;
  };
  /* sagoma piana [x, y] antioraria estrusa lungo z, con smusso; foro circolare facoltativo */
  const prism = (shape, depth, bevel = .015, hole = 0) => {
    const g = geo(), n = shape.length, z = depth / 2, normals = bends(shape, true, .8);
    const inset = shape.map((p, i) => {
      const a = normals[(i + n - 1) % n][1], b = normals[i][0], l = max(.45, 1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] - (a[0] + b[0]) / l * bevel, p[1] - (a[1] + b[1]) / l * bevel];
    });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [na, nb] = normals[i];
      const strip = (a, b, za, c, d, zc, ka, kb, kz) => {
        const o = vert(g, [...a, za], unit([na[0] * ka, na[1] * ka, kz]), 0, 0);
        vert(g, [...b, za], unit([nb[0] * ka, nb[1] * ka, kz]), 0, 0); vert(g, [...c, zc], unit([na[0] * kb, na[1] * kb, kz]), 0, 0); vert(g, [...d, zc], unit([nb[0] * kb, nb[1] * kb, kz]), 0, 0);
        g.i.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
      };
      strip(shape[i], shape[j], -z + bevel, shape[i], shape[j], z - bevel, 1, 1, 0);
      strip(shape[i], shape[j], z - bevel, inset[i], inset[j], z, 1, 1, 1);
      strip(inset[i], inset[j], -z, shape[i], shape[j], -z + bevel, 1, 1, -1);
    }
    const xs = shape.map(p => p[0]), ys = shape.map(p => p[1]), x0 = min(...xs), y0 = min(...ys), w = max(...xs) - x0, h = max(...ys) - y0;
    for (const side of [1, -1]) {
      const cap = p => vert(g, [p[0], p[1], z * side], [0, 0, side], (p[0] - x0) / w, (p[1] - y0) / h);
      const middle = hole ? null : cap([xs.reduce((a, b) => a + b) / n, ys.reduce((a, b) => a + b) / n]);
      const outer = inset.map(cap), inner = hole ? shape.map(p => { const l = hypot(...p); return cap([p[0] / l * hole, p[1] / l * hole]); }) : null;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, tri = hole ? [inner[i], outer[i], outer[j], inner[i], outer[j], inner[j]] : [middle, outer[i], outer[j]];
        if (side < 0) tri.reverse();
        g.i.push(...tri);
      }
    }
    if (hole) shape.forEach((p, i) => {
      const at = q => { const l = hypot(...q); return [q[0] / l, q[1] / l]; }, a = at(p), b = at(shape[(i + 1) % n]);
      const o = vert(g, [a[0] * hole, a[1] * hole, -z], [-a[0], -a[1], 0], 0, 0);
      vert(g, [b[0] * hole, b[1] * hole, -z], [-b[0], -b[1], 0], 0, 0); vert(g, [a[0] * hole, a[1] * hole, z], [-a[0], -a[1], 0], 0, 0); vert(g, [b[0] * hole, b[1] * hole, z], [-b[0], -b[1], 0], 0, 0);
      g.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    });
    return g;
  };
  /* rettangolo o poligono con angoli raccordati, da usare con prism */
  const rounded = (points, r, s = 5) => points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length], radius = p[2] ?? r;
    const da = unit([a[0] - p[0], a[1] - p[1], 0]), db = unit([b[0] - p[0], b[1] - p[1], 0]);
    const from = [p[0] + da[0] * radius, p[1] + da[1] * radius], to = [p[0] + db[0] * radius, p[1] + db[1] * radius];
    return Array.from({length: s + 1}, (_, k) => { const t = k / s, m = 1 - t; return [m * m * from[0] + 2 * m * t * p[0] + t * t * to[0], m * m * from[1] + 2 * m * t * p[1] + t * t * to[1]]; });
  });
  const circle = (r, n = 48) => Array.from({length: n}, (_, i) => [r * cos(i / n * TAU), r * sin(i / n * TAU)]);
  /* ruota dentata nel piano xy: corona, razze e mozzo */
  const gear = (teeth, radius, thick, spokes = 5) => {
    const h = min(.085, TAU * radius / teeth * .42), outline = [];
    for (let i = 0; i < teeth; i++) for (const [at, r] of [[-.29, radius - h], [-.15, radius + h * .6], [.15, radius + h * .6], [.29, radius - h]]) {
      const t = (i + at) / teeth * TAU;
      outline.push([r * cos(t), r * sin(t)]);
    }
    if (radius < .22) return [prism(outline, thick, .008, radius * .3)];
    const inner = radius - h * 2.4;
    return [prism(outline, thick, .008, inner), prism(circle(radius * .24), thick * 1.5, .01, radius * .1),
      ...Array.from({length: spokes}, (_, i) => moved(box(inner - radius * .16, radius * .11, thick * .7, .012), [cos(i / spokes * TAU) * (inner + radius * .18) / 2, sin(i / spokes * TAU) * (inner + radius * .18) / 2, 0], [0, 0, i / spokes * TAU]))];
  };
  /* tubo lungo una curva passante per i punti */
  const tube = (points, r, {seg = 10, steps = 8, closed = false, straight = false} = {}) => {
    const g = geo(), n = points.length, path = [];
    if (straight) path.push(...points);
    else for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < steps; k++) {
      const at = j => closed ? points[(j + n) % n] : points[max(0, min(n - 1, j))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = k / steps;
      path.push(b.map((v, q) => .5 * (2 * v + (c[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * t * t + (3 * v - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    }
    if (!straight) path.push(closed ? points[0] : points[n - 1]);
    let side = null;
    path.forEach((p, i) => {
      const t = unit(sub(path[min(path.length - 1, i + 1)], path[max(0, i - 1)]));
      side = unit(side ? sub(side, t.map(v => v * dot(side, t))) : cross(t, abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
      const other = cross(t, side), radius = typeof r === 'function' ? r(i / (path.length - 1)) : r;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * TAU, v = side.map((s, q) => s * cos(a) + other[q] * sin(a));
        const o = vert(g, p.map((c, q) => c + v[q] * radius), v, j / seg, i / path.length);
        if (i && j) g.i.push(o - 1, o - seg - 2, o, o, o - seg - 2, o - seg - 1);
      }
    });
    if (!closed) [[0, -1], [path.length - 1, 1]].forEach(([i, way]) => {
      const t = unit(sub(path[min(path.length - 1, i + 1)], path[max(0, i - 1)])).map(v => v * way), c = vert(g, path[i], t, 0, 0), base = i * (seg + 1) * 3;
      const rim = Array.from({length: seg + 1}, (_, j) => vert(g, g.p.slice(base + j * 3, base + j * 3 + 3), t, 0, 0));
      for (let j = 0; j < seg; j++) way > 0 ? g.i.push(c, rim[j], rim[j + 1]) : g.i.push(c, rim[j + 1], rim[j]);
    });
    return g;
  };
  /* anello piano rivolto a +z con trama planare; raggio interno 0 = disco */
  const ring = (inner, outer, seg = 64) => {
    const g = geo();
    for (let j = 0; j <= seg; j++) {
      const c = cos(j / seg * TAU), s = sin(j / seg * TAU);
      [inner, outer].forEach(r => vert(g, [r * c, r * s, 0], [0, 0, 1], r * c / outer / 2 + .5, r * s / outer / 2 + .5));
      if (j < seg) g.i.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2);
    }
    return g;
  };
  const quad = (w, h) => ({p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3]});
  const moved = (g, p, q, s = 1) => {
    const m = place(p, q, s), scale = s.length ? s : [s, s, s], out = {p: [], n: [], u: g.u, i: g.i};
    const point = ([x, y, z]) => [0, 1, 2].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
    const normal = v => { const n = v.map((c, a) => c / scale[a] / scale[a]); return unit([0, 1, 2].map(r => m[r] * n[0] + m[4 + r] * n[1] + m[8 + r] * n[2])); };
    for (let k = 0; k < g.p.length; k += 3) { out.p.push(...point(g.p.slice(k, k + 3))); out.n.push(...normal(g.n.slice(k, k + 3))); }
    if (g.lines) out.lines = g.lines.map(([a, b, n1, n2]) => [point(a), point(b), normal(n1), normal(n2)]);
    return out;
  };
  /* lati con le normali delle due facce: il vertex shader tiene gli spigoli e il contorno visto dall'occhio */
  const linesOf = g => {
    if (g.lines) return g.lines;
    const names = new Map(), at = [], sides = new Map(), points = [];
    for (let k = 0; k < g.p.length; k += 3) {
      const p = g.p.slice(k, k + 3), key = p.map(v => Math.round(v * 2000)).join();
      if (!names.has(key)) { names.set(key, points.length); points.push(p); }
      at.push(names.get(key));
    }
    for (let k = 0; k < g.i.length; k += 3) {
      const [a, b, c] = [at[g.i[k]], at[g.i[k + 1]], at[g.i[k + 2]]];
      if (a === b || b === c || a === c) continue;
      const n = cross(sub(points[b], points[a]), sub(points[c], points[a]));
      if (hypot(...n) < 1e-9) continue;
      const face = unit(n);
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const key = min(p, q) * points.length + max(p, q), side = sides.get(key);
        if (side) side[3] ||= face; else sides.set(key, [points[p], points[q], face, null]);
      }
    }
    return [...sides.values()].filter(side => { side[3] ||= side[2].map(v => -v); return dot(side[2], side[3]) < .9995; });
  };

  /* ---------- shader ---------- */
  /* le normali seguono anche un pezzo schiacciato sul foglio */
  const TILT = 'mat3 tilt(mat4 m){ vec3 a = m[0].xyz, b = m[1].xyz, c = m[2].xyz; return mat3(cross(b, c), cross(c, a), cross(a, b)); }';
  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 u; layout(location=3) in vec4 c; layout(location=4) in vec4 m;
uniform mat4 view, model; out vec3 P, N; out vec2 U; out vec4 C, M;
${TILT}
void main(){ vec4 w = model * vec4(p, 1.); P = w.xyz; N = tilt(model) * n; U = u; C = c; M = m; gl_Position = view * w; }`;
  const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 view, model; void main(){ gl_Position = view * model * vec4(p, 1.); }`;
  const DEPTH_FS = `#version 300 es
void main(){}`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 P, N; in vec2 U; in vec4 C, M; out vec4 color;
uniform vec3 eye, sun; uniform mat4 sunM, skyM; uniform sampler2DShadow sunMap, skyMap; uniform sampler2D tex;
uniform vec4 glow; uniform float clear, sweep, power, wash; uniform vec2 spread;
const float PI = 3.14159265;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float shade(sampler2DShadow map, mat4 m, float r, float bias){
  vec4 q = m * vec4(P, 1.); vec3 s = q.xyz * .5 + .5; s.z -= bias;
  if (any(lessThan(s.xy, vec2(0))) || any(greaterThan(s.xy, vec2(1)))) return 1.;
  float a = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), sum = 0.;
  for (int i = 0; i < TAPS; i++){ float t = float(i) * 2.39996 + a, l = sqrt((float(i) + .5) / float(TAPS)); sum += texture(map, vec3(s.xy + r * l * vec2(cos(t), sin(t)), s.z)); }
  return sum / float(TAPS);
}
float edge(float v, float a, float b, float s){ return smoothstep(a - s, a + s, v) * (1. - smoothstep(b - s, b + s, v)); }
/* la stanza riflessa: soffitto, pareti, pavimento, finestra a sei vetri e due plafoniere */
vec3 room(vec3 d, float r){
  float s = .03 + .75 * r * r;
  vec3 wall = vec3(.60, .61, .62), top = vec3(1.04, 1.03, 1.), low = vec3(.22, .21, .20);
  vec3 c = mix(low, mix(wall, top, smoothstep(.1 - s, .55 + s, d.y)), smoothstep(-.12 - s, .02 + s, d.y));
  vec3 w = normalize(vec3(-.72, .42, .62)), wx = normalize(cross(vec3(0, 1, 0), w)), wy = cross(w, wx);
  float a = dot(d, w); vec2 q = vec2(dot(d, wx), dot(d, wy)) / max(a, .05);
  float pane = edge(q.x, -.55, .55, s) * edge(q.y, -.5, .5, s) * step(0., a);
  pane *= 1. - (1. - smoothstep(.0, .5, r)) * max(edge(abs(fract(q.x * 2.727 + .5) - .5), -1., .035, .012), edge(abs(q.y), -1., .018, .008));
  c += pane * vec3(5.2, 5.1, 4.7) / (1. + 7. * r * r);
  float strip = edge(abs(d.x / max(d.y, .05) - .5), -1., .16, s) * edge(d.z / max(d.y, .05), -.9, 1.4, s) * step(0., d.y);
  c += strip * 1.7 / (1. + 9. * r * r);
  return c;
}
vec3 ggx(vec3 n, vec3 v, vec3 l, vec3 f0, float r){
  vec3 h = normalize(v + l); float a = r * r, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .001), d = nh * nh * (a * a - 1.) + 1.;
  float D = a * a / (PI * d * d), k = a * .5, V = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
  return D * V * (f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.)) * nl;
}
vec3 tone(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
  float d = .24, q = 1. - d * d / (p + d - .76); c *= q / p; return mix(c, vec3(q), 1. - 1. / (.15 * (p - q) + 1.)); }
void main(){
  vec3 n = normalize(gl_FrontFacing ? N : -N), v = normalize(eye - P), base = pow(C.rgb, vec3(2.2));
  if (clear == 3.){ /* il piano mostra solo le ombre che riceve */
    float a = (.5 * (1. - shade(sunMap, sunM, spread.x * 1.8, .002)) + .42 * (1. - shade(skyMap, skyM, spread.y, .012))) * (1. - smoothstep(3.2, 6.5, length(P.xz)));
    a *= glow.a; color = vec4(vec3(.09, .08, .08) * a, a); return; }
  float rough = M.x, metal = M.y, alpha = C.a, kind = floor(M.w * 255. + .5), shine = 1.;
  if (kind == 1.){ vec4 t = texture(tex, U); base = pow(t.rgb / max(t.a, .001), vec3(2.2)) * base; alpha = clear > 0. ? max(alpha, t.a) : 1.; if (clear > 1.) alpha = t.a * glow.a; }
  else if (kind == 2.){ float board = floor(P.z * 1.05), seam = abs(fract(P.z * 1.05) - .5); vec2 g = vec2(P.x * .42 + board * 7.3, P.z * 7.);
    float w = noise(g + 2.4 * noise(g * vec2(1.3, .35))), rings = .5 + .5 * sin(26. * w + P.z * 9.), f = noise(vec2(P.x * 5., P.z * 130.));
    base *= mix(.78, 1.08, hash(vec2(board, 3.))) * (.74 + .16 * rings + .2 * f) * mix(vec3(1), vec3(1.06, .97, .86), w); base *= 1. - .55 * smoothstep(.492, .498, seam); rough += .14 * f; }
  else if (kind == 4.){ rough += .16 * noise(vec2(P.x * 120., P.y * 3.)) - .05; }
  if (P.y > sweep){ /* non ancora costruito: disegno colorato a campiture, tre toni secondo l'orientamento */
    if (clear > 0.) discard;
    vec3 paper = mix(vec3(.985, .982, .975), pow(base, vec3(1. / 2.2)), wash) * (.84 + .15 * max(n.y, 0.) + .07 * max(n.z, 0.) - .05 * max(-n.x, 0.));
    color = vec4(mix(vec3(.05, .36, .86), paper, smoothstep(0., .09, P.y - sweep)), 1.); return; }
  rough = clamp(sqrt(rough * rough + min(.18, 2. * dot(fwidth(n), fwidth(n)))), .05, 1.);
  vec3 f0 = mix(vec3(.045), base, metal), diffuse = base * (1. - metal), r = reflect(-v, n);
  float nv = max(dot(n, v), 0.);
  float open = shade(skyMap, skyM, spread.y, .012); open = mix(open, 1., .22 * (1. - max(n.y, 0.)) + .16);
  float under = mix(.62, 1., smoothstep(-.1, .55, P.y + .55 * step(2.3, P.z)));
  vec4 k = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float e = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y; vec2 ab = vec2(-1.04, 1.04) * e + k.zw;
  vec3 light = diffuse * room(n, 1.) * open * under * .92 + room(r, rough) * (f0 * ab.x + ab.y) * mix(open, 1., .25);
  float nl = dot(n, sun);
  if (nl > 0.){
    float s = shade(sunMap, sunM, spread.x, .0016 + .004 * (1. - nl));
    light += (diffuse / PI * nl + ggx(n, v, sun, f0, rough)) * vec3(4.3, 4.05, 3.7) * s;
  }
  light += (base * M.z * 4. * glow.a + glow.rgb * base) * power;
  vec3 gleam = vec3(0); float veil = 0.;
  if (clear == 1.){ gleam = room(r, rough); veil = .03 + .5 * pow(1. - nv, 3.); if (nl > 0.) veil = min(1., veil + dot(ggx(n, v, sun, f0, .1), vec3(.4))); }
  /* alfa premoltiplicato dopo la correzione gamma, altrimenti i bordi si schiariscono */
  vec3 seen = pow(tone(light), vec3(1. / 2.2)) * (clear > 0. ? alpha : 1.) + pow(tone(gleam), vec3(1. / 2.2)) * veil;
  color = vec4(seen + (hash(gl_FragCoord.xy) - .5) / 255., min(1., alpha + veil * .6));
}`;
  const LINE_VS = `#version 300 es
layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec3 m; layout(location=3) in vec3 n;
uniform mat4 view, model; uniform vec3 eye; uniform vec2 size; uniform float width, hand; out float Y;
${TILT}
vec2 shake(float i){ return fract(sin(vec2(i, i + 7.3) * vec2(127.1, 311.7)) * 43758.5453) - .5; }
void main(){
  vec4 A = model * vec4(a, 1.), B = model * vec4(b, 1.); vec3 v = (eye - A.xyz) * tilt(model);
  if (dot(m, n) > .8 && dot(m, v) * dot(n, v) > 0.){ gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 p = view * A, q = view * B; float i = float(gl_InstanceID) * 2. + hand;
  p.xy += shake(i) * hand / size * p.w; q.xy += shake(i + 1.) * hand / size * q.w; vec2 d = (q.xy / q.w - p.xy / p.w) * size; d /= max(length(d), 1e-4);
  bool end = gl_VertexID > 1; vec4 at = end ? q : p; float side = float(gl_VertexID & 1) * 2. - 1.;
  at.xy += (vec2(-d.y, d.x) * side + d * (end ? .5 : -.5)) * width / size * at.w; Y = end ? B.y : A.y; gl_Position = at; }`;
  const LINE_FS = `#version 300 es
precision highp float; in float Y; uniform float sweep; uniform vec4 ink; out vec4 color;
void main(){ float a = ink.a * smoothstep(-.02, .06, Y - sweep); if (a < .01) discard; color = vec4(ink.rgb * a, a); }`;

  /* ---------- scena ---------- */
  function create(canvas, light = false) {
    const gl = canvas.getContext('webgl2', {antialias: true});
    if (!gl) return null;
    /* il browser disegna senza scheda grafica: niente animazione continua e meno dettaglio */
    const info = gl.getExtension('WEBGL_debug_renderer_info'), slow = /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    light ||= slow;
    detail = light ? .62 : 1;
    const compile = (vs, fs) => {
      const program = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
      });
      gl.linkProgram(program);
      const at = {};
      for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const {name} = gl.getActiveUniform(program, i); at[name] = gl.getUniformLocation(program, name); }
      return {program, at};
    };
    const main = compile(VS, FS.replace(/TAPS/g, light ? 9 : 16)), depth = compile(DEPTH_VS, DEPTH_FS), line = compile(LINE_VS, LINE_FS);
    const shadow = size => {
      const texture = gl.createTexture(), buffer = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [key, value] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
      gl.drawBuffers([gl.NONE]);
      return {texture, buffer, size};
    };
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const sunMap = shadow(light ? 1024 : 2048), skyMap = shadow(256);

    /* tutti i vertici in un solo buffer: posizione, normale, trama, colore, materiale */
    const floats = [], bytes = [], indices = [], strokes = [], owned = [], units = [];
    let faces = null, lines = null;
    const hex = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
    /* pezzo rigido: elenco di [geometria, materiale, posizione, rotazione, scala, riquadro di trama] */
    function part(parent, {p = [0, 0, 0], r = [0, 0, 0], s = 1, ex = null, tex = null, fixed = false} = {}, solids = []) {
      const node = {p, r, s, ex, tex, glow: [0, 0, 0, 1], kids: [], local: new Float32Array(16), world: new Float32Array(16), tap: null, solid: null, glass: null, decal: null, floor: null, lines: null, hidden: false, shadow: true, sweep: 99, low: [9, 9, 9], high: [-9, -9, -9], unit: null};
      if (parent) parent.kids.push(node);
      const kinds = {solid: [], glass: [], decal: [], floor: []};
      solids.forEach(([shape, material, at, turn, scale, uv]) => (Array.isArray(shape) ? shape : [shape]).forEach(g => kinds[material.glass ? 'glass' : material.decal ? 'decal' : material.floor ? 'floor' : 'solid'].push([at || turn || scale ? moved(g, at, turn, scale) : g, material, uv])));
      for (const kind in kinds) {
        const first = indices.length;
        kinds[kind].forEach(([g, {c = '#ffffff', a = 1, rough = .5, metal = 0, glow = 0, kind: pattern = 0}, uv = [0, 0, 1, 1]]) => {
          const base = floats.length / 8, rgb = hex(c);
          for (let i = 0, j = 0; i < g.p.length; i += 3, j += 2) {
            floats.push(g.p[i], g.p[i + 1], g.p[i + 2], g.n[i], g.n[i + 1], g.n[i + 2], uv[0] + g.u[j] * (uv[2] - uv[0]), 1 - uv[3] + g.u[j + 1] * (uv[3] - uv[1]));
            bytes.push(...rgb, a * 255, rough * 255, metal * 255, glow * 255, pattern);
          }
          g.i.forEach(i => indices.push(base + i));
        });
        if (indices.length > first) node[kind] = [first, indices.length - first];
        kinds[kind].forEach(([g]) => g.p.forEach((v, i) => { node.low[i % 3] = min(node.low[i % 3], v); node.high[i % 3] = max(node.high[i % 3], v); }));
      }
      /* si monta da solo chi ha uno spostamento o non appartiene ancora a niente; gli altri viaggiano con il genitore */
      node.unit = parent && parent.unit;
      if (!fixed && (ex || !node.unit && solids.length)) units.push(node.unit = {ex: ex || [0, 0, 0], way: null, nodes: []});
      if (node.unit) node.unit.nodes.push(node);
      const start = strokes.length / 12;
      [...kinds.solid, ...kinds.glass].forEach(([g]) => linesOf(g).forEach(side => side.forEach(v => strokes.push(...v))));
      if (strokes.length / 12 > start) node.lines = [start, strokes.length / 12 - start];
      return node;
    }
    const seal = () => {
      const count = floats.length / 8, data = new ArrayBuffer(count * 40), f = new Float32Array(data), b = new Uint8Array(data);
      for (let i = 0; i < count; i++) { for (let k = 0; k < 8; k++) f[i * 10 + k] = floats[i * 8 + k]; for (let k = 0; k < 8; k++) b[i * 40 + 32 + k] = bytes[i * 8 + k]; }
      const store = () => { const buffer = gl.createBuffer(); owned.push(() => gl.deleteBuffer(buffer)); return buffer; }, layout = () => { const array = gl.createVertexArray(); owned.push(() => gl.deleteVertexArray(array)); gl.bindVertexArray(array); return array; };
      faces = layout();
      gl.bindBuffer(gl.ARRAY_BUFFER, store()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, store()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
      [[3, gl.FLOAT, false, 0], [3, gl.FLOAT, false, 12], [2, gl.FLOAT, false, 24], [4, gl.UNSIGNED_BYTE, true, 32], [4, gl.UNSIGNED_BYTE, true, 36]].forEach(([size, type, norm, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, 40, offset); });
      lines = {array: layout(), buffer: store()};
      gl.bindBuffer(gl.ARRAY_BUFFER, lines.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strokes), gl.STATIC_DRAW);
      for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
      floats.length = bytes.length = indices.length = strokes.length = 0;
    };
    /* libera la macchina precedente prima di costruirne un'altra */
    const reset = () => { owned.splice(0).forEach(free => free()); units.length = 0; };
    /* trama da canvas 2D; `draw` riceve il contesto, `redraw()` la aggiorna */
    const screen = (width, height, draw) => {
      const source = document.createElement('canvas'), texture = gl.createTexture();
      owned.push(() => gl.deleteTexture(texture));
      source.width = width; source.height = height;
      const g = source.getContext('2d'), item = {texture, dirty: true, redraw(...args) { draw(g, width, height, ...args); item.dirty = true; }};
      item.upload = () => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        item.dirty = false;
      };
      return item;
    };

    const visit = (node, parent, out) => {
      if (node.hidden) return;
      if (node.unit && node.unit.nodes[0] === node) node.unit.way = [0, 1, 2].map(i => node.unit.ex.reduce((sum, v, a) => sum + parent[i + a * 4] * v, 0));
      mul(parent, place(node.p, node.r, node.s, node.local), node.world); node.sweep = 99;
      if (node.solid || node.glass || node.decal || node.floor) out.push(node);
      node.kids.forEach(kid => visit(kid, node.world, out));
    };
    const blend = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = v => { v = max(0, min(1, v)); return v * v * (3 - 2 * v); };
    /* montaggio di un pezzo, da u = 0 (disegno sul foglio) a 1 (al suo posto). `flat` è la posa del foglio sul banco,
       `upright` quella in cui il disegno coincide con la macchina: tornandoci il pezzo si alza e prende spessore */
    const assemble = (unit, u, {flat, upright}) => {
      const rise = ease(u / .4), away = ease(u / .46) - ease((u - .56) / .44), thick = .02 + .98 * rise;
      const back = mul(place([0, 0, 0], [-upright.r[0], 0, 0]), mul(place([0, 0, 0], [0, -upright.r[1], 0]), place(upright.p.map(v => -v))));
      const move = place(blend(flat.p, upright.p, rise), blend(flat.r, upright.r, rise), [1, 1, thick]);
      for (let i = 0; i < 3; i++) move[12 + i] += move[8 + i] / thick * .05 * (1 - rise) + unit.way[i] * 1.2 * away;
      move[13] += .55 * sin(PI * rise) * (1 - rise);
      const path = mul(move, back);
      let low = 99, high = -99;
      unit.nodes.forEach(node => {
        node.world = mul(path, node.world);
        const w = node.world;
        for (let c = 0; c < 8; c++) { const y = w[13] + [0, 1, 2].reduce((sum, a) => sum + w[1 + a * 4] * (c >> a & 1 ? node.high : node.low)[a], 0); if (node.low[0] < 9) { low = min(low, y); high = max(high, y); } }
      });
      const made = (u - .36) / .36, level = made <= 0 ? -99 : made >= 1 ? 99 : low - .1 + (high - low + .2) * made;
      unit.nodes.forEach(node => { node.sweep = level; });
    };
    const identity = place();
    /* il pezzo con `tap` sotto il punto (x, y) della tela, da 0 a 1; se nessuno è centrato, quello a portata di dito.
       shortcut: guarda le scatole dei pezzi, non chi ci sta davanti; passare a un buffer di selezione se servono pezzi coperti */
    let seen = null;
    const pick = (x, y) => {
      if (!seen) return null;
      const {eye, at, fov, aspect, list} = seen, m = look(eye, at), t = Math.tan(fov / 2), a = (x * 2 - 1) * t * aspect, b = (1 - y * 2) * t, ray = [0, 1, 2].map(i => m[i * 4] * a + m[i * 4 + 1] * b - m[i * 4 + 2]);
      for (const slop of [0, .07]) {
        let near = Infinity, found = null;
        for (const node of list) if (node.tap) {
          const w = node.world, [u, v, n, p] = [0, 4, 8, 12].map(c => [w[c], w[c + 1], w[c + 2]]), rows = [cross(v, n), cross(n, u), cross(u, v)], det = dot(u, rows[0]), from = sub(eye, p);
          let enter = 0, leave = Infinity;
          rows.forEach((row, i) => { const o = dot(from, row) / det, d = dot(ray, row) / det || 1e-9, q = (node.low[i] - slop - o) / d, r = (node.high[i] + slop - o) / d; enter = max(enter, min(q, r)); leave = min(leave, max(q, r)); });
          if (enter < leave && enter < near) { near = enter; found = node; }
        }
        if (found) return found;
      }
      return null;
    };
    const ortho = (view, half, near, far) => mul(new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]), view);

    /* camera: {eye, at, fov, reach}. plan: {flat, upright, step(i, n)} con l'avanzamento di ogni pezzo; target: trama su cui
       disegnare al posto dello schermo, solo a linee; ink e hand: colore e tremolio delle linee; wash: quanto è
       colorato il disegno, meno negli schizzi di Vesper; power: luci accese */
    function render(root, {eye, at, fov, reach}, {plan = null, target = null, ink = [.13, .14, .16, 1], hand = 0, width: thick = 1.2, from = [-.58, .74, .66], power = 1, wash = hand ? .5 : .66} = {}) {
      let list = [];
      const sun = unit(from);
      visit(root, identity, list);
      if (!target) seen = {eye, at, fov, aspect: canvas.width / canvas.height, list};
      if (target) { list = list.filter(node => node.unit); list.forEach(node => { node.sweep = -99; }); }
      if (plan) {
        const waiting = new Set();
        units.forEach((unit, i) => { const u = plan.step(i, units.length); if (u <= 0) waiting.add(unit); else if (u < 1) assemble(unit, u, plan); });
        list = list.filter(node => !waiting.has(node.unit));
      }
      const middle = [0, 1.6, -.2];
      const sunM = ortho(look(middle.map((v, i) => v + sun[i] * 30), middle), reach, 1, 60), skyM = ortho(look([middle[0], 20, 0], [middle[0], 0, 0], [0, 0, -1]), reach, 10, 24);
      const solids = list.filter(node => node.solid);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.bindVertexArray(faces);
      gl.useProgram(depth.program); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      for (const [map, matrix] of [[sunMap, sunM], [skyMap, skyM]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, map.buffer); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(depth.at.view, false, matrix);
        solids.forEach(node => { if (!node.shadow) return; gl.uniformMatrix4fv(depth.at.model, false, node.world); gl.drawElements(gl.TRIANGLES, node.solid[1], gl.UNSIGNED_INT, node.solid[0] * 4); });
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);

      const {width, height} = target || canvas, f = 1 / Math.tan(fov / 2), distance = hypot(...sub(eye, at)), near = max(1, distance - 14), far = distance + 30;
      const view = mul(new Float32Array([f * height / width, 0, 0, 0, 0, f, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), look(eye, at));
      gl.bindFramebuffer(gl.FRAMEBUFFER, target && target.buffer); gl.viewport(0, 0, width, height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = main.at;
      gl.useProgram(main.program);
      gl.uniformMatrix4fv(u.view, false, view); gl.uniformMatrix4fv(u.sunM, false, sunM); gl.uniformMatrix4fv(u.skyM, false, skyM);
      gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.sun, sun); gl.uniform1f(u.power, power); gl.uniform1f(u.wash, wash);
      gl.uniform2f(u.spread, .035 / reach, .5 / reach);
      gl.uniform1i(u.tex, 0); gl.uniform1i(u.sunMap, 1); gl.uniform1i(u.skyMap, 2);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sunMap.texture); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, skyMap.texture); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      const draw = (node, range) => {
        if (node.tex) { if (node.tex.dirty) node.tex.upload(); else gl.bindTexture(gl.TEXTURE_2D, node.tex.texture); }
        gl.uniformMatrix4fv(u.model, false, node.world); gl.uniform4fv(u.glow, node.glow); gl.uniform1f(u.sweep, node.sweep);
        gl.drawElements(gl.TRIANGLES, range[1], gl.UNSIGNED_INT, range[0] * 4);
      };
      gl.uniform1f(u.clear, 0); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2);
      solids.forEach(node => draw(node, node.solid));
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniform1f(u.clear, 3);
      list.forEach(node => { if (node.floor) draw(node, node.floor); });
      gl.uniform1f(u.clear, 2);
      list.forEach(node => { if (node.decal) draw(node, node.decal); });
      gl.uniform1f(u.clear, 1); gl.enable(gl.CULL_FACE);
      const far2 = node => (node.world[12] - eye[0]) ** 2 + (node.world[13] - eye[1]) ** 2 + (node.world[14] - eye[2]) ** 2;
      list.filter(node => node.glass).sort((a, b) => far2(b) - far2(a)).forEach(node => { for (const face of [gl.FRONT, gl.BACK]) { gl.cullFace(face); draw(node, node.glass); } });
      gl.cullFace(gl.BACK);
      const drawn = list.filter(node => node.lines && node.sweep < 99);
      if (drawn.length) {
        gl.disable(gl.CULL_FACE); gl.useProgram(line.program); gl.bindVertexArray(lines.array); gl.bindBuffer(gl.ARRAY_BUFFER, lines.buffer);
        gl.uniformMatrix4fv(line.at.view, false, view); gl.uniform3fv(line.at.eye, eye); gl.uniform2f(line.at.size, width, height);
        gl.uniform1f(line.at.width, thick); gl.uniform4fv(line.at.ink, ink);
        for (const pass of hand ? [hand, hand * 1.6] : [0]) {
          gl.uniform1f(line.at.hand, pass);
          drawn.forEach(node => {
            for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, node.lines[0] * 48 + i * 12);
            gl.uniform1f(line.at.sweep, node.sweep); gl.uniformMatrix4fv(line.at.model, false, node.world); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, node.lines[1]);
          });
        }
      }
      gl.depthMask(true);
    }
    /* il disegno della macchina su una trama trasparente, da stendere sul foglio di progetto */
    const trace = (width, height) => {
      const texture = gl.createTexture(), buffer = gl.createFramebuffer(), depth = gl.createRenderbuffer();
      owned.push(() => { gl.deleteTexture(texture); gl.deleteFramebuffer(buffer); gl.deleteRenderbuffer(depth); });
      gl.bindTexture(gl.TEXTURE_2D, texture); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(max(width, height))), gl.RGBA8, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      return {texture, dirty: false, draw(root, camera, options) { render(root, camera, {...options, target: {buffer, width, height}}); gl.bindTexture(gl.TEXTURE_2D, texture); gl.generateMipmap(gl.TEXTURE_2D); }};
    };
    return {part, seal, reset, screen, trace, render, pick, slow, fine: !light};
  }
  return {create, shapes: {lathe, cyl, pipe, ball, torus, box, prism, rounded, circle, gear, tube, ring, quad, moved}};
})();
