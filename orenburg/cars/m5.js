// BMW M5 (G90) saloon with a carbon body kit.
import * as THREE from 'three';
import { Car, band, block, bump, curve, disc, front, fromGeometry, inset, interior, letters, mix, move, over, plate, range, rear, rect, ring, shape, sheet, side, smooth, split, step, sweep, wheel } from '../bodies.js';
import { arch, bmw, doorMirror, glasshouse, under } from './common.js';

export const spec = { name: 'BMW M5', top: 85, power: 13, L: 5.12, W: 1.99, r: 0.37, ax: [-1.614, 1.392], track: [0.832, 0.825], cabin: { zf0: -1.0, top: 1.51 } };
const [F, B] = spec.ax, r = spec.r;

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine;
  const low = curve([[-2.5, 0.2], [-2, 0.17], [-1.2, 0.17], [1, 0.17], [1.9, 0.2], [2.5, 0.27]]), edge = curve([[-2.5, 0.72], [-2.3, 0.775], [-2, 0.835], [-1.6, 0.895], [-1.1, 0.945], [-0.6, 0.972], [0.2, 0.99], [1, 1.025], [1.5, 1.055], [2, 1.075], [2.5, 1.075]]);
  const mid = curve([[-2.545, 0.775], [-2.5, 0.812], [-2.42, 0.838], [-2.3, 0.86], [-2, 0.908], [-1.6, 0.958], [-1.1, 1.005], [-0.85, 1.025], [0, 1.03], [1.6, 1.1], [1.9, 1.115], [2.3, 1.125], [2.56, 1.13]]);
  const plan = curve([[-2.5, 0.925], [-2.2, 0.96], [-1.62, 0.985], [-1.1, 0.965], [-0.5, 0.95], [0.5, 0.955], [1, 0.975], [1.4, 0.992], [1.8, 0.975], [2.2, 0.955], [2.5, 0.925]]);
  const sec = curve([[0, 0.945], [0.06, 0.972], [0.16, 0.975], [0.34, 0.964], [0.5, 0.97], [0.66, 0.987], [0.765, 1], [0.785, 0.995], [0.88, 0.981], [0.94, 0.965], [0.98, 0.95], [1, 0.932]]);
  const Ro = r + 0.052;
  const form = {
    rows: fine ? [0, 0.04, 0.09, 0.15, 0.22, 0.29, 0.36, 0.43, 0.5, 0.56, 0.62, 0.68, 0.73, 0.765, 0.785, 0.83, 0.88, 0.915, 0.94, 0.96, 0.98, 1] : level ? [0, 0.15, 0.4, 0.6, 0.78, 0.9, 1] : [0, 0.4, 0.78, 1], low, edge, nf: 10, nr: 9,
    width: (z, y, h) => { let w = plan(z) * sec(h); for (const c of s.ax) { const d = Math.hypot(z - c, y - r); w += 0.02 * bump(d, Ro, 0.07) * step(r - 0.25, r + 0.1, y); } return w; },
    nose: (x, y) => -(curve([[0.18, 2.5], [0.3, 2.535], [0.5, 2.555], [0.64, 2.545], [0.74, 2.53], [0.82, 2.49]])(y) - 0.05 * (x / 0.9) ** 2 - 0.14 * Math.abs(x / 0.9) ** 3.8),
    tail: (x, y) => curve([[0.2, 2.44], [0.3, 2.52], [0.5, 2.56], [0.7, 2.56], [0.815, 2.54], [0.845, 2.505], [0.96, 2.485], [1.04, 2.5], [1.08, 2.525], [1.12, 2.53]])(y) - 0.04 * (x / 0.9) ** 2 - 0.11 * Math.abs(x / 0.9) ** 4.4,
    top: (x, z, u) => { let y = mix(mid(z), edge(z), u ** 2.4); if (z < -0.7) y += 0.007 * bump(u, 0.55, 0.12) * step(-2.5, -2, z); return y; },
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.15, 1.42], [0, 1.45], [0.2, 1.48], [0.45, 1.503], [0.7, 1.51], [1, 1.5], [1.25, 1.474], [1.45, 1.437], [1.6, 1.4]]);
  const cab = {
    nf: 4.6, nr: 4.6, drop: 0.07, dp: 3.4, base: (x, z) => Math.max(edge(z), mix(mid(z), edge(z), (Math.min(1, Math.abs(x) / 0.88)) ** 2.4)) - 0.012,
    zf: (t, x) => mix(-0.9, 0.06, t ** 1.1) - 0.12 * (1 - x * x) * (1 - t * 0.35), zr: (t, x) => mix(1.98, 1.42, t ** 1.08) + 0.07 * (1 - x * x), lean: t => t ** 1.22,
    w0: curve([[-0.9, 0.825], [-0.4, 0.88], [0.4, 0.888], [1.2, 0.886], [1.9, 0.82]]), w1: curve([[0, 0.625], [0.5, 0.645], [1.2, 0.61]]), roof,
  };
  let { wall, roof: lid, foot } = C.cabin(cab);
  C.target(shell, top);

  // Wheel openings with a thin carbon lip.
  for (const c of s.ax) { const p = C.cut(shell, side(ring(c, r, Ro), 0.5)); shell = p.out; arch(C, p, c, Ro); if (level) C.put('carbon', band(p.edge, [[-0.002, -0.03], [-0.002, 0.012], [0.008, 0.016], [0.03, 0.012], [0.036, 0]])); }

  // --- Front ---
  const fr = (sh, d, kind = 'gloss', opts = {}) => { const p = C.cut(shell, front(sh)); shell = p.out; const floor = C.recess(p, level ? d : 0.004, kind, opts.walls || kind); return { ...p, floor }; };
  // Kidneys: two tall angular openings with lit frames.
  const kid = shape([[0.035, 0.5, 0.035], [0.3, 0.49, 0.05], [0.43, 0.565, 0.04], [0.45, 0.7, 0.03], [0.4, 0.765, 0.03], [0.05, 0.777, 0.035], [0.022, 0.72, 0.03]]);
  { const p = fr(kid, 0.05, 'gloss'); C.put('gloss', band(p.edge, [[-0.006, -0.03], [-0.004, 0.02], [0.012, 0.024], [0.026, 0.012], [0.03, 0]]));
    if (fine) { C.put('head', band(p.edge, [[-0.01, -0.004], [-0.006, 0.014], [-0.002, 0.015]])); for (const x of [0.075, 0.13, 0.185, 0.24, 0.295, 0.35]) { const l = kid.span(0, x); if (l.length > 1) C.put('dark', sweep(C.trace('front', x, l[0], x, l[1], 7, -0.012), rect(0.012, 0.05), [1, 0, 0])); } } }
  // Lamps: slim, rising outwards, with two slanting light bars each.
  const lamp = shape([[0.465, 0.668, 0.012], [0.62, 0.64, 0.03], [0.8, 0.645, 0.03], [0.94, 0.69, 0.03], [0.945, 0.742, 0.02], [0.8, 0.758, 0.03], [0.6, 0.742, 0.03], [0.47, 0.715, 0.012]]);
  { const p = C.cut(shell, v => Math.max(lamp.d(v[0], v[1]), v[2] + 2.02)); shell = p.out;
    if (fine) { C.put('lens', p.inn); const fl = inset(p.inn, 0.03); C.put('gloss', fl); C.put('gloss', band(p.edge, [[0, -0.03], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0006], [0.005, 0.0006]]));
      for (const [x, w] of [[0.57, 0.02], [0.74, 0.02]]) { const bar = shape([[x - 0.045, 0.65], [x - 0.045 + w, 0.65], [x + 0.035 + w, 0.745], [x + 0.035, 0.745]], 0.004); const q = split(inset(p.inn, 0.016), v => bar.d(v[0], v[1]) ); C.put('head', q.inn); const foot2 = shape([[x + 0.035, 0.727], [x + 0.13, 0.727], [x + 0.135, 0.745], [x + 0.035, 0.745]], 0.003); C.put('head', split(inset(p.inn, 0.016), v => foot2.d(v[0], v[1])).inn); }
      for (const x of [0.66, 0.84]) { const q = split(inset(p.inn, 0.026), v => ring(x, 0.693, 0.021, 0.8).d(v[0], v[1])); C.put('chrome', q.inn); }
      C.put('chrome', split(inset(p.inn, 0.027), v => Math.max(lamp.d(v[0], v[1]) + 0.004, v[1] - 0.668)).inn);
    } else C.put('head', p.inn); }
  // Bumper: wide lower intake, tall corner intakes, body-coloured blades, carbon splitter.
  const mouth = shape([[-0.5, 0.205], [0.5, 0.205, 0.02], [0.625, 0.26, 0.025], [0.595, 0.4, 0.03], [0.47, 0.445, 0.03], [-0.5, 0.445]]);
  { const p = fr(mouth, 0.09, 'dark', { walls: 'gloss' }); if (fine) { for (let i = 0; i < 7; i++) { const y = 0.235 + i * 0.03, l = mouth.span(1, y); C.put('gloss', sweep(C.trace('front', 0, y, l.at(-1), y, 14, -0.04), rect(0.03, 0.006))); } for (let x = 0.04; x < 0.58; x += 0.055) { const l = mouth.span(0, x); if (l.length > 1) C.put('gloss', sweep(C.trace('front', x, l[0], x, l[1], 5, -0.045), rect(0.006, 0.03), [1, 0, 0])); } C.put('carbon', band(p.edge, [[-0.004, -0.02], [-0.002, 0.006], [0.012, 0.004], [0.014, 0]])); C.stick('gloss', new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).rotateX(Math.PI / 2), 'front', 0.0, 0.3, -0.03, { one: true }); } }
  const side1 = shape([[0.69, 0.27, 0.03], [0.86, 0.25, 0.03], [0.93, 0.33, 0.03], [0.925, 0.53, 0.03], [0.83, 0.585, 0.03], [0.665, 0.5, 0.05], [0.655, 0.37, 0.03]]);
  { const p = C.cut(shell, v => Math.max(side1.d(v[0], v[1]), v[2] + 1.95)); shell = p.out; C.recess(p, level ? 0.07 : 0.004, 'dark', 'gloss'); if (level) { C.put('carbon', band(p.edge, [[-0.004, -0.02], [-0.002, 0.006], [0.012, 0.004], [0.014, 0]])); for (const y of [0.35, 0.44]) { const l = side1.span(1, y); if (l.length > 1) C.put('carbon', sweep(C.trace('front', l[0], y, l[1], y, 9, 0.004).filter(q => q[2] < -2.08), rect(0.07, 0.01, 0.003))); } } }
  // Splitter, side blades, skirts.
  const A = z => C.ao(p => p[2] > z), blade = [[-0.06, -0.012], [0.085, -0.012], [0.09, 0], [0.02, 0.008], [-0.06, 0.008]];
  const a1 = A(F - Ro - 0.01), a2 = A(F + Ro + 0.02), a3 = A(B - Ro - 0.02), a4 = A(B + Ro + 0.01);
  C.skirt('carbon', 0, a1, 0.17, blade, { n: 46, scale: t => 0.75 + 0.25 * bump(t, 0.62, 0.16) }); C.skirt('carbon', a2, a3, 0.165, [[-0.08, -0.012], [0.062, -0.012], [0.068, 0.002], [0.03, 0.012], [0.006, 0.05], [-0.04, 0.05]], { n: 24 });
  if (level) for (const [a, h] of [[a1 * 0.8, 0.12], [a1 * 0.84, 0.3]]) C.skirt('carbon', a, a1 * 0.93, 0.33 + h * 0.3, [[-0.02, -0.008], [0.06, 0.012], [0.06, 0.02], [-0.02, 0.008]], { n: 12 });
  // Lower sill in black.
  { const p = C.cut(shell, v => Math.max(v[1] - 0.235 - 0.03 * step(0.4, 0.9, v[2]), v[2] - B + Ro, F + Ro - v[2])); shell = p.out; C.put('gloss', p.inn); }
  // Air outlet behind the front wheel.
  { const g = shape([[-1.12, 0.5, 0.01], [-0.93, 0.66, 0.02], [-0.84, 0.71, 0.02], [-0.98, 0.71, 0.01], [-1.13, 0.64, 0.01]]), p = C.cut(shell, side(g)); shell = p.out; C.recess(p, level ? 0.025 : 0.003, 'gloss'); if (fine) { C.put('gloss', band(p.edge, [[-0.002, 0], [0, 0.005], [0.008, 0.005], [0.011, 0]])); C.stick('chrome', letters('M5', 0.03), 'side', -1.01, 0.685, 0.004); } }

  // --- Tail ---
  const rr = (sh, z = 1.9) => v => Math.max(sh.d(v[0], v[1]), z - v[2]);
  const tl = shape([[0.3, 0.87, 0.012], [0.6, 0.856, 0.03], [0.86, 0.85, 0.03], [1.02, 0.862, 0.015], [1.02, 0.945, 0.015], [0.8, 0.975, 0.03], [0.5, 0.972, 0.02], [0.33, 0.93, 0.012]]);
  { const p = C.cut(shell, rr(tl, 2.17)); shell = p.out; if (fine) { C.put('lensr', p.inn); C.put('gloss', inset(p.inn, 0.03)); C.put('gloss', band(p.edge, [[0, -0.03], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0006], [0.005, 0.0006]]));
      const mid1 = inset(p.inn, 0.012), bar = pts => { const q = shape(pts, 0.006); C.put('tail', split(mid1, v => q.d(v[0], v[1])).inn); };
      bar([[0.33, 0.88], [0.62, 0.868], [0.86, 0.862], [1.03, 0.873], [1.03, 0.892], [0.86, 0.884], [0.63, 0.888], [0.33, 0.9]]); bar([[0.5, 0.93], [0.8, 0.934], [1.03, 0.906], [1.03, 0.926], [0.8, 0.956], [0.49, 0.952]]); } else C.put('tail', p.inn); }
  // Lower bumper insert, plate recess, diffuser and four pipes.
  const dif = shape([[-0.5, 0.2], [0.8, 0.2, 0.02], [0.9, 0.3, 0.02], [0.9, 0.5, 0.02], [0.8, 0.53, 0.03], [0.62, 0.42, 0.04], [0.42, 0.43, 0.04], [0.36, 0.5, 0.04], [-0.5, 0.5]]);
  { const p = C.cut(shell, rr(dif, 2.05)); shell = p.out; C.put('carbon', inset(p.inn, 0.02)); if (level) C.put('carbon', band(p.edge, [[0, -0.02], [0, 0.004], [0.008, 0.004], [0.011, 0]]));
    if (fine) for (const x of [0, 0.12, 0.24, 0.35]) C.put('carbon', plate([[0, 0], [0.16, 0.0], [0.15, 0.03], [0.06, 0.2], [0, 0.2]], 0.012, 0.002), move(x + 0.006, 0.235, 2.4, 0, -Math.PI / 2), x === 0); }
  C.skirt('carbon', A(B + Ro + 0.25), 0.5, 0.225, [[-0.08, -0.01], [0.035, -0.01], [0.045, 0.004], [-0.08, 0.014]], { n: 30 });
  for (const x of [0.49, 0.615]) { const t = (q, a, b) => new THREE.LatheGeometry(q.map(([u, v]) => new THREE.Vector2(u, v)), fine ? 32 : 8).rotateX(Math.PI / 2); C.put('chrome', t([[0.044, 0.1], [0.053, 0.108], [0.056, 0.1], [0.056, -0.1]]), move(x, 0.315, 2.47)); if (level) C.put('dark', t([[0.001, -0.02], [0.044, 0], [0.044, 0.1]]), move(x, 0.315, 2.47)); }
  for (const y of [0.66]) { const g = shape([[-0.5, 0.6, 0.02], [0.29, 0.6, 0.03], [0.32, 0.76, 0.03], [-0.5, 0.76, 0.02]]), p = C.cut(shell, rr(g, 2.2)); shell = p.out; C.put('paint', inset(p.inn, 0.02)); if (level) C.put('paint', band(p.edge, [[0, -0.02], [0, 0]], 20)); }
  { const g = shape([[0.76, 0.575, 0.004], [0.98, 0.585, 0.004], [0.98, 0.605, 0.004], [0.78, 0.598, 0.004]]), p = C.cut(shell, rr(g, 2.05)); shell = p.out; C.put('tail', p.inn); }
  // Boot spoiler along the deck edge.
  { const a = range(fine ? 26 : 6, 0, 0.86), pts = a.map(t => { const x = 0.8 * t, z = 2.485 - 0.03 * (x / 0.8) ** 2 - 0.12 * (x / 0.8) ** 5, y = mix(mid(z), edge(z), (x / 0.9) ** 2.4); return [x, y, z]; });
    C.put('carbon', sheet(pts.map(([x, y, z], i) => { const k = 1 - 0.5 * (i / (pts.length - 1)) ** 4; return [[x, y - 0.01, z - 0.15], [x, y + 0.006, z - 0.15], [x, y + 0.012, z - 0.08], [x, y + 0.024 * k, z - 0.02], [x, y + 0.042 * k, z + 0.03], [x, y + 0.034 * k, z + 0.037], [x, y + 0.012, z + 0.02], [x, y - 0.03, z + 0.012]]; }), 30, true)); }

  // --- Panels ---
  const doorF = shape([[-0.84, 0.25, 0.02], [0.3, 0.25, 0.01], [0.3, 1.3, 0.01], [-0.72, 1.3], [-0.8, 0.95, 0.05]]), doorR = shape([[0.3, 0.25, 0.01], [0.86, 0.25, 0.06], [0.95, 0.42, 0.1], [1.1, 0.72, 0.1], [1.3, 0.87, 0.06], [1.36, 1.3, 0], [0.3, 1.3, 0.01]]);
  for (const d of [doorF, doorR]) if (fine) { const p = C.cut(shell, side(d, 0.6)); C.gap(p.edge); C.put('paint', p.inn); shell = p.out; }
  if (fine) {
    const nose = C.cut(shell, v => Math.max(v[1] - 0.772 - 0.0 * v[0], v[2] + 2.02)); C.gap(nose.edge.filter(([a]) => a[0] > 0.02 && a[1] < 0.9)); C.put('paint', nose.inn); shell = nose.out;
    const tail = C.cut(shell, v => Math.max(v[1] - 0.845, 2.02 - v[2])); C.gap(tail.edge.filter(([a]) => a[2] > 2.03 || a[1] > 0.3)); C.put('paint', tail.inn); shell = tail.out;
    const fuel = C.cut(shell, side(shape([[1.56, 0.8], [1.74, 0.8], [1.74, 0.94], [1.56, 0.94]], 0.03), 0.6)); C.gap(fuel.edge, 0.003); C.put('paint', fuel.inn); shell = fuel.out;
    const bon = C.cut(top, over(shape([[-0.5, -2.44, 0], [0.5, -2.42, 0.1], [0.83, -2.2, 0.15], [0.865, -1.5, 0.3], [0.84, -0.75, 0.05], [-0.5, -0.9]]))); C.gap(bon.edge); C.put('paint', bon.inn); top = bon.out;
    const boot = C.cut(top, over(shape([[-0.5, 1.7], [0.73, 1.86, 0.06], [0.74, 2.6], [-0.5, 2.6]]))); C.gap(boot.edge); C.put('paint', boot.inn); top = boot.out;
  }
  C.put('paint', shell); { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 0.87 + 0.1 * (1 - (v[0] / 0.8) ** 2) * -1, foot.d(v[0], v[2]) - 0.05)); C.put('gloss', q.inn); C.put('paint', q.out); } else C.put('paint', level ? p.out : top); }

  // --- Glasshouse ---
  const line = (t, z0, z1, n = 14) => range(n, z0, z1).map(z => { const p = C.cz(z, t); return [z, p[1], 0.004]; });
  const dlo = shape([...line(0.055, -0.7, 1.5), [1.68, 1.19, 0.03], ...line(0.92, 1.5, -0.02)], 0.01);
  const ws = v => { const a = Math.abs(v[0]); return Math.max(v[2] - 0.05, a - mix(0.8, 0.595, (v[1] - 1) / 0.46), v[1] - 1.43 + 0.02 * a * a, 1.0 - v[1]); }, rw = v => { const a = Math.abs(v[0]); return Math.max(1.38 - v[2], a - mix(0.73, 0.57, (v[1] - 1.1) / 0.33), v[1] - 1.405 + 0.03 * a * a, 1.118 - v[1]); };
  glasshouse(C, { wall, lid, ws, rw, dlo, belt: 1.2, roof: 'carbon', posts: [[-0.5, 0.02], [0.3, 0.045], [1.14, 0.018, -0.5]] });
  if (fine) { C.put('carbon', fromGeometry(block(0.06, 0.05, 0.2, 0.02)), move(0, 1.47, 1.13, 0.2), true); }

  // Mirrors with the M double stalk.
  doorMirror(C, 0.93, 1.0, -0.52);
  if (fine) {
    for (const z of [0.12, 1.14]) { C.stick('paint', block(0.22, 0.034, 0.014, 0.006), 'side', z, 0.865, 0.004); C.stick('seam', block(0.235, 0.046, 0.004, 0.0015), 'side', z, 0.865, 0.001); }
    bmw(C, 'front', 0.79, 0.041); bmw(C, 'rear', 1.03, 0.041);
    C.stick('chrome', letters('M5', 0.05), 'rear', 0.56, 1.02, 0.002, { one: true }); C.stick('chrome', letters('M5', 0.034), 'front', 0.3, 0.7, 0.0, { one: true });
  }
  interior(C, { floor: 0.28, belt: 1.0, dash: -0.52, seats: 0.28, back: 1.02, w: 0.8, front: -0.9, rear: 1.8, colour: '#3a1714', top: 1.27 });
  under(C, 0.19, 0.78);
  return C.result([[0, 0.43, -2.585], [0, 0.68, 2.575]]);
}
/** Forged double-spoke wheels, wider at the back. */
export const wheels = (s, level, back) => wheel({ r: back ? 0.37 : 0.37, rim: 0.272, w: back ? 0.305 : 0.29, caliper: '#a87a1c', at: back ? -0.1 : 0.1, kind: 'gloss', lip: 'gloss', disc: 0.215, spokes({ spoke, R, h, level }) {
  const n = level ? 5 : 5; for (let i = 0; i < n; i++) for (const k of level ? [1, -1] : [0]) { const a = i * 6.2832 / n; spoke('gloss', [[0.045, a + k * 0.3, 0.022, h * 0.6, 0.05], [0.11, a + k * 0.2, 0.017, h * 0.66, 0.05], [R * 0.7, a + k * 0.2, 0.015, h * 0.76, 0.045], [R - 0.008, a + k * 0.25, 0.019, h * 0.88, 0.05]]); if (level > 1) { spoke('chrome', [[0.1, a + k * 0.2, 0.004, h * 0.662, 0.003], [R * 0.7, a + k * 0.2, 0.0045, h * 0.765, 0.003], [R - 0.012, a + k * 0.25, 0.005, h * 0.886, 0.003]]); spoke('gloss', [[R * 0.66, a + k * 0.2, 0.011, h * 0.735, 0.04], [R - 0.01, a + k * 0.43, 0.012, h * 0.86, 0.04]]); } } } }, level);
