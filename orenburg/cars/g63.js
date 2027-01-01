// Mercedes-AMG G 63 (W465, 2025/26) with a carbon kit. The Brabus shares this body: `br` switches to its own parts.
import * as THREE from 'three';
import { Car, band, block, curve, disc, front, fromGeometry, inset, interior, letters, mix, move, over, plate, range, rear, rect, ring, shape, sheet, side, smooth, split, star, step, sweep, wheel } from '../bodies.js';
import { glasshouse, paintOn, panels } from './common.js';

export const spec = { name: 'G63 2026', top: 67, power: 11, L: 4.873, W: 2.06, r: 0.41, ax: [-1.545, 1.345], track: [0.868, 0.868], cabin: { zf0: -0.95, top: 1.95 } };
const [F, B] = spec.ax, r = spec.r, X = 0.888, N0 = -2.15, T0 = 2.03;

/** Bonnet height along its length, 0 front … 1 screen. */
const HOOD = t => mix(1.19, 1.265, t);

/** The letter B with slab serifs, drawn in bars, facing +z. */
export function letterB(h) {
  const w = h * 0.62, t = h * 0.15, l = [], bar = (x0, y0, x1, y1, k = t) => { const d = Math.hypot(x1 - x0, y1 - y0); l.push(...fromGeometry(new THREE.BoxGeometry(d + k * 0.5, k, h * 0.07), move((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)))); };
  bar(-w * 0.28, -h * 0.5, -w * 0.28, h * 0.5, t * 1.35); for (const y of [0.5, 0.03, -0.5]) bar(-w * (y === 0.03 ? 0.28 : 0.56), h * y, w * 0.3, h * y, t * 0.7);
  for (const [a, b, x] of [[0.5, 0.03, 0.44], [0.03, -0.5, 0.52]]) { bar(w * 0.3, h * a, w * x, h * (a - 0.1)); bar(w * x, h * (a - 0.1), w * x, h * (b + 0.1), t * 1.2); bar(w * x, h * (b + 0.1), w * 0.3, h * b); }
  return l;
}

export function build(s, level, br = false) {
  const C = new Car(s, level), fine = C.fine, lath = (p, n) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), fine ? n : Math.max(8, n >> 2)).rotateX(Math.PI / 2), seg = (a, b) => fine ? a : b;
  // Tub: flat flanks, flat face, level wing tops. Walls of the cabin start above it.
  const form = { angle: 24, topw: 1, nf: 22, nr: 22, rows: fine ? [0, 0.03, 0.12, 0.25, 0.4, 0.55, 0.68, 0.72, 0.8, 0.88, 0.94, 0.97, 0.985, 1] : level ? [0, 0.3, 0.75, 1] : [0, 1],
    low: () => 0.5, edge: z => mix(1.112, 1.185, step(-2.1, -0.85, z)), width: (z, y, h) => X + 0.006 * step(0.66, 0.73, h) - 0.03 * Math.max(0, (h - 0.95) / 0.05) ** 2 - 0.012 * (1 - h) - 0.02 * step(-1.7, -2.13, z), nose: (x, y) => N0 + 0.02 * (x / X) ** 2, tail: () => T0, top: (x, z) => mix(1.112, 1.185, step(-2.1, -0.85, z)) };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.56, 1.985], [-0.3, 2.008], [0.3, 2.02], [1.4, 2.018], [1.95, 1.998]]);
  const cab = { angle: 24, nf: 20, nr: 24, drop: 0.066, dp: 5, base: () => 1.17, roof, w0: () => X - 0.004, w1: () => 0.812,
    lean: t => 0.94 * Math.max(0, (t - 0.18) / 0.82) + 0.06 * step(0.9, 1, t), zf: (t, x) => mix(-0.885, -0.465, Math.max(0, (t - 0.06) / 0.94)) - 0.035 * (1 - x * x), zr: t => mix(T0, 1.9, Math.max(0, (t - 0.12) / 0.88)) };
  const { wall, roof: lid } = C.cabin(cab);

  // Front bumper as its own block, drawn along a plan line.
  const plan = br ? [[0, -2.4], [0.3, -2.396], [0.47, -2.384], [0.56, -2.355], [0.68, -2.3], [0.85, -2.207], [0.935, -2.15], [0.995, -2.06], [1.04, -1.95], [1.06, -1.84]] : [[0, -2.415], [0.3, -2.412], [0.55, -2.395], [0.74, -2.355], [0.86, -2.29], [0.93, -2.2], [0.955, -2.08], [0.955, -1.99]], line = new THREE.CatmullRomCurve3(plan.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const pts = range(seg(44, 9)).map(t => line.getPoint(t)), lift = curve([[0.36, 0.05], [0.42, 0.012], [0.5, 0], [0.64, 0.002], [0.71, 0.022], [0.745, 0.07]]), ys = fine ? [0.36, 0.39, 0.42, 0.46, 0.5, 0.54, 0.58, 0.62, 0.66, 0.69, 0.715, 0.735, 0.75] : level ? [0.36, 0.45, 0.68, 0.75] : [0.36, 0.75];
  // The Brabus bumper rises in the middle into a brow over the plate.
  const brow = x => br ? 0.683 + 0.07 * (1 - step(0.44, 0.56, x)) : 0.75, yy = (y, x) => br ? y < 0.6 ? y : mix(0.6, brow(x), (y - 0.6) / 0.15) : y;
  let bump1 = sheet(ys.map(y => pts.map(p => { const k = lift(y); return [p.x * (1 - k * 0.5), yy(y, p.x), p.z + k * (1 - p.x * 0.5)]; })), br ? 24 : 34);
  C.put('paint', sheet([pts.map(p => { const k = lift(0.75); return [p.x * (1 - k * 0.5), brow(p.x), p.z + k * (1 - p.x * 0.5)]; }), pts.map(p => [p.x * 0.96, brow(p.x) + 0.02, Math.max(p.z, N0) + 0.01])], 30));
  C.target(shell, top, bump1);

  // Wheel openings: the squarish G arch, wide carbon flares standing proud.
  // Brabus arches as measured: lip corners [z, y] at x = 1.06 and the matching corners where the flare leaves the body.
  const LIP = { [F]: [[-1.898, 0.728], [-1.892, 0.735], [-1.714, 0.93], [-1.206, 0.934], [-0.919, 0.387]], [B]: [[0.764, 0.415], [0.833, 0.496], [1.216, 0.936], [1.66, 0.925], [1.85, 0.66], [1.86, 0.62]] }, FOOT = { [F]: [[-2.025, 0.73], [-2.02, 0.738], [-1.775, 0.99], [-1.235, 0.998], [-0.86, 0.387]], [B]: [[0.62, 0.42], [0.7, 0.56], [1.15, 0.99], [1.74, 1.0], [1.95, 0.68], [1.96, 0.62]] };
  const arc = (c, k = 0) => br ? (c === F ? [[-2.24, 0.3], [-2.17, 0.43], ...LIP[F].slice(1, 4), [-0.9, 0.3]] : [[0.72, 0.3], ...LIP[B].slice(1, 5), [1.93, 0.4], [1.95, 0.3]]).map(([z, y], i, l) => i < 1 || i > l.length - 2 ? [z, y] : [z, y, 0.05]) : [[c - 0.56 - k, 0.33], [c - 0.515 - k, 0.66, 0.16], [c - 0.33 - k * 0.5, 0.925 + k, 0.18], [c + 0.33 + k * 0.5, 0.925 + k, 0.18], [c + 0.515 + k, 0.66, 0.16], [c + 0.56 + k, 0.33]];
  for (const c of s.ax) {
    const sh = shape(arc(c), 0); const p = C.cut(shell, side(sh, 0.45)); shell = p.out; if (c === F) bump1 = C.cut(bump1, side(sh, 0.45)).out;
    if (!level) continue; let P = sh.pts.map(([z, y]) => [X, y, z, 1, 0, 0]); const i0 = P.findIndex(q => q[1] < 0.34); P = [...P.slice(i0), ...P.slice(0, i0)]; if (P[1][1] < 0.34) P.push(P.shift()); P = P.filter((q, i) => i === 0 || Math.hypot(q[1] - P[i - 1][1], q[2] - P[i - 1][2]) > (fine ? 0.004 : 0.1));
    if (P[0][2] > c) P.reverse(); const E = P.slice(1).map((q, i) => [q, P[i]]);
    if (br) {
      const round = (l, q) => { const o = [l[0]]; for (let i = 1; i < l.length - 1; i++) { const [p, c0, n] = [l[i - 1], l[i], l[i + 1]], u = Math.min(0.45, q / Math.hypot(p[0] - c0[0], p[1] - c0[1])), v = Math.min(0.45, q / Math.hypot(n[0] - c0[0], n[1] - c0[1])), a = [0, 1].map(k => mix(c0[k], p[k], u)), e = [0, 1].map(k => mix(c0[k], n[k], v)); for (const t of fine ? [0, 0.25, 0.5, 0.75, 1] : [0, 1]) o.push([0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c0[k] + t * t * e[k])); } return [...o, l.at(-1)]; };
      const lip = round(LIP[c], 0.07), foot = round(FOOT[c], 0.05), mid = (i, t) => [0, 1].map(k => mix(lip[i][k], foot[i][k], t)), at = (x, t) => lip.map((_, i) => { const [z, y] = mid(i, t); return [x, y, z]; });
      C.put('matt', sheet([at(0.8, -0.02), at(1.045, -0.02), at(1.06, 0), at(1.066, 0.06), at(1.06, 0.16), at(0.9, 0.96), at(0.882, 1)].filter((_, i) => fine || i % 2 === 0), 14)); for (const i of [0, lip.length - 1]) { const q = [[0.85, 0], [1.06, 0], [1.06, 0.16], [0.88, 1]].map(([x, t]) => { const [z, y] = mid(i, t); return [x, y, z]; }); if (!fine) continue; C.put('matt', sheet([[q[0], q[1]], [q[3], q[2]]], 30)); C.put('matt', sheet([[q[0], q[1]], [q[3], q[2]]], 30, true)); }
    } else C.put('carbon', band(E, [[0.01, -0.03], [0, 0.0], [-0.004, 0.11], [0.004, 0.137], [0.02, 0.142], [0.05, 0.136], [0.085, 0.11], [0.1, 0.07], [0.104, 0]], 46)); if (fine && !br) for (const q of [6, 14, 22, 30]) if (P[q]) C.put('satin', new THREE.CylinderGeometry(0.008, 0.008, 0.006, 10).rotateZ(Math.PI / 2), move(X + 0.135, P[q][1] + 0.045 * Math.sign(P[q][1] - 0.8), P[q][2] + 0.04 * Math.sign(P[q][2] - c)));
    C.put('dark', sheet([1.0, 0.4].map(x => P.map(q => [x, q[1], q[2]])), 50)); C.put('dark', sheet([P.map(q => [0.42, q[1], q[2]]), P.map(q => [0.42, 0.3, q[2]])], 50));
  }

  // --- Face: lamps, grille, bonnet ---
  const face = (k, sh, d, walls = k) => { const p = C.cut(shell, front(sh)); shell = p.out; C.recess(p, level ? d : 0.003, k, walls); return p; };
  // Grille panel, standing 11 cm proud of the lamp panels; round badge, six bars each side.
  { const G0 = -2.258, col = [[0, G0 - 0.004], [0.3, G0 - 0.002], [0.47, G0 + 0.004], [0.492, G0 + 0.012], [0.502, G0 + 0.03], [0.504, N0 + 0.02]], rw = [[0.752, 0.03], [0.757, 0.008], [0.775, 0], [0.925, 0], [1.075, 0], [1.088, 0.008], [1.092, 0.03]];
    const pan = sheet((level ? rw : [rw[0], rw[6]]).map(([y, o]) => col.map(([x, z]) => [x, y, Math.min(N0 + 0.02, z + o)])), 30), sh = shape([[-0.6, 0.791], [0.45, 0.791, 0.03], [0.479, 0.83, 0.04], [0.479, 1.02, 0.04], [0.44, 1.059, 0.03], [-0.6, 1.059]]), p = C.cut(pan, front(sh)); C.put('paint', p.out); C.recess(p, level ? 0.06 : 0.003, 'dark', 'gloss');
    if (level) { C.put('gloss', band(p.edge, [[-0.004, -0.01], [-0.002, 0.006], [0.012, 0.008], [0.02, 0.001]])); if (!br) C.put('chrome', band(p.edge, [[-0.012, -0.02], [-0.01, 0.006], [-0.004, 0.012], [0, 0.006]])); }
    if (fine) for (const y of [0.835, 0.885, 0.97, 1.015]) C.put('gloss', new THREE.BoxGeometry(0.93, 0.01, 0.012), move(0, y, G0 + 0.03), true);
    for (let i = fine ? 0 : 1; i < (level ? 6 : 0); i += fine ? 1 : 2) for (const k of [1, -1]) { const x = k * (0.086 + 0.069 * i), l = sh.span(0, Math.abs(x)), red = br && k > 0 && (i === 3 || i === 4), bow = t => G0 - 0.012 + 0.012 * (2 * t - 1) ** 4; if (!fine && br) continue;
      C.put(red ? 'trim' : br ? 'gloss' : 'chrome', fine ? sweep(range(7).map(t => [x, mix(l[0] + 0.008, l.at(-1) - 0.008, t), bow(t)]), [[-0.007, -0.02], [0.007, -0.02], [0.0075, 0.004], [0.004, 0.009], [-0.004, 0.009], [-0.0075, 0.004]], [0, 0, -1], { angle: 20 }) : new THREE.BoxGeometry(0.03, 0.25, 0.03), fine ? undefined : move(x, 0.925, G0), true, red ? '#e0101c' : undefined); }
    if (br && level === 1) for (const x of [0.293, 0.362]) C.put('tail', new THREE.BoxGeometry(0.018, 0.25, 0.012), move(x, 0.925, G0 - 0.01), true);
    if (level) { const at = move(0, 0.92, G0, 0, Math.PI), R = 0.108; C.put('gloss', lath([[R, -0.02], [R, 0.016], [R - 0.008, 0.026], [R - 0.016, 0.022], [0.001, 0.022]], 48), at, true); if (br) { if (fine) C.put('satin', lath([[R - 0.006, 0.0255], [R - 0.009, 0.0285], [R - 0.013, 0.0235]], 48), at, true); C.put('chrome', letterB(0.096), move(0, 0.92, G0 - 0.026, 0, Math.PI), true); } else C.put('chrome', star(R, fine), move(0, 0.92, G0 - 0.03, 0, Math.PI), true); } }
  // Round lamps: proud black bezel, glowing ring, projector.
  { const x = 0.674, y = 0.94, cup = shape([[0.525, 0.815, 0.04], [0.795, 0.815, 0.04], [0.815, 0.94, 0.05], [0.8, 1.062, 0.04], [0.525, 1.062, 0.04]]), p = C.cut(shell, front(cup)); shell = p.out; C.recess(p, level ? 0.03 : 0.003, 'gloss');
    const z = N0 + 0.03, at = move(x, y, z, 0, Math.PI), put = (k, q, n = 44) => C.put(k, lath(q, n), at);
    put('gloss', [[0.121, 0], [0.12, 0.04], [0.116, 0.046], [0.113, 0.04], [0.111, 0]]);
    if (fine) { put('head', [[0.111, 0.03], [0.109, 0.042], [0.1, 0.045], [0.091, 0.042], [0.089, 0.03]]); put('chrome', [[0.089, 0.032], [0.082, 0.02], [0.06, 0.006], [0.001, 0.004]]); put('dark', [[0.05, 0.008], [0.048, 0.03], [0.001, 0.032]], 28); put('mirror', [[0.036, 0.031], [0.03, 0.044], [0.016, 0.052], [0.001, 0.055]], 24);
      for (const q of [0.046, -0.046]) { C.put('chrome', block(0.15, 0.018, 0.024, 0.006), move(x, y + q, z - 0.03)); C.put('head', block(0.13, 0.007, 0.024, 0.002), move(x, y + q, z - 0.034)); } put('lens', [[0.113, 0.042], [0.09, 0.056], [0.05, 0.066], [0.001, 0.069]]); } else put('head', [[0.112, 0.03], [0.001, 0.045]]); }
  // Bonnet: flat, with steep edges, two ribs and the kit's scoop.
  // It is narrow between the lamps, widens to the screen and drops over a hard shoulder; the front lip bows forward.
  { const Z = (x, t) => mix(-2.27 + 0.14 * (x / 0.46) ** 2, -0.87, t), sec = t => { const w = mix(0.456, 0.735, t ** 0.85), v = w + 0.045, y = HOOD(t), e = mix(1.119, 1.2, t); return [[0, y + 0.01], [w * 0.5, y + 0.008], [w * 0.95, y + 0.002], [w, y - 0.004], [v - 0.004, e + 0.012], [v, e], [v + 0.001, 1.09]]; };
    const g = (fine ? [0, 0.006, 0.02, ...range(11, 0.06, 1)] : [0, 1]).map(t => sec(t).map(([x, y], i) => [x, y, i > 3 ? mix(-2.188, -0.87, t) : Z(Math.min(x, 0.456), t)])), top0 = g[0];
    g.unshift(...[1.095, 1.119, 1.128].map(y => top0.map(([x, h, z], i) => [Math.min(x, 0.5) * (i > 3 ? 1 : 0.5 / 0.456), Math.min(y, h), i > 3 ? z : -2.272 + 0.084 * (x / 0.456) ** 2]))); C.put('paint', sheet(g, 24));
    if (fine) C.put('seam', new THREE.BoxGeometry(0.98, 0.01, 0.01), move(0, 1.092, -2.262), true);
    const sc = (x, y, z) => [x, y, z], tp = range(seg(13, 4)).map(t => { const z = mix(-1.72, -1.02, t), h = 0.052 * (1 - t ** 2.2), y = HOOD((z + 2.2) / 1.33) + 0.004; return [[0, y + h + 0.004, z], [0.2, y + h, z], [0.255, y + h * 0.86, z], [0.285, y + h * 0.4, z + 0.01], [0.3, y - 0.004, z + 0.02]]; });
    if (br) hood(C, level, fine); else C.put('carbon', sheet(tp, 40)); if (level && !br) { C.put('dark', new THREE.BoxGeometry(0.5, 0.046, 0.02), move(0, 1.243, -1.708), true); C.put('carbon', sweep([tp[0][4], tp[0][3], tp[0][2], tp[0][1], tp[0][0]], rect(0.012, 0.024), [0, 0, 1])); if (fine) for (const x of [0, 0.12]) C.put('carbon', new THREE.BoxGeometry(0.008, 0.045, 0.05), move(x, 1.245, -1.7)); } }
  // Indicator pods on the wings.
  C.put('dark', block(0.115, 0.022, 0.22, 0.008), move(0.805, 1.12, -1.97)); if (fine) { const q = (x, y, z0, z1) => [[0.805 - x, y, z0], [0.805 + x, y, z0], [0.805 + x, y, z1], [0.805 - x, y, z1]], pod = k => sheet([q(0.05 * k, 1.13, -2.065, -1.865), q(0.046 * k, 1.15, -2.05, -1.87), q(0.026 * k, 1.178, -1.985, -1.89), q(0.001, 1.179, -1.94, -1.93)], 30, true).concat(sheet([q(0.05 * k, 1.13, -2.065, -1.865), q(0.046 * k, 1.15, -2.05, -1.87), q(0.026 * k, 1.178, -1.985, -1.89), q(0.001, 1.179, -1.94, -1.93)].map(l => [l[3], l[0]]), 30, true)); C.put('lens', pod(1)); C.put('chrome', block(0.07, 0.014, 0.15, 0.005), move(0.805, 1.136, -1.965)); C.put('mirror', block(0.062, 0.042, 0.125, 0.014), move(0.805, 1.152, -1.96)); } else C.put(level ? 'chrome' : 'dark', block(0.1, 0.045, 0.19, 0.018), move(0.805, 1.147, -1.965));

  // --- Bumper openings, lip, light strips ---
  const bf = (sh, d, k, walls = k) => { const p = C.cut(bump1, v => sh.d(v[0], v[1])); bump1 = p.out; C.recess(p, level ? d : 0.003, k, walls); return p; };
  if (br) {
    const mesh = (sh, x0, x1, one) => { if (!fine) return; for (const k of [0.62, -0.62]) for (let c = x0 - 0.5; c < x1 + 0.5; c += 0.044) { const l = range(60, 0.4, 0.63).map(y => [c + (y - 0.52) / k, y]).filter(([x, y]) => x > (one ? -1 : 0.02) && sh.d(x, y) < 0.002); if (l.length < 3) continue; const a = l[0], b = l.at(-1); C.put('gloss', sweep(C.trace('front', a[0], a[1], b[0], b[1], 4, -0.022 - 0.003 * (k > 0)), rect(0.007, 0.006), [0, 0, 1], { caps: false }), undefined, false); } };
    const mid = shape([[-0.6, 0.425], [0.462, 0.436, 0.015], [0.49, 0.603, 0.015], [-0.6, 0.603]]), sd = shape([[0.56, 0.413, 0.05], [0.86, 0.428, 0.05], [0.925, 0.5, 0.04], [0.925, 0.612, 0.02], [0.56, 0.6, 0.04], [0.545, 0.56, 0.03]]);
    for (const sh of [mid, sd]) { const p = bf(sh, 0.06, 'dark', 'gloss'); if (level) C.put('gloss', band(p.edge, [[-0.004, -0.01], [-0.002, 0.01], [0.012, 0.012], [0.02, 0]])); }
    mesh(mid, 0, 0.47); mesh(sd, 0.5, 0.92);
    if (level) { C.put('head', sweep(C.trace('front', 0.676, 0.383, 0.85, 0.39, fine ? 9 : 3, 0.004), rect(0.014, 0.014, fine ? 0.003 : 0))); C.put('matt', plate([[-0.5, 0], [0.5, 0], [0.4, -0.12], [-0.4, -0.12]], 0.025), move(0, 0.385, -2.33, 0.35), true); for (const x of [0.16, 0.4]) C.put('matt', block(0.03, 0.05, 0.14, 0.008), move(x, 0.36, -2.34, 0.5)); }
  } else {
  { const sh = shape([[-0.6, 0.415], [0.36, 0.415, 0.03], [0.44, 0.47, 0.03], [0.44, 0.62, 0.03], [0.38, 0.665, 0.03], [-0.6, 0.665]]), p = bf(sh, 0.06, 'dark', 'gloss'); if (fine) { for (let y = 0.445; y < 0.66; y += 0.034) { const l = sh.span(1, y); C.put('gloss', sweep(range(fine ? 10 : 2, 0, l.at(-1)).map(x => [x, y, -2.38 + 0.03 * (x / 0.44) ** 2]), rect(0.03, 0.007))); } C.put('carbon', band(p.edge, [[-0.002, 0], [0, 0.008], [0.014, 0.008], [0.017, 0]])); } }
  { const sh = shape([[0.52, 0.43, 0.03], [0.84, 0.43, 0.03], [0.88, 0.5, 0.03], [0.88, 0.62, 0.03], [0.82, 0.665, 0.03], [0.55, 0.665, 0.03], [0.5, 0.58, 0.03]]), p = bf(sh, 0.07, 'dark', 'gloss'); if (level) C.put('carbon', band(p.edge, [[-0.002, 0], [0, 0.008], [0.014, 0.008], [0.017, 0]])); if (fine) for (const [y, k] of [[0.49, 'chrome'], [0.55, 'chrome'], [0.61, 'chrome']]) { const l = sh.span(1, y); C.put(k, sweep(C.trace('front', l[0], y, l[1], y, 9, -0.012), rect(0.06, 0.014, 0.004))); } }
  }
  C.put('paint', bump1);
  C.put(br ? 'gloss' : 'carbon', sheet(pts.filter(p => !br || p.x < 0.93).map(p => { const o = 1 + 0.02, q = [p.x * 1.0, p.z]; const n = Math.hypot(p.x * 0.35, 1); return [[q[0] * 0.9, 0.375, q[1] + 0.12], [q[0] * 1.0, 0.385, q[1] + 0.005], [q[0] * 1.02, 0.37, q[1] - 0.045], [q[0] * 1.02, 0.352, q[1] - 0.05], [q[0] * 0.9, 0.345, q[1] + 0.12]]; }), 30, true));
  if (level && !br) { C.put('carbon', block(0.035, 0.07, 0.1, 0.01), move(0.5, 0.385, -2.42)); C.put(fine ? 'head' : 'dark', block(0.2, 0.012, 0.02, 0.004), move(0.7, 0.7, -2.345, 0, -0.35)); C.put('satin', plate([[-0.5, 0.0], [0.5, 0], [0.44, -0.1], [-0.44, -0.1]], 0.02), move(0, 0.37, -2.3, 0.95), true); }

  // --- Flanks: strip, hinges, handles, boards, exhausts ---
  const doorsF = shape([[-0.72, 0.553, 0.02], [0.33, 0.553, 0.02], [0.33, 1.5, 0], [-0.72, 1.5, 0]]), doorsR = shape([[0.33, 0.553, 0.02], [0.7, 0.553, 0.02], [0.8, 0.72, 0.1], [0.99, 0.97, 0.12], [1.174, 1.03, 0.05], [1.174, 1.5, 0], [0.33, 1.5, 0]]);
  const dl = [side(doorsF, 0.6), side(doorsR, 0.6)]; shell = panels(C, shell, [...dl, v => Math.max(Math.abs(v[0]) - 0.76, 1 - v[2], 0.62 - v[1])], 'paint', 0.008); C.put('paint', shell); C.put('paint', top);
  if (level) {
    if (!fine) C.put('dark', new THREE.BoxGeometry(0.03, 0.05, 4.15), move(X + 0.008, 1.065, 0.06)); const strip = (z0, z1) => { C.put('gloss', block(0.03, 0.05, z1 - z0, 0.01), move(X + 0.008, 1.065, (z0 + z1) / 2)); C.put('satin', block(0.006, 0.006, z1 - z0 - 0.02, 0.002), move(X + 0.0225, 1.065, (z0 + z1) / 2)); };
    // The rubbing strip runs level with the handles over wing, doors and quarter; a crease below it and one at the belt.
    if (fine) { strip(-2.01, -0.95); strip(-0.7, -0.05); strip(0.37, 0.82); strip(1.21, 2.0); for (const [z0, z1] of [[-0.71, 0.322], [0.338, 0.9]]) C.put('paint', sweep([[X + 0.002, 0.838, z0], [X + 0.002, 0.838, z1]], [[-0.006, -0.012], [0.006, -0.002], [0.006, 0.002], [-0.006, 0.012]])); C.put('tail', block(0.012, 0.022, 0.07, 0.004), move(X + 0.012, 1.06, -0.82)); }
    for (const z of [-0.735, 0.315]) for (const y of [0.77, 1.172]) if (fine) { C.put('paint', new THREE.CylinderGeometry(0.014, 0.014, 0.085, 12), move(X + 0.012, y, z)); C.put('paint', block(0.012, 0.05, 0.05, 0.004), move(X + 0.004, y, z + 0.028)); C.put('paint', block(0.012, 0.05, 0.04, 0.004), move(X + 0.004, y, z - 0.024)); }
    for (const z of [0.08, 0.96]) { C.put('paint', sweep([[X, 1.065, z - 0.11], [X + 0.045, 1.065, z - 0.09], [X + 0.05, 1.065, z + 0.05], [X + 0.035, 1.065, z + 0.09], [X, 1.065, z + 0.095]], fine ? rect(0.02, 0.032, 0.005) : rect(0.02, 0.032))); if (fine) { C.put('chrome', new THREE.CylinderGeometry(0.017, 0.017, 0.02, 16).rotateZ(Math.PI / 2), move(X + 0.03, 1.065, z + 0.125)); C.put('seam', block(0.006, 0.05, 0.24, 0.002), move(X + 0.001, 1.065, z)); } }
    // Sill and carbon board with a ribbed tread, twin pipes in front of the rear wheel.
    C.put('gloss', block(0.06, 0.06, 1.6, 0.01), move(X - 0.03, 0.52, -0.09)); C.put(br ? 'matt' : 'carbon', block(0.2, 0.085, 1.58, 0.014), move(0.9, 0.452, -0.09)); if (fine) { for (const y of [0.425, 0.445, 0.465, 0.485]) C.put('gloss', block(0.012, 0.008, 1.56, 0.003), move(1.0, y, -0.09)); for (const x of [0.91, 0.935, 0.96, 0.985]) C.put(br ? 'gloss' : 'satin', block(0.012, 0.008, 1.5, 0.003), move(x, 0.496, -0.09)); }
    for (const z of fine ? [0.6, 0.71] : [0.65]) { const at = move(0.965, 0.335, z, 0, Math.PI / 2); C.put('chrome', lath([[0.038, -0.3], [0.042, 0.04], [0.039, 0.045], [0.036, 0.04]], 28), at); C.put('dark', lath([[0.036, 0.04], [0.034, -0.05], [0.001, -0.05]], 24), at); } if (fine) C.put('satin', new THREE.CylinderGeometry(0.042, 0.036, 0.42, 16).rotateX(Math.PI / 2), move(0.84, 0.35, 0.38, 0.06, 0.2));
    if (fine) C.put('seam', sweep([[1.37, 1.12], [1.64, 1.12], [1.655, 1.14], [1.655, 1.27], [1.64, 1.285], [1.375, 1.285], [1.36, 1.27], [1.36, 1.14], [1.37, 1.12]].map(([z, y]) => [X + 0.001 - 0.083 * Math.max(0, (y - 1.25) / 0.69), y, z]), rect(0.005, 0.004), [1, 0, 0]));
    if (br && fine) { C.put('matt', block(0.02, 0.07, 0.2, 0.008), move(1.0, 0.51, 0.77)); for (const z of [0.722, 0.81]) C.put('dark', lath([[0.024, 0], [0.022, 0.006], [0.018, 0.002], [0.001, 0.001]], 20), move(1.011, 0.51, z, 0, Math.PI / 2)); }
    C.put('dark', block(0.3, 0.1, 0.34, 0.03), move(0.78, 0.36, 0.57));
    if (fine && !br) { C.put('chrome', letters('V8', 0.042), move(X + 0.004, 0.985, -0.9, 0, Math.PI / 2)); for (let i = 0; i < 2; i++) C.put('gloss', block(0.012, 0.05, 0.015, 0.003), move(X + 0.004, 0.985, -1.0 + i * 0.03)); }
  }

  // --- Cabin ---
  C.target(shell, top, wall); const win = (z0, z1, k0 = 0, k1 = 0) => shape([[z0, 1.333, 0.05], [z1, 1.333, 0.05], [z1 + k1, 1.842, 0.05], [z0 + k0, 1.842, 0.05]]);
  const rw = v => Math.max(1.7 - v[2], shape.box(v[0], v[1] - 1.61, 0.53, 0.28));
  const walls = panels(C, wall, [v => dl[0]([v[0], Math.min(v[1], 1.3), v[2]]), v => dl[1]([v[0], Math.min(v[1], 1.3), v[2]])].slice(0, 0));
  glasshouse(C, { wall: walls, lid, belt: 1.56, trim: 'dark', wide: 0.016, tint: true, post: 'dark', lining: '#1d1d1e', posts: [], dlo: win(-0.63, 0.155, 0.2), more: [win(0.4, 1.005, -0.02, -0.02), win(1.27, 1.95, -0.07, -0.11)], rw,
    ws: v => Math.max(v[2] + 0.42, shape.box(v[0], v[1] - 1.637, 0.8 - (v[1] - 1.637) * 0.104, 0.247)) });
  if (fine) for (const z of [-0.72, 0.33, 1.174]) { C.put('seam', sweep(range(6, 0, 0.94).map(t => { const p = C.cz(z + (z < -0.5 ? 0.28 * Math.max(0, t - 0.2) : 0), t); return [p[0] + 0.0006, p[1], p[2]]; }), rect(0.008, 0.003))); } if (fine) C.put('seam', sweep([[0.823, 1.9, -0.42], [0.823, 1.9, 1.17]], rect(0.003, 0.007)));
  C.put(fine ? 'paint' : 'dark', sweep([[0.822, 1.93, -0.47], [0.826, 1.945, 0.5], [0.826, 1.945, 1.91]], rect(0.03, 0.026, 0.005))); if (fine) for (const x of [0.3, 0.55]) C.put('seam', new THREE.BoxGeometry(0.012, 0.004, 1.6), move(x, roof(0.8) - 0.066 * (x / 0.812) ** 5 + 0.0005, 0.72));
  // Carbon visor over the screen with lamps, small spoiler at the back.
  if (br) wing(C, level, fine, roof); else {
  C.put('carbon', sheet(range(seg(19, 3), 0, 0.77).map(x => { const k = (x / 0.77) ** 6, z = -0.62 + 0.05 * k; return [[x, roof(-0.2) + 0.004 - 0.05 * k, -0.18], [x, 2.03 - 0.05 * k, -0.4], [x, 2.03 - 0.05 * k, z + 0.03], [x, 2.01 - 0.05 * k, z], [x, 1.945 - 0.012 * k, z + 0.006], [x, 1.93, z + 0.06]]; }), 30));
  if (level) for (const x of fine ? [0.14, 0.32, 0.5] : [0.3]) { C.put('gloss', block(0.13, 0.042, 0.02, 0.008), move(x, 1.977, -0.618)); C.put('head', block(0.11, 0.024, 0.02, 0.006), move(x, 1.977, -0.625)); }
  }
  C.put('carbon', sheet(range(seg(15, 3), 0, 0.77).map(x => [[x, roof(1.7) - 0.055 * (x / 0.8) ** 5 + 0.003, 1.68], [x, 2.03 - 0.055 * (x / 0.8) ** 5, 1.98], [x, 2.01 - 0.055 * (x / 0.8) ** 5, 1.99], [x, 1.94 - 0.01 * (x / 0.8) ** 4, 1.91]]), 30, true)); C.put('tail', block(0.45, 0.024, 0.02, 0.005), move(0, 1.915, 1.912), true);

  // --- Back: door with the spare wheel, low lamps, bumper ---
  // Spare wheel left of the middle, door with hinges and handle, low level lamps with a lit C, mesh bumper.
  { const X0 = -0.18, Y0 = 1.19; if (level) { const at = move(X0, Y0, T0), cov = (k, p, n = 52) => C.put(k, lath(p, n), at, true); cov('dark', [[0.395, -0.03], [0.4, 0.14], [0.39, 0.175], [0.37, 0.185]]); cov(br ? 'paint' : 'chrome', br ? [[0.402, 0.06], [0.406, 0.12], [0.4, 0.15], [0.345, 0.205], [0.33, 0.214]] : [[0.402, 0.1], [0.408, 0.125], [0.402, 0.15], [0.392, 0.186], [0.375, 0.196], [0.36, 0.192]]); cov('paint', br ? [[0.33, 0.21], [0.322, 0.222], [0.2, 0.23], [0.001, 0.234]] : [[0.362, 0.19], [0.345, 0.212], [0.3, 0.226], [0.15, 0.235], [0.001, 0.238]]);
      if (fine) { if (br) { for (const y of [0.07, -0.07]) C.put('seam', new THREE.BoxGeometry(0.6, 0.006, 0.004), move(X0, Y0 + y, T0 + 0.229), true); C.put('gloss', letterB(0.11), move(X0, Y0, T0 + 0.236), true); } else { C.put('chrome', star(0.085), move(X0, Y0, T0 + 0.244), true); cov('seam', [[0.342, 0.2155], [0.336, 0.2175]]); } }
      for (const y of [0.88, 1.25]) C.put('paint', block(0.05, 0.08, 0.04, 0.008), move(-0.665, y, T0 + 0.01), true); C.put('paint', block(0.24, 0.13, 0.02, 0.012), move(0.465, 1.02, T0 + 0.006), true); if (fine) { C.put('dark', lath([[0.05, 0.001], [0.001, 0.0005]], 28), move(0.465, 1.02, T0 + 0.017), true); C.put('paint', block(0.2, 0.03, 0.03, 0.01), move(0.47, 1.02, T0 + 0.035), true); C.put('chrome', lath([[0.014, 0], [0.013, 0.006], [0.001, 0.007]], 16), move(0.545, 1.02, T0 + 0.05), true);
        C.put('seam', sweep([[-0.62, 0.66], [0.62, 0.66], [0.62, 1.25], [0.585, 1.93], [-0.585, 1.93], [-0.62, 1.25], [-0.62, 0.66]].map(([x, y]) => [x, y, mix(T0, 1.9, Math.max(0, ((y - 1.17) / 0.76 - 0.12) / 0.88)) + 0.0006]), rect(0.007, 0.003), [0, 0, 1])); } } else C.put('dark', lath([[0.4, 0], [0.4, 0.19], [0.001, 0.22]], 32), move(X0, Y0, T0), true); }
  C.put('gloss', block(0.3, 0.125, 0.05, 0.02), move(0.755, 0.752, T0 + 0.01)); C.put('tail', block(0.03, 0.095, 0.1, 0.01), move(0.876, 0.752, T0 - 0.02)); if (!fine) C.put('tail', block(0.27, 0.095, 0.04, 0.01), move(0.765, 0.752, T0 + 0.025)); else { C.put('lensr', block(0.276, 0.1, 0.05, 0.016), move(0.763, 0.752, T0 + 0.022)); const q = T0 + 0.05; C.put('tail', sweep([[0.645, 0.786, q], [0.86, 0.786, q], [0.884, 0.775, q], [0.89, 0.752, q], [0.884, 0.729, q], [0.86, 0.718, q], [0.645, 0.718, q]], rect(0.016, 0.006, 0.002), [0, 0, 1])); C.put('mirror', block(0.17, 0.016, 0.006, 0.002), move(0.74, 0.752, q)); }
  { const pl = [[0, 2.165], [0.5, 2.16], [0.75, 2.135], [0.9, 2.08], [0.985, 2.0], [1.03, 1.9], [1.05, 1.82]], ln = new THREE.CatmullRomCurve3(pl.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), pp = range(seg(30, 6)).map(t => ln.getPoint(t)), up = curve([[0.355, 0.05], [0.4, 0.01], [0.45, 0], [0.57, 0], [0.61, 0.012], [0.64, 0.045]]), yr = fine ? [0.355, 0.38, 0.4, 0.45, 0.51, 0.57, 0.6, 0.625, 0.64] : level ? [0.355, 0.45, 0.6, 0.64] : [0.355, 0.64];
    let bm = sheet(yr.map(y => pp.map(p => { const k = up(y); return [p.x * (1 - k * 0.5), y, p.z - k * (1 - p.x * 0.5)]; })), 28, true); C.put('paint', sheet([pp.map(p => { const k = up(0.64); return [p.x * (1 - k * 0.5), 0.64, p.z - k * (1 - p.x * 0.5)]; }), pp.map(p => [p.x * 0.96, 0.655, Math.min(p.z, T0) - 0.01])], 30, true));
    const w = side(shape(arc(B)), 0.45); bm = C.cut(bm, w).out; const keep = C.aim; C.target(bm);
    if (level) { const sh = shape(br ? [[0.5, 0.45, 0.02], [0.56, 0.4, 0.02], [0.93, 0.385, 0.03], [0.955, 0.56, 0.02], [0.5, 0.57, 0.02]] : [[0.56, 0.43, 0.02], [0.9, 0.42, 0.02], [0.92, 0.47, 0.02], [0.56, 0.48, 0.02]]), p = C.cut(bm, rear(sh)); bm = p.out; C.recess(p, 0.03, 'dark', 'gloss'); if (fine) { C.put('gloss', band(p.edge, [[-0.002, 0], [0, 0.005], [0.01, 0.006], [0.014, 0]])); if (br) for (const k of [0.62, -0.62]) for (let c = 0.3; c < 1.15; c += 0.044) { const l = range(50, 0.38, 0.535).map(y => [c + (y - 0.47) / k, y]).filter(([x, y]) => sh.d(x, y) < 0.002); if (l.length > 2) C.put('gloss', sweep(C.trace('rear', ...l[0], ...l.at(-1), 4, -0.014 - 0.003 * (k > 0)), rect(0.007, 0.006), [0, 0, 1], { caps: false })); } }
      C.put('tail', sweep(C.trace('rear', 0.62, br ? 0.55 : 0.52, 0.84, br ? 0.55 : 0.52, fine ? 7 : 2, 0.004), rect(0.02, 0.012, 0.002), [0, 0, 1])); C.put(br ? 'matt' : 'carbon', plate([[-0.34, 0.345], [0.34, 0.345], [0.37, 0.58], [-0.37, 0.58]], 0.02, 0.004), move(0, 0, 2.152), true); if (fine) for (const x of [0, 0.14, 0.28]) C.put(br ? 'matt' : 'carbon', plate([[0, 0], [0.1, 0], [0.08, 0.06], [0, 0.08]], 0.012, 0.002), move(x + 0.006, 0.325, 2.07, 0, -Math.PI / 2), x === 0); }
    C.put('paint', bm); C.aim = keep; if (fine && !br) C.put('chrome', letters('G 63', 0.045), move(0.72, 1.03, T0 + 0.003), true); if (fine && br) C.put('satin', letters('BRABUS', 0.036), move(-0.75, 1.03, T0 + 0.003), true), C.put('satin', letters('800', 0.036), move(0.75, 1.03, T0 + 0.003), true); }
  // Widestar outlet behind the front wheel: mesh in a sharp frame.
  if (br && level) { const fr = [[-1.0, 0.97], [-0.8, 0.985], [-0.83, 0.93], [-0.76, 0.6], [-0.83, 0.6]]; C.put('dark', sheet([[[0.93, fr[0][1], fr[0][0]], [0.9, fr[2][1], fr[2][0]]], [[0.95, fr[4][1], fr[4][0]], [0.9, fr[3][1], fr[3][0]]]], 30)); if (fine) { C.put('gloss', sweep([[0.95, 0.985, -1.03], [0.935, 0.985, -0.78], [0.905, 0.93, -0.815], [0.905, 0.59, -0.745]], rect(0.016, 0.02), [1, 0, 0])); for (let y = 0.63; y < 0.95; y += 0.045) { const t = (0.97 - y) / 0.37; C.put('gloss', new THREE.BoxGeometry(0.006, 0.006, 0.09), move(0.935, y, mix(-0.9, -0.79, t), 0.5)); } } }
  // Mirrors: upright boxes on short arms.
  if (br) { C.put('gloss', block(0.25, 0.165, 0.13, 0.062), move(1.045, 1.4, -0.6)); if (level) { C.put('chrome', block(0.253, 0.02, 0.133, 0.008), move(1.045, 1.375, -0.6)); C.put(fine ? 'trim' : 'tail', block(0.252, 0.014, 0.132, 0.005), move(1.045, 1.357, -0.6), false, '#c8141c'); } }
  else C.put('paint', block(0.2, 0.17, 0.115, 0.03), move(1.03, 1.39, -0.6)); if (!br) C.put('carbon', block(0.196, 0.05, 0.12, 0.02), move(1.03, 1.31, -0.6)); if (level) { C.put(fine ? 'mirror' : 'chrome', block(0.165, 0.13, 0.01, 0.003), move(1.03, 1.39, -0.542)); C.put('dark', block(0.12, 0.05, 0.06, 0.015), move(0.9, 1.305, -0.61)); if (fine && !br) C.put('trim', block(0.13, 0.012, 0.01, 0.003), move(1.05, 1.36, -0.66), false, '#d0801e'); }
  if (fine) for (const x of [-0.42, 0.2]) C.put('dark', sweep([[x, 1.37, -0.845], [x + 0.27, 1.4, -0.835], [x + 0.55, 1.415, -0.825]], rect(0.012, 0.016)), undefined, true);
  interior(C, { floor: 0.62, belt: 1.3, dash: -0.5, seats: 0.12, back: 0.95, w: 0.78, front: -0.85, rear: 1.93, colour: br ? '#26262a' : '#5b1f1a', top: 1.62 });
  C.put('dark', new THREE.BoxGeometry(1.1, 0.16, 3.9), move(0, 0.47, -0.05), true); C.put('dark', new THREE.BoxGeometry(1.7, 0.05, 1.7), move(0, 0.5, -0.1), true);
  if (fine) { C.put('dark', new THREE.CylinderGeometry(0.06, 0.06, 1.5, 10).rotateZ(Math.PI / 2), move(0, 0.42, B), true); C.put('dark', new THREE.SphereGeometry(0.15, 12, 8), move(0, 0.42, B), true); }
  return C.result([[0, br ? 0.605 : 0.53, br ? -2.44 : -2.43], [0, 0.47, 2.178]]);
}

/** Brabus bonnet: carbon ramp, two mesh mouths under a hard lip, raised middle up to the screen, three slots on each slope. */
function hood(C, level, fine) {
  const T = z => (z + 2.2) / 1.33, base = z => HOOD(T(z)) + 0.007, k = z => Math.max(0, (z + 2.004) / 1.1), foot = z => mix(0.342, 0.6, T(z) ** 0.8), half = z => mix(0.266, 0.34, k(z)), ridge = z => 1.299 + 0.068 * k(z) ** 0.65;
  const ramp = (fine ? [-2.15, -2.11, -2.07, -2.025, -1.95] : [-2.15, -2.0]).map(z => { const q = Math.min(1, (z + 2.15) / 0.125), w = mix(0.342, 0.284, q), y = mix(base(-2.15), 1.252, q); return [[0, y, z], [w * 0.6, y, z], [w, y - 0.002, z], [foot(z) + 0.004, base(z) - 0.006, z]]; }); C.put('carbon', sheet(ramp, 12));
  const zs = fine ? range(9, -2.004, -0.9) : [-2.004, -0.9]; C.put('carbon', sheet(zs.map(z => [[0, ridge(z) + 0.006, z], [0.035, ridge(z) + 0.005, z], [0.05, ridge(z), z], [half(z), ridge(z) - 0.004, z], [foot(z), base(z) - 0.006, z + 0.03]]), 10)); if (!level) return;
  const F0 = -2.004, hi = 1.299, lo = 1.25; for (const f of [false, true]) C.put('dark', sheet([[[0, lo, F0 + 0.03], [0.3, lo, F0 + 0.03]], [[0, hi, F0 + 0.03], [0.27, hi, F0 + 0.03]]], 30, f));
  C.put('carbon', sweep([[0, hi, F0 - 0.004], [0.262, hi - 0.003, F0 - 0.004], [0.272, hi - 0.01, F0], [0.292, lo, F0 - 0.016]], rect(0.01, 0.05), [0, 0, 1]));
  C.put('carbon', sheet([[[0, hi + 0.008, F0 + 0.05], [0.05, hi + 0.003, F0 + 0.05], [0.05, hi - 0.01, F0 + 0.05]], [[0, hi + 0.004, F0], [0.045, hi, F0], [0.045, hi - 0.014, F0]], [[0, hi - 0.008, F0 - 0.046], [0.012, hi - 0.01, F0 - 0.046], [0.012, hi - 0.02, F0 - 0.046]]], 20));
  if (!fine) return;
  for (const q of [1, -1]) for (let c = -0.02; c < 0.32; c += 0.024) { const l = range(12).map(t => [c + q * (t - 0.5) * 0.05, mix(lo, hi - 0.006, t)]).filter(([x, y]) => x > 0 && x < 0.285 - (y - lo) * 0.35); if (l.length > 2) C.put('gloss', sweep([l[0], l.at(-1)].map(([x, y]) => [x, y, F0 + 0.012 - 0.002 * q]), rect(0.004, 0.004), [0, 0, 1], { caps: false })); }
  for (const z of [-1.52, -1.3, -1.08]) { const pt = (q, v) => { const a = [half(v), ridge(v) - 0.004, v], b = [foot(v), base(v) - 0.006, v + 0.03]; return [mix(a[0], b[0], q) + 0.001, mix(a[1], b[1], q) + 0.002, mix(a[2], b[2], q)]; }; C.put('seam', sweep([pt(0.22, z), pt(0.22, z + 0.13), pt(0.74, z + 0.17), pt(0.74, z + 0.04), pt(0.22, z)], rect(0.005, 0.004), [0.4, 1, 0])); }
  C.put('satin', new THREE.TorusGeometry(0.032, 0.002, 6, 32), move(0, 1.226, -2.09, -Math.PI / 2 + 0.42), true); C.put('satin', letterB(0.03), move(0, 1.227, -2.09, -Math.PI / 2 + 0.42), true);
}

/** Brabus tailgate spoiler: a lip with two raised blades on posts, open in the middle. */
function wing(C, level, fine, roof) {
  C.put('gloss', sheet(range(fine ? 15 : 3, 0, 0.77).map(x => { const k = 0.03 * (x / 0.8) ** 4; return [[x, roof(1.7) - 0.06 * (x / 0.81) ** 5 + 0.003, 1.66], [x, 2.012 - 0.06 * (x / 0.81) ** 5, 1.92], [x, 1.992 - 0.06 * (x / 0.81) ** 5, 1.94], [x, 1.94, 1.89]]; }), 30, true)); if (!level) return;
  C.put('carbon', sweep([[0.07, 2.088, 1.83], [0.45, 2.088, 1.83], [0.79, 2.08, 1.83]], [[-0.17, -0.022], [-0.1, -0.006], [0.08, 0.004], [0.13, 0.014], [0.135, 0.006], [0.1, -0.012], [-0.05, -0.022]])); 
  C.put('gloss', plate([[-0.15, -0.055], [0.13, -0.05], [0.15, 0.075], [0.11, 0.078], [-0.15, 0.045]], 0.022, 0.004), move(0.802, 2.025, 1.84, 0, -Math.PI / 2)); C.put('gloss', plate([[-0.14, -0.03], [0.05, -0.03], [0.12, 0.06], [-0.14, 0.045]], 0.018, 0.003), move(0.075, 2.035, 1.83, 0, -Math.PI / 2));
}

/** 24-inch forged monoblock: ten slim double blades in black with turned edges. */
export const wheels = (s, level) => wheel({ r, rim: 0.318, w: 0.305, far: 9, kind: 'gloss', lip: 'chrome', disc: 0.235, caliper: '#b3141b', cap: 0.045, spokes({ spoke, R, h, level }) {
  const n = level > 1 ? 11 : 7; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n; spoke(level > 1 ? 'gloss' : 'chrome', [[0.04, a, 0.016, h * 0.56, 0.05], [0.1, a, 0.021, h * 0.62, 0.05], [R * 0.72, a, 0.025, h * 0.78, 0.05], [R - 0.008, a, 0.037, h * 0.9, 0.055]]); if (level > 1) for (const k of [1, -1]) spoke('chrome', [[0.09, a + k * 0.14, 0.003, h * 0.622, 0.004], [R * 0.72, a + k * 0.083, 0.0035, h * 0.785, 0.004], [R - 0.012, a + k * 0.1, 0.004, h * 0.905, 0.004]]); }
} }, level);
