// Mercedes-Benz GLE (V167), AMG Line.
import * as THREE from 'three';
import { Car, band, block, bump, curve, front, inset, interior, letters, mix, move, over, plate, range, rect, ring, shape, sheet, side, split, star, step, sweep, wheel } from '../bodies.js';
import { arch, doorMirror, glasshouse, handles, lamp, paintOn, panels, under } from './common.js';

export const spec = { name: 'Mercedes GLE', top: 69, power: 9.5, L: 4.924, W: 1.99, r: 0.392, ax: [-1.602, 1.393], track: [0.838, 0.842], cabin: { zf0: -1.05, top: 1.75 } };
const [F, B] = spec.ax, r = spec.r;

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine, Ro = r + 0.058;
  const low = curve([[-2.45, 0.27], [-2, 0.24], [-1.1, 0.27], [1, 0.28], [2, 0.3], [2.45, 0.34]]);
  const edge = curve([[-2.4, 0.97], [-2.2, 1.0], [-1.9, 1.03], [-1.5, 1.055], [-1, 1.085], [-0.5, 1.105], [0.5, 1.125], [1.2, 1.145], [1.8, 1.17], [2.45, 1.18]]);
  const mid = curve([[-2.44, 1.01], [-2.38, 1.035], [-2.25, 1.06], [-1.9, 1.095], [-1.5, 1.118], [-1.1, 1.15], [-0.9, 1.16], [1.8, 1.2], [2.45, 1.2]]);
  const plan = curve([[-2.45, 0.915], [-2.2, 0.95], [-1.9, 0.965], [-1.6, 0.975], [-1.1, 0.96], [-0.5, 0.95], [0.5, 0.95], [1, 0.965], [1.4, 0.98], [1.9, 0.965], [2.2, 0.95], [2.45, 0.92]]);
  const sec = curve([[0, 0.95], [0.07, 0.975], [0.14, 0.978], [0.24, 0.965], [0.42, 0.968], [0.6, 0.985], [0.74, 0.998], [0.79, 1], [0.81, 0.996], [0.9, 0.984], [0.95, 0.972], [0.985, 0.95], [1, 0.925]]);
  const form = {
    rows: fine ? [0, 0.04, 0.08, 0.13, 0.18, 0.24, 0.3, 0.37, 0.44, 0.5, 0.56, 0.62, 0.68, 0.74, 0.79, 0.81, 0.85, 0.89, 0.92, 0.95, 0.97, 0.985, 1] : level ? [0, 0.14, 0.4, 0.62, 0.8, 0.92, 1] : [0, 0.4, 0.8, 1], low, edge, nf: 9, nr: 8,
    width: (z, y, h) => { let w = plan(z) * sec(h); for (const c of s.ax) { const d = Math.hypot(z - c, y - r); w += 0.024 * bump(d, Ro - 0.01, 0.07) * step(r - 0.3, r + 0.05, y); } return w + 0.012 * bump(z, 1.5, 0.5) * bump(y, 1.0, 0.1); },
    nose: (x, y) => -(curve([[0.25, 2.38], [0.36, 2.44], [0.5, 2.46], [0.75, 2.455], [0.92, 2.435], [1.0, 2.405]])(y) - 0.05 * (x / 0.9) ** 2 - 0.16 * Math.abs(x / 0.9) ** 3.6),
    tail: (x, y) => curve([[0.3, 2.36], [0.42, 2.44], [0.6, 2.462], [0.68, 2.455], [0.72, 2.43], [0.88, 2.44], [0.94, 2.42], [1.08, 2.41], [1.2, 2.38]])(y) - 0.035 * (x / 0.9) ** 2 - 0.13 * Math.abs(x / 0.9) ** 4.5,
    top: (x, z, u) => mix(mid(z), edge(z), u ** 2.6) + (z < -0.8 ? 0.012 * bump(u, 0.62, 0.09) * step(-2.4, -1.9, z) : 0),
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.45, 1.64], [-0.2, 1.69], [0.1, 1.728], [0.5, 1.747], [1, 1.74], [1.5, 1.712], [1.9, 1.675], [2.15, 1.645]]);
  const cab = {
    nf: 4.4, nr: 5, drop: 0.075, dp: 3.2, base: (x, z) => C.brim(x, z) - 0.012, roof,
    zf: (t, x) => mix(-0.98, -0.2, t ** 1.08) - 0.11 * (1 - x * x) * (1 - t * 0.3), zr: (t, x) => mix(2.33, 1.98, t ** 1.1) + 0.05 * (1 - x * x), lean: t => t ** 1.25,
    w0: curve([[-1, 0.84], [-0.4, 0.875], [0.6, 0.878], [1.5, 0.872], [2.3, 0.83]]), w1: curve([[-0.2, 0.64], [0.5, 0.665], [1.4, 0.655], [2, 0.625]]),
  };
  const { wall, roof: lid, foot } = C.cabin(cab); C.target(shell, top);

  for (const c of s.ax) { const p = C.cut(shell, side(ring(c, r, Ro), 0.5)); shell = p.out; arch(C, p, c, Ro); if (level) C.put('paint', band(p.edge, [[-0.001, -0.025], [0, 0.003], [0.01, 0.007], [0.03, 0]])); }
  const A = z => C.ao(p => p[2] > z), fr = (sh, d, kind, walls = kind) => { const p = C.cut(shell, v => Math.max(sh.d(v[0], v[1]), v[2] + 1.95)); shell = p.out; C.recess(p, level ? d : 0.004, kind, walls); return p; };

  // --- Front: wide grille with diamond field, louvre and star. ---
  const gr = shape([[-0.6, 0.6], [0.37, 0.6, 0.05], [0.475, 0.69, 0.05], [0.515, 0.82, 0.04], [0.46, 0.935, 0.04], [0.37, 0.965, 0.04], [-0.6, 0.975]]);
  { const p = fr(gr, 0.05, 'gloss'); C.put('chrome', band(p.edge, [[-0.006, -0.03], [-0.004, 0.01], [0.006, 0.014], [0.016, 0.008], [0.018, 0]]));
    if (fine) { const dots = []; for (let j = 0; j < 10; j++) for (let i = 0; i < 20; i++) { const x = (i + (j % 2) / 2) * 0.034, y = 0.625 + j * 0.036; if (gr.d(x, y) < -0.018 && Math.hypot(x, y - 0.79) > 0.14 && Math.abs(y - 0.79) > 0.03) dots.push([x, y]); } for (const [x, y] of dots) C.stick('chrome', new THREE.ConeGeometry(0.0085, 0.006, 4, 1, true).rotateX(Math.PI / 2), 'front', x, y, -0.03, { one: x === 0 }); }
    if (level) for (const q of [0.022, -0.022]) C.put('chrome', sweep(C.trace('front', 0, 0.79 + q, 0.475, 0.79 + q * 1.6, fine ? 12 : 3, fine ? -0.008 : 0.006), rect(0.03, 0.014, fine ? 0.003 : 0)));
    if (level) { C.stick('gloss', new THREE.CylinderGeometry(0.112, 0.112, 0.02, fine ? 40 : 14).rotateX(Math.PI / 2), 'front', 0, 0.79, 0.004, { one: true, flat: true }); C.stick('chrome', star(0.108, fine), 'front', 0, 0.79, 0.018, { one: true, flat: true }); } }
  // Lamps.
  const la = shape([[0.55, 0.81, 0.03], [0.66, 0.77, 0.05], [0.86, 0.785, 0.06], [0.96, 0.84, 0.05], [0.985, 0.945, 0.03], [0.9, 0.975, 0.05], [0.7, 0.96, 0.05], [0.56, 0.92, 0.03]]);
  shell = lamp(C, shell, v => Math.max(la.d(v[0], v[1]), v[2] + 1.93), { deep: 0.035, draw: (fl, md) => {
    const brow = { d: (x, y) => Math.max(Math.abs(la.d(x, y) + 0.017) - 0.0075, 0.885 - y - (x - 0.55) * 0.02) }; paintOn(C, 'head', md, brow); paintOn(C, 'head', md, shape([[0.59, 0.818], [0.66, 0.797], [0.665, 0.812], [0.597, 0.833]], 0.003));
    for (const x of [0.655, 0.79]) { paintOn(C, 'chrome', fl, { d: (u, v) => Math.abs(shape.box(u - x, v - 0.865, 0.05, 0.03)) - 0.003 }); paintOn(C, 'chrome', fl, ring(x, 0.865, 0.021)); } } });
  // AMG bumper: A-shaped centre, corner intakes with two fins, bright splitter.
  const mo = shape([[-0.6, 0.345], [0.5, 0.345, 0.02], [0.6, 0.4, 0.03], [0.5, 0.5, 0.03], [0.4, 0.53, 0.03], [-0.6, 0.53]]);
  { const p = fr(mo, 0.08, 'dark', 'gloss'); if (fine) { for (let y = 0.37; y < 0.52; y += 0.034) { const l = mo.span(1, y); C.put('gloss', sweep(C.trace('front', 0, y, l.at(-1), y, 12, -0.035), rect(0.03, 0.007))); } C.put('gloss', band(p.edge, [[-0.002, 0], [0, 0.004], [0.01, 0.004], [0.012, 0]])); } }
  const co = shape([[0.69, 0.375, 0.03], [0.9, 0.38, 0.03], [0.955, 0.45, 0.03], [0.945, 0.63, 0.03], [0.87, 0.66, 0.03], [0.66, 0.5, 0.04]]);
  { const p = fr(co, 0.06, 'dark', 'gloss'); if (fine) for (const [a, b, c, d] of [[0.68, 0.455, 0.93, 0.5], [0.7, 0.52, 0.93, 0.575]]) C.put('gloss', sweep(C.trace('front', a, b, c, d, 9, 0.0).filter(q => q[2] < -2.02), rect(0.06, 0.016, 0.004))); if (level) C.put('gloss', band(p.edge, [[-0.002, 0], [0, 0.004], [0.008, 0.004], [0.01, 0]])); }
  const a1 = A(F - Ro - 0.01), a2 = A(F + Ro + 0.02), a3 = A(B - Ro - 0.02), a4 = A(B + Ro + 0.02);
  C.skirt('chrome', 0, a1 * 0.74, 0.3, [[-0.05, -0.02], [0.012, -0.012], [0.02, 0], [0.012, 0.012], [-0.05, 0.016]], { n: 30 });
  { const p = C.cut(shell, v => Math.max(v[1] - 0.335, v[2] - B + Ro, F + Ro - v[2])); shell = p.out; C.put('dark', p.inn); }
  C.skirt('satin', a2, a3, 0.3, [[-0.06, -0.02], [0.075, -0.016], [0.085, -0.002], [0.075, 0.01], [-0.06, 0.012]], { n: 20 }); if (fine) C.skirt('dark', a2 + 0.004, a3 - 0.004, 0.313, [[0.01, -0.002], [0.06, -0.002], [0.06, 0.002], [0.01, 0.002]], { n: 14 });

  // --- Tail ---
  const rr = (sh, z = 1.95) => v => Math.max(sh.d(v[0], v[1]), z - v[2]);
  const tl = shape([[0.36, 0.965, 0.02], [0.7, 0.945, 0.03], [1.02, 0.94, 0.02], [1.02, 1.055, 0.03], [0.85, 1.08, 0.04], [0.55, 1.072, 0.03], [0.37, 1.045, 0.02]]);
  shell = lamp(C, shell, rr(tl, 2.06), { glass: 'lensr', far: 'tail', back: 'gloss', draw: (fl, md) => { for (const [x0, x1] of [[0.38, 0.6], [0.63, 0.97]]) { const b = shape([[x0, 0.96], [x1, 0.95], [x1, 1.055], [x0, 1.05]], 0.03); paintOn(C, 'tail', md, { d: (x, y) => Math.abs(b.d(x, y) + 0.01) - 0.008 }); } } });
  if (fine) C.stick('chrome', sweep([[-0.42, 0, 0], [0, 0, 0.006], [0.42, 0, 0]], rect(0.02, 0.012, 0.003)), 'rear', 0, 1.0, 0.004, { one: true });
  { const g = shape([[-0.6, 0.755, 0], [0.3, 0.755, 0.03], [0.34, 0.91, 0.03], [-0.6, 0.91, 0]]), p = C.cut(shell, rr(g)); shell = p.out; C.put('paint', inset(p.inn, 0.025)); if (level) C.put('paint', band(p.edge, [[0, -0.025], [0, 0]], 20)); }
  const df = shape([[-0.6, 0.3], [0.86, 0.3, 0.03], [0.93, 0.38, 0.03], [0.9, 0.5, 0.04], [-0.6, 0.5]]); { const p = C.cut(shell, rr(df)); shell = p.out; C.put('dark', inset(p.inn, 0.012)); if (level) C.put('satin', band(p.edge, [[0, -0.012], [0, 0.003], [0.008, 0.003], [0.01, 0]])); }
  C.skirt('chrome', A(2.3), 0.5, 0.345, [[-0.05, -0.02], [0.012, -0.01], [0.016, 0.01], [-0.05, 0.02]], { n: 22 });
  { const t = shape([[0.52, 0.375, 0.015], [0.78, 0.38, 0.015], [0.77, 0.455, 0.02], [0.54, 0.45, 0.02]]), hole = t.pts.map(p => [p[0], p[1]]); C.put('chrome', plate(hole, 0.05, 0.008), move(0, 0, 2.375)); if (level) C.put('dark', plate(hole.map(([x, y]) => [mix(0.65, x, 0.9), mix(0.415, y, 0.72)]), 0.05, 0.001), move(0, 0, 2.392)); }
  for (const x of [0.86]) { const g = shape([[0.7, 0.55], [0.92, 0.55], [0.92, 0.58], [0.7, 0.575]], 0.006), p = C.cut(shell, rr(g)); shell = p.out; C.put('tail', p.inn); }
  // Roof spoiler with the third brake lamp, rails, aerial fin.
  C.put('paint', sheet(range(fine ? 15 : 4, 0, 0.6).map(x => { const k = (x / 0.6) ** 4; return [[x, roof(1.95) - 0.075 * (x / 0.64) ** 3.2 + 0.006, 1.93], [x, roof(2.1) - 0.02 - 0.075 * (x / 0.64) ** 3.2, 2.16 - 0.05 * k], [x, roof(2.1) - 0.045 - 0.075 * (x / 0.64) ** 3.2, 2.15 - 0.05 * k], [x, roof(2.1) - 0.075 - 0.07 * (x / 0.64) ** 3.2, 2.02 - 0.04 * k]]; }), 30, true));
  if (fine) C.put('tail', block(0.3, 0.012, 0.01, 0.003), move(0, 1.608, 2.155), true);
  C.put(level ? 'satin' : 'dark', sweep(range(fine ? 14 : 4).map(t => { const z = mix(-0.02, 1.78, t); return [0.6 - 0.02 * t, roof(z) - 0.035 + 0.04 * (1 - Math.abs(2 * t - 1) ** 8), z]; }), fine ? rect(0.03, 0.026, 0.007) : rect(0.03, 0.026)));

  // --- Panels ---
  const dF = shape([[-0.87, 0.34, 0.03], [0.17, 0.34, 0.01], [0.17, 1.4, 0], [-0.83, 1.4, 0], [-0.86, 1, 0.05]]), dR = shape([[0.17, 0.34, 0.01], [0.84, 0.34, 0.06], [0.94, 0.55, 0.1], [1.08, 0.82, 0.1], [1.25, 0.95, 0.08], [1.3, 1.4, 0], [0.17, 1.4, 0]]);
  shell = panels(C, shell, [side(dF, 0.6), side(dR, 0.6), v => Math.max(v[1] - 0.985, v[2] + 2.0) * 1, v => Math.max(Math.abs(v[0]) - 0.9, 2.05 - v[2], 0.72 - v[1]), side(shape([[1.6, 0.9], [1.79, 0.9], [1.79, 1.07], [1.6, 1.07]], 0.03), 0.6)].filter((_, i) => i !== 2));
  top = panels(C, top, [over(shape([[-0.6, -2.3, 0], [0.5, -2.28, 0.1], [0.8, -2.12, 0.12], [0.86, -1.6, 0.3], [0.845, -0.8, 0.05], [-0.6, -0.95, 0]]))]);
  C.put('paint', shell); { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 0.96, foot.d(v[0], v[2]) - 0.05)); C.put('gloss', q.inn); C.put('paint', q.out); } else C.put('paint', level ? p.out : top); }

  // --- Glass: the broad painted pillar behind the rear door is the GLE's own. ---
  const line = (t, z0, z1, n = 12) => range(n, z0, z1).map(z => { const p = C.cz(z, t); return [z, p[1], 0.004]; });
  const dlo = shape([...line(0.045, -0.78, 1.3), ...line(0.91, 1.1, -0.27)], 0.012), quarter = shape([...line(0.06, 1.56, 2.3, 6), ...line(0.88, 2.2, 1.37, 6)], 0.01);
  glasshouse(C, { wall, lid, dlo, more: fine ? [quarter] : [], belt: 1.3, trim: 'chrome', wide: 0.012, lining: '#8d877c', posts: [[-0.56, 0.018], [0.17, 0.04], [1.02, 0.014, -0.25]],
    ws: v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.2, a - mix(0.82, 0.615, (v[1] - 1.15) / 0.5), v[1] - 1.665 + 0.03 * a * a, 1.145 - v[1]); }, rw: v => { const a = Math.abs(v[0]); return Math.max(1.9 - v[2], a - mix(0.79, 0.6, (v[1] - 1.2) / 0.42), v[1] - 1.595, 1.215 - v[1]); } });
  doorMirror(C, 0.94, 1.135, -0.6, { w: 0.115, h: 0.08 }); handles(C, [0.03, 1.03], 1.0, { strip: 'chrome' });
  if (fine) { C.stick('chrome', star(0.055), 'rear', 0, 1.08, 0.006, { one: true }); C.stick('chrome', letters('GLE', 0.04), 'rear', -0.5, 0.88, 0.002, { one: true }); C.put('dark', block(0.045, 0.045, 0.16, 0.018), move(0, 1.72, 1.75, 0.1), true); }
  interior(C, { floor: 0.45, belt: 1.15, dash: -0.56, seats: 0.2, back: 1.02, w: 0.82, front: -0.95, rear: 2.2, colour: '#3b3129', top: 1.47 });
  under(C, 0.3, 0.78);
  return C.result([[0, 0.44, -2.49], [0, 0.83, 2.43]]);
}


/** Five twin spokes, black with turned faces. */
export const wheels = (s, level) => wheel({ r, rim: 0.29, w: 0.285, kind: 'chrome', disc: 0.215, caliper: '#8d9196', spokes({ spoke, R, h, level }) {
  for (let i = 0; i < 5; i++) for (const k of level ? [1, -1] : [0]) { const a = i * 1.2566; if (level > 1) spoke('gloss', [[0.045, a + k * 0.3, 0.026, h * 0.62, 0.05], [0.12, a + k * 0.16, 0.021, h * 0.7, 0.05], [R - 0.008, a + k * 0.2, 0.026, h * 0.88, 0.055]]); spoke('chrome', [[0.06, a + k * 0.24, 0.012, h * 0.63, 0.004], [0.12, a + k * 0.165, 0.014, h * 0.71, 0.004], [R - 0.01, a + k * 0.205, 0.017, h * 0.89, 0.004]]); } } }, level);
