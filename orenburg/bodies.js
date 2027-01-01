// Workshop for detailed cars. A skin is a list of triangles; a corner is [x, y, z, nx, ny, nz].
// The right half is modelled and mirrored. Openings (glass, lamps, grilles, arches) are really cut out of the skin.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const range = (n, a = 0, b = 1) => Array.from({ length: n }, (_, i) => mix(a, b, i / (n - 1)));
export const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

/** Smooth curve through [x, y] points that never overshoots. */
export function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i + 1 < n; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(!i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, q = t * t, c = q * t;
    return (2 * c - 3 * q + 1) * pts[i][1] + (c - 2 * q + t) * h * m[i] + (3 * q - 2 * c) * pts[i + 1][1] + (c - q) * h * m[i + 1];
  };
}

/** Flat outline with rounded corners: points [x, y, radius?]; `d` is the distance, negative inside. */
export function shape(list, r = 0.015) {
  const out = [], n = list.length;
  list.forEach((p, i) => {
    const a = list[(i + n - 1) % n], b = list[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(p[2] ?? r, la * 0.48, lb * 0.48);
    if (q < 0.002) return out.push([p[0], p[1]]);
    const s = [mix(p[0], a[0], q / la), mix(p[1], a[1], q / la)], e = [mix(p[0], b[0], q / lb), mix(p[1], b[1], q / lb)], k = q > 0.05 ? 7 : 4;
    for (let j = 0; j <= k; j++) { const t = j / k, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); }
  });
  const x0 = Math.min(...out.map(p => p[0])), x1 = Math.max(...out.map(p => p[0])), y0 = Math.min(...out.map(p => p[1])), y1 = Math.max(...out.map(p => p[1]));
  const d = (x, y) => {
    const bx = Math.max(x0 - x, x - x1), by = Math.max(y0 - y, y - y1); if (bx > 0.25 || by > 0.25) return Math.max(bx, by);
    let best = 1e9, inside = false;
    for (let i = 0, j = out.length - 1; i < out.length; j = i++) {
      const [ax, ay] = out[j], [cx, cy] = out[i], ex = cx - ax, ey = cy - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = x - ax - ex * t, dy = y - ay - ey * t;
      best = Math.min(best, dx * dx + dy * dy); if ((ay > y) !== (cy > y) && x < ex * (y - ay) / ey + ax) inside = !inside;
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best);
  };
  /** Pieces of the line x = v (axis 0) or y = v (axis 1) that lie inside. */
  const span = (axis, v) => { const c = []; for (let i = 0, j = out.length - 1; i < out.length; j = i++) { const a = out[j], b = out[i]; if ((a[axis] > v) !== (b[axis] > v)) c.push(mix(a[1 - axis], b[1 - axis], (v - a[axis]) / (b[axis] - a[axis]))); } return c.sort((p, q) => p - q); };
  return { pts: out, d, span, x0, x1, y0, y1 };
}
shape.box = (x, y, w, h) => Math.max(Math.abs(x) - w, Math.abs(y) - h);
export const ring = (x, y, r, k = 1) => ({ d: (u, v) => Math.hypot(u - x, (v - y) / k) - r, pts: range(33).map(t => [x + r * Math.cos(t * 6.2832), y + r * k * Math.sin(t * 6.2832)]) });
export const side = (s, x0 = 0.35) => p => Math.max(s.d(p[2], p[1]), x0 - p[0]);
export const front = (s, z1 = -1.2) => p => Math.max(s.d(p[0], p[1]), p[2] - z1);
export const rear = (s, z0 = 1.2) => p => Math.max(s.d(p[0], p[1]), z0 - p[2]);
export const over = s => p => s.d(p[0], p[2]);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const key = p => `${Math.round(p[0] * 2e3)},${Math.round(p[1] * 2e3)},${Math.round(p[2] * 2e3)}`;

/** Triangles with normals smoothed across every edge softer than `angle` degrees. */
export function smooth(tris, angle = 38) {
  const map = new Map(), cos = Math.cos(angle * Math.PI / 180), faces = [];
  for (const t of tris) { const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), l = Math.hypot(...n); if (l < 1e-9) continue; const f = { t, n, u: [n[0] / l, n[1] / l, n[2] / l] }; faces.push(f); for (const p of t) { const k = key(p); map.has(k) ? map.get(k).push(f) : map.set(k, [f]); } }
  return faces.map(f => f.t.map(p => { const s = [0, 0, 0]; for (const g of map.get(key(p))) if (dot(g.u, f.u) > cos) { s[0] += g.n[0]; s[1] += g.n[1]; s[2] += g.n[2]; } return [p[0], p[1], p[2], ...unit(s)]; }));
}
/** Sheet from rows of points. */
export function sheet(rows, angle, flip) {
  const t = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1]; flip ? t.push([a, b, c], [b, d, c]) : t.push([a, c, b], [b, c, d]); }
  return smooth(t, angle);
}
/** Corners on the middle plane look straight ahead, so both halves meet without a crease. */
const centred = s => { for (const t of s) for (const v of t) if (v[0] < 1e-5) { v[0] = 0; const l = Math.hypot(v[4], v[5]) || 1; v[3] = 0; v[4] /= l; v[5] /= l; } return s; };
export const fromGeometry = (g, m) => { const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); const p = q.attributes.position.array, n = q.attributes.normal.array, out = []; for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map(k => [p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2]])); return out; };
export const toGeometry = s => { const p = new Float32Array(s.length * 9), n = new Float32Array(s.length * 9); let i = 0; for (const t of s) for (const v of t) { p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; n[i] = v[3]; n[i + 1] = v[4]; n[i + 2] = v[5]; i += 3; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g; };
export const mirror = s => s.map(t => [t[0], t[2], t[1]].map(v => [-v[0], v[1], v[2], -v[3], v[4], v[5]]));
/** Skin pushed in by d (out when negative), turned over when asked. */
export const inset = (s, d, flip) => s.map(t => { const q = t.map(v => [v[0] - v[3] * d, v[1] - v[4] * d, v[2] - v[5] * d, ...(flip ? [-v[3], -v[4], -v[5]] : [v[3], v[4], v[5]])]); return flip ? [q[0], q[2], q[1]] : q; });

/** Cuts a skin along f = 0. `edge` holds the cut line, the inside on its left. */
export function split(skin, f, tol = 0.0012, least = 0.008) {
  const inn = [], out = [], edge = [];
  const half = (a, b, t = 0.5) => { const v = a.map((q, i) => mix(q, b[i], t)), n = unit(v.slice(3, 6)); v[3] = n[0]; v[4] = n[1]; v[5] = n[2]; return v; };
  const go = (t, d, deep) => {
    const e = [0, 1, 2].map(i => Math.hypot(...sub(t[i], t[(i + 1) % 3]))), big = Math.max(...e), near = Math.min(...d.map(Math.abs));
    if (near > big) return (d[0] < 0 ? inn : out).push(t);
    if (big > least && deep < 14) {
      const mids = [0, 1, 2].map(i => half(t[i], t[(i + 1) % 3])), dm = mids.map(f), off = dm.map((q, i) => Math.abs(q - (d[i] + d[(i + 1) % 3]) / 2)), k = off.indexOf(Math.max(...off));
      const c = f(half(mids[0], t[2], 1 / 3)), flat = (d[0] + d[1] + d[2]) / 3;
      if (off[k] > tol || Math.abs(c - flat) > tol) { const i = e.indexOf(big), A = i, B = (i + 1) % 3, C = (i + 2) % 3; go([t[A], mids[i], t[C]], [d[A], dm[i], d[C]], deep + 1); go([mids[i], t[B], t[C]], [dm[i], d[B], d[C]], deep + 1); return; }
    }
    if (d.every(q => q < 0)) return inn.push(t); if (d.every(q => q >= 0)) return out.push(t);
    const I = [], O = []; let p, q;
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; (d[i] < 0 ? I : O).push(t[i]); if ((d[i] < 0) !== (d[j] < 0)) { const m = half(t[i], t[j], d[i] / (d[i] - d[j])); I.push(m); O.push(m); d[i] < 0 ? p = m : q = m; } }
    for (const [l, to] of [[I, inn], [O, out]]) for (let i = 1; i + 1 < l.length; i++) to.push([l[0], l[i], l[i + 1]]);
    if (Math.hypot(...sub(p, q)) > 1e-6) edge.push([p, q]);
  };
  for (const t of skin) go(t, t.map(f), 0);
  return { inn, out, edge };
}
/** Profile [[outwards, height], …] drawn along a cut line: trims, gaps, lips, recess walls. */
export function band(edge, prof, angle = 50) {
  const at = new Map(), keep = edge.filter(([p, q]) => Math.hypot(...sub(p, q)) > 2e-4);
  for (const [p, q] of keep) { const e = unit(sub(q, p)); for (const v of [p, q]) { const o = unit(cross(e, v.slice(3, 6))), k = key(v), s = at.get(k); s ? s.push(o) : at.set(k, [o]); } }
  const way = v => { const l = at.get(key(v)), s = unit([0, 1, 2].map(i => l.reduce((a, o) => a + o[i], 0))), c = clamp(dot(s, l[0]), 0.5, 1); return s.map(q => q / c); };
  const t = [];
  for (const [p, q] of keep) { const a = way(p), b = way(q), P = prof.map(([o, h]) => [0, 1, 2].map(i => p[i] + a[i] * o + p[i + 3] * h)), Q = prof.map(([o, h]) => [0, 1, 2].map(i => q[i] + b[i] * o + q[i + 3] * h)); for (let i = 0; i + 1 < prof.length; i++) t.push([P[i], P[i + 1], Q[i]], [P[i + 1], Q[i + 1], Q[i]]); }
  const out = smooth(t, angle); out.trim = true; return out;
}
/** Section [[across, up], …] swept along points; `up` is the direction of its second axis. */
export function sweep(path, sec, up = [0, 1, 0], { closed = false, caps = true, angle = 40, scale } = {}) {
  if (path.length < 2) return [];
  const n = path.length, rows = path.map((p, i) => {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = unit(sub(b, a)), u0 = typeof up === 'function' ? up(i) : up, s = unit(cross(t, u0)), u = cross(s, t), k = scale ? scale(i / (n - 1)) : 1;
    return [...sec, sec[0]].map(([x, y]) => [0, 1, 2].map(j => p[j] + (s[j] * x + u[j] * y) * k));
  });
  if (closed) rows.push(rows[0]);
  const t = []; for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < sec.length; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1]; t.push([a, b, c], [b, d, c]); }
  if (caps && !closed) for (const [r, f] of [[rows[0], 1], [rows.at(-1), 0]]) for (let i = 1; i + 1 < sec.length; i++) t.push(f ? [r[0], r[i + 1], r[i]] : [r[0], r[i], r[i + 1]]);
  let vol = 0; for (const [a, b, c] of t) vol += dot(a, cross(b, c)); return smooth(vol < 0 ? t.map(([a, b, c]) => [a, c, b]) : t, angle);
}
export const rect = (w, h, c = 0) => c ? [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]] : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
export const disc = (r, n = 10, k = 1) => range(n + 1).slice(0, n).map(t => [r * Math.cos(t * 6.2832), r * k * Math.sin(t * 6.2832)]);
export const move = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
/** Block with rounded edges. */
export function block(w, h, d, r = 0.02, seg = 2) { const x = w / 2 - r, y = h / 2 - r, c = Math.min(x * 0.9, y * 0.9, r * 1.2), q = new THREE.Shape(c < 0.008 ? [[-x, -y], [x, -y], [x, y], [-x, y]].map(p => new THREE.Vector2(...p)) : [[x - c, y - c, 0], [c - x, y - c, 1], [c - x, c - y, 2], [x - c, c - y, 3]].flatMap(([u, v, k]) => range(seg + 1).map(t => new THREE.Vector2(u + Math.cos((k + t) * 1.5708) * c, v + Math.sin((k + t) * 1.5708) * c)))); const g = toGeometry(smooth(fromGeometry(new THREE.ExtrudeGeometry(q, { depth: Math.max(0.001, d - r * 2), bevelThickness: r, bevelSize: r, bevelSegments: seg }).translate(0, 0, r - d / 2)), 50)); g.userData.box = [w, h, d]; return g; }
const soft = block;
/** Plate cut to an outline, lying in the xy plane and looking to +z. */
export const plate = (pts, depth, bevel = 0.003) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, bevelEnabled: bevel > 0 });

const FONT = { U: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1]], M: [[0, 0, 0, 1], [0, 1, 0.5, 0.3], [0.5, 0.3, 1, 1], [1, 1, 1, 0]], A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.35, 0.8, 0.35]], Y: [[0, 1, 0.5, 0.5], [1, 1, 0.5, 0.5], [0.5, 0.5, 0.5, 0]], B: [[0, 0, 0, 1], [0, 1, 0.8, 0.95], [0.8, 0.95, 0.8, 0.55], [0, 0.52, 0.9, 0.5], [0.9, 0.5, 0.9, 0.05], [0, 0, 0.9, 0.03]], C: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]], G: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 0.5], [1, 0.5, 0.55, 0.5]], L: [[0, 1, 0, 0], [0, 0, 0.9, 0]], E: [[0, 0, 0, 1], [0, 1, 0.9, 1], [0, 0.5, 0.8, 0.5], [0, 0, 0.9, 0]], S: [[1, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [1, 0, 0, 0]], P: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0.5], [1, 0.5, 0, 0.5]], R: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0.5], [1, 0.5, 0, 0.5], [0.4, 0.5, 1, 0]], I: [[0.5, 0, 0.5, 1]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]], D: [[0, 0, 0, 1], [0, 1, 0.8, 1], [0.8, 1, 1, 0.75], [1, 0.75, 1, 0.25], [1, 0.25, 0.8, 0], [0.8, 0, 0, 0]], V: [[0, 1, 0.5, 0], [0.5, 0, 1, 1]], 0: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]], 3: [[0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0], [0.2, 0.5, 1, 0.5]], 4: [[0, 1, 0, 0.4], [0, 0.4, 1, 0.4], [0.75, 1, 0.75, 0]], 5: [[1, 1, 0.1, 1], [0.1, 1, 0, 0.58], [0, 0.58, 0.65, 0.62], [0.65, 0.62, 1, 0.42], [1, 0.42, 1, 0.2], [1, 0.2, 0.65, 0], [0.65, 0, 0, 0.03]], 8: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0], [0, 0.5, 1, 0.5]], 6: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 0.5], [1, 0.5, 0, 0.5]] };
/** Raised letters in the xy plane, centred, looking to +z. */
export function letters(text, h, k = 0.62, gap = 0.28, thick = 0.15) {
  const w = h * k, t = [], all = text.length * w + (text.length - 1) * h * gap; let x = -all / 2;
  for (const c of text) { for (const [a, b, e, f] of FONT[c] || []) { const X = (a + e) / 2 * w + x, Y = ((b + f) / 2 - 0.5) * h, l = Math.hypot((e - a) * w, (f - b) * h); t.push(...fromGeometry(new THREE.BoxGeometry(l + h * thick * 0.9, h * thick, 0.006), move(X, Y, 0.002, 0, 0, Math.atan2((f - b) * h, (e - a) * w)))); } x += w + h * gap; }
  return t;
}
/** Three-pointed star in a ring. */
export function star(r, fine = true) {
  const t = fromGeometry(new THREE.TorusGeometry(r * 0.93, r * 0.075, fine ? 8 : 4, fine ? 36 : 14));
  for (let i = 0; i < 3; i++) { const a = i * 2.0944 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), tip = [c * r * 0.93, s * r * 0.93, 0], f = [0, 0, r * 0.16], m = q => [Math.cos(a + q) * r * 0.2, Math.sin(a + q) * r * 0.2, 0]; t.push(...smooth([[tip, m(1.0472), f], [tip, f, m(-1.0472)]], 1)); }
  return t;
}

/** Plan outline of a rounded box: a = 0 front middle, 0.5 tail middle. Corner sharpness nf at the front, nr at the tail. */
function outline(nf, nr) {
  const d = [[0, -1]], at = [0];
  for (let i = 1; i <= 1200; i++) { const t = -Math.PI / 2 + Math.PI * i / 1200, c = Math.cos(t), s = Math.sin(t), n = s < 0 ? nf : nr; d.push([Math.max(0, c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)]); const ex = (d[i][0] - d[i - 1][0]) * 0.5, ez = d[i][1] - d[i - 1][1]; at.push(at[i - 1] + Math.hypot(ex, ez) + 0.35 * Math.min(Math.abs(ex), Math.abs(ez)) * 4); }
  d[1200][0] = 0;
  return a => { const q = clamp(a * 2, 0, 1) * at[1200]; let lo = 0, hi = 1200; while (hi - lo > 1) { const m = (lo + hi) >> 1; at[m] <= q ? lo = m : hi = m; } const t = (q - at[lo]) / (at[hi] - at[lo] || 1); return [mix(d[lo][0], d[hi][0], t), mix(d[lo][1], d[hi][1], t)]; };
}

/**
 * One car under construction.
 * form: { low(z), edge(z), width(z, y, s), nose(x, y), tail(x, y), top(x, z, u), nf, nr, rows }
 * cab: { zf(t, x), zr(t, x), w0(z), w1(z), lean(t), base(x, z), roof(z), drop, nf, nr }
 */
export class Car {
  constructor(spec, level) { this.s = spec; this.level = level; this.fine = level > 1; this.b = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] }; this.tol = this.fine ? 0.0012 : level ? 0.04 : 0.1; this.least = this.fine ? 0.01 : level ? 0.24 : 0.55; }
  /** Adds a skin or geometry; the mirrored twin comes along unless `one`. */
  put(kind, g, m, one = false, color) {
    if (!this.fine) { // far away: no trims, plain boxes, nothing tiny
      if (kind === 'lens' || kind === 'inner' || kind === 'seam' || (g.trim && (kind !== 'chrome' || !this.level))) return; if (['gloss', 'carbon', 'rubber', 'trim', 'matt'].includes(kind)) kind = 'dark'; if (kind === 'tint') kind = 'glass'; if (kind === 'mirror') kind = 'chrome'; color = undefined; if (g.userData?.box) g = new THREE.BoxGeometry(...g.userData.box);
    }
    let s = Array.isArray(g) ? g : fromGeometry(g); if (!this.fine && s.length) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const t of s) for (const p of t) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (big < (this.level ? 0.13 : 0.3) && !(this.level && /head|tail/.test(kind))) return; } if (m) { const q = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), flip = m.determinant() < 0; s = s.map(t => { const r = t.map(p => { const a = v.set(p[0], p[1], p[2]).applyMatrix4(m).toArray(), n = v.set(p[3], p[4], p[5]).applyMatrix3(q).normalize().toArray(); return [...a, ...n]; }); return flip ? [r[0], r[2], r[1]] : r; }); }
    if (!s.length) return;
    const l = this.b[kind] ||= []; l.push([toGeometry(s), undefined, color]); if (!one) l.push([toGeometry(mirror(s)), undefined, color]);
  }
  cut(skin, f) { return split(skin, f, this.tol, this.least); }
  /** Lower body: side and ends, and the bonnet–deck surface. */
  body(f) {
    this.f = f; const N = this.fine ? f.n || 84 : this.level ? 13 : 8, rows = f.rows, out = outline(f.nf || 5, f.nr || 5), us = range(N + 1, 0, 0.5);
    const full = z => f.width(z, f.edge(z), 1), brim = this.brim = (x, z) => f.top(x, z, Math.min(1, Math.abs(x) / full(z)));
    const pt = (a, h) => { const [ox, oz] = out(a); let x = ox * 0.9, z = oz * this.s.L / 2, y = 0; for (let i = 0; i < 5; i++) { y = mix(f.low(z), brim(x, z), h); z = oz < 0 ? -oz * f.nose(x, y) : oz * f.tail(x, y); x = ox * f.width(z, y, h); } return [x, y, z]; };
    this.pt = pt; this.ao = test => { let lo = 0, hi = 0.5; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; test(pt(m, 0.6)) ? hi = m : lo = m; } return lo; };
    /** Point on the side or ends at height y. */
    this.on = (a, y) => { let h = 0.5; for (let i = 0; i < 5; i++) { const q = pt(a, h); h = clamp((y - f.low(q[2])) / (brim(q[0], q[2]) - f.low(q[2])), 0, 1); } return pt(a, h); };
    const shell = sheet(rows.map(h => us.map(a => pt(a, h))), f.angle), rim = us.map(a => pt(a, 1)), K = this.fine ? 11 : this.level ? 3 : 2;
    const top = sheet(range(K).map(q => { const k = 1 - q ** (f.topw || 1.25); return rim.map(p => { return [p[0] * k, k > 0.999 ? p[1] : brim(p[0] * k, p[2]), p[2]]; }); }), f.angle);
    return { shell: centred(shell), top: centred(top) };
  }
  /** Glasshouse walls and roof. */
  cabin(c) {
    const N = this.fine ? c.n || 50 : this.level ? 9 : 7, out = outline(c.nf || 4.5, c.nr || 4.5), us = range(N + 1, 0, 0.5), mid = (c.zf(0, 0) + c.zr(0, 0)) / 2;
    const edge = (a, t) => { const [ox, oz] = out(a), z = mix(mid, oz < 0 ? c.zf(t, ox) : c.zr(t, ox), Math.abs(oz)); return [ox, z]; };
    const pt = (a, t) => { const [ox, z] = edge(a, t), [, z0] = edge(a, 0), [, z1] = edge(a, 1), x0 = ox * c.w0(z0), x1 = ox * c.w1(z1), y0 = c.base(x0, z0), y1 = c.roof(z1) - c.drop * Math.abs(ox) ** (c.dp || 3); return [mix(x0, x1, c.lean(t)), mix(y0, y1, t), z]; };
    this.ct = pt; this.cz = (z, t) => { let lo = 0, hi = 0.5; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; pt(m, t)[2] > z ? hi = m : lo = m; } return pt(lo, t); };
    const ts = this.fine ? [0, 0.04, ...range(10, 0.1, 0.9), 0.94, 0.97, 1] : this.level ? [0, 0.08, 0.92, 1] : [0, 1];
    const wall = ts.map(t => us.map(a => pt(a, t))), rim = us.map(a => pt(a, 1)), K = this.fine ? 9 : this.level ? 3 : 2;
    // Round the edge between wall and roof by letting the roof start steep.
    const roof = range(K).map(q => { const k = 1 - q ** 1.35; return rim.map((p, i) => { const ox = out(us[i])[0]; return [p[0] * k, c.roof(p[2]) - c.drop * (Math.abs(ox) * k) ** (c.dp || 3), p[2]]; }); });
    return { wall: centred(sheet(wall, c.angle || 42)), roof: centred(sheet(roof, c.angle || 42)), foot: shape([[0, pt(0, 0)[2]], ...us.filter((_, i) => i % 3 === 0).map(a => pt(a, 0)).map(p => [p[0], p[2]]), [0, pt(0.5, 0)[2]], [-0.6, pt(0.5, 0)[2]], [-0.6, pt(0, 0)[2]]], 0) };
  }
  /** Remember a skin for `hit`. */
  target(...skins) { this.aim = skins.flat(); }
  /** First surface seen from a side: view front|rear|side|top at two plane coordinates → [point, normal]. */
  hit(view, u, v) {
    const [I, J, K, S] = { front: [0, 1, 2, -1], rear: [0, 1, 2, 1], side: [2, 1, 0, 1], top: [0, 2, 1, 1] }[view]; let best = null, far = -1e9;
    for (const t of this.aim) {
      const [a, b, c] = t; if (Math.min(a[I], b[I], c[I]) > u || Math.max(a[I], b[I], c[I]) < u || Math.min(a[J], b[J], c[J]) > v || Math.max(a[J], b[J], c[J]) < v) continue;
      const e = (b[J] - c[J]) * (a[I] - c[I]) + (c[I] - b[I]) * (a[J] - c[J]); if (Math.abs(e) < 1e-12) continue;
      const p = ((b[J] - c[J]) * (u - c[I]) + (c[I] - b[I]) * (v - c[J])) / e, q = ((c[J] - a[J]) * (u - c[I]) + (a[I] - c[I]) * (v - c[J])) / e, r = 1 - p - q; if (p < -1e-4 || q < -1e-4 || r < -1e-4) continue;
      const w = (p * a[K] + q * b[K] + r * c[K]) * S; if (w > far) { far = w; best = [0, 1, 2, 3, 4, 5].map(i => p * a[i] + q * b[i] + r * c[i]); }
    }
    return best && [best.slice(0, 3), unit(best.slice(3))];
  }
  /** Places something modelled in the xy plane (looking to +z) onto the surface. */
  stick(kind, g, view, u, v, lift = 0, { one = false, color, spin = 0, flat = false } = {}) {
    let h = this.hit(view, view === 'side' ? u : Math.abs(u), v); if (!h) return; if (u < 0 && view !== 'side') h = h.map(([a, b, c]) => [-a, b, c]); const n = flat ? { front: [0, 0, -1], rear: [0, 0, 1], side: [1, 0, 0], top: [0, 1, 0] }[view] : h[1], Z = new THREE.Vector3(...n), up = new THREE.Vector3(0, view === 'top' ? 0 : 1, view === 'top' ? -1 : 0), X = up.clone().cross(Z).normalize(), Y = Z.clone().cross(X);
    const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...h[0].map((q, i) => q + n[i] * lift)).multiply(new THREE.Matrix4().makeRotationZ(spin)); this.put(kind, g, m, one, color);
  }
  /** Gap between panels along a cut line. */
  gap(edge, w = 0.0045) { if (this.fine) this.put('seam', band(edge, [[-w / 2, 0.0006], [w / 2, 0.0006]])); }
  /** Opening with walls and a floor `deep` behind the surface; returns the floor skin. */
  recess(part, deep, kind = 'dark', walls = kind) { const floor = inset(part.inn, this.fine ? deep : 0.002); this.put(kind, floor); if (this.fine) this.put(walls, band(part.edge, [[0, -deep], [0, 0]])); return floor; }
  /** Cuts a window: glass set slightly in, with a black printed border. Returns what is left. */
  window(skin, f, rim = 0.02, deep = 0.004, pane = 'glass') {
    const p = this.cut(skin, f); if (!this.fine) { this.put('glass', p.inn); return p; }
    const q = split(p.inn, v => f(v) + rim, 0.002, 0.014); this.put(pane, inset(q.inn, deep)); this.put('gloss', inset(q.out, deep)); this.put('gloss', band(p.edge, [[0, -deep], [0, 0]])); return p;
  }
  /** Row of points on the surface between two plane positions. */
  trace(view, u0, v0, u1, v1, n = 8, lift = 0) { return range(n).map(t => this.hit(view, mix(u0, u1, t), mix(v0, v1, t))).filter(Boolean).map(([p, m]) => p.map((q, i) => q + m[i] * lift)); }
  /** Section [[outwards, up], …] carried along the body outline from a0 to a1 at height y. */
  skirt(kind, a0, a1, y, sec, { n = 40, one = false, scale, angle = 40 } = {}) {
    n = this.fine ? n : this.level ? Math.max(4, n >> 3) : 3; const P = range(n, a0, a1).map(a => { const p = this.on(a, typeof y === 'function' ? y(a) : y), e = 0.004, q = this.on(a - e, p[1]), r = this.on(a + e, p[1]), t = unit([r[0] - q[0], 0, r[2] - q[2]]); return { p, o: [t[2], 0, -t[0]] }; });
    const rows = P.map(({ p, o }, i) => { const k = scale ? scale(i / (n - 1)) : 1 ; return [...sec, sec[0]].map(([x, h]) => [Math.max(0, p[0] + o[0] * x * k), p[1] + h * k, p[2] + o[2] * x * k]); }), t = [];
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i < sec.length; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1]; t.push([a, b, c], [b, d, c]); }
    for (const [r, f] of [[rows[0], 1], [rows[n - 1], 0]]) for (let i = 1; i + 1 < sec.length; i++) t.push(f ? [r[0], r[i + 1], r[i]] : [r[0], r[i], r[i + 1]]);
    // Turn faces outwards by the winding of the section.
    let area = 0; sec.forEach((p, i) => { const q = sec[(i + 1) % sec.length]; area += p[0] * q[1] - q[0] * p[1]; }); this.put(kind, smooth(area > 0 ? t : t.map(([a, b, c]) => [a, c, b]), angle), undefined, one);
  }
  result(plates) { for (const k in this.b) if (!this.b[k].length) delete this.b[k]; return { parts: this.b, plates }; }
}

/** Seats, dashboard, wheel and trim behind the glass. */
export function interior(C, { floor, belt, dash, seats, back, rows = 1, w, colour = '#2a2622', front: z0, rear: z1, screens = true, top }) {
  if (!C.fine) return; const put = (c, g, ...m) => C.put('inner', g, move(...m), true, c), block = (w, h, d, q) => soft(w, h, d, q, 1);
  put('#0d0d0e', new THREE.BoxGeometry(w * 2, 0.02, z1 - z0), 0, floor, (z0 + z1) / 2);
  for (const k of [1, -1]) { put('#151516', new THREE.BoxGeometry(0.03, belt - floor, z1 - z0 - 0.85), k * w, (belt + floor) / 2, (z0 + z1) / 2 - 0.1); put(colour, block(0.05, 0.1, 1.2, 0.02), k * (w - 0.03), belt - 0.14, seats); }
  // Dashboard with a hood in front of the driver, screens and the wheel.
  put('#141415', block(w * 1.84, 0.26, 0.46, 0.06), 0, belt - 0.15, dash); put('#0b0b0c', block(w * 1.8, 0.05, 0.4, 0.02), 0, belt - 0.03, dash - 0.12, 0.06);
  if (screens) put('#05070a', block(0.66, 0.15, 0.02, 0.008), -0.2, belt + 0.05, dash + 0.2, -0.18);
  put('#161617', new THREE.TorusGeometry(0.18, 0.016, 8, 28), -0.38, belt - 0.02, dash + 0.42, -0.42); put('#161617', block(0.13, 0.09, 0.03, 0.012), -0.38, belt - 0.02, dash + 0.41, -0.42); put('#161617', new THREE.BoxGeometry(0.34, 0.03, 0.014), -0.38, belt - 0.02, dash + 0.415, -0.42);
  put('#1a1a1b', block(0.26, 0.3, 1.0, 0.04), 0, belt - 0.38, seats - 0.05);
  const seat = (x, z, k = 1) => { put(colour, block(0.5 * k, 0.16, 0.5, 0.06), x, belt - 0.5, z - 0.12); put(colour, block(0.5 * k, 0.66, 0.15, 0.06), x, belt - 0.17, z + 0.18, 0.24); put(colour, block(0.1, 0.5, 0.06, 0.025), x - 0.2 * k, belt - 0.2, z + 0.09, 0.24); put(colour, block(0.1, 0.5, 0.06, 0.025), x + 0.2 * k, belt - 0.2, z + 0.09, 0.24); put(colour, soft(0.27, 0.18, 0.11, 0.05), x, top ? top : belt + 0.25, z + 0.29, 0.2); };
  seat(0.38, seats); seat(-0.38, seats); if (back) { seat(0.4, back, 0.98); seat(-0.4, back, 0.98); put(colour, block(0.34, 0.5, 0.14, 0.05), 0, belt - 0.22, back + 0.2, 0.24); }
  put('#101011', block(w * 1.8, 0.03, 0.34, 0.01), 0, belt - 0.03, z1 - 0.25);
}

/** Tyre, rim, disc and caliper. look: { r, rim, w, et, spokes(add, R), bolt, caliper } → { turn: {kind: […]}, fixed: {…} } */
export function wheel(look, level) {
  const C = new Car({}, level), { r, w } = look, R = look.rim, n = [8, 12, 38][level], h = w / 2, lathe = (p, k = n) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), k).rotateZ(-Math.PI / 2), turn = {}, fixed = {};
  const add = (kind, g, m, color, to = turn) => { const s = Array.isArray(g) ? toGeometry(g) : g; if (!level || level === 1) { if (kind === 'rubber' || kind === 'gloss' || kind === 'trim' || kind === 'carbon' || kind === 'matt') kind = 'dark'; color = undefined; } (to[kind] ||= []).push([s, m, color]); };
  // Sidewall with a rim protector, shoulder and three grooves.
  const s = r - R, half = [[R - 0.012, h * 0.8], [R + 0.004, h * 0.9], [R + 0.01, h * 0.99], [R + s * 0.2, h * 1.03], [R + s * 0.5, h * 1.06], [R + s * 0.74, h * 1.03], [r - 0.018, h * 0.96], [r - 0.005, h * 0.87], [r, h * 0.76], ...(level > 1 ? [[r, h * 0.56], [r - 0.007, h * 0.55], [r - 0.007, h * 0.47], [r, h * 0.46], [r, h * 0.08]] : [])];
  const prof = level > 1 ? half : level ? [half[1], half[5], half[8]] : [half[1], half[8]]; add('rubber', lathe([...(level > 1 ? [1, 5, 8, 9, 10, 11, 12, 13].map(i => half[i]) : prof).map(([a, b]) => [a, -b]), ...prof.slice().reverse()]));
  const kind = look.kind || 'chrome'; if (!level) { add('dark', new THREE.CircleGeometry(R, n).rotateY(Math.PI / 2), move(h * 0.6)); }
  // Barrel and lip.
  if (level === 1) add('dark', new THREE.CircleGeometry(R, n).rotateY(Math.PI / 2), move(h * 0.3)); else if (level) { add(look.barrel || 'dark', lathe([[R - 0.03, -h * 0.9], [R - 0.045, -h * 0.2], [R - 0.03, h * 0.5], [R - 0.018, h * 0.84]])); add(look.lip || kind, lathe(level > 1 ? [[R + 0.01, h * 0.86], [R + 0.005, h * 0.935], [R - 0.008, h * 0.93], [R - 0.016, h * 0.86], [R - 0.024, h * 0.7]] : [[R + 0.005, h * 0.92], [R - 0.03, h * 0.7]])); add('dark', lathe([[0.02, -h * 0.3], [R - 0.02, -h * 0.3]], n)); }
  const spoke = (kd, pts, color) => { if (level < 2) kd = look.plain ? 'dark' : 'chrome'; // [radius, angle, half width, face x, depth]
    const sec = ([q, a, b, x, d], c = Math.min(b * 0.4, 0.006)) => { const u = Math.cos(a), v = Math.sin(a), P = (o, X) => [X, u * q - v * o, v * q + u * o]; return level > 1 ? [P(-b, x - d), P(-b, x - c), P(-b + c, x), P(b - c, x), P(b, x - c), P(b, x - d)] : [P(-b, x), P(b, x)]; }; if (level < 2) pts = [pts[0], pts.at(-1)];
    add(kd, sheet(pts.map(p => sec(p)), 30), undefined, color);
  };
  look.spokes({ add, spoke, lathe, R, h, level, n, kind });
  if (level > 1) { const cap = look.cap || 0.034; add(kind, lathe([[cap + 0.006, h * 0.5], [cap, h * 0.65 + (look.face || 0)], [0.001, h * 0.67 + (look.face || 0)]], 24)); }
  if (level > 1) {
    if (!look.closed) for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; add('chrome', new THREE.CylinderGeometry(0.009, 0.009, 0.02, 8).rotateZ(Math.PI / 2), move(h * 0.52 + (look.boltx || 0), Math.cos(a) * 0.057, Math.sin(a) * 0.057)); }
    const D = look.disc || R * 0.78, x = -h * 0.12; add(look.rotor || 'satin', lathe([[D * 0.5, x - 0.016], [D, x - 0.016], [D, x + 0.016], [D * 0.52, x + 0.016], [D * 0.5, x + 0.03], [0.05, x + 0.03]], 48), undefined, undefined, fixed);
    if (!look.closed) for (let i = 0; i < 36; i++) { const a = i * 0.17453, q = D * (0.62 + 0.13 * (i % 3)); add('dark', new THREE.CircleGeometry(0.006, 6).rotateY(Math.PI / 2), move(x + 0.0168, Math.cos(a) * q, Math.sin(a) * q)); }
    if (look.caliper) { const arc = range(9, -0.5, 0.5).map(a => a + (look.at ?? 0.1)); add('trim', sweep(arc.map(a => [x, Math.sin(a) * D * 0.86, Math.cos(a) * D * 0.86]), rect(0.1, D * 0.3, 0.012), i => [0, Math.sin(arc[i]), Math.cos(arc[i])]), undefined, look.caliper, fixed); }
  }
  return { turn, fixed };
}
