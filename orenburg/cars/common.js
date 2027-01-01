// Parts that every detailed car shares.
import * as THREE from 'three';
import { band, block, fromGeometry, inset, mirror, mix, move, range, rect, sheet, side, smooth, split, sweep } from '../bodies.js';

/** Wheel well, seen past the tyre. */
export function arch(C, part, z, R, inner = 0.42) {
  if (!C.fine) { if (C.level) C.put('dark', sheet([0, 1].map(k => range(8, 0, Math.PI).map(a => [mix(C.s.W / 2 - 0.1, inner, k), C.s.r + Math.sin(a) * (R + 0.01), z + Math.cos(a) * (R + 0.01)])), 60)); return; } const q = R + 0.012, t = range(C.fine ? 25 : 9, -0.35, Math.PI + 0.35);
  C.put('dark', smooth(part.edge.flatMap(([a, b]) => { const c = [inner, a[1], a[2]], d = [inner, b[1], b[2]]; return [[a, b, c], [b, d, c]]; }), 50));
  C.put('dark', sheet([0, 1].map(k => t.map(a => [inner + 0.01, C.s.r + Math.sin(a) * q * (1 - k), z + Math.cos(a) * q * (1 - k)])), 60, true));
}
export function under(C, y, w) { const [a, b] = C.s.ax, R = C.s.r + 0.08, L = C.s.L / 2; C.put('dark', new THREE.BoxGeometry(w * 2, 0.06, b - a - R * 2), move(0, y + 0.03, (a + b) / 2), true); C.put('dark', new THREE.BoxGeometry(w * 1.3, 0.06, L - 0.5 + a - R), move(0, y + 0.06, (-L + 0.5 + a - R) / 2), true); C.put('dark', new THREE.BoxGeometry(w * 1.3, 0.06, L - 0.35 - b - R), move(0, y + 0.1, (L - 0.35 + b + R) / 2), true); C.put('dark', new THREE.BoxGeometry(0.84, 0.25, L * 1.6), move(0, y + 0.16, 0), true); }
/** Door mirror on a stalk. */
export function doorMirror(C, x, y, z, { w = 0.118, h = 0.068, paint = 'paint', cap, low } = {}) {
  if (!C.fine) { C.put(paint, block(w * 2, h * 2, 0.12, 0.01), move(x + 0.09, y + 0.055, z)); return; }
  const fine = C.fine, n = fine ? 9 : 4, sec = (k, w, h) => range((fine ? 17 : 7)).map(t => { const a = t * 6.2832, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.55 * w * k, Math.sign(s) * Math.abs(s) ** 0.6 * h * k]; });
  const rows = range(n).map(t => { const k = Math.sqrt(Math.max(0, 1 - (1 - t) ** 2.6)); return sec(k, w, h).map(([a, b]) => [x + 0.09 + a, y + 0.055 + b + a * 0.08, z - 0.085 + t * 0.125]); });
  { const q = sheet(rows, 50, true), m = y + 0.055 - h * 0.25; if (low) { const t = split(q, v => m - v[1] + (v[0] - x - 0.09) * 0.1); C.put(paint, t.inn); C.put(low, t.out); } else C.put(paint, q); } if (cap && fine) C.put(cap, sweep([[x - 0.02, y + 0.03, z - 0.075], [x + 0.09, y + 0.035, z - 0.09], [x + 0.19, y + 0.045, z - 0.06]], rect(0.012, 0.012))); C.put(fine ? 'mirror' : 'chrome', sheet([rows.at(-1).map(p => [p[0], p[1], p[2] - 0.006]), rows.at(-1).map(() => [x + 0.09, y + 0.055, z + 0.034])], 50, true));
  if (fine) for (const [a, b] of [[0.0, 0.005], [0.05, 0.03]]) C.put('gloss', sweep([[x - 0.12, y - 0.045 + b * 0.4, z + 0.02 - a], [x - 0.02, y - 0.02 + b * 0.3, z - a * 0.7], [x + 0.07, y + 0.0 + b * 0.3, z - 0.02 - a * 0.5]], rect(0.03, 0.016, 0.005)));
}
export function bmw(C, view, y, R) { const put = (k, g, c, l) => C.stick(k, g, view, 0, y, l, { one: true, color: c }); put('trim', new THREE.CylinderGeometry(R, R, 0.006, 32).rotateX(Math.PI / 2), '#0b0b0c', 0.002); put('chrome', new THREE.TorusGeometry(R, 0.0022, 6, 36), undefined, 0.005); put('chrome', new THREE.TorusGeometry(R * 0.6, 0.0016, 6, 30), undefined, 0.006); for (let i = 0; i < 4; i++) put('trim', new THREE.CircleGeometry(R * 0.6, 10, i * Math.PI / 2, Math.PI / 2), i % 2 ? '#1f6fc4' : '#f2f2f2', 0.0062); }


/** Front and rear screens, side glass with posts, roof lining. o: { wall, lid, ws, rw, dlo, posts: [[z, half width, lean]], trim, paint, roof, post } */
export function glasshouse(C, o) {
  let { wall } = o; const paint = o.paint || 'paint', f0 = side(o.dlo, 0.3); let p = C.window(wall, o.ws, 0.035); wall = p.out; if (o.rw) { p = C.window(wall, o.rw, 0.035, 0.004, o.tint ? 'tint' : 'glass'); wall = p.out; }
  for (const d of [o.dlo, ...(o.more || [])]) {
    const f = side(d, 0.3), pane = o.tint && d !== o.dlo ? 'tint' : 'glass'; p = C.cut(wall, f); wall = p.out; if (!C.fine) { C.put('glass', p.inn); continue; }
    C.put(o.trim || 'gloss', band(p.edge, [[-0.004, -0.006], [-0.002, 0.004], [0.006, 0.006], [o.wide || 0.012, 0.003], [o.wide || 0.012, 0]])); C.put('seam', band(p.edge, [[-0.016, 0.0008], [-0.003, 0.0008]]));
    const post = v => Math.max(Math.min(...o.posts.map(([z, w, k = 0.08]) => Math.abs(v[2] - z - (v[1] - o.belt) * k) - w)), f(v)), q = split(p.inn, post, 0.002, 0.014); C.put(o.post || 'gloss', inset(q.inn, 0.001)); C.put(pane, inset(q.out, 0.006));
  }
  C.put(paint, wall); C.put(o.roof || paint, o.lid); if (C.fine) for (const t of [o.tint ? wall.filter(t => t[0][2] < 0.3) : wall, o.lid]) C.put('inner', inset(t, 0.03, true), undefined, false, o.lining || '#2b2b2c');
}
/** Lettering on both flanks that reads the right way on each. */
export function sideText(C, kind, skin, z, y, lift, opt = {}) { C.stick(kind, skin, 'side', z, y, lift, { ...opt, one: true }); const put = C.put; C.put = (k, g, m, one, c) => { const e = m.elements, q = g.map(t => t.map(v => { const f = (x, y, z, w) => [0, 1, 2].map(i => e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i] * w); return [...f(v[0], v[1], v[2], 1), ...f(v[3], v[4], v[5], 0)]; })); put.call(C, k, mirror(q), undefined, true, c); }; C.stick(kind, mirror(skin), 'side', z, y, lift, opt); C.put = put; }
/** Doors, flaps and lids as closed outlines: cuts the skin and draws the gap. */
export function panels(C, skin, list, kind = 'paint', w) { if (C.fine) for (const f of list) { const p = C.cut(skin, f); C.gap(p.edge, w); C.put(kind, p.inn); skin = p.out; } return skin; }
/** Pull handles. */
export function handles(C, list, y, { kind = 'paint', len = 0.21, strip } = {}) { if (!C.fine) return; for (const z of list) { const h = C.hit('side', z, y); if (!h) continue; const [[x]] = h; C.put('seam', sheet([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => C.hit('side', z + a * 0.075, y - 0.012 + b * 0.022)[0].map((q, i) => q + (i ? 0 : 0.001))).reduce((r, q, i) => (i % 2 ? r.at(-1).push(q) : r.push([q]), r), []), 40, true)); C.put(kind, sweep([[x - 0.006, y, z - len / 2], [x + 0.028, y, z - len / 2 + 0.035], [x + 0.034, y, z], [x + 0.028, y, z + len / 2 - 0.035], [x - 0.006, y, z + len / 2]], rect(0.014, 0.032, 0.004))); if (strip) C.put(strip, sweep([[x + 0.036, y, z - len / 2 + 0.04], [x + 0.042, y, z], [x + 0.036, y, z + len / 2 - 0.04]], rect(0.003, 0.008))); } }
/** Lamp behind clear glass. `draw(back, mid)` paints onto two skins behind the glass. */
export function lamp(C, skin, f, { deep = 0.03, glass = 'lens', back = 'gloss', far = 'head', draw } = {}) { const p = C.cut(skin, f); if (!C.fine) { C.put(far, p.inn); return p.out; } C.put(glass, p.inn); const fl = inset(p.inn, deep); C.put(back, fl); C.put(back, band(p.edge, [[0, -deep], [0, 0]])); C.put('seam', band(p.edge, [[-0.002, 0.0006], [0.005, 0.0006]])); draw?.(inset(p.inn, deep * 0.94), inset(p.inn, deep * 0.55)); return p.out; }
export const paintOn = (C, kind, skin, s) => C.put(kind, split(skin, v => s.d(v[0], v[1])).inn);
