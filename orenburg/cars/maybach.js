// Mercedes-Maybach GLS 600 (X167) in two colours.
import * as THREE from 'three';
import { Car, band, block, bump, curve, disc, inset, interior, letters, mix, move, over, plate, range, rect, ring, shape, sheet, side, split, star, step, sweep, wheel } from '../bodies.js';
import { arch, doorMirror, glasshouse, handles, lamp, paintOn, panels, under } from './common.js';

export const spec = { name: 'Maybach GLS 600', top: 69, power: 9.5, L: 5.208, W: 2.03, r: 0.406, ax: [-1.663, 1.472], track: [0.858, 0.862], cabin: { zf0: -1.1, top: 1.8 } };
const [F, B] = spec.ax, r = spec.r;

export function build(s, level) {
  const C = new Car(s, level), fine = C.fine, Ro = r + 0.055;
  const low = curve([[-2.6, 0.28], [-2.1, 0.25], [-1.1, 0.28], [1.1, 0.28], [2.1, 0.3], [2.6, 0.35]]);
  const edge = curve([[-2.55, 1.03], [-2.3, 1.065], [-2, 1.09], [-1.5, 1.125], [-1, 1.15], [0, 1.175], [1, 1.19], [1.8, 1.205], [2.6, 1.215]]);
  const mid = curve([[-2.57, 1.075], [-2.5, 1.1], [-2.35, 1.125], [-2, 1.16], [-1.5, 1.195], [-1.1, 1.22], [-0.95, 1.228], [1.9, 1.24], [2.6, 1.24]]);
  const plan = curve([[-2.6, 0.91], [-2.3, 0.955], [-2, 0.975], [-1.66, 0.985], [-1.1, 0.972], [-0.5, 0.965], [0.6, 0.965], [1.1, 0.975], [1.5, 0.99], [2, 0.98], [2.35, 0.955], [2.6, 0.92]]);
  const sec = curve([[0, 0.955], [0.07, 0.978], [0.14, 0.982], [0.26, 0.97], [0.45, 0.972], [0.62, 0.988], [0.76, 1], [0.8, 1.001], [0.82, 0.997], [0.9, 0.988], [0.95, 0.978], [0.985, 0.957], [1, 0.932]]);
  const form = {
    rows: fine ? [0, 0.04, 0.08, 0.13, 0.18, 0.24, 0.3, 0.37, 0.44, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.82, 0.86, 0.89, 0.92, 0.95, 0.97, 0.985, 1] : level ? [0, 0.14, 0.4, 0.62, 0.8, 0.92, 1] : [0, 0.4, 0.8, 1], low, edge, nf: 10, nr: 9,
    width: (z, y, h) => { let w = plan(z) * sec(h); for (const c of s.ax) { const d = Math.hypot(z - c, y - r); w += 0.022 * bump(d, Ro - 0.01, 0.07) * step(r - 0.3, r + 0.05, y); } return w; },
    nose: (x, y) => -(curve([[0.26, 2.53], [0.36, 2.585], [0.5, 2.6], [0.9, 2.6], [1.0, 2.58], [1.07, 2.55]])(y) - 0.04 * (x / 0.9) ** 2 - 0.15 * Math.abs(x / 0.9) ** 4),
    tail: (x, y) => curve([[0.3, 2.5], [0.42, 2.58], [0.58, 2.604], [0.68, 2.6], [0.72, 2.57], [1.0, 2.565], [1.14, 2.54], [1.24, 2.51]])(y) - 0.035 * (x / 0.9) ** 2 - 0.12 * Math.abs(x / 0.9) ** 5,
    top: (x, z, u) => mix(mid(z), edge(z), u ** 2.8) + (z < -0.8 ? 0.01 * bump(u, 0.6, 0.08) * step(-2.5, -2, z) + 0.006 * bump(u, 0, 0.1) * step(-2.5, -2.2, z) : 0),
  };
  let { shell, top } = C.body(form);
  const roof = curve([[-0.45, 1.69], [-0.2, 1.742], [0.1, 1.775], [0.5, 1.793], [1, 1.792], [1.5, 1.775], [2, 1.745], [2.3, 1.715]]);
  const cab = {
    nf: 4.6, nr: 5.5, drop: 0.07, dp: 3.4, base: (x, z) => C.brim(x, z) - 0.012, roof,
    zf: (t, x) => mix(-1.0, -0.24, t ** 1.08) - 0.11 * (1 - x * x) * (1 - t * 0.3), zr: (t, x) => mix(2.47, 2.18, t ** 1.15) + 0.05 * (1 - x * x), lean: t => t ** 1.25,
    w0: curve([[-1, 0.86], [-0.4, 0.895], [0.6, 0.9], [1.6, 0.895], [2.4, 0.86]]), w1: curve([[-0.2, 0.67], [0.5, 0.695], [1.5, 0.69], [2.2, 0.66]]),
  };
  const { wall, roof: lid, foot } = C.cabin(cab); C.target(shell, top);

  for (const c of s.ax) { const p = C.cut(shell, side(ring(c, r, Ro), 0.5)); shell = p.out; arch(C, p, c, Ro); if (level) C.put('paint', band(p.edge, [[-0.001, -0.025], [0, 0.003], [0.01, 0.007], [0.028, 0]])); }
  const A = z => C.ao(p => p[2] > z), fr = (sh, d, kind, walls = kind) => { const p = C.cut(shell, v => Math.max(sh.d(v[0], v[1]), v[2] + 2)); shell = p.out; C.recess(p, level ? d : 0.004, kind, walls); return p; };

  // --- Front: tall upright grille with fine bars and the name on its upper edge. ---
  const gr = shape([[-0.6, 0.54], [0.4, 0.54, 0.04], [0.48, 0.61, 0.03], [0.515, 0.88, 0.03], [0.475, 0.995, 0.03], [0.4, 1.018, 0.04], [-0.6, 1.026]]);
  { const p = fr(gr, 0.05, 'gloss'); C.put('chrome', band(p.edge, [[-0.016, -0.03], [-0.012, 0.014], [0.004, 0.022], [0.022, 0.016], [0.026, 0]]));
    const n = fine ? 16 : level ? 6 : 0; for (let i = 0; i < n; i++) { const x = (i + 0.5) * 0.49 / n, l = gr.span(0, x); if (l.length > 1) C.put('chrome', sweep(C.trace('front', x, l[0] + 0.012, x, l[1] - 0.012, fine ? 6 : 2, fine ? -0.01 : 0.006), fine ? [[-0.0045, -0.004], [0.0045, -0.004], [0, 0.01]] : rect(0.024, 0.006), [0, 0, -1], { angle: 10 })); }
    if (fine) C.stick('dark', letters('MAYBACH', 0.02, 0.75, 0.6), 'front', 0, 1.005, 0.017, { one: true }); }
  if (level) { const h = C.hit('top', 0, -2.44); if (h) { const [x, y, z] = h[0]; C.put('chrome', star(0.042, fine), move(0, y + 0.056, z, 0.1), true); C.put('chrome', star(0.042, fine), move(0, y + 0.056, z, 0.1, Math.PI), true); C.put('chrome', new THREE.CylinderGeometry(0.006, 0.016, 0.02, 10), move(0, y + 0.006, z), true); } }
  // Lamps with three bright blocks.
  const la = shape([[0.565, 0.83, 0.03], [0.68, 0.79, 0.04], [0.88, 0.8, 0.05], [0.985, 0.85, 0.05], [1.0, 0.99, 0.03], [0.9, 1.02, 0.05], [0.7, 1.0, 0.04], [0.572, 0.965, 0.03]]);
  shell = lamp(C, shell, v => Math.max(la.d(v[0], v[1]), v[2] + 2.0), { deep: 0.035, draw: (fl, md) => {
    for (const x of [0.625, 0.745, 0.865]) { paintOn(C, 'head', md, shape([[x - 0.04, 0.95], [x + 0.055, 0.963], [x + 0.055, 0.98], [x - 0.04, 0.967]], 0.003)); paintOn(C, 'head', md, shape([[x - 0.04, 0.845], [x - 0.026, 0.841], [x - 0.026, 0.955], [x - 0.04, 0.953]], 0.003)); paintOn(C, 'chrome', fl, { d: (u, v) => Math.abs(shape.box(u - x - 0.014, v - 0.895, 0.034, 0.03)) - 0.003 }); paintOn(C, 'chrome', fl, ring(x + 0.014, 0.895, 0.02)); } paintOn(C, 'chrome', fl, { d: (x, y) => Math.max(la.d(x, y) + 0.004, y - 0.822) }); } });
  // Bumper: chrome mesh intake over the whole width, bright strips.
  const mo = shape([[-0.6, 0.33], [0.84, 0.33, 0.03], [0.945, 0.39, 0.03], [0.945, 0.5, 0.04], [0.86, 0.525, 0.03], [0.63, 0.47, 0.06], [-0.6, 0.47]]);
  { const p = fr(mo, 0.05, 'dark', 'gloss'); C.put('chrome', band(p.edge, [[-0.004, -0.02], [-0.002, 0.006], [0.008, 0.01], [0.018, 0.006], [0.02, 0]]));
    if (fine) { for (let x = 0.015; x < 0.93; x += 0.03) { const l = mo.span(0, x); if (l.length > 1) C.put('chrome', sweep(C.trace('front', x, l[0], x, l[1], 3, -0.02).filter(q => q[2] < -2.05), rect(0.006, 0.006), [0, 0, -1])); } for (let y = 0.35; y < 0.52; y += 0.028) { const l = mo.span(1, y); if (l.length > 1) C.put('chrome', sweep(C.trace('front', y > 0.47 ? l.at(-2) : 0, y, l.at(-1), y, 14, -0.02).filter(q => q[2] < -2.05), rect(0.006, 0.006))); } } }
  const a1 = A(F - Ro - 0.01), a2 = A(F + Ro + 0.02), a3 = A(B - Ro - 0.02);
  C.skirt('chrome', 0, a1 * 0.9, 0.298, [[-0.05, -0.016], [0.01, -0.012], [0.016, 0], [0.01, 0.01], [-0.05, 0.014]], { n: 30 });
  { const p = C.cut(shell, v => Math.max(v[1] - 0.335, v[2] - B + Ro, F + Ro - v[2])); shell = p.out; C.put('gloss', p.inn); if (fine) C.put('chrome', band(p.edge.filter(([a]) => a[1] > 0.33), [[-0.002, 0], [0, 0.006], [0.01, 0.006], [0.012, 0]])); }
  // Broad lit running boards with pinstripe ribs.
  C.skirt('satin', a2, a3, 0.3, [[-0.08, -0.03], [0.095, -0.024], [0.108, -0.004], [0.095, 0.008], [-0.08, 0.01]], { n: 20 }); if (fine) for (const x of [0.02, 0.036, 0.052, 0.068]) C.skirt('dark', a2 + 0.006, a3 - 0.006, 0.311, [[x, -0.003], [x + 0.008, -0.003], [x + 0.008, 0.003], [x, 0.003]], { n: 14 });

  // --- Tail ---
  const rr = (sh, z = 2.05) => v => Math.max(sh.d(v[0], v[1]), z - v[2]);
  const tl = shape([[0.47, 0.985, 0.02], [0.7, 0.97, 0.03], [1.04, 0.965, 0.02], [1.04, 1.1, 0.03], [0.85, 1.12, 0.04], [0.55, 1.11, 0.03], [0.47, 1.085, 0.02]]);
  shell = lamp(C, shell, rr(tl, 2.2), { glass: 'lensr', far: 'tail', back: 'gloss', draw: (fl, md) => { for (const [x0, x1] of [[0.49, 0.6], [0.625, 0.735], [0.76, 0.86], [0.875, 1.0]]) { const b = shape([[x0, 0.99], [x1, 0.985], [x1, 1.095], [x0, 1.09]], 0.012); paintOn(C, 'tail', md, { d: (x, y) => Math.max(b.d(x, y), 0.007 - Math.abs(y - 1.04)) }); } } });
  C.put('chrome', sweep(C.trace('rear', 0, 1.105, 0.47, 1.1, fine ? 12 : 3, 0.004), rect(0.02, 0.02, 0.004)));
  { const g = shape([[-0.6, 0.8, 0], [0.3, 0.8, 0.03], [0.33, 0.95, 0.03], [-0.6, 0.95, 0]]), p = C.cut(shell, rr(g)); shell = p.out; C.put('paint', inset(p.inn, 0.025)); if (level) C.put('paint', band(p.edge, [[0, -0.025], [0, 0]], 20)); }
  const df = shape([[-0.6, 0.3], [0.9, 0.3, 0.03], [0.96, 0.38, 0.03], [0.95, 0.5, 0.03], [-0.6, 0.5]]); { const p = C.cut(shell, rr(df)); shell = p.out; C.put('gloss', inset(p.inn, 0.012)); if (level) C.put('chrome', band(p.edge, [[0, -0.012], [0, 0.006], [0.014, 0.006], [0.016, 0]])); }
  C.skirt('chrome', A(2.42), 0.5, 0.36, [[-0.05, -0.02], [0.012, -0.014], [0.018, 0.0], [0.012, 0.014], [-0.05, 0.02]], { n: 22 });
  { const t = shape([[0.5, 0.375, 0.02], [0.82, 0.38, 0.02], [0.81, 0.47, 0.025], [0.52, 0.465, 0.025]]), q = t.pts; C.put('chrome', plate(q, 0.05, 0.01), move(0, 0, 2.51)); if (level) { C.put('dark', plate(q.map(([x, y]) => [mix(0.665, x, 0.9), mix(0.422, y, 0.7)]), 0.05, 0.001), move(0, 0, 2.53)); if (fine) C.put('chrome', block(0.012, 0.08, 0.02, 0.003), move(0.665, 0.422, 2.575)); } }
  { const g = shape([[0.72, 0.575], [0.95, 0.575], [0.95, 0.6], [0.72, 0.598]], 0.006), p = C.cut(shell, rr(g)); shell = p.out; C.put('tail', p.inn); }
  C.put('paint2', sheet(range(fine ? 15 : 4, 0, 0.64).map(x => { const k = (x / 0.64) ** 4, d = 0.07 * (x / 0.67) ** 3.4; return [[x, roof(2.1) - d + 0.006, 2.08], [x, roof(2.3) - 0.01 - d, 2.37 - 0.05 * k], [x, roof(2.3) - 0.04 - d, 2.36 - 0.05 * k], [x, roof(2.3) - 0.075 - d, 2.22 - 0.04 * k]]; }), 30, true));
  if (fine) C.put('tail', block(0.34, 0.012, 0.01, 0.003), move(0, 1.69, 2.366), true);
  C.put(level ? 'satin' : 'dark', sweep(range(fine ? 14 : 4).map(t => { const z = mix(-0.02, 2.05, t); return [0.63 - 0.02 * t, roof(z) - 0.03 + 0.045 * (1 - Math.abs(2 * t - 1) ** 9), z]; }), fine ? rect(0.034, 0.026, 0.007) : rect(0.034, 0.026)));

  // --- Panels, then the line between the two colours just under the windows. ---
  const dF = shape([[-0.9, 0.34, 0.03], [0.17, 0.34, 0.01], [0.17, 1.4, 0], [-0.86, 1.4, 0], [-0.89, 1, 0.05]]), dR = shape([[0.17, 0.34, 0.01], [0.92, 0.34, 0.05], [1.0, 0.55, 0.1], [1.13, 0.84, 0.1], [1.33, 0.98, 0.08], [1.38, 1.4, 0], [0.17, 1.4, 0]]);
  const duo = C.cut(shell, v => 1.078 + 0.018 * step(-2.3, 1, v[2]) - v[1]), upper = duo.inn; shell = duo.out; if (fine) C.put('chrome', band(duo.edge.filter(([a]) => a[2] > -2.3 && a[2] < 2.3), [[-0.004, 0.0008], [0, 0.0025], [0.004, 0.0008]]));
  const cuts = [side(dF, 0.6), side(dR, 0.6), v => Math.max(Math.abs(v[0]) - 0.92, 2.2 - v[2], 0.72 - v[1])];
  C.put('paint2', panels(C, upper, cuts, 'paint2')); C.put('paint', panels(C, shell, [...cuts, side(shape([[1.68, 0.88], [1.87, 0.88], [1.87, 1.05], [1.68, 1.05]], 0.03), 0.6)]));
  top = panels(C, top, [over(shape([[-0.6, -2.4, 0], [0.5, -2.38, 0.1], [0.82, -2.22, 0.12], [0.88, -1.6, 0.3], [0.865, -0.82, 0.05], [-0.6, -0.97, 0]]))], 'paint2');
  { const p = C.cut(top, over({ d: (x, z) => foot.d(x, z) + 0.03 })); if (fine) { const q = split(p.out, v => Math.max(v[2] + 0.98, foot.d(v[0], v[2]) - 0.05)); C.put('gloss', q.inn); C.put('paint2', q.out); } else C.put('paint2', level ? p.out : top); }

  const line = (t, z0, z1, n = 12) => range(n, z0, z1).map(z => { const p = C.cz(z, t); return [z, p[1], 0.004]; });
  const dlo = shape([...line(0.04, -0.8, 1.36), ...line(0.91, 1.22, -0.3)], 0.012), quarter = shape([...line(0.05, 1.48, 2.02, 6), [2.1, 1.47, 0.05], ...line(0.9, 1.98, 1.34, 6)], 0.012);
  glasshouse(C, { wall, lid, dlo, more: fine ? [quarter] : [], paint: 'paint2', belt: 1.35, trim: 'chrome', wide: 0.02, post: 'chrome', lining: '#b9ac98', posts: [[-0.58, 0.018], [0.17, 0.035], [1.12, 0.014, -0.25]],
    ws: v => { const a = Math.abs(v[0]); return Math.max(v[2] + 0.25, a - mix(0.84, 0.64, (v[1] - 1.22) / 0.5), v[1] - 1.715 + 0.03 * a * a, 1.215 - v[1]); }, rw: v => { const a = Math.abs(v[0]); return Math.max(2.1 - v[2], a - mix(0.8, 0.625, (v[1] - 1.25) / 0.42), v[1] - 1.655, 1.265 - v[1]); } });
  doorMirror(C, 0.96, 1.2, -0.62, { w: 0.12, h: 0.085, paint: 'paint2', cap: 'chrome' }); handles(C, [0.03, 1.14], 1.015, { kind: 'chrome' });
  if (fine) { C.stick('chrome', star(0.06), 'rear', 0, 1.03, 0.012, { one: true }); C.stick('chrome', letters('MAYBACH', 0.03, 0.75, 0.5), 'rear', -0.48, 0.91, 0.002, { one: true }); C.stick('chrome', letters('GLS 600', 0.036), 'rear', 0.5, 0.91, 0.002, { one: true }); C.stick('chrome', new THREE.TorusGeometry(0.03, 0.004, 6, 28), 'side', 1.43, 1.4, 0.0); }
  interior(C, { floor: 0.48, belt: 1.22, dash: -0.58, seats: 0.2, back: 1.15, w: 0.85, front: -0.98, rear: 2.35, colour: '#d8cbb4', top: 1.54 });
  under(C, 0.3, 0.8);
  return C.result([[0, 0.4, -2.63], [0, 0.875, 2.575]]);
}

/** Polished disc with a ring of slots, the Maybach monoblock. */
export const wheels = (s, level) => wheel({ r, rim: 0.302, w: 0.3, kind: 'chrome', barrel: 'dark', disc: 0.22, cap: 0.045, face: 0.012, spokes({ add, lathe, spoke, R, h, level, n }) {
  const face = [[0.205, h * 0.7], [0.16, h * 0.68], [0.09, h * 0.74], [0.03, h * 0.7]]; add('chrome', lathe(level ? face : [[R, h * 0.85], [0.01, h * 0.7]]));
  if (!level) return; const k = level > 1 ? 24 : 7; for (let i = 0; i < k; i++) { const a = i * 6.2832 / k; spoke('chrome', [[0.2, a, 0.5 * 0.2 * 6.2832 / k * 0.96, h * 0.7, 0.02], [0.235, a, 0.5 * 0.235 * 6.2832 / k * 0.55, h * 0.75, 0.025], [R - 0.01, a, 0.5 * R * 6.2832 / k * 0.72, h * 0.9, 0.03]]); }
} }, level);
