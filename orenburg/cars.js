// Car bodies as smooth shells. A shell is a stack of horizontal loops; `a` runs around the car
// (0 = nose, 0.5 = tail, right side first) and `h` runs from the sill (0) to the bonnet, belt and boot line (1).
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
/** Smooth curve through [x, y] points. */
const curve = pts => x => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], ease((x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
  return pts.at(-1)[1];
};

/** Plan outline, evenly spaced: a -> [x, z] in −1…1. */
const OUTLINE = (() => {
  const make = n => {
    const d = [[0, -1]], at = [0];
    for (let i = 1; i <= 800; i++) { const t = -Math.PI / 2 + Math.PI * i / 800, c = Math.cos(t), s = Math.sin(t); d.push([Math.max(0, c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)]); at.push(at[i - 1] + Math.hypot((d[i][0] - d[i - 1][0]) * 0.4, d[i][1] - d[i - 1][1])); }
    return a => {
      a = ((a % 1) + 1) % 1; const left = a > 0.5, q = (left ? 1 - a : a) * 2 * at[800];
      let lo = 0, hi = 800; while (hi - lo > 1) { const m = (lo + hi) >> 1; at[m] <= q ? lo = m : hi = m; }
      const t = (q - at[lo]) / (at[hi] - at[lo] || 1), p = d[lo], r = d[hi];
      return [(left ? -1 : 1) * mix(p[0], r[0], t), mix(p[1], r[1], t)];
    };
  };
  return { body: make(5), cabin: make(4.2) };
})();
/** Where on the right side the outline has this z, or on the nose (tail) this x, both as fractions. */
const find = (out, test) => { let lo = 0, hi = 0.5; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; test(out(m)) ? hi = m : lo = m; } return lo; };

/** `level` 2 is the car being driven, 1 traffic nearby, 0 parked cars. */
export function carShell(s, level = 2) {
  const fine = level > 1, bare = !level,  H = s.W / 2, Z = s.L / 2, top = curve(s.line), low = s.low, N = fine ? 132 : bare ? 44 : 64, R = fine ? 16 : bare ? 6 : 8, r = s.r + (s.arch || 0.065);
  const b = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] };
  const side = curve([[0, 0.93], [0.12, 0.975], [0.3, 0.985], [0.5, 1], [0.66, 0.985], [0.84, 0.97], [0.95, 0.93], [1, 0.885]]);
  const nose = curve(s.nose || [[0, 0.955], [0.1, 0.995], [0.38, 1], [0.55, 0.985], [0.8, 0.96], [0.94, 0.915], [1, 0.86]]);
  const tail = curve(s.tail || [[0, 0.95], [0.1, 0.99], [0.4, 1], [0.5, 0.975], [0.85, 0.962], [0.95, 0.94], [1, 0.9]]);
  const body = (a, h, out = 0) => {
    const [ox, oz] = OUTLINE.body(a), end = oz < 0 ? nose(h) : tail(h), w = side(h);
    const narrow = oz < 0 ? 1 - 0.07 * (-oz) ** 3 : 1 - 0.05 * oz ** 3, x = ox * H * w * narrow, z = oz * Z * end, bow = (1 - ox * ox);
    return [x + Math.sign(ox) * out * Math.abs(ox) ** 3, mix(low + 0.1 * Math.abs(oz) ** 6, top(z), h), z * (1 + 0) + (oz < 0 ? -1 : 1) * (bow * 0.03 + out * (1 - Math.abs(ox) ** 3))];
  };
  const grid = (list, us, vs, f, close = false, keep = () => true, flip = false) => {
    const p = [], idx = [], n = us.length;
    for (const v of vs) for (const u of us) p.push(...f(u, v));
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i < (close ? n : n - 1); i++) {
      const a = j * n + i, c = j * n + (i + 1) % n, d = a + n, e = c + n;
      for (const t of [[a, d, c], [c, d, e]]) { const m = k => p.slice(t[k] * 3, t[k] * 3 + 3); if (keep(m(0), m(1), m(2))) idx.push(...(flip ? [t[0], t[2], t[1]] : t)); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    list.push([g]); return g;
  };
  const line = (n, a = 0, c = 1) => Array.from({ length: n }, (_, i) => mix(a, c, i / (n - 1)));
  // Lower body with round wheel openings: points inside an opening are pushed to its rim.
  const loop = line(N + 1).slice(0, N);
  const near = z => s.ax.reduce((m, q) => Math.abs(q - z) < Math.abs(m - z) ? q : m);
  const shell = (a, h) => {
    const q = body(a, h), c = near(q[2]), dz = q[2] - c, dy = q[1] - s.r, l = Math.hypot(dz, dy);
    if (Math.abs(q[0]) < H * 0.7) return q;
    if (l < r) { const k = r / (l || 1); q[2] = c + dz * k; q[1] = s.r + dy * k; }
    if (l < r + 0.16) q[0] += Math.sign(q[0]) * 0.022 * (1 - Math.max(0, l - r) / 0.16); // lip
    return q;
  };
  const inside = q => Math.abs(q[0]) > H * 0.7 && Math.hypot(q[2] - near(q[2]), q[1] - s.r) < r + 1e-3;
  grid(b.paint, loop, line(R), shell, true, (p, q, t) => !(inside(p) && inside(q) && inside(t)));
  // Bonnet, belt and boot surface.
  grid(b.paint, loop, line(fine ? 8 : 5), (a, q) => { const p = body(a, 1), k = 1 - q; return [p[0] * k, p[1] + (s.crown || 0.045) * (1 - k ** 2.4), p[2] * mix(1, k, q * q)]; }, true);
  // Wheel wells and floor.
  for (const z of s.ax) for (const k of [1, -1]) grid(b.dark, line(15, -0.25, Math.PI + 0.25), [0, 1], (t, v) => [k * mix(H - 0.05, H - 0.42, v), s.r + Math.sin(t) * (r + 0.004), z + Math.cos(t) * (r + 0.004)], false, undefined, k > 0);
  b.dark.push([new THREE.BoxGeometry(s.W - 0.5, 0.1, s.L - 0.5), new THREE.Matrix4().setPosition(0, low + 0.06, 0)]);

  // Greenhouse.
  const c = s.cabin, up = curve([[0, 0], [1, 1]]), belt = z => top(z) + (s.crown || 0.045) * 0.5;
  const cabin = (a, t, out = 0) => {
    const [ox, oz] = OUTLINE.cabin(a), q = t ** 0.94, zf = mix(c.zf0, c.zf1, q), zr = mix(c.zr0, c.zr1, q), w = mix(c.w0, c.w1, t ** 1.25);
    const z = mix(zf, zr, (oz + 1) / 2), bend = (1 - ox * ox) * (oz < 0 ? -0.11 : 0.06);
    return [ox * (w + out), mix(belt(z) - 0.03, c.top - 0.055 + 0.03 * (1 - oz * oz), t), z + bend + out * (oz < 0 ? -1 : 1) * (1 - Math.abs(ox) ** 3)];
  };
  const X = (x, rear) => { const f = find(OUTLINE.cabin, p => rear ? p[1] > 0 && p[0] < x : p[0] > x); return f; };
  const onSide = z => { const k = (z - (c.zf0 + c.zf1) / 2) / ((c.zr0 + c.zr1) / 2 - (c.zf0 + c.zf1) / 2) * 2 - 1; return find(OUTLINE.cabin, p => p[1] > k); };
  const a0 = X(0.9, false), a1 = X(0.93, true), lo = 0.1, hi = 0.9, panes = [[-a0, a0, 'front'], [a1, 1 - a1, 'rear']], posts = s.posts || [0.5], sideA = X(0.993, false), sideB = X(0.985, true);
  const cuts = [sideA, ...posts.map(p => mix(sideA, sideB, p)), sideB];
  for (let i = 0; i + 1 < cuts.length; i++) { const g = 0.008, u = cuts[i] + (i ? g : 0), v = cuts[i + 1] - (i + 2 < cuts.length ? g : 0); if (s.blind && i >= s.blind) continue; panes.push([u, v, 'side'], [1 - v, 1 - u, 'side']); }
  const all = new Set([0]); for (const p of panes) for (const q of p.slice(0, 2)) all.add(+(((q % 1) + 1) % 1).toFixed(6));
  const marks = [...all].sort((p, q) => p - q), us = marks.flatMap((m, i) => { const e = marks[i + 1] ?? 1, n = Math.max(1, Math.round((e - m) * (fine ? 110 : bare ? 20 : 36))); return line(n + 1, m, e).slice(0, n); });
  const isPane = a => panes.some(([u, v]) => (a > u && a < v) || (a - 1 > u && a - 1 < v));
  const ts = [0, lo, ...line(fine ? 6 : 3, lo, hi).slice(1, -1), hi, 1];
  // Painted frame: everything that is not a pane.
  { const p = [], idx = [], n = us.length; for (const t of ts) for (const u of us) p.push(...cabin(u, t));
    for (let j = 0; j + 1 < ts.length; j++) for (let i = 0; i < n; i++) { const m = (us[i] + (us[i + 1] ?? 1)) / 2, t = (ts[j] + ts[j + 1]) / 2; if (t > lo && t < hi && isPane(m)) continue; const q = j * n + i, e = j * n + (i + 1) % n; idx.push(q, q + n, e, e, q + n, e + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); b.paint.push([g]); }
  for (const [u, v] of panes) {
    grid(b.glass, line(Math.max(2, Math.round((v - u) * (fine ? 90 : bare ? 14 : 26))), u, v), line(fine ? 6 : bare ? 2 : 3, lo, hi), (a, t) => cabin(a, t, -0.012));
    if (!bare) for (const [p, q, e, f] of [[u, v, lo, lo + 0.035], [u, v, hi - 0.03, hi], [u, u + 0.0035, lo, hi], [v - 0.0035, v, lo, hi]]) grid(b.dark, line(Math.max(2, Math.round((q - p) * (fine ? 90 : bare ? 14 : 26))), p, q), line(e === lo && f === hi ? (fine ? 6 : 3) : 2, e, f), (a, t) => cabin(a, t, 0.003));
  }
  grid(b.paint, us, line(fine ? 7 : 4), (a, q) => { const p = cabin(a, 1), k = 1 - q, m = (c.zf1 + c.zr1) / 2; return [p[0] * k, p[1] + 0.05 * (1 - k ** 2.2), m + (p[2] - m) * (0.5 + 0.5 * k)]; }, true);

  // Patches lying on the body: lights, grille, bumper, door gaps, handles.
  const patch = (kind, u, v, h0, h1, out = 0.006, both = true) => {
    if (bare && kind === 'chrome') return;
    const put = (p, q) => {
      const A = line(Math.max(2, Math.round(Math.abs(q - p) * (fine ? 130 : bare ? 16 : 44))), p, q), V = line(fine ? 5 : bare ? 2 : 3, h0, h1);
      grid(b[kind], A, V, (a, h) => body(a, h, out));
      if (!fine) return;
      for (const [f, turn] of [[h0, true], [h1, false]]) grid(b[kind], A, [0, 1], (a, t) => body(a, f, mix(out, -0.02, t)), false, undefined, turn);
      for (const [f, turn] of [[A[0], false], [A.at(-1), true]]) grid(b[kind], V, [0, 1], (h, t) => body(f, h, mix(out, -0.02, t)), false, undefined, turn);
    };
    put(u, v); if (both) put(1 - v, 1 - u);
  };
  const zA = z => find(OUTLINE.body, p => p[1] * Z > z), xF = x => find(OUTLINE.body, p => p[0] > x), xR = x => find(OUTLINE.body, p => p[1] > 0 && p[0] < x);
  const gap = (z, h0, h1) => { const a = zA(z), w = 0.0009; if (Math.hypot(z - near(z), 0) > 0) grid(b.dark, [a - w, a + w], line(8, h0, h1), (p, h) => { const q = body(p, h, 0.002); const k = near(q[2]), l = Math.hypot(q[2] - k, q[1] - s.r); if (l < r + 0.01) q[2] = k + Math.sign(z - k) * Math.sqrt(Math.max(0, (r + 0.01) ** 2 - (q[1] - s.r) ** 2)); return q; }), grid(b.dark, [1 - a - w, 1 - a + w], line(8, h0, h1), (p, h) => { const q = body(p, h, 0.002); const k = near(q[2]), l = Math.hypot(q[2] - k, q[1] - s.r); if (l < r + 0.01) q[2] = k + Math.sign(z - k) * Math.sqrt(Math.max(0, (r + 0.01) ** 2 - (q[1] - s.r) ** 2)); return q; }); };
  const L = s.lamps, T = s.rear;
  patch('dark', xF(L[0]) - 0.004, zA(-Z * L[1]) + 0.003, L[2] - 0.02, L[3] + 0.015, 0.004); patch('head', xF(L[0]), zA(-Z * L[1]), L[2], L[3], 0.01);
  patch('tail', zA(Z * T[1]), xR(T[0]), T[2], T[3], 0.014);
  const g0 = -xF(0.56), G = s.grille;
  patch('dark', g0, -g0, G[0], G[1], 0.006, false); for (const h of line(4, G[0] + 0.02, G[1] - 0.02)) patch('chrome', g0 * 0.97, -g0 * 0.97, h - 0.008, h + 0.008, 0.013, false);
  patch('dark', -xF(0.8), xF(0.8), 0.1, 0.24, 0.008, false); patch('dark', xR(0.8), 1 - xR(0.8), 0.02, 0.17, 0.012, false);
  patch('dark', zA(s.ax[0] + r + 0.04), zA(s.ax[1] - r - 0.04), 0, 0.08, 0.01);
  grid(b.dark, line(24, xR(0.86), 1 - xR(0.86)), [T[3] + 0.06, T[3] + 0.075], (a, h) => body(a, h, 0.002)); // boot gap
  if (!bare) for (const z of s.doors) gap(z, 0.1, 0.99);
  if (!bare) for (const z of s.handles) for (const f of [zA(z), 1 - zA(z)]) grid(b.chrome, line(5, f - 0.008, f + 0.008), line(5), (a, t) => body(a, 0.79 + t * 0.045, 0.008 + 0.024 * Math.sin(t * Math.PI)));
  // Mirrors, aerial, wipers.
  const ball = (kind, x, y, z, a, e, f) => { const g = new THREE.SphereGeometry(1, fine ? 14 : 7, fine ? 10 : 5); b[kind].push([g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(a, e, f))]); };
  const zm = mix(c.zf0, c.zf1, 0.42) + 0.12, ym = belt(zm) + 0.1;
  for (const k of [1, -1]) {
    ball('paint', k * (H + 0.06), ym, zm, 0.115, 0.075, 0.07); ball('dark', k * (H - 0.03), ym - 0.05, zm + 0.01, 0.07, 0.02, 0.03);
    const g = new THREE.CircleGeometry(1, 14); b.chrome.push([g, new THREE.Matrix4().compose(new THREE.Vector3(k * (H + 0.065), ym, zm + 0.066), new THREE.Quaternion(), new THREE.Vector3(0.09, 0.055, 1))]);
  }
  ball('dark', 0, c.top + 0.012, c.zr1 - 0.16, 0.022, 0.035, 0.08);
  // Seats, dashboard and wheel seen through the glass.
  if (fine) {
    const W = c.w0 * 2 - 0.34, seat = (x, z) => { ball('dark', x, belt(z) - 0.12, z + 0.1, 0.23, 0.36, 0.09); ball('dark', x, belt(z) + 0.3, z + 0.15, 0.12, 0.1, 0.06); };
    const m = mix(c.zf1, c.zr1, 0.3); seat(0.36, m); seat(-0.36, m); if (s.L > 4 && s.doors.length > 2) for (const x of [0.4, 0, -0.4]) seat(x, Math.min(m + 0.85, c.zr1 - 0.42));
    b.dark.push([new THREE.BoxGeometry(W, 0.16, 0.5), new THREE.Matrix4().setPosition(0, belt(c.zf0) - 0.02, c.zf0 + 0.5)], [new THREE.BoxGeometry(W, 0.04, 0.4), new THREE.Matrix4().setPosition(0, belt(c.zr0) - 0.03, c.zr0 - 0.42)]);
    b.dark.push([new THREE.TorusGeometry(0.18, 0.016, 8, 24), new THREE.Matrix4().compose(new THREE.Vector3(-0.36, belt(c.zf0) + 0.04, c.zf0 + 0.72), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 0, 0)), new THREE.Vector3(1, 1, 1))]);
  }
  const mid = (a, h) => body(a, h, 0.02);
  return { parts: b, plates: [mid(0, s.plate?.[0] ?? 0.3), mid(0.5, s.plate?.[1] ?? 0.46)] };
}

/** Alloy wheel with tyre, rim, ten spokes and disc. */
export function carWheel(r, level = 2) {
  const round = [12, 18, 36][level];
  const turn = new THREE.Matrix4().makeRotationZ(Math.PI / 2), R = r * 0.68, pts = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const tyre = new THREE.LatheGeometry(pts([[R, -0.1], [R + 0.02, -0.108], [r - 0.03, -0.105], [r, -0.08], [r, 0.08], [r - 0.03, 0.105], [R + 0.02, 0.108], [R, 0.1]]), round);
  const rim = new THREE.LatheGeometry(pts([[R - 0.03, -0.06], [R - 0.022, 0.085], [R, 0.1], [R + 0.004, 0.1], [R, -0.1]]), round);
  const back = new THREE.CylinderGeometry(R - 0.02, R - 0.02, 0.03, 28), dark = [[tyre, turn], [back, turn]], chrome = [[rim, turn]];
  for (const side of [1, -1]) {
    if (!level) { for (let i = 0; i < 5; i++) chrome.push([new THREE.PlaneGeometry(r * 0.22, R * 0.9).rotateY(side * Math.PI / 2), new THREE.Matrix4().makeRotationX(i * 1.2566).setPosition(side * 0.08, Math.cos(i * 1.2566) * R * 0.5, Math.sin(i * 1.2566) * R * 0.5)]); continue; }
    chrome.push([new THREE.CylinderGeometry(r * 0.13, r * 0.15, 0.03, 16), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(side * 0.085, 0, 0)]);
    for (let i = 0; i < 10; i++) { const a = Math.floor(i / 2) * 1.2566 + (i % 2 ? 0.17 : -0.17); chrome.push([new THREE.BoxGeometry(0.025, R * 0.86, r * 0.09), new THREE.Matrix4().makeRotationX(a).setPosition(side * 0.078, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5)]); }
  }
  return { dark, chrome };
}
