// Lada Priora 2170 saloon, stock. Built from the factory dimensions; no reference photograph was available.
import * as THREE from 'three';
import { Car, band, block, bump, curve, inset, interior, letters, mix, move, over, plate, range, rect, ring, shape, sheet, side, split, step, sweep, wheel } from '../bodies.js';
import { arch, doorMirror, glasshouse, handles, lamp, paintOn, panels, under } from './common.js';

export const spec = { name: 'Lada Priora', top: 50, power: 5.6, L: 4.35, W: 1.68, r: 0.298, ax: [-1.345, 1.147], track: [0.715, 0.708], cabin: { zf0: -0.95, top: 1.42 } };
const [F, B] = spec.ax, r = spec.r;

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine, Ro = r + 0.052;
  const low = curve([[-2.15, 0.24], [-1.8, 0.2], [-1, 0.2], [1, 0.21], [1.7, 0.24], [2.15, 0.29]]);
  const edge = curve([[-2.1, 0.685], [-1.9, 0.738], [-1.6, 0.788], [-1.3, 0.82], [-0.9, 0.862], [-0.3, 0.89], [0.5, 0.915], [1.2, 0.94], [1.7, 0.95], [2.15, 0.94]]);
  const mid = curve([[-2.15, 0.71], [-2.08, 0.737], [-1.95, 0.774], [-1.7, 0.822], [-1.4, 0.855], [-1.1, 0.895], [-0.9, 0.915], [1.4, 0.975], [1.7, 0.985], [2.0, 0.985], [2.17, 0.975]]);
  const plan = curve([[-2.15, 0.76], [-1.9, 0.795], [-1.6, 0.818], [-1.3, 0.826], [-0.7, 0.822], [0.4, 0.824], [1, 0.828], [1.3, 0.826], [1.7, 0.805], [2, 0.775], [2.15, 0.75]]);
  const sec = curve([[0, 0.94], [0.07, 0.97], [0.16, 0.982], [0.34, 0.99], [0.5, 0.998], [0.62, 1], [0.74, 0.992], [0.86, 0.975], [0.93, 0.955], [0.975, 0.93], [1, 0.9]]);
  const form = {
    rows: fine ? [0, 0.04, 0.09, 0.15, 0.22, 0.29, 0.36, 0.43, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.85, 0.89, 0.92, 0.945, 0.965, 0.985, 1] : level ? [0, 0.15, 0.4, 0.62, 0.8, 0.92, 1] : [0, 0.4, 0.8, 1], low, edge, nf: 5.6, nr: 7,
    width: (z, y, h) => { let w = plan(z) * sec(h); for (const c of s.ax) { const d = Math.hypot(z - c, y - r); w += 0.014 * bump(d, Ro, 0.05) * step(r - 0.25, r + 0.05, y); } return w; },
    nose: (x, y) => -(curve([[0.22, 2.09], [0.3, 2.14], [0.4, 2.17], [0.5, 2.175], [0.56, 2.16], [0.66, 2.135], [0.72, 2.08]])(y) - 0.07 * (x / 0.8) ** 2 - 0.16 * Math.abs(x / 0.8) ** 3.2),
    tail: (x, y) => curve([[0.28, 2.09], [0.38, 2.15], [0.52, 2.175], [0.6, 2.165], [0.64, 2.135], [0.8, 2.125], [0.92, 2.115], [0.97, 2.1]])(y) - 0.05 * (x / 0.8) ** 2 - 0.08 * Math.abs(x / 0.8) ** 4,
    top: (x, z, u) => mix(mid(z), edge(z), u ** 2.5) + (z < -0.7 ? 0.013 * bump(u, 0.52, 0.12) * step(-2.1, -1.7, z) : 0),
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.45, 1.29], [-0.25, 1.345], [0, 1.39], [0.3, 1.416], [0.6, 1.418], [0.9, 1.395], [1.1, 1.36], [1.3, 1.31]]);
  const cab = {
    nf: 4, nr: 4.2, drop: 0.07, dp: 3, base: (x, z) => C.brim(x, z) - 0.012, roof,
    zf: (t, x) => mix(-0.9, -0.16, t ** 1.07) - 0.1 * (1 - x * x) * (1 - t * 0.3), zr: (t, x) => mix(1.6, 1.07, t ** 1.1) + 0.05 * (1 - x * x), lean: t => t ** 1.25,
    w0: curve([[-0.9, 0.7], [-0.4, 0.745], [0.5, 0.755], [1.1, 0.74], [1.6, 0.68]]), w1: curve([[-0.2, 0.535], [0.5, 0.555], [1.1, 0.52]]),
  };
  const { wall, roof: lid, foot } = C.cabin(cab); C.target(shell, top);
  for (const c of s.ax) { const p = C.cut(shell, side(ring(c, r, Ro), 0.4)); shell = p.out; arch(C, p, c, Ro, 0.36); if (level) C.put('paint', band(p.edge, [[-0.001, -0.025], [0, 0.003], [0.009, 0.006], [0.024, 0]])); }
  const A = z => C.ao(p => p[2] > z), fr = (sh, d, kind, walls = kind, z = -1.65) => { const p = C.cut(shell, v => Math.max(sh.d(v[0], v[1]), v[2] - z)); shell = p.out; C.recess(p, level ? d : 0.004, kind, walls); return p; };

  // --- Front: drop-shaped lamps, slim grille with a bright bar and the boat, wide smile below. ---
  const la = shape([[0.375, 0.612, 0.015], [0.47, 0.545, 0.05], [0.64, 0.51, 0.08], [0.79, 0.545, 0.06], [0.85, 0.67, 0.04], [0.83, 0.772, 0.04], [0.66, 0.738, 0.08], [0.5, 0.676, 0.06]]);
  shell = lamp(C, shell, v => Math.max(la.d(v[0], v[1]), v[2] + 1.66), { deep: 0.045, back: 'satin', draw: (fl, md) => {
    for (const [x, y, q] of [[0.505, 0.613, 0.045], [0.645, 0.615, 0.066]]) { paintOn(C, 'chrome', md, { d: (u, v) => Math.abs(Math.hypot(u - x, v - y) - q) - 0.005 }); paintOn(C, 'dark', fl, { d: (u, v) => Math.abs(Math.hypot(u - x, v - y) - q - 0.01) - 0.006 }); paintOn(C, 'head', fl, ring(x, y, q - 0.006)); paintOn(C, 'mirror', md, ring(x, y, 0.014)); }
    paintOn(C, 'trim0', fl, shape([[0.735, 0.58], [0.79, 0.59], [0.8, 0.69], [0.74, 0.69]], 0.01)); } });
  if (C.b.trim0) { const l = C.b.trim0; delete C.b.trim0; for (const q of l) (C.b.trim ||= []).push([q[0], q[1], '#c8741a']); }
  const gr = shape([[-0.5, 0.577], [0.29, 0.577, 0.03], [0.345, 0.62, 0.03], [0.33, 0.668, 0.02], [-0.5, 0.676]]);
  { const p = fr(gr, 0.03, 'dark'); if (level) C.put('chrome', band(p.edge, [[-0.006, -0.015], [-0.004, 0.006], [0.006, 0.01], [0.012, 0.005], [0.013, 0]])); if (fine) for (let i = 0; i < 3; i++) { const y = 0.597 + i * 0.022, l = gr.span(1, y); C.put('gloss', sweep(C.trace('front', 0, y, l.at(-1), y, 10, -0.012), rect(0.02, 0.005))); }
    if (level) { C.put('chrome', sweep(C.trace('front', 0, 0.626, 0.335, 0.63, fine ? 10 : 3, fine ? -0.002 : 0.006), rect(0.02, 0.016, 0.004))); boat(C, 'front', 0.626, 0.052, 0.012); } }
  const mo = shape([[-0.6, 0.265], [0.42, 0.265, 0.03], [0.5, 0.31, 0.03], [0.53, 0.39, 0.03], [-0.6, 0.365]]);
  { const p = fr(mo, 0.05, 'dark'); if (fine) { for (let y = 0.285; y < 0.38; y += 0.024) { const l = mo.span(1, y); if (l.length > 1) C.put('dark', sweep(C.trace('front', y > 0.36 ? l.at(-2) : 0, y, l.at(-1), y, 10, -0.02), rect(0.02, 0.006))); } for (let x = 0.03; x < 0.5; x += 0.05) { const l = mo.span(0, x); if (l.length > 1) C.put('dark', sweep(C.trace('front', x, l[0], x, l[1], 4, -0.024), rect(0.005, 0.02), [1, 0, 0])); } } }
  const fo = shape([[0.56, 0.285, 0.02], [0.69, 0.295, 0.03], [0.705, 0.395, 0.03], [0.58, 0.4, 0.03]]);
  { fr(fo, 0.03, 'dark'); if (level) { const h = C.hit('front', 0.632, 0.345); const a = Math.atan2(h[1][0], -h[1][2]) * 0.7; C.put('chrome', new THREE.TorusGeometry(0.042, 0.006, 6, 24), move(0.632, 0.345, h[0][2] - 0.006, 0, -a)); C.put(fine ? 'mirror' : 'head', new THREE.SphereGeometry(0.046, 18, 6, 0, 7, 0, 1.1).rotateX(-Math.PI / 2).scale(1, 1, 0.5), move(0.632, 0.345, h[0][2] + 0.014, 0, -a)); } }
  const a1 = A(F - Ro - 0.01), a2 = A(F + Ro + 0.02), a3 = A(B - Ro - 0.02);
  C.skirt('dark', 0, a1 * 0.94, 0.225, [[-0.05, -0.02], [0.006, -0.018], [0.012, 0], [-0.05, 0.01]], { n: 26 });
  C.skirt('paint', a2, a3, 0.23, [[-0.05, -0.03], [0.008, -0.026], [0.014, 0], [0.006, 0.03], [-0.03, 0.035]], { n: 20 });

  // --- Tail: tall drop lamps on the corners, niche for the plate under a bright bar. ---
  const rr = (sh, z = 1.6) => v => Math.max(sh.d(v[0], v[1]), z - v[2]);
  const tl = shape([[0.5, 0.865, 0.02], [0.57, 0.72, 0.06], [0.64, 0.635, 0.03], [0.9, 0.635, 0.02], [0.9, 0.915, 0.02], [0.7, 0.93, 0.05], [0.5, 0.915, 0.02]]);
  shell = lamp(C, shell, rr(tl, 1.76), { glass: 'lensr', far: 'tail', back: 'trim1', draw: (fl, md) => { paintOn(C, 'tail', fl, { d: (x, y) => Math.hypot(x - 0.61, y - 0.85) - 0.046 }); paintOn(C, 'tail', fl, { d: (x, y) => Math.hypot(x - 0.635, y - 0.73) - 0.04 }); for (const [y, q] of [[0.85, 0.052], [0.73, 0.046]]) paintOn(C, 'chrome', md, { d: (u, v) => Math.abs(Math.hypot(u - (y > 0.8 ? 0.61 : 0.635), v - y) - q) - 0.004 }); } });
  if (C.b.trim1) { const l = C.b.trim1; delete C.b.trim1; for (const q of l) (C.b.trim ||= []).push([q[0], q[1], '#a3121a']); }
  { const g = shape([[-0.6, 0.665, 0], [0.3, 0.665, 0.03], [0.36, 0.8, 0.03], [-0.6, 0.8, 0]]), p = C.cut(shell, rr(g)); shell = p.out; C.put('paint', inset(p.inn, 0.025)); if (level) C.put('paint', band(p.edge, [[0, -0.025], [0, 0]], 20)); }
  C.put('chrome', sweep(C.trace('rear', 0, 0.822, 0.37, 0.818, fine ? 10 : 3, 0.006), rect(0.02, 0.026, 0.006)));
  C.skirt('dark', A(1.75), 0.5, 0.29, [[-0.05, -0.02], [0.004, -0.018], [0.008, 0.03], [-0.05, 0.03]], { n: 22 });
  if (level) { C.put('chrome', new THREE.CylinderGeometry(0.022, 0.022, 0.14, 14, 1, true).rotateX(Math.PI / 2), move(0.48, 0.245, 2.06), true); C.put('dark', new THREE.CylinderGeometry(0.02, 0.02, 0.13, 14).rotateX(Math.PI / 2), move(0.48, 0.245, 2.06), true); }
  { const g = shape([[0.5, 0.4], [0.66, 0.4], [0.66, 0.43], [0.5, 0.43]], 0.005), p = C.cut(shell, rr(g)); shell = p.out; C.put('tail', p.inn); }

  // --- Panels ---
  const dF = shape([[-0.79, 0.27, 0.05], [0.24, 0.27, 0.01], [0.27, 1.2, 0], [-0.75, 1.2, 0], [-0.77, 0.7, 0.05]]), dR = shape([[0.24, 0.27, 0.01], [0.68, 0.27, 0.06], [0.77, 0.45, 0.1], [0.92, 0.66, 0.1], [1.08, 0.78, 0.08], [1.14, 1.2, 0], [0.27, 1.2, 0]]);
  shell = panels(C, shell, [side(dF, 0.5), side(dR, 0.5), v => Math.max(Math.abs(v[0]) - 0.66 + 0.25 * step(0.72, 0.6, v[1]), 1.85 - v[2], 0.625 - v[1]), v => Math.max(v[1] - 0.48, v[2] + 1.72, 0) + 0.0001, side(shape([[1.42, 0.68], [1.57, 0.68], [1.57, 0.82], [1.42, 0.82]], 0.03), 0.5)].filter((_, i) => i !== 3), 'paint', 0.006);
  top = panels(C, top, [over(shape([[-0.6, -2.1, 0], [0.3, -2.07, 0.1], [0.56, -1.95, 0.15], [0.7, -1.55, 0.3], [0.73, -0.72, 0.05], [-0.6, -0.86, 0]])), over(shape([[-0.6, 1.4, 0], [0.64, 1.56, 0.05], [0.64, 2.4, 0], [-0.6, 2.4, 0]]))], 'paint', 0.006);
  C.put('paint', shell); { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 0.88, foot.d(v[0], v[2]) - 0.045)); C.put('dark', q.inn); C.put('paint', q.out); } else C.put('paint', level ? p.out : top); }
  if (level) C.put('paint', sweep(range(fine ? 24 : 6, -0.76, 0.86).map(z => { const h = C.hit('side', z, 0.545); return [h[0][0] + 0.003, 0.545, z]; }), rect(0.012, 0.045, 0.004)));

  const line = (t, z0, z1, n = 12) => range(n, z0, z1).map(z => { const p = C.cz(z, t); return [z, p[1], 0.004]; });
  const dlo = shape([...line(0.05, -0.72, 1.12), ...line(0.9, 0.93, -0.22)], 0.012);
  glasshouse(C, { wall, lid, dlo, belt: 1.1, trim: 'dark', wide: 0.014, post: 'dark', lining: '#8b8982', posts: [[-0.5, 0.012], [0.26, 0.036], [0.88, 0.013, -0.1]],
    ws: v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.17, a - mix(0.675, 0.51, (v[1] - 0.92) / 0.43), v[1] - 1.335 + 0.03 * a * a, 0.915 - v[1]); }, rw: v => { const a = Math.abs(v[0]); return Math.max(1.03 - v[2], a - mix(0.6, 0.48, (v[1] - 1) / 0.33), v[1] - 1.315, 1.0 - v[1]); } });
  doorMirror(C, 0.79, 0.9, -0.58, { w: 0.1, h: 0.065 }); handles(C, [0.1, 0.96], 0.79, { len: 0.19 });
  if (fine) { for (const x of [-0.36, 0.2]) C.put('dark', sweep(range(6).map(t => { const X = x + t * 0.5, k = 1 - (X / 0.7) ** 2; return [X, 0.935 + 0.02 * t, -0.9 - 0.085 * k + 0.05 * t]; }), rect(0.012, 0.014)), undefined, true); C.put('dark', new THREE.CylinderGeometry(0.003, 0.005, 0.38, 6), move(0, 1.52, 0.05, 1.0), true);
    boat(C, 'rear', 0.885, 0.036, 0.004); C.stick('chrome', letters('PRIORA', 0.03, 0.7, 0.4), 'rear', 0.34, 0.88, 0.004, { one: true }); C.stick('chrome', letters('LADA', 0.026, 0.7, 0.4), 'rear', -0.36, 0.88, 0.002, { one: true }); }
  interior(C, { floor: 0.28, belt: 0.9, dash: -0.5, seats: 0.2, back: 0.68, w: 0.68, front: -0.85, rear: 1.5, colour: '#3c3d3f', screens: false, top: 1.14 });
  under(C, 0.22, 0.66);
  return C.result([[0, 0.455, -2.2], [0, 0.73, 2.125]]);
}
/** Oval badge with the sailing boat. */
function boat(C, view, y, R, lift) {
  const put = (k, g, l, color) => C.stick(k, g, view, 0, y, lift + l, { one: true, flat: true, color });
  put('trim', new THREE.CylinderGeometry(R, R, 0.01, 30).rotateX(Math.PI / 2).scale(1.35, 0.85, 1), 0, '#15294d'); put('chrome', new THREE.TorusGeometry(R, R * 0.09, 6, 32).scale(1.35, 0.85, 1), 0.006);
  if (C.fine) put('chrome', plate([[-0.95, -0.1], [-0.5, -0.38], [0.45, -0.38], [0.95, 0.02], [0.35, -0.1], [0.3, 0.55], [-0.12, 0.55], [0.05, 0.38], [0.05, -0.1]].map(([a, b]) => [a * R, b * R]), 0.002, 0), 0.005);
}

/** Fourteen-inch alloys with seven plain spokes. */
export const wheels = (s, level) => wheel({ r, rim: 0.192, w: 0.188, kind: level > 1 ? 'satin' : 'chrome', barrel: 'satin', disc: 0.13, cap: 0.03, spokes({ spoke, R, h, level, kind }) { for (let i = 0; i < 7; i++) { const a = i * 6.2832 / 7; spoke(kind, [[0.03, a, 0.014, h * 0.7, 0.04], [0.07, a, 0.02, h * 0.74, 0.04], [R * 0.7, a, 0.022, h * 0.78, 0.035], [R - 0.008, a, 0.034, h * 0.86, 0.03]]); } } }, level);
