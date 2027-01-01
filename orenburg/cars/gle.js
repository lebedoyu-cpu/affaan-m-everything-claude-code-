// Mercedes-Benz GLE (V167, 2024) with AMG Line and night details. Sizes were measured on press photographs (side, front and three three-quarter views).
import * as THREE from 'three';
import { Car, band, bump, curve, front, fromGeometry, inset, interior, mirror, mix, move, over, range, rect, ring, shape, sheet, side, split, star, step, sweep, wheel } from '../bodies.js';
import { arch, doorMirror, glasshouse, panels, under } from './common.js';

export const spec = { name: 'Mercedes GLE', top: 69, power: 9.5, L: 4.924, W: 1.99, r: 0.392, ax: [-1.602, 1.393], track: [0.822, 0.828], cabin: { zf0: -1.2, top: 1.79 } };
const [F, B] = spec.ax, r = spec.r;

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine; if (fine) { C.tol = 0.0018; C.least = 0.02; }
  const low = curve([[-2.46, 0.31], [-2.35, 0.265], [-2.2, 0.23], [-2.05, 0.215], [-1.1, 0.29], [0.9, 0.3], [1.87, 0.285], [2.2, 0.335], [2.32, 0.36], [2.46, 0.395]]);
  const edge = curve([[-2.45, 0.93], [-2.2, 0.965], [-2.05, 0.99], [-1.885, 1.035], [-1.68, 1.068], [-1.4, 1.1], [-1.17, 1.122], [-1, 1.136], [-0.65, 1.156], [0, 1.196], [0.33, 1.222], [0.75, 1.238], [1.3, 1.248], [2.1, 1.252], [2.46, 1.21]]);
  const mid = curve([[-2.44, 0.94], [-2.42, 0.958], [-2.386, 1.0], [-2.3, 1.05], [-2.2, 1.082], [-2.03, 1.123], [-1.88, 1.153], [-1.66, 1.185], [-1.45, 1.213], [-1.26, 1.237], [-1.14, 1.245], [0, 1.25], [2, 1.275], [2.3, 1.258], [2.46, 1.21]]);
  const plan = curve([[-2.46, 0.98], [-1.9, 0.985], [-1.6, 0.99], [-1.25, 0.968], [-1, 0.945], [-0.5, 0.935], [0.6, 0.935], [0.95, 0.95], [1.39, 0.988], [1.8, 0.982], [2.2, 0.962], [2.46, 0.945]]);
  const door = curve([[0.3, 0.95], [0.4, 0.964], [0.5, 0.974], [0.6, 0.986], [0.72, 1], [0.85, 1], [0.95, 0.984], [1.05, 0.955], [1.13, 0.922], [1.2, 0.893], [1.26, 0.868]]);
  const wingF = curve([[0.3, 0.97], [0.5, 1], [0.88, 1], [0.94, 0.975], [1, 0.935], [1.05, 0.9], [1.1, 0.868], [1.15, 0.845]]), wingR = curve([[0.3, 0.97], [0.5, 1], [0.86, 1], [0.95, 0.972], [1.03, 0.927], [1.13, 0.878], [1.25, 0.822]]);
  const nose = curve([[0.19, 2.15], [0.215, 2.25], [0.24, 2.37], [0.282, 2.44], [0.325, 2.447], [0.41, 2.457], [0.5, 2.455], [0.554, 2.445], [0.61, 2.43], [0.66, 2.434], [0.756, 2.438], [0.842, 2.432], [0.92, 2.418], [0.965, 2.405]]);
  const tail = curve([[0.27, 2.1], [0.33, 2.3], [0.4, 2.4], [0.5, 2.44], [0.6, 2.46], [0.783, 2.455], [0.85, 2.442], [0.93, 2.405], [0.99, 2.387], [1.108, 2.385], [1.168, 2.368], [1.212, 2.33], [1.278, 2.26]]);
  const form = {
    rows: fine ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66, 0.72, 0.78, 0.83, 0.87, 0.91, 0.95, 0.98, 1] : level ? [0, 0.16, 0.4, 0.62, 0.8, 0.92, 1] : [0, 0.4, 0.8, 1], low, edge, nf: 15, nr: 15, n: 66,
    width: (z, y) => { const a = step(-1, -1.72, z), b = step(0.8, 1.5, z); return plan(z) * (door(y) * (1 - a - b) + wingF(y) * a + wingR(y) * b); },
    nose: (x, y) => { const a = Math.abs(x); return -(nose(y) - 0.12 * a * a - mix(0.3, 0.61, step(0.6, 0.86, y)) * a ** 5); },
    tail: (x, y) => { const a = Math.abs(x); return tail(y) - 0.1 * a * a - 0.2 * a ** 8; },
    top: (x, z, u) => { let y = mix(mid(z), edge(z), u ** 2.6); if (z < -0.95) { const a = Math.abs(x), k = mix(0.33, 0.3, step(-2.2, -1.2, z)); y += (0.022 * step(k + 0.045, k - 0.005, a) - 0.006 * (1 - step(k - 0.03, k + 0.03, a)) * (a / k) ** 2) * step(-2.3, -1.9, z) * step(-1, -1.15, z); } return y; },
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.62, 1.63], [-0.47, 1.678], [-0.361, 1.716], [-0.242, 1.743], [-0.062, 1.761], [0.09, 1.774], [0.39, 1.781], [0.69, 1.784], [1, 1.782], [1.3, 1.776], [1.6, 1.759], [1.776, 1.736], [1.915, 1.712], [2.045, 1.683]]);
  const cab = {
    n: 46, nf: 5, nr: 6, drop: 0.085, dp: 3.2, base: (x, z) => C.brim(x, z) - 0.012, roof,
    zf: (t, x) => mix(-1.21, -0.61, t ** 1.05) + x * x * mix(0.19, 0.14, t), zr: (t, x) => mix(2.29, 1.94, t ** 1.05) - 0.06 * x ** 4, lean: t => t ** 1.3,
    w0: curve([[-1, 0.782], [-0.6, 0.826], [0, 0.838], [0.8, 0.828], [1.4, 0.802], [2, 0.75], [2.27, 0.7]]), w1: curve([[-0.5, 0.62], [0, 0.636], [0.8, 0.636], [1.5, 0.614], [1.94, 0.588]]),
  };
  let { wall, roof: lid, foot } = C.cabin(cab); C.target(shell, top);
  for (const [c, q] of [[F, ring(F, r, 0.447, 0.945)], [B, ring(B, r, 0.469, 0.962)]]) { const p = C.cut(shell, side(q, 0.5)); shell = p.out; arch(C, p, c, 0.455); if (level) C.put('paint', band(p.edge, [[-0.001, -0.025], [0, 0.01], [0.01, 0.014], [0.066, 0.01], [0.07, -0.001]])); if (fine) C.put('seam', band(p.edge, [[0.07, 0.0012], [0.074, 0.0012]])); }
  const A = z => C.ao(p => p[2] > z), fr = (sh, z1 = -1.9) => v => Math.max(sh.d(v[0], v[1]), v[2] - z1);
  const draw = (kind, skin, pts, k = 0.004, lim = () => -1) => { const q = shape(pts, k); C.put(kind, split(skin, v => Math.max(q.d(v[0], v[1]), lim(v)), fine ? 0.0012 : 0.03, fine ? 0.012 : 0.2).inn); };

  // --- Grille: a field of small bright three-pointed stars, one louvre and the large badge. ---
  const g = shape([[-0.5, 0.963], [0.3, 0.967], [0.45, 0.967, 0.03], [0.485, 0.948, 0.03], [0.523, 0.874, 0.05], [0.546, 0.79, 0.05], [0.518, 0.723, 0.05], [0.47, 0.683, 0.04], [0.365, 0.655, 0.05], [0.214, 0.642, 0.05], [-0.5, 0.634]]);
  { const p = C.cut(shell, fr(g)), t = C.cut(top, fr(g)); shell = p.out; top = t.out; const inn = [...p.inn, ...t.inn]; C.recess({ inn, edge: [...p.edge, ...t.edge] }, level ? 0.05 : 0.004, 'dark', 'gloss');
    if (level) C.put('gloss', band(p.edge, [[-0.012, -0.02], [-0.01, 0.0005], [0.001, 0.0015]]));
    C.target(inn, shell, top);
    if (fine) {
      const arm = range(3).map((_, i) => Math.PI / 2 + i * 2.0944), Y = arm.flatMap(a => { const c = Math.cos(a), k = Math.sin(a), q = (o, l) => [c * l - k * o, k * l + c * o, 0, 0, 0, 1]; return [[q(-0.0026, 0), q(0.0026, 0), q(0.0014, 0.0145)], [q(-0.0026, 0), q(0.0014, 0.0145), q(-0.0014, 0.0145)]].map(t => t.slice().reverse()); });
      let j = 0; for (let y = 0.66; y < 0.955; y += 0.0262, j++) for (let x = (j % 2) * 0.0155; x < 0.54; x += 0.031) { if (g.d(x, y) > -0.02 || Math.hypot(x, y - 0.812) < 0.128 || (Math.abs(y - 0.814) < 0.034 && x > 0.1)) continue; x ? C.stick('chrome', Y, 'front', x, y, -0.008) : C.stick('chrome', Y, 'front', 0.0001, y, -0.008, { one: true });
        for (const a of arm) { const q = C.hit('front', x + Math.cos(a) * 0.009, y + Math.sin(a) * 0.009); } }
      const loop = (d, k, w, lift) => { const o = shape([[0.12, 0.79 + d], [0.52, 0.787 + d, 0.01], [0.541 - d, 0.8 + d, 0.01], [0.53 - d, 0.842 - d, 0.008], [0.12, 0.84 - d]], 0.012); C.put(k, split(inset(inn, -lift), v => w ? Math.abs(o.d(v[0], v[1])) - w : o.d(v[0], v[1])).inn); };
      loop(0.006, 'gloss', 0, -0.006); loop(0.004, 'chrome', 0.0045, 0.0015); for (const x of [0.27, 0.41]) { const P = C.trace('front', x, 0.795, x, 0.836, 2, 0); C.put('chrome', sweep(P, rect(0.016, 0.008, 0.002), [1, 0, 0])); }
    } else if (level) C.put('chrome', sweep([0.1, 0.52].map(x => [x, 0.815, -2.438 + 0.12 * x * x + 0.5 * x ** 5]), rect(0.012, 0.03), [0, 1, 0], { caps: false }));
    if (level) { const at = (k, geo, z, m = 0) => C.put(k, geo, move(0, 0.812, -2.438 - z, 0, Math.PI), true); at('gloss', new THREE.CylinderGeometry(0.112, 0.126, 0.03, fine ? 40 : 12).rotateX(Math.PI / 2), 0.004); at('chrome', star(0.108, fine), 0.022); } }
  if (fine) { C.stick('chrome', new THREE.CylinderGeometry(0.029, 0.03, 0.004, 28).rotateX(Math.PI / 2), 'top', 0.0001, -2.345, 0.001, { one: true }); C.stick('seam', new THREE.CylinderGeometry(0.019, 0.019, 0.004, 24).rotateX(Math.PI / 2), 'top', 0.0001, -2.345, 0.0016, { one: true }); }

  // --- Lamps: long light along the top, two short ones under it, two below, and a pair of square projectors. ---
  const la = shape([[0.538, 0.935, 0.008], [0.68, 0.96], [0.82, 0.98, 0.02], [1.1, 0.985, 0], [1.1, 0.795, 0], [0.75, 0.795], [0.605, 0.802, 0.012], [0.588, 0.818, 0.01]]), zb = curve([[0.78, -2.2], [0.8, -2.14], [0.85, -2.065], [0.9, -2.012], [0.94, -1.98], [0.96, -1.995], [0.975, -2.05], [0.985, -2.1], [1.05, -2.3]]);
  const lf = v => Math.max(la.d(v[0], v[1]), (v[2] - zb(v[1])) * 0.8);
  { const p = C.cut(shell, lf), q = C.cut(top, lf); shell = p.out; top = q.out; const skin = [...p.inn, ...q.inn];
    if (!fine) C.put('head', skin); else {
      const at = (k, d, pts, rr) => draw(k, inset(skin, d), pts, rr, lf); C.put('lens', skin); C.put('gloss', inset(skin, 0.035)); C.put('gloss', band(p.edge, [[0, -0.035], [0, 0]])); C.put('seam', band([...p.edge, ...q.edge].filter(([a]) => a[1] < 0.96 || a[2] > -2.05), [[-0.002, 0.0008], [0.005, 0.0008]]));
      at('head', 0.014, [[0.557, 0.92], [0.7, 0.943], [0.86, 0.963], [0.86, 0.972], [0.7, 0.955], [0.553, 0.931]], 0.003);
      for (const [a, b, y, k] of [[0.592, 0.655, 0.902, 0.1], [0.69, 0.752, 0.916, 0.1], [0.622, 0.678, 0.823, 0.02], [0.712, 0.772, 0.82, 0.02]]) at('head', 0.016, [[a, y], [b, y + (b - a) * k], [b + 0.004, y + 0.011 + (b - a) * k], [a + 0.004, y + 0.011]], 0.004);
      for (const [x, y, w] of [[0.668, 0.864, 0.031], [0.795, 0.872, 0.036]]) { at('satin', 0.03, [[x - w, y - w * 0.85], [x + w, y - w * 0.8], [x + w * 1.05, y + w * 0.9], [x - w * 0.95, y + w * 0.75]], 0.012); at('dark', 0.029, [[x - w * 0.8, y - w * 0.66], [x + w * 0.82, y - w * 0.62], [x + w * 0.86, y + w * 0.7], [x - w * 0.76, y + w * 0.57]], 0.01); at('mirror', 0.027, ring(x, y, w * 0.42).pts, 0); } } }

  // --- Bumper: black frame on each side with a body-coloured blade and fins, black band behind the plate, wide lower intake, black lip. ---
  const sl = shape([[0.46, 0.545, 0.02], [0.5, 0.62, 0.05], [0.63, 0.665, 0.06], [0.782, 0.675, 0.06], [0.847, 0.635, 0.05], [0.873, 0.55, 0.05], [0.9, 0.39, 0.01], [0.872, 0.353, 0.01], [0.86, 0.385], [0.72, 0.335, 0.03], [0.67, 0.345, 0.03]]), bl = shape([[0.484, 0.542, 0.012], [0.542, 0.593, 0.04], [0.675, 0.609, 0.03], [0.835, 0.604, 0.01], [0.86, 0.43], [0.855, 0.39, 0.012], [0.725, 0.348, 0.03], [0.685, 0.358, 0.03]]);
  const mb = shape([[-0.5, 0.556], [0.29, 0.554], [0.47, 0.54], [0.5, 0.58], [0.47, 0.605], [0.28, 0.607], [-0.5, 0.6]]), fi = shape([[0.9, 0.6], [0.75, 0.583], [0.625, 0.538], [0.71, 0.538], [0.745, 0.505], [0.675, 0.472], [0.75, 0.47], [0.79, 0.44], [0.9, 0.42]], 0.002);
  { const p = C.cut(shell, fr({ d: (x, y) => Math.min(sl.d(x, y), mb.d(x, y)) }, -1.95)); shell = p.out; const q = C.cut(p.inn, v => bl.d(v[0], v[1])); C.put('gloss', inset(q.out, level ? 0.012 : 0.002)); if (level) C.put('gloss', band(p.edge, [[-0.001, -0.012], [0, 0]]));
    if (level) { const t = C.cut(q.inn, v => fi.d(v[0], v[1])); C.put('paint', inset(t.out, -0.01)); C.put('paint', band(q.edge, [[-0.003, 0.0102], [0.004, -0.013]])); C.recess(t, 0.03, 'gloss'); if (fine) { C.put('gloss', band(t.edge, [[0, -0.03], [0, 0.01]])); C.target(p.inn, shell); for (const y of [0.545, 0.475]) C.put('gloss', sweep(C.trace('front', 0.7, y, 0.85, y + 0.012, 5, -0.01), rect(0.03, 0.006), [0, 1, 0], { caps: false })); C.stick('satin', new THREE.TorusGeometry(0.0115, 0.0022, 6, 18), 'front', 0.785, 0.51, -0.026); C.stick('satin', new THREE.TorusGeometry(0.0115, 0.0022, 6, 18), 'front', 0.35, 0.585, -0.01); } } else C.put('paint', q.inn); }
  const li = shape([[-0.5, 0.487], [0.33, 0.483, 0.04], [0.48, 0.44, 0.04], [0.66, 0.35, 0.01], [0.64, 0.322], [-0.5, 0.322]]);
  { const p = C.cut(shell, fr(li)); shell = p.out; C.recess(p, level ? 0.08 : 0.004, 'dark', 'gloss'); if (fine) { C.put('gloss', band(p.edge, [[-0.012, -0.02], [-0.01, 0.003], [0, 0.004], [0.003, 0]])); C.put('satin', band(p.edge.filter(([a]) => a[1] > 0.34), [[-0.0035, 0.0046], [-0.0005, 0.0046]])); C.target(p.inn, shell);
    for (const y of [0.345, 0.37, 0.395, 0.42, 0.445]) { const l = li.span(1, y); C.put('gloss', sweep(C.trace('front', 0.002, y, l.at(-1) - 0.01, y, 9, -0.05), rect(0.03, 0.005), [0, 1, 0], { caps: false })); } } }
  const a1 = A(F - 0.44), a2 = A(F + 0.5), a3 = A(B - 0.52);
  { const p = C.cut(shell, v => Math.max(v[1] - mix(0.322, 0.3, step(0.5, 0.7, v[0])), v[2] - F + 0.3)); shell = p.out; C.put('gloss', inset(p.inn, -0.004)); if (level) C.put('gloss', band(p.edge.filter(([a]) => a[1] > 0.28), [[0, 0.004], [0.003, 0]])); }
  if (level) C.skirt('gloss', 0, a1, 0.285, [[-0.06, -0.016], [0.004, -0.014], [0.008, -0.004], [0, 0.01], [-0.05, 0.012]], { n: 34 });
  if (fine) for (const [x0, x1] of [[0.002, 0.11], [0.31, 0.5]]) { C.target(shell); const P = range(5).map(t => { const a = C.ao(p => p[0] > mix(x0, x1, t)); return C.on(a, 0.3 - 0.004 * bump(t, 0.5, 1)); }); C.put('satin', sweep(P.map(p => [p[0], p[1], p[2] - 0.006]), rect(0.005, 0.005), [0, 1, 0])); }
  // Sills are black, with a lit step below.
  { const p = C.cut(shell, v => Math.max(v[1] - 0.395, v[2] - B + 0.35, F + 0.35 - v[2], 0.4 - v[0])); shell = p.out; C.put('gloss', inset(p.inn, 0.008)); if (fine) C.gap(p.edge.filter(([a]) => a[1] > 0.38), 0.006); }
  if (level) { C.skirt('dark', a2, a3, 0.29, [[-0.12, -0.05], [0.03, -0.045], [0.05, -0.036], [0.05, -0.02], [0.02, -0.005], [-0.06, 0.004]], { n: 18 }); C.skirt('satin', a2, a3, 0.29, [[0.046, -0.036], [0.054, -0.032], [0.054, -0.024], [0.046, -0.02]], { n: 18 }); if (fine) for (const x of [-0.03, -0.01, 0.012]) C.skirt('satin', a2, a3, 0.29, [[x, 0.0035 - (x + 0.06) * 0.1], [x + 0.006, 0.003 - (x + 0.06) * 0.1], [x + 0.006, 0.005 - (x + 0.06) * 0.1], [x, 0.0055 - (x + 0.06) * 0.1]], { n: 12 }); }

  // --- Tail ---
  const rr = (sh, z = 2.0) => v => Math.max(sh.d(v[0], v[1]), z - v[2]), zl = curve([[1.0, 1.79], [1.027, 1.829], [1.091, 1.921], [1.162, 2.021], [1.177, 2.1], [1.19, 2.22]]);
  const tl = shape([[0.385, 1.143, 0.005], [0.5, 1.168], [0.65, 1.18, 0.05], [1.1, 1.182, 0], [1.1, 1.024, 0], [0.712, 1.02], [0.5, 1.1]]), tf = v => Math.max(tl.d(v[0], v[1]), (zl(v[1]) - v[2]) * 0.8);
  const gate = shape([[-0.5, 0.735], [0.62, 0.735, 0.06], [0.69, 0.765, 0.05], [0.725, 0.84, 0.05], [0.742, 0.93], [0.712, 1.02], [0.745, 1.1], [0.772, 1.18], [0.73, 1.5], [-0.5, 1.5]]);
  { const p = C.cut(shell, tf); shell = p.out; if (!fine) C.put('tail', p.inn); else {
    const at = (k, d, pts, rr = 0.004, f = tf) => draw(k, inset(p.inn, d), pts, rr, f); C.put('lensr', p.inn); C.put('gloss', inset(p.inn, 0.032)); C.put('gloss', band(p.edge, [[0, -0.032], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0007], [0.004, 0.0007]])); C.gap(split(p.inn, v => gate.d(v[0], v[1])).edge, 0.007);
    at('tail', 0.012, [[0.47, 1.124], [0.55, 1.124], [0.69, 1.142], [0.7, 1.16], [0.6, 1.155]], 0.006); at('tail', 0.012, [[0.77, 1.135], [1, 1.118], [1, 1.14], [0.785, 1.158]], 0.005); at('tail', 0.02, [[0.6, 1.075], [0.7, 1.037], [0.705, 1.046], [0.62, 1.083]], 0.002); at('satin', 0.02, [[0.57, 1.095], [0.68, 1.08], [0.68, 1.09], [0.575, 1.104]], 0.002);
    const s2 = shape([[1.99, 1.035], [2.33, 1.035], [2.33, 1.075], [2.09, 1.075]], 0.004); C.put('head', split(inset(p.inn, 0.02), v => Math.max(tf(v), s2.d(v[2], v[1]), 0.76 - v[0], Math.abs(((v[2] - v[1] * 0.5) % 0.03) - 0.015) - 0.005)).inn); } }
  C.target(shell, top);
  // Plate recess under a body-coloured ledge.
  const np = shape([[-0.5, 0.93], [0.25, 0.93, 0.04], [0.305, 0.965, 0.04], [0.345, 1.06, 0.03], [0.385, 1.125, 0.006], [-0.5, 1.135]]);
  if (fine) { const p = C.cut(shell, rr(np)); shell = p.out; const q = split(inset(p.inn, 0.032), v => 1.085 - v[1]); C.put('paint', q.out); C.put('dark', q.inn); C.put('paint', band(p.edge, [[-0.004, -0.032], [0, 0]], 30)); }
  if (level) C.put('paint', sweep(C.trace('rear', 0, 1.145, 0.39, 1.138, fine ? 9 : 2, 0.004), rect(0.024, 0.02, 0.004)));
  // Black lower bumper, reflectors, exhaust trims and the slits behind the wheels.
  const yb = curve([[1.8, 0.405], [1.88, 0.418], [1.99, 0.438], [2.1, 0.466], [2.215, 0.555], [2.29, 0.625], [2.36, 0.643], [2.41, 0.625], [2.5, 0.612]]), ex = shape([[0.567, 0.486, 0.02], [0.637, 0.508, 0.02], [0.82, 0.483, 0.02], [0.866, 0.449, 0.015], [0.795, 0.418, 0.02], [0.61, 0.438, 0.02]]), rf = shape([[0.6, 0.583], [0.64, 0.596], [0.82, 0.592], [0.84, 0.58], [0.72, 0.573]], 0.004);
  { const p = C.cut(shell, v => Math.max(v[1] - yb(v[2]), B + 0.3 - v[2])); shell = p.out; const q = C.cut(p.inn, rr(ex)), t = C.cut(q.out, rr(rf)); C.put('matt', inset(t.out, 0.004)); C.put('tail', t.inn); C.recess(q, level ? 0.08 : 0.003, 'dark', 'gloss'); if (level) { C.put('matt', band(p.edge, [[-0.001, -0.004], [0, 0]])); C.put('chrome', band(q.edge, fine ? [[-0.018, -0.03], [-0.016, 0.006], [-0.006, 0.013], [0.002, 0.008], [0.004, -0.004]] : [[-0.014, 0.008], [0.004, 0.008]])); }
    if (fine) { C.target(t.out); for (const y of [0.545, 0.42]) C.put('seam', sweep(C.trace('rear', 0.002, y, 0.56, y, 9, -0.002), rect(0.002, 0.005), [0, 1, 0], { caps: false })); for (const x of [0.3, 0.52]) C.stick('seam', new THREE.TorusGeometry(0.0115, 0.0018, 5, 16), 'rear', x, 0.58, -0.003); } }
  if (level) { const gs = shape([[2.19, 0.815, 0.004], [2.155, 0.805], [2.06, 0.69, 0.03], [2.028, 0.585, 0.01], [2.052, 0.573, 0.005], [2.096, 0.66, 0.03], [2.18, 0.772]]), p = C.cut(shell, v => Math.max(gs.d(v[2], v[1]), 0.75 - v[0])); shell = p.out; C.recess(p, 0.022, 'dark', 'gloss'); if (fine) C.put('paint', band(p.edge, [[0, 0], [0.004, 0.003], [0.02, 0]])); }

  // --- Panels ---
  const whole = [shell, top], dB = [[0.116, 0.397], [0.084, 0.577, 0.1], [0.081, 0.716, 0.1], [0.088, 0.924, 0.1], [0.112, 1.091], [0.146, 1.209], [0.2, 1.5]];
  const dF = shape([[-0.984, 0.397, 0.02], [-1.019, 0.544, 0.1], [-1.034, 0.71, 0.1], [-1.033, 0.985, 0.1], [-1.016, 1.082, 0.05], [-0.96, 1.18], [-0.9, 1.5], ...dB.slice().reverse()]), dR = shape([...dB, [1.25, 1.5], [1.288, 1.247], [1.288, 1.184, 0.05], [1.262, 1.043, 0.1], [1.235, 0.915, 0.05], [1.1, 0.83, 0.1], [0.97, 0.66, 0.15], [0.9, 0.397, 0.02]]);
  if (fine) { C.target(...whole); // fuel flap on the right only
    const f = C.cut(shell, side(shape([[1.5, 1.145, 0.05], [1.73, 1.14, 0.05], [1.7, 1.06, 0.05], [1.56, 1.045, 0.05]]), 0.6)); C.put('seam', band(f.edge, [[-0.0018, 0.0007], [0.0018, 0.0007]]), undefined, true); }
  let rest = panels(C, shell, [side(dF, 0.6), side(dR, 0.6), rr(gate, 2.0), v => Math.max(v[1] - mix(0.89, 0.781, (v[2] + 2.013) / 0.184), v[2] - F + 0.15), v => Math.max(v[1] - mix(0.833, 1.027, (v[2] - 1.602) / 0.227), B + 0.15 - v[2], v[1] - 1.03)]); C.put('paint', rest);
  if (fine) { const p = C.cut(top, over(shape([[-0.5, -2.6, 0], [0.5, -2.6, 0], [0.56, -2.36], [0.75, -2.16, 0.05], [0.83, -2.0, 0.1], [0.845, -1.6, 0.2], [0.826, -1.2, 0.04], [0.79, -1.06, 0.05], [-0.5, -1.31]]))); C.gap(p.edge); C.put('paint', p.inn); top = p.out; C.put('seam', sweep(C.trace('rear', 0, 0.832, 0.7, 0.828, 14, 0.0004), rect(0.0016, 0.003), [0, 1, 0], { caps: false })); }
  { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 0.98, foot.d(v[0], v[2]) - 0.03, v[0] - 0.72)); C.put('gloss', q.inn); C.put('paint', q.out); } else C.put('paint', level ? p.out : top); }

  // --- Glasshouse, with the glass roof in black ---
  { const p = C.cut(lid, v => Math.max(Math.abs(v[0]) - 0.52, v[2] - 1.35)); if (fine) C.gap(p.edge); C.put('gloss', p.inn); lid = p.out; if (fine) C.put('gloss', inset(split(wall, v => Math.max(v[2] + 0.42, Math.abs(v[0]) - 0.6, 1.64 - v[1])).inn, -0.0012)); }
  const dlo = shape([[-0.955, 1.15, 0.01], [-0.653, 1.176], [-0.303, 1.2], [0.056, 1.221], [0.331, 1.243], [0.755, 1.261], [1.295, 1.263, 0.01], [1.295, 1.29], [1.266, 1.342], [1.21, 1.418], [1.126, 1.5], [1.012, 1.589, 0.08], [0.9, 1.645, 0.08], [0.79, 1.663], [0.619, 1.67], [0.334, 1.669], [0.058, 1.656], [-0.092, 1.643], [-0.234, 1.629], [-0.37, 1.6], [-0.522, 1.526], [-0.676, 1.413], [-0.787, 1.328], [-0.882, 1.245]], 0.03);
  const qg = shape([[1.185, 1.628, 0.012], [1.345, 1.522], [1.563, 1.395], [1.7, 1.315, 0.08], [1.81, 1.285, 0.05], [2.105, 1.27, 0.008], [1.9, 1.445], [1.715, 1.6, 0.008]]);
  glasshouse(C, { wall, lid, dlo, more: fine ? [qg] : [], belt: 1.23, trim: 'gloss', wide: 0.013, tint: true, posts: [[0.156, 0.092, 0.125], [0.855, 0.012, 0.03]], lining: '#2b2b2c',
    ws: v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.42, a - mix(0.724, 0.604, (v[1] - 1.215) / 0.41), v[1] - 1.66 + 0.08 * a * a, 1.17 - v[1]); }, rw: v => { const a = Math.abs(v[0]); return Math.max(1.8 - v[2], a - mix(0.655, 0.6, (v[1] - 1.27) / 0.3), v[1] - 1.62, 1.278 - v[1] - 0.02 * (1 - a * a)); } });
  if (fine) { const on = (k, f, lift) => C.put(k, inset(split(wall, f).inn, -lift)), f = side(dlo, 0.3); on('tint', v => Math.max(f(v), 0.24 - v[2] + (v[1] - 1.23) * 0.125), 0.0006); on('gloss', v => Math.max(f(v), v[2] + 0.66 - (v[1] - 1.17) * 0.12), 0.0012);
    on('gloss', v => Math.max(mix(2.125, 1.725, (v[1] - 1.262) / 0.34) - v[2], 1.27 - v[1], v[1] - 1.6, 0.5 - v[0], v[2] - 2.6), 0.0015); }
  C.put('paint', sheet(range(fine ? 15 : 4, 0, 0.6).map(x => { const k = (x / 0.6) ** 2.4, d = 0.085 * (x / 0.63) ** 3.2; return [[x, roof(1.72) - d + 0.004, 1.72], [x, roof(1.88) - d + 0.004, 1.88], [x, 1.69 - d, 2.055 - 0.09 * k], [x, 1.682 - d, 2.066 - 0.09 * k]]; }), 30, true));
  C.put('gloss', sheet(range(fine ? 15 : 4, 0, 0.6).map(x => { const k = (x / 0.6) ** 2.4, d = 0.085 * (x / 0.63) ** 3.2; return [[x, 1.6825 - d, 2.066 - 0.09 * k], [x, 1.645 - d, 2.055 - 0.085 * k], [x, 1.632 - d, 2.02 - 0.08 * k], [x, 1.625 - d, 1.9 - 0.06 * k]]; }), 30, true));
  if (fine) C.put('tail', sheet([-0.15, 0.15].map(x => [[x, 1.655, 2.0605], [x, 1.669, 2.0645]]), 30), undefined, true);
  C.put('dark', sweep(range(fine ? 18 : 4).map(t => { const z = mix(-0.47, 1.66, t); return [0.598 + 0.012 * Math.sin(t * 3.14), curve([[-0.48, 1.61], [-0.329, 1.685], [-0.2, 1.732], [-0.085, 1.755], [0.067, 1.769], [0.348, 1.784], [0.637, 1.78], [0.928, 1.774], [1.292, 1.764], [1.483, 1.744], [1.67, 1.685]])(z), z]; }), fine ? rect(0.028, 0.022, 0.006) : rect(0.03, 0.024)));
  if (fine) for (const P of [[[-0.38, 1.645], [-0.27, 1.69], [-0.14, 1.722]], [[0.62, 1.752], [0.72, 1.751]], [[1.3, 1.735], [1.45, 1.72], [1.6, 1.685]]]) C.put('dark', sweep(P.map(([z, y]) => [0.602, y, z]), rect(0.02, 0.04)));

  // --- Small parts ---
  doorMirror(C, 0.884, 1.185, -0.745, { w: 0.104, h: 0.08, paint: 'gloss', cap: 'satin' });
  if (fine) {
    C.target(...whole); for (const [z, y] of [[-0.092, 1.053], [1.026, 1.103]]) { const P = range(9).map(t => { const q = z + mix(-0.112, 0.112, t), h = C.hit('side', q, y); return [h[0][0] + 0.03 * (1 - (2 * t - 1) ** 6) - 0.002, y + 0.01 * (t - 0.5), q]; }); C.put('paint', sweep(P, rect(0.018, 0.032, 0.007))); C.put('chrome', sweep(P.slice(1, -1).map(([x, y, z]) => [x + 0.0085, y - 0.002, z]), rect(0.003, 0.007))); C.put('seam', sweep(P.map(([, y, z]) => [C.hit('side', z, y)[0][0] + 0.001, y - 0.004, z]), rect(0.002, 0.046, 0.0009))); }
    C.stick('chrome', star(0.046), 'rear', 0, 1.196, 0.008, { one: true });
    C.put('dark', sweep([[0.04, 1.33, 2.235], [0.09, 1.335, 2.245], [0.25, 1.335, 2.235], [0.4, 1.33, 2.21]], rect(0.014, 0.022, 0.004)), undefined, true); C.stick('satin', new THREE.TorusGeometry(0.0115, 0.002, 6, 18), 'side', -2.03, 0.52, 0.001);
  }
  interior(C, { floor: 0.45, belt: 1.13, dash: -0.64, seats: 0.14, back: 0.98, w: 0.82, front: -0.96, rear: 2.05, colour: '#2a2826', top: 1.5 });
  under(C, 0.24, 0.78);
  return C.result([[0, 0.592, -2.466], [0, 1.006, 2.378]]);
}

/** AMG wheel: five pairs of slim arms with polished edges that open near the hub and run on side by side. */
export const wheels = (s, level, back) => wheel({ r, rim: 0.291, w: 0.285, kind: 'gloss', lip: 'chrome', plain: true, disc: 0.2, cap: 0.032, at: back ? -0.1 : 0.1, spokes({ add, spoke, R, h, level }) {
  if (level > 1) add('chrome', star(0.026, false), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(h * 0.67 + 0.003, 0, 0));
  for (let i = 0; i < 5; i++) { const a = i * 1.25664;
    for (const k of [1, -1]) {
      if (level < 2) { spoke('chrome', [[0.05, a + k * 0.15, 0.016, h * 0.7, 0], [R, a + k * 0.2, 0.013, h * 0.88, 0]]); continue; }
      const P = [[0.042, 0.28, 0.6], [0.075, 0.33, 0.66], [0.12, 0.31, 0.72], [R * 0.7, 0.24, 0.8], [R - 0.005, 0.185, 0.9]];
      spoke('gloss', P.map(([q, t, x]) => [q, a + k * t, 0.0085, h * x, 0.045])); spoke('chrome', P.map(([q, t, x]) => [q, a + k * (t + 0.0035 / q), 0.0042, h * x + 0.0012, 0.004]));
    }
    if (level > 1) spoke('gloss', [[0.03, a, 0.014, h * 0.55, 0.03], [0.075, a, 0.012, h * 0.58, 0.03]]);
  } } }, level);
