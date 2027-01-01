// BMW M5 (G90) saloon with carbon parts. Sizes were measured on press photographs (front, rear, side and two three-quarter views).
import * as THREE from 'three';
import { Car, band, block, bump, curve, front, fromGeometry, inset, interior, letters, mirror, mix, move, over, plate, range, rect, ring, shape, sheet, side, smooth, split, step, sweep, wheel } from '../bodies.js';
import { arch, bmw, doorMirror, glasshouse, sideText, under } from './common.js';

export const spec = { name: 'BMW M5', top: 85, power: 13, L: 5.1, W: 1.97, r: 0.368, ax: [-1.614, 1.392], track: [0.832, 0.824], cabin: { zf0: -1.0, top: 1.5 } };
const [F, B] = spec.ax, r = spec.r;
/** Coloured stripes and letters of the M5 badge. */
function badge(C, view, u, v, h) { const put = (k, g, x, c) => C.stick(k, g, view, u + (view === 'front' ? -x : x), v, 0.003, { one: true, color: c }); put('chrome', letters('M5', h, 0.95, 0.25, 0.22), h * 0.8); [['#3d9bd6', -1.55], ['#16336b', -1.2], ['#d8232a', -0.85]].forEach(([c, x]) => put('trim', fromGeometry(new THREE.BoxGeometry(h * 0.33, h * 1.12, 0.004), new THREE.Matrix4().makeShear(0, 0, 0.32, 0, 0, 0)), h * x, c)); }

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine; if (fine) { C.tol = 0.0015; C.least = 0.014; }
  const low = curve([[-2.5, 0.19], [-2.1, 0.205], [-1.9, 0.17], [-1.2, 0.158], [1, 0.175], [1.8, 0.21], [2.15, 0.25], [2.5, 0.255]]);
  const edge = curve([[-2.45, 0.765], [-2.3, 0.79], [-2.1, 0.83], [-1.9, 0.868], [-1.6, 0.912], [-1.3, 0.95], [-1.1, 0.967], [-0.7, 0.977], [-0.09, 1.012], [0.52, 1.037], [1, 1.055], [1.335, 1.076], [1.55, 1.085], [1.8, 1.07], [2.1, 1.02], [2.35, 0.992], [2.5, 0.985]]);
  const mid = curve([[-2.5, 0.765], [-2.44, 0.785], [-2.375, 0.822], [-2.3, 0.85], [-2.146, 0.896], [-1.99, 0.93], [-1.67, 0.975], [-1.35, 1.007], [-1.04, 1.039], [-0.9, 1.05], [0, 1.05], [1.5, 1.12], [1.9, 1.14], [2, 1.128], [2.17, 1.097], [2.33, 1.066], [2.45, 1.058]]);
  const plan = curve([[-2.5, 0.96], [-2.2, 0.975], [-2, 0.984], [-1.62, 0.985], [-1.15, 0.965], [-0.9, 0.948], [0, 0.937], [0.8, 0.947], [1.1, 0.968], [1.4, 0.987], [1.8, 0.966], [2.05, 0.95], [2.3, 0.955], [2.55, 0.955]]);
  const door = curve([[0.6, 1], [0.78, 1], [0.9, 0.98], [0.98, 0.94], [1.03, 0.895], [1.09, 0.86]]), wing = curve([[0.5, 1], [0.62, 1], [0.72, 0.958], [0.86, 0.882], [1, 0.79], [1.09, 0.765]]);
  const crease = z => 0.437 + 0.072 * z, Rf = 0.41, Rr = 0.404;
  const nose = curve([[0.16, 2.528], [0.3, 2.53], [0.43, 2.524], [0.5, 2.515], [0.59, 2.512], [0.67, 2.497], [0.74, 2.47], [0.79, 2.43], [0.83, 2.38]]), tail = curve([[0.2, 2.44], [0.3, 2.49], [0.48, 2.548], [0.53, 2.55], [0.6, 2.52], [0.68, 2.5], [0.72, 2.482], [0.85, 2.462], [0.9, 2.465], [0.96, 2.46], [1.06, 2.445]]);
  const form = {
    rows: fine ? [0, 0.05, 0.1, 0.13, 0.16, 0.19, 0.23, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82, 0.87, 0.91, 0.945, 0.975, 1] : level ? [0, 0.16, 0.35, 0.55, 0.75, 0.9, 1] : [0, 0.45, 0.8, 1], low, edge, nf: 16, nr: 16,
    width: (z, y) => {
      const t = z > 0 ? step(0.95, 2, z) : step(-0.95, -1.9, z); let w = plan(z) * mix(door(y), wing(y), t); const c = step(F + 0.36, F + 0.6, z) * (1 - step(B - 0.75, B - 0.36, z));
      // Doors tuck in under the crease, the skirt comes out again.
      if (c) w -= c * (0.045 * step(crease(z) + 0.01, 0.325, y) - 0.06 * step(0.325, 0.27, y) + 0.022 * step(0.25, 0.16, y)); if (z > 1.6) w -= 0.03 * step(0.42, 0.25, y);
      for (const [q, R] of [[F, Rf], [B, Rr]]) { const d = Math.hypot(z - q, y - r); w += 0.008 * bump(d, R, 0.05) * step(0.1, 0.4, y); } return w;
    },
    nose: (x, y) => { const a = Math.abs(x); return -(nose(y) - (0.16 * a * a + 0.24 * a ** 6) * (1 + 0.4 * step(0.55, 0.76, y)) - 0.026 * bump(a, 0.77, 0.09) * bump(y, 0.33, 0.1)); },
    tail: (x, y) => { const a = Math.abs(x); return tail(y) - (0.1 * a * a + 0.35 * a ** 7) * (1 - 0.6 * step(0.74, 0.86, y)) - 0.016 * bump(y, 0.79, 0.07) * (1 - step(0.25, 0.42, a)) - 0.035 * bump(a, 0.74, 0.1) * bump(y, 0.6, 0.13); },
    top: (x, z, u) => { const a = Math.abs(x); let y = mix(mid(z), edge(z), u ** 2.6); if (z < -0.7) { const q = mix(0.07, 0.17, step(-2.4, -1, z)); y -= 0.008 * (1 - step(q - 0.012, q + 0.012, a)) * step(-2.44, -2.2, z); y += 0.008 * bump(a, 0.52, 0.1) * step(-2.45, -2, z); } return y; },
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.3, 1.395], [-0.26, 1.408], [-0.086, 1.454], [0.074, 1.481], [0.234, 1.494], [0.395, 1.5], [0.555, 1.5], [0.716, 1.497], [0.877, 1.489], [1.037, 1.474], [1.199, 1.444], [1.264, 1.428], [1.3, 1.418]]);
  const cab = {
    nf: 5.2, nr: 5.2, drop: 0.045, dp: 3, base: (x, z) => Math.max(edge(z), mix(mid(z), edge(z), (Math.min(1, Math.abs(x) / 0.84)) ** 2.6)) - 0.014,
    zf: (t, x) => mix(-1, -0.26, t) + x * x * mix(0.17, 0.01, t), zr: t => mix(2.05, 1.264, t), lean: t => t ** 1.18,
    w0: curve([[-0.85, 0.822], [-0.4, 0.838], [0.4, 0.84], [1.2, 0.822], [1.6, 0.775], [2, 0.69]]), w1: curve([[-0.26, 0.632], [0.4, 0.625], [1.26, 0.572]]), roof,
  };
  let { wall, roof: lid, foot } = C.cabin(cab);
  C.target(shell, top);
  for (const [c, R] of [[F, Rf], [B, Rr]]) { const p = C.cut(shell, side(ring(c, r, R), 0.5)); shell = p.out; arch(C, p, c, R); if (fine) C.put('paint', band(p.edge, [[-0.001, -0.025], [-0.001, 0], [0.004, 0.0035], [0.014, 0.003], [0.02, 0]])); }

  // --- Front ---
  const fr = (sh, d, kind, walls = kind, z1 = -2.1) => { const p = C.cut(shell, front(sh, z1)); shell = p.out; C.recess(p, level ? d : 0.004, kind, walls); return p; };
  // One black field holds both kidneys; the lit line runs round each of them.
  const kid = shape([[-0.3, 0.789], [0.04, 0.789, 0.02], [0.077, 0.815, 0.03], [0.204, 0.823, 0.02], [0.336, 0.823, 0.05], [0.43, 0.812, 0.04], [0.505, 0.746, 0.03], [0.503, 0.685, 0.03], [0.463, 0.622, 0.05], [0.408, 0.573, 0.03], [0.347, 0.526, 0.04], [0.08, 0.514, 0.03], [0.046, 0.533, 0.01], [0.014, 0.572, 0.01], [-0.3, 0.572]]);
  const lit = shape([[0.03, 0.757, 0.01], [0.08, 0.789, 0.03], [0.19, 0.798, 0.02], [0.412, 0.796, 0.05], [0.477, 0.757, 0.03], [0.475, 0.678, 0.04], [0.347, 0.549, 0.05], [0.176, 0.537, 0.02], [0.08, 0.533, 0.03], [0.034, 0.565, 0.02], [0.022, 0.61, 0.02], [0.022, 0.73, 0.02]]);
  { const p = C.cut(shell, front(kid, -2.1)); shell = p.out; { const t = C.cut(top, front(kid, -2.1)); top = t.out; p.inn.push(...t.inn); p.edge.push(...t.edge); } const q = C.cut(p.inn, v => lit.d(v[0], v[1])); C.put('gloss', inset(q.out, -0.004)); C.put('gloss', band(p.edge, [[0, 0.004], [0.004, 0]])); C.recess(q, level ? 0.075 : 0.004, 'gloss');
    if (level) C.put('head', band(q.edge, [[-0.003, -0.004], [-0.001, 0.008], [0.004, 0.0085], [0.007, 0.004]]));
    if (fine) { const line = (y, k, h, d, lift) => { const l = lit.span(1, y); C.put(k, sweep(C.trace('front', Math.max(l[0], 0.15), y, l.at(-1) - 0.01, y, 10, lift), rect(d, h))); };
      C.target(p.inn, shell, top); line(0.707, 'gloss', 0.02, 0.05, -0.035); line(0.69, 'satin', 0.003, 0.004, -0.008); line(0.655, 'satin', 0.003, 0.004, -0.012); line(0.672, 'dark', 0.03, 0.02, -0.03); C.put('gloss', sweep(C.trace('front', 0.155, 0.56, 0.155, 0.7, 4, -0.045), rect(0.05, 0.02), [1, 0, 0]));
      for (const y of [0.62, 0.595, 0.57]) line(y, 'dark', 0.006, 0.03, -0.05); badge(C, 'front', -0.29, 0.673, 0.024); C.stick('dark', new THREE.CylinderGeometry(0.011, 0.011, 0.012, 14).rotateX(Math.PI / 2), 'front', -0.044, 0.723, -0.02, { one: true }); } }
  // Lamps: each has two upright light bars that lean outwards at the top.
  const lamp = shape([[0.53, 0.773, 0.006], [0.665, 0.811, 0.05], [0.852, 0.868, 0.015], [0.94, 0.85, 0.01], [0.94, 0.79, 0.01], [0.888, 0.716, 0.012], [0.735, 0.707, 0.01], [0.712, 0.693, 0.01], [0.583, 0.697, 0.012], [0.541, 0.756, 0.01]]), lf = v => Math.max(lamp.d(v[0], v[1]), v[2] + 1.895 + (v[1] - 0.866) * 0.9);
  { const p = C.cut(shell, lf); shell = p.out; const q = C.cut(top, v => lf(v)); top = q.out;
    if (fine) { const skin = [...p.inn, ...q.inn], at = (d, pts, kd, rr = 0.004) => { const k = shape(pts, rr); C.put(kd, split(inset(kd === 'head' ? p.inn : skin, d), v => Math.max(k.d(v[0], v[1]), lf(v), kd === 'head' ? v[2] + 2.03 : -1)).inn); };
      C.put('lens', skin); C.put('gloss', inset(skin, 0.035)); const eg = [...p.edge, ...q.edge]; C.put('gloss', band(p.edge, [[0, -0.035], [0, 0]])); C.put('seam', band(p.edge, [[-0.003, 0.0006], [0.004, 0.0006]]));
      at(0.012, [[0.66, 0.797], [0.677, 0.801], [0.7, 0.768], [0.691, 0.707], [0.675, 0.703], [0.677, 0.762]], 'head'); at(0.012, [[0.802, 0.829], [0.82, 0.834], [0.843, 0.795], [0.837, 0.724], [0.814, 0.721], [0.817, 0.782]], 'head');
      at(0.012, [[0.585, 0.7], [0.66, 0.697], [0.66, 0.701], [0.583, 0.704]], 'head', 0.001); at(0.012, [[0.74, 0.711], [0.8, 0.714], [0.8, 0.718], [0.742, 0.715]], 'head', 0.001);
      for (const x of [0.625, 0.765]) { at(0.03, [[x - 0.042, 0.715], [x + 0.03, 0.718], [x + 0.032, 0.775], [x - 0.04, 0.765]], 'satin', 0.012); at(0.028, [[x - 0.032, 0.722], [x + 0.022, 0.726], [x + 0.022, 0.768], [x - 0.03, 0.758]], 'dark', 0.01); at(0.024, ring(x - 0.005, 0.745, 0.015).pts, 'mirror', 0); }
      at(0.02, [[0.855, 0.79], [0.94, 0.79], [0.94, 0.9], [0.84, 0.86]], 'dark'); } else { C.put('head', p.inn); C.put('dark', q.inn); } }
  // Bumper: black frame round the deep lower intake, triangular corner slots and a body-coloured blade under each.
  const frame = shape([[-0.5, 0.494], [0.486, 0.494, 0.03], [0.673, 0.285, 0.008], [0.617, 0.198, 0.01], [-0.5, 0.194]]), hole = shape([[-0.5, 0.455], [0.448, 0.453, 0.03], [0.612, 0.275, 0.01], [0.58, 0.22, 0.01], [-0.5, 0.204]]);
  { const p = C.cut(shell, front(frame)); shell = p.out; const q = C.cut(p.inn, v => hole.d(v[0], v[1])); C.put('gloss', inset(q.out, -0.003)); C.put('gloss', band(p.edge, [[-0.001, 0.003], [0.003, 0.004], [0.006, 0]])); C.recess(q, level ? 0.11 : 0.004, 'dark', 'gloss'); if (fine) { C.put('satin', band(q.edge, [[-0.001, 0.0032], [0.002, 0.0036], [0.004, 0.0032]]));
      C.target(p.inn, shell, top); for (const x of [0.014]) C.put('gloss', sweep(C.trace('front', x, 0.208, x, 0.33, 4, -0.006), rect(0.01, 0.05), [1, 0, 0])); for (let i = 0; i < 5; i++) { const y = 0.235 + i * 0.028, l = hole.span(1, y); C.put('dark', sweep(C.trace('front', 0.03, y, l.at(-1), y, 10, -0.07), rect(0.05, 0.005))); }
      C.put('satin', sweep([[0.35, 0.318], [0.395, 0.317], [0.44, 0.247], [0.428, 0.238], [0.345, 0.232]].flatMap(([x, y], i, a) => (i ? [0.5, 1] : [1]).map(t => C.hit('front', mix(a[Math.max(0, i - 1)][0], x, t), mix(a[Math.max(0, i - 1)][1], y, t)))).filter(Boolean).map(([q]) => [q[0], q[1], q[2] + 0.02]), rect(0.004, 0.004), [0, 0, 1])); C.put('gloss', block(0.1, 0.12, 0.02, 0.01), move(0.4, 0.275, -2.44, 0, -0.12)); C.stick('satin', new THREE.TorusGeometry(0.011, 0.003, 6, 18), 'front', 0.325, 0.435, -0.01); } }
  const slot = shape([[0.888, 0.455, 0.008], [0.935, 0.268, 0.006], [0.818, 0.29, 0.008]]);
  { const p = C.cut(shell, v => Math.max(slot.d(v[0], v[1]), v[2] + 1.98)); shell = p.out; C.recess(p, level ? 0.06 : 0.003, level ? 'gloss' : 'dark', 'gloss'); }
  if (level) { C.target(shell); const at = ([v, a, b], o) => { const h = C.hit(v, a, b) || C.hit(v, a, 0.235); return h[0].map((q, i) => q + h[1][i] * o); }, n = fine ? 1 : 3; // blade under the slot, running round the corner
    const P = [['front', 0.68, 0.222, 0.206], ['front', 0.71, 0.234, 0.208], ['front', 0.75, 0.252, 0.21], ['front', 0.79, 0.27, 0.212], ['front', 0.825, 0.279, 0.213], ['front', 0.86, 0.268, 0.214], ['front', 0.895, 0.257, 0.215], ['side', -2.17, 0.25, 0.216], ['side', -2.11, 0.244, 0.216], ['side', -2.05, 0.236, 0.216]].filter((p, i) => i % n === 0 && C.hit(p[0], p[1], p[2]) && C.hit(p[0], p[1], p[3]));
    C.put('paint', sheet(P.map(([v, a, t, b], i) => { const k = 0.032 * Math.sin(Math.min(1, (i * n + 0.3) / 5) * 1.57) * (i * n > 7 ? 0.6 : 1); return [at([v, a, b], -0.01), at([v, a, b], k), at([v, a, mix(b, t, 0.62)], k * 1.05), at([v, a, t], -0.004)]; }), 22, true)); }
  const A = z => C.ao(p => p[2] > z), a1 = A(F - Rf - 0.004), a2 = A(F + Rf + 0.05), a3 = A(B - Rr - 0.05);
  // Carbon splitter, skirts and the black lower edges.
  C.skirt('carbon', 0, a1, 0.166, [[-0.08, -0.02], [0.004, -0.022], [0.02, -0.016], [0.022, -0.006], [0.004, 0.012], [-0.06, 0.03]], { n: 40 }); if (level) C.skirt('carbon', a2, a3, 0.165, [[-0.06, -0.016], [0.012, -0.018], [0.03, -0.01], [0.03, -0.003], [0.002, 0.008], [-0.06, 0.01]], { n: 20 });

  // --- Tail ---
  const rr = (sh, z = 1.9) => v => Math.max(sh.d(v[0], v[1]), z - v[2]);
  const tl = shape([[0.268, 0.897, 0.006], [0.32, 0.936, 0.02], [0.394, 0.955, 0.03], [0.63, 0.964, 0.02], [0.78, 0.99, 0.02], [1, 0.99, 0], [1, 0.858, 0], [0.6, 0.855, 0.02], [0.32, 0.862, 0.02], [0.276, 0.884, 0.006]]), tf = v => Math.max(tl.d(v[0], v[1]), 2.006 + (v[1] - 0.858) * 0.85 - v[2]);
  const lid2 = shape([[-0.6, 0.65], [0.352, 0.652, 0.02], [0.459, 0.662, 0.05], [0.513, 0.706, 0.03], [0.572, 0.794, 0.03], [0.602, 0.855, 0.02], [0.63, 0.96, 0.01], [0.645, 1.1, 0.01], [-0.6, 1.2]]);
  { const p = C.cut(shell, tf); shell = p.out; if (fine) { const bar = (d, k, pts, rr = 0.004) => { const q = shape(pts, rr); C.put(k, split(inset(p.inn, d), v => Math.max(q.d(v[0], v[1]), tf(v))).inn); };
      C.put('lensr', p.inn); C.put('gloss', inset(p.inn, 0.03)); C.put('gloss', band(p.edge, [[0, -0.03], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0006], [0.005, 0.0006]])); C.gap(split(p.inn, v => lid2.d(v[0], v[1])).edge, 0.007);
      bar(0.01, 'tail', [[0.335, 0.919], [0.5, 0.926], [0.6, 0.928], [0.6, 0.94], [0.5, 0.938], [0.345, 0.931]]); bar(0.01, 'tail', [[0.614, 0.927], [0.84, 0.934], [0.9, 0.938], [0.9, 0.958], [0.76, 0.955], [0.614, 0.941]]); bar(0.01, 'tail', [[0.3, 0.872], [0.59, 0.87], [0.59, 0.883], [0.31, 0.883]]); bar(0.01, 'tail', [[0.604, 0.87], [0.9, 0.868], [0.9, 0.892], [0.76, 0.894], [0.604, 0.884]]);
      bar(0.008, 'satin', [[0.33, 0.901], [0.6, 0.905], [0.9, 0.912], [0.9, 0.92], [0.6, 0.913], [0.33, 0.907]]); } else C.put('tail', p.inn); }
  // Dark slot between the lamps and the black bumper inserts with their openings.
  if (level) { const p = C.cut(shell, rr(shape([[-0.5, 0.884], [0.262, 0.884, 0.004], [0.27, 0.898, 0.004], [-0.5, 0.899]]), 2.2)); shell = p.out; C.recess(p, 0.02, 'dark'); }
  const ins = shape([[0.112, 0.15], [0.112, 0.311, 0.002], [0.196, 0.515, 0.02], [0.215, 0.536, 0.02], [0.647, 0.537, 0.03], [0.795, 0.388, 0.01], [0.83, 0.38, 0.01], [1.2, 0.38, 0], [1.2, 0.15, 0]]), inf = v => Math.max(ins.d(v[0], v[1]), 1.77 - v[2], v[1] - mix(0.205, 0.382, (v[2] - 1.8) / 0.54), 0.1 - v[0]), pipes = shape([[0.412, 0.272, 0.01], [0.412, 0.46, 0.012], [0.618, 0.46, 0.02], [0.667, 0.409, 0.01], [0.667, 0.272, 0.01]]);
  { const p = C.cut(shell, inf); shell = p.out; const q = C.cut(p.inn, rr(pipes, 2.2)); C.put('gloss', inset(q.out, -0.004)); C.put('gloss', band(p.edge, [[0, 0.004], [0.003, 0.005], [0.006, 0]])); C.recess(q, level ? 0.16 : 0.004, 'dark', 'gloss');
    if (fine) { C.put('satin', band(p.edge.filter(([a]) => a[2] > 2.3), [[-0.005, 0.0045], [-0.002, 0.0065], [0.001, 0.0045]])); C.target(p.inn, shell, top); C.stick('satin', new THREE.TorusGeometry(0.011, 0.003, 6, 18), 'rear', 0.34, 0.49, 0.004);
      const fin = shape([[0.24, 0.474], [0.39, 0.468], [0.402, 0.45], [0.394, 0.25], [0.3, 0.25]], 0.006), g = split(q.out, v => fin.d(v[0], v[1])); C.put('gloss', inset(g.inn, -0.012)); C.put('gloss', band(g.edge, [[-0.002, 0.012], [0, 0.004]])); } }
  for (const [x, z] of [[0.487, 2.486], [0.596, 2.461]].map(([a, b]) => [a, b - 0.012])) { const t = q => new THREE.LatheGeometry(q.map(([u, v]) => new THREE.Vector2(u, v)), fine ? 32 : 7).rotateX(Math.PI / 2); C.put('satin', t(fine ? [[0.041, -0.03], [0.0415, -0.004], [0.044, 0], [0.048, -0.002], [0.0495, -0.01], [0.0495, -0.022]] : [[0.042, 0], [0.05, 0], [0.05, -0.05]]), move(x, 0.333, z - 0.006)); if (fine) C.put('dark', t([[0.0485, -0.02], [0.0485, -0.16]]), move(x, 0.333, z - 0.006)); if (fine) C.put('dark', t([[0.041, -0.1], [0.041, -0.03]].reverse()), move(x, 0.333, z - 0.006)); if (level) C.put('dark', t([[0.001, -0.07], [0.042, -0.06]]), move(x, 0.333, z)); }
  { const f = v => Math.max(shape.box(v[1] - 0.563, v[2] - 2.273 + (v[1] - 0.563) * 0.4, 0.114, 0.019), 0.6 - v[0]), p = C.cut(shell, f); shell = p.out; if (fine) { C.put('paint', band(p.edge, [[0, -0.018], [0, 0]])); C.put('tail', inset(p.inn, 0.018)); } else C.put('tail', p.inn); }
  // Carbon lip on the boot.
  { const pts = range(fine ? 22 : 4).map(t => { const x = 0.632 * t, z = 2.442 - 0.33 * x * x; return [x, mix(mid(z), edge(z), (x / 0.86) ** 2.6), z, 1 - t ** 5]; });
    C.put('carbon', sheet(pts.map(([x, y, z, k]) => [[x, y - 0.004, z - 0.13], [x, y + 0.006 * k, z - 0.12], [x, y + 0.012 * k, z - 0.06], [x, y + 0.026 * k, z], [x, y + 0.024 * k, z + 0.008], [x, y + 0.004 * k, z + 0.002], [x, y - 0.016, z - 0.014]]), 32, true)); }

  // --- Panels ---
  const whole = [shell, top];
  if (fine) {
    const cut = (skin, f, w) => { const p = C.cut(skin, f); C.gap(p.edge, w); C.put('paint', p.inn); return p.out; };
    const doorF = shape([[-0.926, 0.312, 0.01], [0.191, 0.312, 0.01], [0.181, 0.433], [0.181, 0.6, 0.06], [0.19, 0.85, 0.06], [0.213, 0.961, 0.04], [0.26, 1.3], [-0.75, 1.3], [-0.86, 1, 0.05], [-0.93, 0.9, 0.08], [-0.937, 0.64]]), doorR = shape([[0.191, 0.312, 0.01], [0.813, 0.322, 0.01], [0.951, 0.532, 0.1], [1.13, 0.809, 0.1], [1.328, 1.1], [1.4, 1.3], [0.26, 1.3], [0.213, 0.961, 0.04], [0.19, 0.85, 0.06], [0.181, 0.6, 0.06], [0.181, 0.433]]);
    shell = cut(shell, side(doorF, 0.6)); shell = cut(shell, side(doorR, 0.6));
    shell = cut(shell, v => Math.max(v[1] - 0.714 - 0.178 * (v[2] + 2.064) * -1, v[2] - F + 0.1)); shell = cut(shell, rr(lid2, 2.1));
    { const seam = curve([[1.6, 0.68], [1.7, 0.69], [1.8, 0.713], [1.9, 0.78], [2, 0.858], [2.1, 0.9]]); shell = cut(shell, v => Math.max(v[1] - seam(v[2]), B + 0.1 - v[2])); }
    // Charging flap, on the left only.
    { const p = C.cut(shell, side(shape([[-1.24, 0.81, 0.04], [-1.0, 0.835, 0.04], [-0.987, 0.664, 0.05], [-1.12, 0.655, 0.05], [-1.235, 0.7, 0.05]]), 0.6)); C.put('seam', mirror(band(p.edge, [[-0.002, 0.0006], [0.002, 0.0006]])), undefined, true); }
    top = cut(top, over(shape([[-0.5, -2.39, 0], [0.3, -2.37, 0.05], [0.53, -2.37, 0.02], [0.8, -2.0, 0.1], [0.845, -1.6, 0.3], [0.838, -1.15, 0.1], [0.78, -0.9, 0.1], [-0.5, -1.02]]))); top = cut(top, over(shape([[-0.5, 1.9], [0.645, 1.9, 0.03], [0.645, 2.36, 0.01], [0.62, 2.7], [-0.5, 2.7]])));
  }
  C.put('paint', shell); { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); C.put('paint', level ? p.out : top); }

  // --- Glasshouse ---
  const dlo = shape([[-0.855, 0.98, 0.01], [-0.702, 0.987], [-0.09, 1.024], [0.52, 1.049], [0.98, 1.066], [1.335, 1.091], [1.503, 1.103, 0.03], [1.56, 1.16, 0.02], [1.449, 1.233, 0.05], [1.294, 1.29], [1.139, 1.345], [0.984, 1.383], [0.829, 1.408], [0.52, 1.421], [0.21, 1.417], [-0.095, 1.392], [-0.247, 1.36, 0.06], [-0.4, 1.297, 0.06], [-0.551, 1.21], [-0.703, 1.092]], 0.03);
  const ws = v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.18, a - mix(0.79, 0.618, (v[1] - 1.06) / 0.335), v[1] - 1.404 + 0.02 * a * a, 1.0 - v[1]); }, rw = v => { const a = Math.abs(v[0]); return Math.max(1.2 - v[2], a - mix(0.655, 0.562, (v[1] - 1.13) / 0.26), v[1] - 1.418 + 0.08 * a * a, 1.1 - v[1]); };
  glasshouse(C, { wall, lid, ws, rw, dlo, belt: 1.05, roof: 'carbon', posts: [[0.265, 0.075, 0.2], [0.975, 0.012, 0.19], [1.5, 0.13, 0.1]] });
  if (fine) { C.put('gloss', sweep([[0, 1.476, 1.01], [0, 1.492, 1.06], [0, 1.498, 1.13], [0, 1.462, 1.2]], [[-0.034, -0.03], [0.034, -0.03], [0.02, 0.012], [-0.02, 0.012]], [0, 1, 0], { scale: t => 0.55 + 0.45 * Math.sin(Math.min(1, t * 1.4) * 1.57) }), undefined, true); C.target(...whole, wall); sideText(C, 'satin', letters('M5', 0.026, 0.9, 0.25, 0.2), 1.47, 1.155, 0.004); }

  // --- Small parts ---
  doorMirror(C, 0.874, 1.027, -0.6, { w: 0.108, h: 0.058, paint: 'carbon' });
  if (fine) {
    C.target(...whole); for (const [z, y] of [[-0.021, 0.906], [0.964, 0.934]]) { const g = shape([[-0.122, 0.008], [-0.1, 0.034], [0.1, 0.034], [0.122, 0.008], [0.09, -0.032], [-0.095, -0.032]], 0.02), skin = range(4, -0.034, 0.034).map(v => range(9, -0.122, 0.122).map(u => C.hit('side', z + u, y + v)?.flat()).filter(Boolean)); if (skin.some(l => l.length < 9)) continue; const patch = split(smooth(sheet(skin.map(l => l.map(q => q.slice(0, 3))), 40, true), 40), v => g.d(v[2] - z, v[1] - y)); C.put('seam', inset(patch.inn, -0.0012)); C.put('dark', inset(split(patch.inn, v => v[1] - y + 0.004).inn, -0.002)); C.put('paint', sweep(range(7, -0.108, 0.108).map(u => { const h = C.hit('side', z + u, y + 0.012); return [h[0][0] + 0.006 * (1 - (u / 0.11) ** 4), y + 0.012, z + u]; }), rect(0.014, 0.034, 0.005))); }
    bmw(C, 'rear', 0.981, 0.041); badge(C, 'rear', 0.5, 1.0, 0.03); { const h = C.hit('top', 0.001, -2.34); if (h) for (const [k, g, c, l] of [['trim', new THREE.CylinderGeometry(0.041, 0.041, 0.006, 32).rotateX(Math.PI / 2), '#0b0b0c', 0.002], ['chrome', new THREE.TorusGeometry(0.041, 0.0022, 6, 36), undefined, 0.005], ...[0, 1, 2, 3].map(i => ['trim', new THREE.CircleGeometry(0.025, 10, i * Math.PI / 2, Math.PI / 2), i % 2 ? '#1f6fc4' : '#f2f2f2', 0.0062])]) C.stick(k, g, 'top', 0.001, -2.345, l, { one: true, color: c }); }
  }
  interior(C, { floor: 0.28, belt: 0.98, dash: -0.52, seats: 0.28, back: 1.02, w: 0.78, front: -0.85, rear: 1.8, colour: '#3a1714', top: 1.24 });
  under(C, 0.18, 0.78);
  return C.result([[0, 0.435, -2.552], [0, 0.786, 2.47]]);
}
/** Forged wheels: five wide V pairs with polished edges and thin spokes between them. */
export const wheels = (s, level, back) => wheel({ r: back ? 0.37 : 0.368, rim: back ? 0.281 : 0.27, w: back ? 0.295 : 0.285, caliper: '#a87a1c', at: back ? -0.1 : 0.1, kind: 'gloss', lip: 'chrome', plain: true, disc: 0.212, spokes({ spoke, R, h, level }) {
  for (let i = 0; i < 5; i++) { const a = i * 1.25664 + 0.1;
    for (const k of [1, -1]) {
      if (level < 2) { spoke('gloss', [[0.05, a + k * 0.1, 0.02, h * 0.7, 0], [R, a + k * 0.32, 0.018, h * 0.88, 0]]); continue; }
      spoke('gloss', [[0.04, a + k * 0.42, 0.016, h * 0.6, 0.05], [0.1, a + k * 0.2, 0.017, h * 0.68, 0.05], [R * 0.7, a + k * 0.27, 0.013, h * 0.78, 0.045], [R - 0.006, a + k * 0.335, 0.016, h * 0.89, 0.05]]);
      spoke('chrome', [[0.094, a + k * 0.03, 0.007, h * 0.69, 0.006], [R * 0.7, a + k * 0.2, 0.0062, h * 0.795, 0.006], [R - 0.006, a + k * 0.27, 0.0075, h * 0.9, 0.006]]);
      spoke('gloss', [[0.05, a + 0.6283 + k * 0.02, 0.008, h * 0.56, 0.03], [R * 0.55, a + 0.6283 + k * 0.05, 0.006, h * 0.66, 0.03], [R - 0.008, a + 0.6283 + k * 0.13, 0.006, h * 0.84, 0.03]]); }
  } } }, level);
