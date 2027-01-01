// Mercedes-Maybach GLS 600 (X167, 2024) in two colours. Sizes were measured on press photographs (front, side and two three-quarter views).
import * as THREE from 'three';
import { Car, band, bump, curve, front, fromGeometry, inset, interior, letters, mix, move, over, range, rect, ring, shape, sheet, side, smooth, split, star, step, sweep, wheel } from '../bodies.js';
import { arch, doorMirror, glasshouse, under } from './common.js';

export const spec = { name: 'Maybach GLS 600', top: 69, power: 9.5, L: 5.208, W: 2.03, r: 0.406, ax: [-1.663, 1.472], track: [0.845, 0.865], cabin: { zf0: -1.25, top: 1.82 } };
const [F, B] = spec.ax, r = spec.r;
/** The double M in its rounded triangle, as a flat skin facing +z. */
function emblem(h) {
  const t = [], n = [0, 0, 1], bar = (a, b, w) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), q = [-d[1] / l * w, d[0] / l * w], P = [[a[0] + q[0], a[1] + q[1]], [a[0] - q[0], a[1] - q[1]], [b[0] - q[0], b[1] - q[1]], [b[0] + q[0], b[1] + q[1]]].map(([x, y]) => [x * h, y * h, 0, ...n]); t.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]); };
  const o = [[-0.68, -0.38], [-0.3, 0.44], [0, 0.52], [0.3, 0.44], [0.68, -0.38], [0.5, -0.5], [-0.5, -0.5]]; o.forEach((p, i) => bar(p, o[(i + 1) % 7], 0.045));
  for (const k of [-1, 1]) for (const [a, b] of [[[0.42, -0.5], [0.24, 0.3]], [[0.24, 0.3], [0.0, -0.22]], [[0.2, -0.5], [0.13, 0.02]]]) bar([a[0] * k, a[1]], [b[0] * k, b[1]], 0.045);
  return t;
}

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine; if (fine) { C.tol = 0.002; C.least = 0.024; }
  const low = curve([[-2.6, 0.31], [-2.45, 0.268], [-2.3, 0.235], [-2.1, 0.24], [-1.15, 0.33], [0.98, 0.33], [1.95, 0.29], [2.28, 0.36], [2.6, 0.4]]);
  const edge = curve([[-2.6, 0.985], [-2.45, 1.0], [-2.3, 1.02], [-2, 1.046], [-1.7, 1.078], [-1.4, 1.108], [-1, 1.15], [-0.5, 1.178], [0.1, 1.213], [0.5, 1.235], [1, 1.252], [1.5, 1.278], [1.9, 1.302], [2.2, 1.305], [2.6, 1.29]]);
  const mid = curve([[-2.6, 1.015], [-2.51, 1.05], [-2.42, 1.087], [-2.35, 1.115], [-2.2, 1.155], [-2.05, 1.187], [-1.91, 1.208], [-1.61, 1.238], [-1.32, 1.257], [-1.1, 1.27], [0, 1.28], [1.9, 1.33], [2.3, 1.335], [2.6, 1.31]]);
  const plan = curve([[-2.6, 0.99], [-2, 0.99], [-1.66, 1.002], [-1.25, 0.985], [-1, 0.967], [-0.5, 0.957], [0.6, 0.957], [1, 0.974], [1.47, 1.002], [1.9, 0.99], [2.3, 0.968], [2.6, 0.95]]);
  const door = curve([[0.28, 0.945], [0.35, 0.965], [0.45, 0.975], [0.58, 0.99], [0.7, 1], [0.8, 0.998], [0.9, 0.986], [1, 0.97], [1.1, 0.945], [1.2, 0.922], [1.3, 0.895]]);
  const wingF = curve([[0.3, 0.97], [0.5, 1], [0.8, 1], [0.9, 0.982], [1, 0.935], [1.05, 0.905], [1.15, 0.88]]), wingR = curve([[0.3, 0.97], [0.5, 1], [0.8, 1], [0.92, 0.985], [1.04, 0.95], [1.13, 0.918], [1.2, 0.895], [1.3, 0.865]]);
  const nose = curve([[0.2, 2.28], [0.258, 2.45], [0.296, 2.54], [0.354, 2.588], [0.43, 2.612], [0.49, 2.612], [0.53, 2.598], [0.646, 2.578], [0.75, 2.59], [0.908, 2.588], [1, 2.566], [1.03, 2.55]]);
  const tail = curve([[0.28, 2.33], [0.341, 2.43], [0.412, 2.5], [0.52, 2.58], [0.56, 2.598], [0.695, 2.604], [0.794, 2.602], [0.902, 2.583], [0.964, 2.566], [1.049, 2.56], [1.157, 2.545], [1.228, 2.518], [1.29, 2.45], [1.33, 2.414]]);
  const form = {
    rows: fine ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66, 0.72, 0.78, 0.83, 0.87, 0.91, 0.95, 0.98, 1] : level ? [0, 0.16, 0.4, 0.62, 0.8, 0.92, 1] : [0, 0.4, 0.8, 1], low, edge, nf: 15, nr: 15, n: 64,
    width: (z, y) => { const a = step(-1, -1.75, z), b = step(0.85, 1.6, z); let w = plan(z) * (door(y) * (1 - a - b) + wingF(y) * a + wingR(y) * b); if (z > -1.1 && z < 1) w -= 0.012 * bump(y, 0.56, 0.06) * step(-1.1, -0.8, z) * step(1, 0.4, z); return w; },
    nose: (x, y) => { const a = Math.abs(x); return -(nose(y) - 0.25 * a * a - 0.33 * a ** 5); },
    tail: (x, y) => { const a = Math.abs(x); return tail(y) - 0.08 * a * a - 0.2 * a ** 8; },
    top: (x, z, u) => { let y = mix(mid(z), edge(z), u ** 2.7); if (z < -0.9) { const a = Math.abs(x), k = mix(0.3, 0.52, step(-2.5, -1.2, z)); y += 0.01 * step(k + 0.05, k - 0.05, a) * step(-2.5, -2.1, z) * (1 - step(-1.5, -1.1, z)) - 0.006 * bump(a, 0, 0.12) * step(-2.5, -2.2, z); } return y; },
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.64, 1.68], [-0.5, 1.718], [-0.286, 1.765], [-0.137, 1.785], [0.16, 1.803], [0.458, 1.811], [0.754, 1.816], [1.05, 1.815], [1.35, 1.808], [1.64, 1.795], [1.94, 1.775], [2.11, 1.757], [2.3, 1.73]]);
  const cab = {
    n: 44, nf: 5, nr: 6, drop: 0.085, dp: 3.2, base: (x, z) => C.brim(x, z) - 0.012, roof,
    zf: (t, x) => mix(-1.25, -0.62, t ** 1.06) + x * x * mix(0.21, 0.13, t), zr: (t, x) => mix(2.44, 2.2, t ** 1.1) - 0.07 * x ** 4, lean: t => t ** 1.25,
    w0: curve([[-1.1, 0.815], [-0.6, 0.866], [0, 0.882], [1, 0.882], [1.6, 0.862], [2, 0.828], [2.43, 0.772]]), w1: curve([[-0.5, 0.64], [0, 0.668], [1, 0.675], [2, 0.65], [2.2, 0.635]]),
  };
  let { wall, roof: lid, foot } = C.cabin(cab); C.target(shell, top);
  const arches = [[F, ring(F, r, 0.472, 0.925)], [B, ring(B, r, 0.482, 0.945)]];
  for (const [c, q] of arches) { const p = C.cut(shell, side(q, 0.5)); shell = p.out; arch(C, p, c, 0.47); if (level) C.put('paint', band(p.edge, [[-0.001, -0.025], [0, 0.012], [0.01, 0.016], [0.066, 0.011], [0.07, -0.001]])); if (fine) C.put('seam', band(p.edge, [[0.07, 0.0012], [0.074, 0.0012]])); }
  const A = z => C.ao(p => p[2] > z), fr = (sh, z1 = -2.0) => v => Math.max(sh.d(v[0], v[1]), v[2] - z1), off = (sh, d) => ({ d: (u, v) => sh.d(u, v) + d });
  const draw = (kind, skin, pts, k = 0.004, lim = () => -1) => { const q = shape(pts, k); C.put(kind, split(skin, v => Math.max(q.d(v[0], v[1]), lim(v)), fine ? 0.0012 : 0.03, fine ? 0.012 : 0.2).inn); };

  // --- Front: chrome frame with the name, fine upright bars and the radar panel in the middle. ---
  const go = shape([[-0.5, 1.015], [0.31, 1.011], [0.43, 1.006, 0.03], [0.5, 0.985, 0.06], [0.532, 0.915, 0.05], [0.528, 0.84, 0.06], [0.503, 0.765, 0.05], [0.465, 0.71, 0.05], [0.4, 0.672, 0.05], [0.305, 0.65, 0.05], [0.17, 0.634, 0.05], [-0.5, 0.628]]);
  const gi = shape([[-0.5, 0.972], [0.11, 0.972, 0.004], [0.125, 0.978, 0.004], [0.43, 0.974, 0.03], [0.48, 0.962, 0.04], [0.511, 0.92, 0.04], [0.512, 0.845, 0.05], [0.486, 0.765, 0.05], [0.44, 0.71, 0.05], [0.375, 0.68, 0.04], [0.28, 0.663, 0.05], [0.15, 0.652, 0.05], [-0.5, 0.648]]);
  { const p = C.cut(shell, fr(go)); shell = p.out; { const t = C.cut(top, fr(go)); top = t.out; p.inn.push(...t.inn); }
    const q = C.cut(p.inn, v => gi.d(v[0], v[1])); C.put('chrome', inset(q.out, -0.012)); if (fine) C.put('chrome', band(p.edge, [[-0.001, 0.012], [0.003, 0.008], [0.004, -0.002]])); C.recess(q, level ? 0.06 : 0.004, 'dark', 'gloss'); if (level) C.put('chrome', band(q.edge, [[-0.006, -0.01], [-0.003, 0.009], [0, 0.0125]]));
    C.target(p.inn, shell, top); if (level === 1) for (let i = 0; i < 7; i++) { const x = 0.035 + i * 0.07, l = gi.span(0, x); C.put('chrome', sweep([0.03, 0.97].map(t => [x * mix(0.93, 1, t), mix(l[0], l.at(-1), t), -2.585 + 0.25 * x * x + 0.33 * x ** 5]), rect(0.012, 0.012), [0, 0, -1], { caps: false })); }
    if (fine) {
      const bar = (x, a, b, w = 0.0034) => C.put('chrome', sweep(range(4).map(t => { const y = mix(a, b, t), h = C.hit('front', x * mix(0.895, 1, step(0.64, 0.93, y)), y); return h && [h[0][0], y, h[0][2] + 0.008]; }).filter(Boolean), [[-w, 0.008], [-w * 0.75, -0.006], [w * 0.75, -0.006], [w, 0.008]], [0, 0, -1], { angle: 30, caps: false }));
      for (let i = 0; i < 14; i++) { const x = i * 0.0378, l = gi.span(0, x * 0.985), y1 = i < 3 ? 0.968 : l.at(-1) - 0.006, y0 = gi.span(0, x * 0.9)[0] + 0.006; if (i < 3) { bar(x, 0.89, y1); bar(x, y0, 0.716); } else bar(x, y0, y1); }
      for (let i = 0; i < 4; i++) { const y = 0.7 + i * 0.07, l = gi.span(1, y); C.put('dark', sweep(C.trace('front', 0.002, y, l.at(-1), y, 9, -0.04), rect(0.02, 0.005), [0, 1, 0], { caps: false })); }
      draw('gloss', inset(p.inn, 0.004), [[-0.5, 0.716], [0.106, 0.716], [0.11, 0.892], [-0.5, 0.892]], 0.004); C.stick('dark', letters('MAYBACH', 0.02, 0.8, 0.6), 'front', 0, 0.994, 0.0135, { one: true }); C.stick('dark', new THREE.CylinderGeometry(0.012, 0.012, 0.014, 14).rotateX(Math.PI / 2), 'front', 0.014, 0.688, -0.01, { one: true });
      C.stick('satin', fromGeometry(new THREE.PlaneGeometry(0.3, 0.003)), 'front', 0, 0.974, 0.0132, { one: true });
    } }
  if (fine) { const h = C.hit('top', 0, -2.5); if (h) { const [x, y, z] = h[0]; for (const a of [0, Math.PI]) C.put('chrome', star(0.041, fine), move(0, y + 0.064, z + 0.008, 0.12, a), true); C.put('chrome', new THREE.LatheGeometry([[0.0305, 0], [0.029, 0.007], [0.012, 0.012], [0.007, 0.025]].map(q => new THREE.Vector2(...q)), fine ? 20 : 6), move(0, y - 0.002, z), true); } }
  // Lamps: a light line along the top and the inner end, two small blocks and a large projector.
  const la = shape([[0.57, 0.985, 0.01], [0.66, 1.006], [0.82, 1.039, 0.02], [0.88, 1.026, 0.03], [1.1, 1.018, 0], [1.1, 0.88, 0], [0.9, 0.858, 0.04], [0.8, 0.845], [0.605, 0.832, 0.012], [0.59, 0.84, 0.01], [0.59, 0.91, 0.03]]);
  const lf = v => Math.max(la.d(v[0], v[1]), v[2] + mix(2.16, 2.04, step(0.86, 1.0, v[1])));
  { const p = C.cut(shell, lf), q = C.cut(top, lf); shell = p.out; top = q.out; const skin = [...p.inn, ...q.inn], eg = [...p.edge, ...q.edge];
    if (!fine) C.put('head', skin); else {
      const at = (k, d, pts, rr) => draw(k, inset(skin, d), pts, rr, lf); C.put('lens', skin); C.put('gloss', inset(skin, 0.035)); C.put('gloss', band(p.edge, [[0, -0.035], [0, 0]])); C.put('seam', band(eg.filter(([a]) => Math.abs(la.d(a[0], a[1])) < 0.004 || a[2] > -2.2), [[-0.002, 0.0008], [0.005, 0.0008]]));
      at('head', 0.014, [[0.605, 0.885], [0.617, 0.883], [0.622, 0.935], [0.645, 0.966], [0.8, 1.018], [0.8, 1.032], [0.64, 0.982], [0.61, 0.948]], 0.008);
      for (const [a, b] of [[0.63, 0.66], [0.694, 0.724]]) { at('satin', 0.03, [[a - 0.004, 0.872], [b + 0.022, 0.874], [b + 0.022, 0.972], [a - 0.004, 0.962]], 0.008); at('head', 0.02, [[a, 0.882], [b, 0.886], [b, 0.964], [a, 0.956]], 0.006); at('chrome', 0.022, [[b + 0.006, 0.9], [b + 0.016, 0.902], [b + 0.016, 0.955], [b + 0.006, 0.95]], 0.002); }
      at('chrome', 0.03, [[0.746, 0.888], [0.77, 0.874], [0.845, 0.886], [0.885, 0.93], [0.89, 0.975], [0.86, 1.008], [0.768, 0.994], [0.748, 0.96]], 0.02); at('head', 0.02, [[0.756, 0.902], [0.775, 0.89], [0.835, 0.9], [0.864, 0.935], [0.868, 0.972], [0.848, 0.995], [0.776, 0.984], [0.758, 0.958]], 0.02); at('chrome', 0.026, [[0.62, 0.85], [0.8, 0.86], [0.88, 0.878], [0.88, 0.884], [0.8, 0.867], [0.62, 0.857]], 0.002); } }
  // Side openings: black field, bright ring, and the emblem repeated over the mesh.
  const so = shape([[0.588, 0.69, 0.03], [0.62, 0.7, 0.04], [0.87, 0.7, 0.05], [0.914, 0.62, 0.04], [0.914, 0.47, 0.03], [0.85, 0.438, 0.04], [0.75, 0.455, 0.05], [0.588, 0.61, 0.04]]), si = shape([[0.628, 0.628, 0.025], [0.668, 0.668, 0.03], [0.74, 0.676], [0.825, 0.668, 0.035], [0.86, 0.625, 0.04], [0.893, 0.49, 0.03], [0.86, 0.46, 0.02], [0.79, 0.464, 0.03]]);
  { const p = C.cut(shell, fr(so, -1.95)); shell = p.out; const q = C.cut(p.inn, v => si.d(v[0], v[1])); C.put('gloss', inset(q.out, level ? 0.014 : 0.003)); if (level) { if (fine) C.put('gloss', band(p.edge, [[-0.001, -0.014], [0, 0]])); C.put('chrome', band(q.edge, fine ? [[-0.004, -0.02], [-0.003, 0.001], [0.004, 0.002], [0.008, -0.016]] : [[-0.004, 0.001], [0.006, 0.001]])); } C.recess(q, level ? 0.03 : 0.003, 'gloss');
    if (fine) { C.target(p.inn, shell); let k = 0; for (let y = 0.487; y < 0.67; y += 0.0305, k++) for (let x = 0.64 + (k % 2) * 0.0235; x < 0.9; x += 0.047) if (si.d(x, y) < -0.012) C.stick('chrome', emblem(k % 2 ? 0.027 : -0.027), 'front', x, y, -0.026); } }
  // Lower part: wide bright bow with the black intake inside.
  const lo = shape([[-0.5, 0.541], [0.25, 0.54, 0.03], [0.45, 0.536, 0.06], [0.566, 0.503, 0.05], [0.694, 0.412, 0.006], [0.636, 0.362, 0.03], [0.55, 0.343, 0.03], [-0.5, 0.345]]), li = shape([[-0.5, 0.43], [0.25, 0.43, 0.02], [0.305, 0.458, 0.03], [0.44, 0.458, 0.04], [0.545, 0.39, 0.012], [0.48, 0.368, 0.02], [-0.5, 0.368]]);
  { const p = C.cut(shell, fr(lo, -2.2)); shell = p.out; const q = C.cut(p.inn, v => li.d(v[0], v[1])); C.put('chrome', inset(q.out, -0.014)); if (fine) C.put('chrome', band(p.edge, [[-0.001, 0.014], [0.003, 0.01], [0.004, -0.001]])); C.recess(q, level ? 0.09 : 0.003, 'dark', 'gloss');
    if (level) C.put('chrome', band(q.edge, [[-0.005, 0.004], [0, 0.0145]])); if (fine) { C.target(p.inn, shell); for (const y of [0.395, 0.42]) { const l = li.span(1, y); C.put('gloss', sweep(C.trace('front', 0.002, y, l.at(-1), y, 8, -0.05), rect(0.06, 0.006), [0, 1, 0], { caps: false })); } C.stick('satin', new THREE.TorusGeometry(0.0115, 0.0025, 6, 18), 'front', 0.32, 0.6, 0.001); } }
  if (fine) { const p = C.cut(shell, fr(shape([[-0.5, 0.594], [0.244, 0.594, 0.006], [0.244, 0.617, 0.006], [-0.5, 0.617]]))); shell = p.out; C.recess(p, 0.02, 'dark', 'gloss'); }
  // Sills are black; above them runs a broad metal step.
  { const p = C.cut(shell, v => Math.max(v[1] - 0.395, v[2] - B + 0.4, F + 0.4 - v[2], 0.4 - v[0])); shell = p.out; C.put('gloss', inset(p.inn, 0.006)); if (fine) C.gap(p.edge.filter(([a]) => a[1] > 0.38), 0.006); }
  const a2 = A(F + 0.53), a3 = A(B - 0.55); if (level) C.skirt('satin', a2, a3, 0.35, [[-0.05, -0.04], [0.03, -0.045], [0.05, -0.036], [0.048, -0.026], [0.01, 0.006], [-0.05, 0.01]], { n: 24 }); if (level) C.skirt('dark', a2, a3, 0.345, [[-0.16, -0.09], [-0.03, -0.085], [0.02, -0.045], [-0.05, -0.03]], { n: 10 });

  // --- Tail ---
  const rr = (sh, z = 2.1) => v => Math.max(sh.d(v[0], v[1]), z - v[2]), zl = curve([[1.02, 2.36], [1.05, 2.29], [1.093, 2.17], [1.14, 2.095], [1.165, 2.085], [1.195, 2.14]]);
  const tl = shape([[0.375, 1.155, 0.01], [0.41, 1.183, 0.02], [0.6, 1.186], [1.1, 1.19, 0], [1.1, 1.045, 0], [0.9, 1.04], [0.746, 1.034], [0.537, 1.083], [0.393, 1.119, 0.01]]), tf = v => Math.max(tl.d(v[0], v[1]), (zl(v[1]) - v[2]) * 0.8);
  const gate = shape([[-0.5, 0.768], [0.57, 0.772, 0.05], [0.68, 0.845, 0.04], [0.736, 0.92, 0.03], [0.752, 0.99], [0.756, 1.09], [0.768, 1.176], [0.74, 1.5], [-0.5, 1.5]]);
  { const p = C.cut(shell, tf); shell = p.out; if (!fine) C.put('tail', p.inn); else {
    const at = (k, d, pts, rr = 0.004) => draw(k, inset(p.inn, d), pts, rr, tf); C.put('lensr', p.inn); C.put('gloss', inset(p.inn, 0.032)); C.put('gloss', band(p.edge, [[0, -0.032], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0007], [0.004, 0.0007]])); C.gap(split(p.inn, v => gate.d(v[0], v[1])).edge, 0.007);
    for (const [a, b] of [[0.475, 0.56], [0.622, 0.71], [0.785, 0.89]]) at('tail', 0.012, [[a + 0.006, 1.119], [b - 0.004, 1.121], [b + 0.002, 1.142], [a, 1.14]], 0.004);
    at('tail', 0.014, [[0.425, 1.117], [0.53, 1.095], [0.745, 1.048], [0.745, 1.056], [0.53, 1.104], [0.44, 1.126]], 0.002); at('satin', 0.02, [[0.59, 1.093], [0.7, 1.08], [0.7, 1.1], [0.6, 1.106]], 0.003); at('tail', 0.02, [[0.77, 1.055], [1.0, 1.06], [1.0, 1.072], [0.77, 1.066]], 0.002); } }
  C.target(shell, top);
  if (level) C.put('chrome', sweep([...C.trace('rear', 0, 1.196, 0.8, 1.2, fine ? 16 : 3, 0.004), ...(level ? range(fine ? 6 : 2).map(t => C.hit('side', mix(2.43, 2.15, t), 1.203)).filter(Boolean).map(([q, n]) => [q[0] + n[0] * 0.003, q[1], q[2]]) : [])], rect(0.016, 0.022, 0.004)));
  // Number plate recess in the tailgate, soft-edged, black under the chrome bar.
  const np = shape([[-0.5, 0.965], [0.29, 0.965, 0.05], [0.325, 1.04, 0.05], [0.352, 1.1, 0.03], [0.37, 1.183, 0.005], [-0.5, 1.183]]);
  if (fine) { const p = C.cut(shell, rr(np)); shell = p.out; const q = split(inset(p.inn, 0.03), v => 1.125 - v[1]); C.put('paint', q.out); C.put('dark', q.inn); if (fine) C.put('paint', band(p.edge, [[-0.006, -0.03], [0, 0]], 20)); }
  // Bright strip with the reflectors at the lower edge of the tailgate, second bow with the two exhaust openings.
  const st = shape([[-0.5, 0.733], [0.44, 0.731], [0.56, 0.727], [0.67, 0.716], [0.89, 0.718, 0.01], [0.93, 0.735, 0.015], [0.885, 0.763, 0.02], [0.83, 0.773], [0.616, 0.776], [0.44, 0.763], [-0.5, 0.765]]);
  { const p = C.cut(shell, rr(st)); shell = p.out; C.put('chrome', inset(p.inn, -0.01)); if (level) { if (fine) C.put('chrome', band(p.edge, [[-0.001, 0.01], [0.002, 0.007], [0.003, -0.001]])); draw('tail', inset(p.inn, -0.012), [[0.6, 0.729], [0.86, 0.727], [0.878, 0.744], [0.845, 0.749], [0.585, 0.749]], 0.006); } }
  const bo = shape([[-0.5, 0.44], [0.3, 0.44, 0.03], [0.44, 0.41, 0.03], [0.55, 0.388, 0.04], [0.85, 0.382, 0.03], [0.905, 0.413, 0.04], [0.88, 0.48, 0.04], [0.82, 0.532, 0.05], [0.756, 0.549, 0.04], [0.535, 0.544, 0.05], [0.437, 0.52, 0.05], [-0.5, 0.512]]), ex = shape([[0.845, 0.448, 0.02], [0.8, 0.492, 0.03], [0.536, 0.485, 0.02], [0.514, 0.464, 0.02], [0.543, 0.394, 0.03], [0.825, 0.389, 0.03]]);
  { const p = C.cut(shell, rr(bo)); shell = p.out; const q = C.cut(p.inn, v => ex.d(v[0], v[1])); C.put('chrome', inset(q.out, -0.016)); if (fine) C.put('chrome', band(p.edge, [[-0.001, 0.016], [0.003, 0.012], [0.004, -0.001]])); C.recess(q, level ? 0.07 : 0.003, 'dark', 'gloss');
    if (level) { C.put('gloss', band(q.edge, [[-0.006, -0.01], [0, 0.0165]])); C.put('chrome', band(q.edge, [[-0.018, 0.002], [-0.014, 0.011], [-0.007, 0.011], [-0.006, 0.002]])); if (fine) { C.target(p.inn); C.put('chrome', sweep(C.trace('rear', 0.57, 0.438, 0.795, 0.44, 5, -0.02), rect(0.02, 0.008, 0.002))); } } }
  if (fine) for (const [y, x1] of [[0.617, 0.8]]) { C.target(shell, top); C.put('seam', sweep(C.trace('rear', 0, y, x1, y, 16, 0.0006), rect(0.0016, 0.006), [0, 1, 0], { caps: false })); for (const x of [0.34, 0.8]) C.stick('seam', new THREE.TorusGeometry(0.0115, 0.0018, 5, 16), 'rear', x, 0.645, 0.001); }
  C.target(shell); if (level !== 1) { const P = range(fine ? 13 : 3).map(t => C.hit('rear', 0.84 * t, 0.43)).filter(q => q && q[0][2] > 0).map(([q]) => q); C.put('dark', sheet([P.map(q => [q[0], 0.43, q[2] - 0.004]), P.map(q => [q[0], 0.33, q[2] - 0.09]), P.map(q => [q[0], 0.27, q[2] - 0.3])], 60)); }

  // --- Panels and the line between the colours, which runs from the lamp to the tail lamp just under the windows. ---
  const whole = [shell, top], dl = curve([[-2.3, 0.975], [-2.15, 0.99], [-2, 1.006], [-1.725, 1.037], [-1.456, 1.064], [-1.04, 1.099], [-0.516, 1.138], [0.095, 1.166], [0.42, 1.18], [0.95, 1.201], [1.5, 1.212], [2, 1.207], [2.5, 1.2]]);
  const doorB = [[0.077, 0.404], [0.04, 0.6, 0.1], [0.04, 0.78, 0.1], [0.066, 1.013], [0.095, 1.167], [0.14, 1.5]], dF = shape([[-1.027, 0.404, 0.02], [-1.065, 0.638, 0.1], [-1.079, 0.772, 0.1], [-1.066, 0.959, 0.1], [-1.042, 1.099, 0.05], [-0.97, 1.5], ...doorB.slice().reverse()]), dR = shape([...doorB, [1.13, 1.5], [1.2, 1.2, 0.03], [1.227, 1.092, 0.05], [1.222, 0.93, 0.05], [1.13, 0.872, 0.1], [0.985, 0.66, 0.15], [0.915, 0.404, 0.02]]);
  const duo = C.cut(shell, v => v[2] < -2.3 || (v[2] > 2.2 && v[0] < 0.77) ? (v[2] > 2 ? 1.19 - v[1] : 0.5) : dl(v[2]) - v[1]), upper = duo.inn; shell = duo.out; if (fine) C.put('satin', band(duo.edge.filter(([a]) => a[2] < 2.1), [[-0.003, 0.0008], [0, 0.0022], [0.003, 0.0008]]));
  const cuts = [side(dF, 0.6), side(dR, 0.6), rr(gate)];
  C.put('paint2', panels2(C, upper, cuts, 'paint2')); let rest = panels2(C, shell, cuts, 'paint'); if (fine) { // bumper joints
    for (const f of [v => Math.max(v[1] - mix(0.96, 0.862, (v[2] + 2.08) / 0.16), v[2] - F + 0.1), v => Math.max(v[1] - curve([[1.8, 0.85], [1.95, 0.885], [2.1, 0.94], [2.17, 1.06]])(v[2]), B + 0.2 - v[2])]) { const p = C.cut(rest, f); C.gap(p.edge); C.put('paint', p.inn); rest = p.out; } } C.put('paint', rest);
  if (fine) { const p = C.cut(top, over(shape([[-0.5, -2.7, 0], [0.5, -2.7, 0], [0.57, -2.45], [0.8, -2.24, 0.05], [0.872, -2.05, 0.1], [0.873, -1.6, 0.2], [0.862, -1.22, 0.05], [0.8, -1.06, 0.06], [-0.5, -1.33]]))); C.gap(p.edge); C.put('paint2', p.inn); top = p.out; }
  { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 1.0, foot.d(v[0], v[2]) - 0.03, v[0] - 0.74)); C.put('gloss', q.inn); C.put('paint2', q.out); } else C.put('paint2', level ? p.out : top); }

  // --- Glasshouse, with the glass roof in black ---
  { const p = C.cut(lid, v => Math.max(Math.abs(v[0]) - 0.54, v[2] - 1.45)); if (fine) C.gap(p.edge); C.put('gloss', p.inn); lid = p.out; if (fine) C.put('gloss', inset(split(wall, v => Math.max(v[2] + 0.4, Math.abs(v[0]) - 0.62, 1.665 - v[1])).inn, -0.0012)); }
  const dlo = shape([[-0.96, 1.192, 0.01], [-0.715, 1.192], [0.096, 1.233], [0.962, 1.268], [1.5, 1.295], [1.89, 1.322, 0.02], [1.895, 1.345, 0.02], [1.86, 1.39], [1.76, 1.47, 0.05], [1.65, 1.55], [1.57, 1.593, 0.1], [1.45, 1.624, 0.1], [1.25, 1.637], [0.429, 1.64], [0.154, 1.634], [-0.121, 1.613], [-0.259, 1.597], [-0.397, 1.563], [-0.535, 1.508], [-0.673, 1.431], [-0.811, 1.343], [-0.935, 1.225, 0.01]], 0.03);
  glasshouse(C, { wall, lid, dlo, paint: 'paint2', belt: 1.25, trim: 'chrome', wide: 0.017, post: 'chrome', lining: '#b9ac98', tint: true, posts: [[0.115, 0.082, 0.14], [0.886, 0.008, 0.03], [1.178, 0.014, -0.3]],
    ws: v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.42, a - mix(0.765, 0.632, (v[1] - 1.24) / 0.42), v[1] - 1.69 + 0.07 * a * a, 1.2 - v[1]); }, rw: v => { const a = Math.abs(v[0]); return Math.max(2.08 - v[2], a - mix(0.752, 0.66, (v[1] - 1.3) / 0.36), v[1] - 1.665, 1.318 - v[1] - 0.03 * (1 - a * a)); } });
  if (fine) { const f = side(dlo, 0.3), on = (k, g, lift) => C.put(k, inset(split(C.cut(wall, f).inn, g).inn, -lift)); on('tint', v => 0.2 - v[2] + (v[1] - 1.25) * 0.14, 0.0006); on('gloss', v => v[2] + 0.75 - (v[1] - 1.2) * 0.35, 0.0012); on('gloss', v => Math.abs(v[2] - 0.908 - (v[1] - 1.25) * 0.03) - 0.014, 0.0012); on('gloss', v => Math.abs(v[2] - 1.15 + (v[1] - 1.25) * 0.3) - 0.013, 0.0012);
    // Dark strips beside the rear window, under the spoiler.
    C.put('gloss', inset(split(wall, v => Math.max(v[2] - 2.6, mix(2.33, 2.085, (v[1] - 1.315) / 0.35) - v[2], 1.322 - v[1], v[1] - 1.68, 0.5 - v[0])).inn, -0.0015)); C.target(...whole, wall); C.stick('chrome', emblem(0.062), 'side', 2.07, 1.382, 0.002); C.stick('dark', new THREE.CircleGeometry(0.034, 20), 'side', 2.07, 1.38, 0.001); }
  C.put('paint2', sheet(range(fine ? 15 : 4, 0, 0.645).map(x => { const k = (x / 0.66) ** 2.4 * 2, d = 0.085 * (x / 0.675) ** 3.2; return [[x, roof(2.05) - d + 0.004, 2.05], [x, roof(2.2) - d + 0.004, 2.2 - 0.03 * k], [x, 1.727 - d, 2.335 - 0.08 * k], [x, 1.715 - d, 2.34 - 0.08 * k], [x, 1.7 - d, 2.315 - 0.07 * k], [x, 1.683 - d, 2.18 - 0.06 * k]]; }), 30, true));
  if (fine) C.put('tail', sheet([[-0.16, 1.703, 2.3405], [0.16, 1.703, 2.3405]].map(([x, y, z]) => [[x, y - 0.008, z - 0.008], [x, y + 0.007, z + 0.001]]), 30), undefined, true);
  // Roof rails.
  C.put(level ? 'satin' : 'dark', sweep(range(fine ? 18 : 4).map(t => { const z = mix(-0.46, 1.98, t), y = curve([[-0.47, 1.64], [-0.378, 1.7], [-0.266, 1.742], [-0.125, 1.772], [0.156, 1.795], [0.716, 1.812], [1.274, 1.806], [1.831, 1.776], [1.99, 1.725]])(z); return [0.625 + 0.02 * Math.sin(t * 3.14), y, z]; }), fine ? rect(0.028, 0.02, 0.006) : rect(0.03, 0.022)));
  if (fine) for (const P of [[[-0.37, 1.69], [-0.27, 1.727], [-0.14, 1.752]], [[0.77, 1.79], [0.9, 1.79]], [[1.7, 1.762], [1.82, 1.752], [1.93, 1.728]]]) C.put('gloss', sweep(P.map(([z, y]) => [0.632, y, z]), rect(0.02, 0.034)));

  // --- Small parts ---
  doorMirror(C, 0.888, 1.207, -0.77, { w: 0.1, h: 0.08, paint: 'paint2', cap: 'chrome', low: 'gloss' });
  if (fine) {
    C.target(...whole); for (const [z, y] of [[-0.118, 1.06], [0.99, 1.103]]) { const P = range(9).map(t => { const q = z + mix(-0.115, 0.115, t), h = C.hit('side', q, y); return [h[0][0] + 0.03 * (1 - (2 * t - 1) ** 6) - 0.002, y + 0.008 * (t - 0.5), q]; }); C.put('chrome', sweep(P, rect(0.018, 0.034, 0.007))); C.put('gloss', sweep(P.map(([x, y, z]) => [Math.min(x, C.hit('side', z, y)[0][0] + 0.004), y - 0.004, z]), rect(0.002, 0.052, 0.0009))); }
    C.stick('chrome', star(0.05), 'rear', 0, 1.248, 0.01, { one: true }); C.stick('chrome', letters('MAYBACH', 0.022, 0.95, 0.62), 'rear', -0.565, 1.235, 0.003, { one: true }); C.stick('chrome', letters('GLS 600', 0.024, 0.8, 0.3), 'rear', 0.58, 1.235, 0.003, { one: true });
    C.put('gloss', sweep([[0.05, 1.37, 2.43], [0.09, 1.375, 2.44], [0.25, 1.38, 2.428], [0.43, 1.378, 2.4]], rect(0.014, 0.02, 0.004)), undefined, true);
  }
  interior(C, { floor: 0.48, belt: 1.2, dash: -0.68, seats: 0.1, back: 1.05, w: 0.85, front: -1.0, rear: 2.25, colour: '#d8cbb4', top: 1.55 });
  under(C, 0.26, 0.8);
  return C.result([[0, 0.485, -2.638], [0, 1.045, 2.562]]);
}
function panels2(C, skin, list, kind) { if (C.fine) for (const f of list) { const p = C.cut(skin, f); C.gap(p.edge); C.put(kind, p.inn); skin = p.out; } return skin; }

/** Polished disc wheel: a shallow dome, five broad arms and five slots with a bridge across each. */
export const wheels = (s, level) => wheel({ r, rim: 0.312, w: 0.29, kind: 'chrome', barrel: 'dark', disc: 0.2, cap: 0.043, face: 0.02, closed: true, spokes({ add, lathe, R, h, level }) {
  if (!level) { add('chrome', lathe([[R * 0.9, h * 0.8], [0.01, h * 0.7]])); return; }
  const p = [[R - 0.004, h * 0.93], [0.27, h * 0.9], [0.25, h * 0.86], [0.214, h * 0.84], [0.2, h * 0.79], [0.16, h * 0.8], [0.1, h * 0.83], [0.055, h * 0.84], [0.03, h * 0.78]]; if (level < 2) { add('chrome', lathe([p[0], p[4], p[8]])); for (let i = 0; i < 5; i++) { const a = 0.6283 + i * 1.2566, q = (d, k) => [h * 0.93, Math.cos(a) * d - Math.sin(a) * k, Math.sin(a) * d + Math.cos(a) * k]; add('dark', sheet([[q(0.2, -0.08), q(0.2, 0.08)], [q(0.25, -0.09), q(0.25, 0.09)]], 30)); } return; }
  // Slot seen in the frame of its own arm: u along the chord, v outwards.
  const slot = shape([[-0.098, 0.268, 0.008], [-0.072, 0.279, 0.006], [-0.066, 0.248, 0.008], [0.066, 0.248, 0.008], [0.072, 0.279, 0.006], [0.098, 0.268, 0.008], [0.086, 0.222, 0.012], [0.06, 0.212, 0.012], [-0.06, 0.212, 0.012], [-0.086, 0.222, 0.012]]);
  const uv = v => { let a = Math.atan2(v[2], v[1]), k = Math.floor(a / 1.25664) * 1.25664 + 0.62832, d = Math.hypot(v[1], v[2]); return [d * Math.sin(a - k), d * Math.cos(a - k)]; }, q = split(fromGeometry(lathe(p, 40)), v => slot.d(...uv(v)), 0.0025, 0.022); add('chrome', q.out); add('chrome', star(0.03, false), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(h * 0.82 + 0.004, 0, 0)); add('gloss', band(q.edge, [[-0.003, -0.035], [0, 0.0003]], 40));
} }, level);
