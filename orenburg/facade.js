// Detailed buildings for the streets worked out by hand: real window openings, trims, cornices, doors, balconies, roofs.
// A wall is described in its own frame: u along it (left to right seen from outside), y up, o outwards.
import * as THREE from 'three';

const col = c => new THREE.Color(c);
const WHITE = col('#ece7da'), DARK = col('#3b3632'), FRAME = [col('#e9e7e1'), col('#e4e2dc'), col('#6a4a35'), col('#54402f')];
const DOORS = ['#5a3826', '#43302a', '#2f4038', '#6b4a2e'].map(col), TIN = col('#8e959a');
export const SIGNS = ['КНИГИ', 'АПТЕКА', 'КАФЕ', 'ЦВЕТЫ', 'ПРОДУКТЫ', 'ПЕКАРНЯ', 'ОБУВЬ', 'СУВЕНИРЫ', 'КОФЕЙНЯ', 'ОПТИКА', 'ОДЕЖДА', 'ПОДАРКИ', 'СТОЛОВАЯ', 'ЧАСЫ', 'ПУХОВЫЕ ПЛАТКИ', 'МУЗЕЙ', 'РЫНОК', 'РЕСТОРАН', 'МЯСО', 'ПИЦЦА', 'ЛЕНТА', 'СКЛАД'];
const ROWS = 16;
const KINDS = ['plaster', 'brick', 'trim', 'stone', 'wood', 'boards', 'metal', 'glass', 'curtain', 'sign'];

/** Window size, spacing, storey heights and ornament of each style. */
const STYLE = {
  merchant:   { bay: 2.5, w: 1.1, h: 2.0, sill: 0.95, first: 3.6, storey: 3.9, plinth: 0.7, hood: 0.5, band: true, teeth: true, piers: true, cornice: 0.5 },
  classic:    { bay: 3.1, w: 1.3, h: 2.3, sill: 0.95, first: 4.2, storey: 4.4, plinth: 0.9, hood: 1, band: true, teeth: true, piers: true, cornice: 0.7, grooves: true },
  brick:      { bay: 2.5, w: 1.1, h: 2.1, sill: 0.95, first: 3.7, storey: 3.9, plinth: 0.6, hood: 0.4, band: true, teeth: true, piers: true, cornice: 0.5, bare: true },
  stalin:     { bay: 3.2, w: 1.5, h: 1.9, sill: 0.85, first: 4.0, storey: 3.5, plinth: 0.9, hood: 0.35, band: true, cornice: 0.7, grooves: true, balcony: 0.16 },
  khrushchev: { bay: 3.0, w: 1.6, h: 1.45, sill: 0.85, first: 3.0, storey: 2.85, plinth: 0.6, balcony: 0.34, bare: true, plain: true },
  panel:      { bay: 3.2, w: 1.7, h: 1.45, sill: 0.85, first: 3.0, storey: 2.8, plinth: 0.6, balcony: 0.4, plain: true, seams: true },
  modern:     { bay: 3.0, w: 2.2, h: 2.1, sill: 0.5, first: 4.0, storey: 3.4, plinth: 0.4, plain: true },
  hall:       { clad: true, plinth: 0.5 },
  pavilion:   { glassy: true, plinth: 0.25 },
  wooden:     { bay: 2.1, w: 0.85, h: 1.4, sill: 0.8, first: 3.2, storey: 2.9, plinth: 0.5, hood: 0.3, carved: true, boards: true },
};

/** Triangles with colour, metre-based uv and four free values for one material. */
class Skin {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.a = []; this.i = []; }
  quad(q, n, color, uv, a) {
    const v = this.p.length / 3;
    for (let k = 0; k < 4; k++) {
      this.p.push(...q[k]); this.n.push(...n); this.c.push(color.r, color.g, color.b); this.t.push(...uv[k]);
      if (a) this.a.push(...a[k]); else this.a.push(0, 0, 0, 0);
    }
    this.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, s) => new THREE.Float32BufferAttribute(a, s);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3));
    g.setAttribute('uv', f(this.t, 2)); g.setAttribute('info', f(this.a, 4)); g.setIndex(this.i);
    return g;
  }
}

export class Detail {
  constructor() { for (const k of KINDS) this[k] = new Skin(); }
  get triangles() { return KINDS.reduce((s, k) => s + this[k].i.length / 3, 0); }
  group(mats) {
    const g = new THREE.Group();
    for (const k of KINDS) {
      if (!this[k].i.length) continue;
      const m = new THREE.Mesh(this[k].geometry(), mats[k]);
      m.castShadow = k !== 'glass' && k !== 'curtain' && k !== 'sign'; m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}

/** Any four-cornered face, counter-clockwise from its visible side; uv follow the face in metres. */
function face(skin, a, b, c, d, color, a4) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  let l = Math.hypot(...n);
  if (l < 1e-7) { // one side has no length
    const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]]; l = Math.hypot(...n);
    if (l < 1e-7) return;
  }
  n = n.map(v => v / l);
  const lu = Math.hypot(...u) || 1, ex = u.map(v => v / lu), ey = [n[1] * ex[2] - n[2] * ex[1], n[2] * ex[0] - n[0] * ex[2], n[0] * ex[1] - n[1] * ex[0]];
  const uv = [a, b, c, d].map(q => [(q[0] - a[0]) * ex[0] + (q[1] - a[1]) * ex[1] + (q[2] - a[2]) * ex[2] + a[0], (q[0] - a[0]) * ey[0] + (q[1] - a[1]) * ey[1] + (q[2] - a[2]) * ey[2] + a[1]]);
  skin.quad([a, b, c, d], n, color, uv, a4);
}

class Wall {
  constructor(ax, az, bx, bz) {
    this.ax = ax; this.az = az; this.l = Math.hypot(bx - ax, bz - az);
    this.tx = (bx - ax) / this.l; this.tz = (bz - az) / this.l;
    this.nx = -this.tz; this.nz = this.tx; this.k0 = this.k1 = 0;
  }
  at(u, y, o = 0) { return [this.ax + this.tx * u + this.nx * o, y, this.az + this.tz * u + this.nz * o]; }
  /** Rectangle facing outwards. */
  flat(skin, u0, u1, y0, y1, o, color, a4) {
    if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return;
    skin.quad([this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o)], [this.nx, 0, this.nz], color, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], a4);
  }
  /** Box standing on the wall; the back is left out. */
  box(skin, u0, u1, y0, y1, o0, o1, color, ends = true) {
    const p = (u, y, o) => this.at(u, y, o);
    this.flat(skin, u0, u1, y0, y1, o1, color);
    face(skin, p(u0, y1, o1), p(u1, y1, o1), p(u1, y1, o0), p(u0, y1, o0), color);
    face(skin, p(u0, y0, o0), p(u1, y0, o0), p(u1, y0, o1), p(u0, y0, o1), color);
    if (!ends) return;
    face(skin, p(u0, y0, o0), p(u0, y0, o1), p(u0, y1, o1), p(u0, y1, o0), color);
    face(skin, p(u1, y0, o1), p(u1, y0, o0), p(u1, y1, o0), p(u1, y1, o1), color);
  }
  /** Moulding along the whole wall, mitred at the corners. `pts` run from bottom to top as [o, y]. */
  moulding(skin, pts, color) {
    for (let i = 1; i < pts.length; i++) {
      const [o0, y0] = pts[i - 1], [o1, y1] = pts[i];
      face(skin, this.at(-o0 * this.k0, y0, o0), this.at(this.l + o0 * this.k1, y0, o0), this.at(this.l + o1 * this.k1, y1, o1), this.at(-o1 * this.k0, y1, o1), color);
    }
  }
}

/** Top edge of an opening: flat, or an arch in short steps. */
function crown(u0, u1, y, rise) {
  if (!rise) return [[u0, y], [u1, y]];
  const c = (u0 + u1) / 2, r = (u1 - u0) / 2;
  return Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [c + Math.cos(a) * r, y - rise + Math.sin(a) * rise]; });
}

function opening(d, wall, skin, color, cell, w, s) {
  const [c0, c1, f0, f1] = cell, { u0, u1, y0, y1, rise = 0, depth = 0.2, kind, seed, frame, trim, door } = w;
  const top = crown(u0, u1, y1, rise), g = -depth + 0.02;
  wall.flat(skin, c0, u0, f0, f1, 0, color); wall.flat(skin, u1, c1, f0, f1, 0, color); wall.flat(skin, u0, u1, f0, y0, 0, color);
  const P = (u, y, o) => wall.at(u, y, o), n = [wall.nx, 0, wall.nz];
  const put = (sk, pts, o, tint, a4) => sk.quad(pts.map(([u, y]) => P(u, y, o)), n, tint, pts, a4);
  const inf = (u, y) => [(u - u0) / (u1 - u0), (y - y0) / (y1 - y0), seed, kind];
  for (let i = 1; i < top.length; i++) {
    const [a, ya] = top[i - 1], [b, yb] = top[i];
    put(skin, [[a, ya], [b, yb], [b, f1], [a, f1]], 0, color);
    face(skin, P(b, yb, 0), P(a, ya, 0), P(a, ya, -depth), P(b, yb, -depth), color); // soffit
    if (!door) put(d.glass, [[a, y0], [b, y0], [b, yb], [a, ya]], g, WHITE, [inf(a, y0), inf(b, y0), inf(b, yb), inf(a, ya)]);
  }
  face(skin, P(u0, y0, 0), P(u0, y0, -depth), P(u0, y1 - rise, -depth), P(u0, y1 - rise, 0), color);
  face(skin, P(u1, y0, -depth), P(u1, y0, 0), P(u1, y1 - rise, 0), P(u1, y1 - rise, -depth), color);
  face(skin, P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, -depth), P(u0, y0, -depth), color);
  const f = 0.065, o1 = g + 0.05, bar = (a, b, lo, hi, t = frame) => wall.box(d.wood, a, b, lo, hi, g, o1, t);
  const yS = y1 - rise, wide = u1 - u0;
  if (door) {
    const yT = Math.min(yS, y0 + 2.5), c = (u0 + u1) / 2;
    put(d.glass, [[u0, yT], [u1, yT], [u1, yS], [u0, yS]], g, WHITE, [[0, 0, seed, 0], [1, 0, seed, 0], [1, 1, seed, 0], [0, 1, seed, 0]]);
    for (let i = 1; rise && i < top.length; i++) { const [a, ya] = top[i - 1], [b, yb] = top[i]; put(d.glass, [[a, yS], [b, yS], [b, yb], [a, ya]], g, WHITE, [[0, 0, seed, 0], [1, 0, seed, 0], [1, 1, seed, 0], [0, 1, seed, 0]]); }
    for (const [a, b] of [[u0, c - 0.01], [c + 0.01, u1]]) {
      wall.flat(d.wood, a, b, y0, yT, g + 0.02, door);
      for (const [lo, hi] of [[0.15, 0.85], [1.0, yT - y0 - 0.2]]) wall.box(d.wood, a + 0.13, b - 0.13, y0 + lo, y0 + hi, g + 0.02, g + 0.055, door);
      const h = a === u0 ? b - 0.09 : a + 0.05;
      wall.box(d.metal, h, h + 0.04, y0 + 0.95, y0 + 1.35, g + 0.05, g + 0.11, TIN);
    }
    bar(u0, u1, yT, yT + 0.08, door);
  } else {
    bar(u0, u0 + f, y0, yS); bar(u1 - f, u1, y0, yS); bar(u0, u1, y0, y0 + f);
    if (!rise) bar(u0, u1, y1 - f, y1);
    else for (let i = 1; i < top.length; i++) { const [a, ya] = top[i - 1], [b, yb] = top[i], c = (u0 + u1) / 2, k = 1 - f / (wide / 2); const q = (u, y) => [c + (u - c) * k, yS + (y - yS) * k]; put(d.wood, [q(a, ya), q(b, yb), [b, yb], [a, ya]], o1, frame); }
    if (kind === 1) for (let k = 1; k < Math.round(wide / 1.1); k++) { const u = u0 + wide * k / Math.round(wide / 1.1); bar(u - 0.03, u + 0.03, y0, y1 - f); }
    else {
      const cross = y0 + (yS - y0) * (rise ? 1 : s.plain ? 1 : 0.68), m = s.plain ? u0 + wide * 0.62 : (u0 + u1) / 2;
      bar(m - 0.04, m + 0.04, y0, s.plain ? y1 : cross);
      if (!s.plain) bar(u0, u1, cross - 0.035, cross + 0.035);
    }
    wall.box(d.metal, u0 - 0.06, u1 + 0.06, y0 - 0.05, y0 + 0.01, -depth + 0.06, 0.1, TIN); // sill
  }
  if (!trim) return;
  const t = s.carved ? 0.17 : 0.15, e = 0.06, tone = trim, base = door ? y0 : y0 - 0.12, T = s.bare ? skin : d.trim;
  wall.box(T, u0 - t, u0, base, yS, 0, e, tone); wall.box(T, u1, u1 + t, base, yS, 0, e, tone);
  if (rise) {
    const c = (u0 + u1) / 2, k = 1 + t / (wide / 2), q = (u, y) => [c + (u - c) * k, yS + (y - yS) * (1 + t / rise)];
    for (let i = 1; i < top.length; i++) {
      const [a, ya] = top[i - 1], [b, yb] = top[i], A = q(a, ya), B = q(b, yb);
      put(T, [[a, ya], [b, yb], B, A], e, tone);
      face(T, P(...A, e), P(...B, e), P(...B, 0), P(...A, 0), tone);
    }
    wall.box(T, c - 0.13, c + 0.13, y1 - 0.04, y1 + t + 0.1, 0, e + 0.05, tone); // keystone
  } else {
    wall.box(T, u0 - t, u1 + t, y1, y1 + t, 0, e, tone);
    if (s.hood) { // small cornice over the window
      const y = y1 + t + 0.06, out = 0.1 + s.hood * 0.14;
      wall.box(T, u0 - t - 0.08, u1 + t + 0.08, y, y + 0.1, 0, out, tone);
      wall.box(d.metal, u0 - t - 0.1, u1 + t + 0.1, y + 0.1, y + 0.12, 0, out + 0.02, TIN);
      if (s.carved || s.hood >= 1 && w.pediment) { // little gable
        const c = (u0 + u1) / 2, hw = wide / 2 + t + 0.05, h = s.carved ? 0.34 : 0.42;
        put(T, [[c - hw, y + 0.1], [c + hw, y + 0.1], [c, y + 0.1 + h], [c, y + 0.1 + h]], out * 0.7, tone);
        for (const k of [1, -1]) { const a = P(c + hw * k, y + 0.1, out), b = P(c, y + 0.1 + h, out), b0 = P(c, y + 0.1 + h, 0), a0 = P(c + hw * k, y + 0.1, 0); k > 0 ? face(T, a, a0, b0, b, tone) : face(T, b, b0, a0, a, tone); }
      }
    }
  }
  if (!door && !s.plain) wall.box(T, u0 - t - 0.05, u1 + t + 0.05, y0 - 0.2, y0 - 0.06, 0, e + 0.05, tone);
}

function balcony(d, wall, c, y, seed, closed, tint) {
  const w = 1.5, o = 1.05, u0 = c - w, u1 = c + w;
  wall.box(d.stone, u0, u1, y - 0.14, y, 0, o, WHITE);
  if (closed) {
    wall.box(d.trim, u0, u1, y, y + 1, 0, o, tint);
    wall.flat(d.glass, u0 + 0.06, u1 - 0.06, y + 1, y + 2.35, o - 0.02, WHITE, [[0, 0, seed, 2], [1, 0, seed, 2], [1, 1, seed, 2], [0, 1, seed, 2]]);
    for (const [a, b, k] of [[0, o, u0], [o, 0, u1]]) { const A = wall.at(k, y + 1, a), B = wall.at(k, y + 1, b), up = ([x, q, z]) => [x, q + 1.35, z]; face(d.glass, A, B, up(B), up(A), WHITE, [[0, 0, seed, 2], [1, 0, seed, 2], [1, 1, seed, 2], [0, 1, seed, 2]]); }
    for (let k = 0; k <= 4; k++) { const u = u0 + 0.03 + (w * 2 - 0.06) * k / 4; wall.box(d.wood, u - 0.03, u + 0.03, y + 1, y + 2.35, o - 0.06, o, FRAME[0]); }
    wall.box(d.metal, u0 - 0.05, u1 + 0.05, y + 2.35, y + 2.42, 0, o + 0.08, TIN);
  } else {
    wall.box(d.metal, u0, u1, y + 0.98, y + 1.03, o - 0.05, o, DARK);
    for (let u = u0; u <= u1 + 0.01; u += 0.15) wall.box(d.metal, u - 0.01, u + 0.01, y, y + 1, o - 0.04, o - 0.02, DARK, false);
    for (const u of [u0, u1]) { wall.box(d.metal, u - 0.02, u + 0.02, y + 0.98, y + 1.03, 0, o, DARK); for (let k = 0.15; k < o; k += 0.15) wall.box(d.metal, u - 0.01, u + 0.01, y, y + 1, k - 0.01, k + 0.01, DARK); }
  }
}

/** Moves every side of an outline by `by` (outwards when positive); null when the outline would fold over. */
function offset(walls, by) {
  const pts = walls.map((w, i) => {
    const v = walls[(i + walls.length - 1) % walls.length], k = 1 + v.nx * w.nx + v.nz * w.nz;
    return k < 0.15 ? [w.ax + w.nx * by, w.az + w.nz * by] : [w.ax + (v.nx + w.nx) * by / k, w.az + (v.nz + w.nz) * by / k];
  });
  for (let i = 0; i < walls.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((b[0] - a[0]) * walls[i].tx + (b[1] - a[1]) * walls[i].tz < 0) return null; }
  return pts;
}

function cap(skin, pts, y, color) {
  const out = pts.map(([x, z]) => new THREE.Vector2(x, -z)), v = skin.p.length / 3;
  for (const [x, z] of pts) { skin.p.push(x, y, z); skin.n.push(0, 1, 0); skin.c.push(color.r, color.g, color.b); skin.t.push(x, z); skin.a.push(0, 0, 0, 0); }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(out, [])) {
    const cw = (out[j].x - out[i].x) * (out[k].y - out[i].y) - (out[k].x - out[i].x) * (out[j].y - out[i].y) < 0;
    cw ? skin.i.push(v + i, v + k, v + j) : skin.i.push(v + i, v + j, v + k);
  }
}

function roof(d, walls, h, spec, rnd, wallColor, skin) {
  const tin = col(spec.roof || '#6b4038'), n = walls.length;
  if (spec.roofKind === 'flat') {
    for (const w of walls) {
      w.moulding(skin, [[0, h], [0, h + 0.7]], wallColor);
      w.moulding(d.metal, [[0.07, h + 0.7], [0.07, h + 0.76], [-0.3, h + 0.76]], TIN);
      w.moulding(skin, [[-0.25, h + 0.72], [-0.25, h]], wallColor);
    }
    cap(d.stone, walls.map(w => [w.ax, w.az]), h + 0.05, col('#8a8883'));
    return;
  }
  const eave = offset(walls, 0.45) || walls.map(w => [w.ax, w.az]);
  const slope = (a, b, ya, yb) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(d.metal, [a[i][0], ya, a[i][1]], [a[j][0], ya, a[j][1]], [b[j][0], yb, b[j][1]], [b[i][0], yb, b[i][1]], tin); } };
  slope(eave, eave, h - 0.06, h + 0.06);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = walls[i], b = walls[j]; face(d.trim, [a.ax, h - 0.05, a.az], [b.ax, h - 0.05, b.az], [eave[j][0], h - 0.05, eave[j][1]], [eave[i][0], h - 0.05, eave[i][1]], WHITE); }
  if (n === 4) {
    const s = walls[0].l > walls[1].l ? 0 : 1, E = k => eave[(k + s) % 4], W = walls[(1 + s) % 4].l + 0.9, L = walls[s].l + 0.9;
    const rise = Math.min(W * 0.27, 4.5), inset = Math.min(W / 2 / L, 0.48), y = h + 0.06, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const e1 = mid(E(1), E(2)), e0 = mid(E(3), E(0)), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, y + rise, a[1] + (b[1] - a[1]) * t];
    const r1 = mix(e1, e0, inset), r0 = mix(e0, e1, inset), g = k => [E(k)[0], y, E(k)[1]];
    face(d.metal, g(0), g(1), r1, r0, tin); face(d.metal, g(2), g(3), r0, r1, tin); face(d.metal, g(1), g(2), r1, r1, tin); face(d.metal, g(3), g(0), r0, r0, tin);
    chimneys(d, [r0, r1], rnd, spec);
    return;
  }
  let area = 0, per = 0;
  for (const w of walls) { area += w.az * (w.ax + w.tx * w.l) - w.ax * (w.az + w.tz * w.l); per += w.l; }
  let by = Math.abs(area) / per * 0.8, top = null;
  while (by > 0.5 && !(top = offset(walls, -by))) by *= 0.8;
  if (!top) { cap(d.metal, eave, h + 0.06, tin); return; }
  slope(eave, top, h + 0.06, h + 0.06 + (by + 0.45) * 0.5);
  const y = h + 0.06 + (by + 0.45) * 0.5;
  cap(d.metal, top, y, tin);
  chimneys(d, [[top[0][0], y - 0.3, top[0][1]], [top[n >> 1][0], y - 0.3, top[n >> 1][1]]], rnd, spec);
}

function chimneys(d, [a, b], rnd, spec) {
  if (spec.style === 'modern') return;
  for (const t of [0.15 + rnd() * 0.2, 0.7 + rnd() * 0.2]) {
    const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] - 0.5, s = 0.35;
    const w = new Wall(x - s, z + s * 0.7, x + s, z + s * 0.7), red = col('#9a6350');
    w.box(d.brick, 0, s * 2, y, y + 1.9, -s * 1.4, 0, red);
    face(d.brick, w.at(s * 2, y, -s * 1.4), w.at(0, y, -s * 1.4), w.at(0, y + 1.9, -s * 1.4), w.at(s * 2, y + 1.9, -s * 1.4), red);
    w.box(d.metal, -0.08, s * 2 + 0.08, y + 1.9, y + 1.97, -s * 1.4 - 0.08, 0.08, TIN);
  }
}

/** Front door with a step and a canopy, in the middle of one bay. */
function entrance(d, w, skin, color, cell, { frame, trim, door, arched, seed }, s) {
  const [c0, c1, , f1] = cell, c = (c0 + c1) / 2, hw = Math.min(0.85, (c1 - c0) / 2 - 0.25);
  opening(d, w, skin, color, cell, { u0: c - hw, u1: c + hw, y0: 0.18, y1: Math.min(f1 - 0.5, 3.1), rise: arched ? hw : 0, depth: 0.32, kind: 0, seed, frame, trim, door }, s);
  w.box(d.stone, c - hw - 0.35, c + hw + 0.35, 0, 0.18, 0, 1.0, WHITE);
  const y = Math.min(f1 - 0.25, 3.45);
  w.box(d.metal, c - hw - 0.5, c + hw + 0.5, y, y + 0.06, 0, 1.25, DARK);
  for (const q of [c - hw - 0.4, c + hw + 0.4]) face(d.metal, w.at(q, y - 0.6, 0.02), w.at(q, y, 1.15), w.at(q, y, 1.08), w.at(q, y - 0.68, 0.02), DARK), face(d.metal, w.at(q, y - 0.68, 0.02), w.at(q, y, 1.08), w.at(q, y, 1.15), w.at(q, y - 0.6, 0.02), DARK);
}

/** One word from the texture of shop boards, its lower left corner at (u, y). */
function word(d, w, u, y, wide, name, o) {
  const id = Math.max(0, SIGNS.indexOf(name)), v0 = 1 - (Math.floor(id / 2) + 1) / ROWS, q0 = (id % 2) / 2, t = wide / 4;
  d.sign.quad([w.at(u, y, o), w.at(u + wide, y, o), w.at(u + wide, y + t, o), w.at(u, y + t, o)], [w.nx, 0, w.nz], WHITE, [[q0, v0], [q0 + 0.5, v0], [q0 + 0.5, v0 + 1 / ROWS], [q0, v0 + 1 / ROWS]]);
}

/** Up to three shop boards over the ground floor. */
function boards(d, w, spec, rnd, first, count, pier, bay, doorBay, out = 0) {
  const list = (Array.isArray(spec.sign) ? spec.sign : [spec.sign]).filter(Boolean);
  for (let i = 0, j = 0; i < count && j < 3; i += Math.max(2, Math.ceil(count / 3))) {
    if (i === doorBay) i++;
    const name = list[j] || SIGNS[Math.floor(rnd() * 18)], c = pier + bay * (i + 0.5), sw = Math.min(bay - 0.3, 2.5), y = Math.min(first - 0.8, 3.15);
    if (i >= count) break;
    w.box(d.metal, c - sw / 2, c + sw / 2, y, y + sw / 4, out + 0.02, out + 0.12, DARK);
    word(d, w, c - sw / 2, y, sw, name, out + 0.125);
    j++;
  }
}

/** Four walls and a lid on the roof: lift rooms and raised pieces of the parapet. */
function attic(d, skin, w, u0, u1, o0, o1, y0, y1, color) {
  w.box(skin, u0, u1, y0, y1, o0, o1, color);
  face(skin, w.at(u1, y0, o0), w.at(u0, y0, o0), w.at(u0, y1, o0), w.at(u1, y1, o0), color);
  face(d.stone, w.at(u0 - 0.1, y1 + 0.02, o1 + 0.1), w.at(u1 + 0.1, y1 + 0.02, o1 + 0.1), w.at(u1 + 0.1, y1 + 0.02, o0 - 0.1), w.at(u0 - 0.1, y1 + 0.02, o0 - 0.1), TIN);
}

/** Glazed bay standing out of the wall, one ring of faces per storey. `pts` is its plan [u, o] from left to right. */
function bayWindow(d, skin, w, pts, levels, colors, line, seed) {
  const q = pts.map(([u, o]) => (y, k = 0) => w.at(u, y, o + k));
  levels.slice(1).forEach((y1, f) => {
    const y0 = levels[f], sill = y0 + 0.95, top = y1 - 0.32, sd = (seed * 7.3 + f * 0.37) % 1;
    for (let i = 1; i < q.length; i++) {
      const A = q[i - 1], B = q[i], n = q.length - 1, u0 = (i - 1) / n, u1 = i / n;
      face(skin, A(y0), B(y0), B(sill), A(sill), colors[f]); face(skin, A(top), B(top), B(y1), A(y1), colors[f]);
      face(d.glass, A(sill, -0.05), B(sill, -0.05), B(top, -0.05), A(top, -0.05), WHITE, [[u0, 0, sd, 2], [u1, 0, sd, 2], [u1, 1, sd, 2], [u0, 1, sd, 2]]);
      if (line) face(d.trim, A(y0 - 0.07, 0.05), B(y0 - 0.07, 0.05), B(y0 + 0.07, 0.05), A(y0 + 0.07, 0.05), line);
      const a = A(sill, 0.01), b = B(sill, 0.01), m = (s, t) => [a[0] + (b[0] - a[0]) * s, t ? top : sill, a[2] + (b[2] - a[2]) * s];
      for (const [s, e] of [[0, 0.06], [0.94, 1]]) face(d.wood, m(s), m(e), m(e, 1), m(s, 1), FRAME[0]);
    }
  });
  const lid = pts.map(([u, o]) => { const p = w.at(u, 0, o + 0.06); return [p[0], p[2]]; });
  cap(d.stone, lid, levels[levels.length - 1] + 0.03, TIN);
  for (let i = 1; i < q.length - 1; i++) face(skin, q[0](levels[0]), q[i + 1](levels[0]), q[i](levels[0]), q[0](levels[0]), colors[0]);
}

const PER = 7; // bays in one section of about 24 m
const GREY = col('#62676e'), MIST = col('#b4b9bd'), LIGHT = col('#f1f1ed'), SHADE = col('#8d9298');

/**
 * What stands in one bay of a tall house: [wall colour, kind, second colour, belt].
 * W window, L glazed loggia, O open balcony, S glass from floor to floor, B bay, F glass between fins, N nothing.
 * `open` in an entry: the neighbour is low, so the wall above it has windows. `c` holds colours, `f` the storey of `n`, `j` the bay inside its section, `t` the place along the wall 0…1.
 */
const PATTERN = {
  // «Акварель»: dark base, white field, one big block of colour per section.
  akv({ spec, c, f, n, j, t, chance }) {
    const b = spec.blocks?.[Math.min(spec.blocks.length - 1, Math.floor(t * spec.blocks.length))], own = b && f / n >= b[1] && f / n < b[2], w = own ? b.c ||= col(b[0]) : f < 3 ? GREY : c.wall;
    if (j % 2 === 0) return [w, 'W', chance(0.4) ? own ? c.third || LIGHT : MIST : null];
    return j === 3 ? [w, 'L', f < 3 ? GREY : SHADE] : [w, 'L', f < 3 ? MIST : (f + (j > 3)) % 3 ? LIGHT : SHADE];
  },
  // 15 Б: the coloured base climbs in steps, shafts of open balconies run from the ground to the roof.
  low({ c, f, n, j }) {
    const w = f < [6, 6, 8, 99, 8, 5, 5][j] * n / 17 ? c.accent : c.wall;
    if (j === 3) return [c.third || c.accent, 'O', c.third || c.accent];
    return j % 2 ? [f === n - 1 ? c.accent : w, 'L', w] : [w, 'W'];
  },
  // «Новый мир»: brown and ochre below, a brown belt, white above with ochre strips.
  mir({ c, f, n, j }) {
    const belt = Math.round(n * 0.36), low = f < belt, w = low ? f === belt - 1 || j === 2 || j === 5 || !f ? c.third : c.accent : j === 2 || j === 4 ? c.accent : c.wall;
    if (j === 3) return [c.third, 'O', f < 2 ? c.third : LIGHT];
    return j === 1 || j === 5 ? [w, 'L', low ? w : LIGHT] : [w, 'W'];
  },
  // Panel houses of nine to twelve storeys: coloured stairs and ends, rows of glazed loggias, a paler lower half.
  nine({ c, f, n, j, t }) {
    const w = f < n * 0.55 ? c.wall : c.top;
    if (j === 3 || t < 0.03 || t > 0.97) return [c.accent, 'W'];
    return j === 1 || j === 5 ? [w, 'L', w] : [w, 'W'];
  },
  // Nine storeys of grey-brown panels with long rows of loggias, a dark joint under every floor.
  long({ c, j }) { return j === 0 || j === 3 || j === 6 ? [c.wall, 'W'] : [c.wall, 'L', c.accent]; },
  // Dzerzhinskogo 9: plain light walls and two dark blue strips from the ground to the roof.
  strips2({ c, f, j, t }) { return f && (Math.abs(t - 0.28) < 0.06 || Math.abs(t - 0.72) < 0.06) ? [c.accent, 'L', c.accent] : [c.wall, 'W']; },
  // Dzhangildina 3: tall brick house, red and ochre sections next to each other.
  duo({ c, f, j }) { const w = !f || j < 2 || j > 4 ? c.accent : c.wall; return j === 2 || j === 5 ? [w, 'L', w] : [w, 'W']; },
  // «Фамильные кварталы»: sections of white, brown, red and graphite, dark panels beside the windows, a grey base. After the builder's pictures.
  family({ spec, c, f, j, t }) {
    const k = Math.min(spec.tones.length - 1, Math.floor(t * spec.tones.length)), w = f < 2 ? MIST : (spec.paints ||= spec.tones.map(col))[k];
    return j === 3 ? [w, f ? 'S' : 'W', c.accent] : [w, 'W', f > 1 && w.r + w.g > 0.9 ? c.accent : null, j % 2 ? 'pair' : null];
  },
  // Volgogradskaya 36: five storeys of white panels on a coloured plinth.
  pale({ c, f, j }) { return f && (j === 2 || j === 4) ? [c.wall, 'L', c.wall] : [c.wall, 'W']; },
  // Salmyshskaya 48: wavy yellow loggias in two widths, light blue strips between them, a shaft of open balconies.
  wave({ c, f, j }) {
    if (j === 1 || j === 5) return [c.wall, f ? 'B' : 'W', f % 5 === 3 ? c.third : c.accent];
    if (j === 3) return [c.wall, f ? 'O' : 'W', f % 3 === 1 ? c.third : c.accent];
    return [j === 2 ? c.third : c.wall, 'W'];
  },
  // White panel house with brick-red strips of windows, a red base and red tops of the loggias.
  strips({ c, f, n, j }) {
    if (!f) return [c.accent, j === 1 || j === 5 ? 'L' : 'W', c.accent];
    return j % 2 && j !== 3 ? [c.wall, 'L', f >= n - 3 ? c.accent : LIGHT] : [c.wall, 'W', c.accent, 'pair'];
  },
  // Brick houses of the 17th district: tall bays of the second colour, storeys divided by thin lines.
  bays({ spec, c, f, n, j, street, t }) {
    const top = f >= n - (spec.crown ?? 2), w = top ? c.top : f < (spec.base || 0) ? c.third : c.wall;
    if (j === 3 && !street) return [w, f ? 'O' : 'W', top ? c.top : c.accent];
    if ((j === 1 || j === 5) && f) return [w, 'B', top && f >= n - 1 ? c.top : c.accent];
    return [(spec.ends && (t < 0.1 || t > 0.9)) ? c.accent : w, 'W'];
  },
  // «Уютный квартал»: yellow brick, red-brown base and bands.
  bands({ c, f, n, j, street }) {
    const w = f < 2 ? c.accent : c.wall, belt = f === 3 || f > n - 5 && f < n - 1 ? c.accent : null;
    if (j === 3) return [w, 'S', w, belt];
    if (j === 1 || j === 5) return street && j === 5 && f > 2 && f < n - 4 ? [w, 'L', c.accent] : [w, street ? 'L' : 'O', f < 2 ? c.accent : c.wall, belt];
    return [w, 'W', null, belt];
  },
  // Brick house no. 5: red field, yellow edges, yellow top of one section.
  brick5({ c, f, n, t }) {
    const edge = t < 0.07 || t > 0.93, mid = Math.abs(t - 0.5) < 0.06, yellow = edge || mid || f >= n - 2 && t < 0.5 || f < 2 && t > 0.55;
    return [yellow ? c.accent : c.wall, edge ? 'L' : mid ? 'S' : 'W', c.accent];
  },
  // «Геометрия»: letters of `zones` describe parts of the wall from left to right.
  geo({ spec, c, f, n, t, j, chance }) {
    const z = spec.zones[Math.min(spec.zones.length - 1, Math.floor(t * spec.zones.length))], y = f / n;
    if (!f) return [c.wall, 'S', c.wall];
    if (z === 'O') return [c.accent, 'O', c.accent];
    if (z === 'F') return [c.wall, 'F', y < 0.48 ? c.accent : c.wall];
    if (z === 'D') return [c.accent, 'W', c.wall, 'pair'];
    const dark = z === 'T' && y > 0.66 || z === 'H' && y > 0.45 || z === 'B' && y < 0.36 || z === 'X' && (y > 0.68 || y < 0.3);
    return [dark ? c.accent : c.wall, 'W', !dark && chance(0.3) ? c.accent : null];
  },
};

/**
 * Colours of one wall of a distant house, from the same patterns as the near one: fields [from, to, bottom, top, colour], places 0…1 from left
 * to right seen from outside. `back`: the wall runs against the longest one; `end`: a gable. Null when the scheme is not known here.
 */
export function farColours(spec, h, l, back, end) {
  if (spec.scheme === 'mall') return [[0, 1, 0, h, col(spec.mall || '#b98d74')]];
  if (spec.scheme === 'villa' || spec.scheme === 'auto3' || spec.scheme === 'salon') return [[0, 1, 0, h, col(spec.wall)]];
  if (spec.scheme === 'sever') return [[0, 1, 0, h, col(spec.wall)]];
  if (spec.scheme === 'school') return l < 15 ? [[0, 1, 0, h, col(spec.accent)]] : [[0, 1, 0, 1.1, col(spec.detail)], [0, 1, 1.1, h, col(spec.wall)]];
  if (spec.scheme === 'gates') return [[0, 1, 0, h * 0.62, col(spec.wall)], [0, 1, h * 0.62, h, col(spec.top)]];
  if (spec.scheme === 'bazaar') return [[0, 1, 0, h - 1.5, col(spec.mall)], [0, 1, h - 1.5, h, col(spec.accent)]];
  const fin = spec.scheme === 'fins', paint = PATTERN[spec.scheme]; if (!fin && !paint) return null;
  const n = spec.floors, first = spec.shops ? 4 : 3.3, storey = (h - 0.4 - first) / (n - 1), level = f => f >= n ? h : f > 0 ? first + storey * (f - 1) : 0, chance = () => false, out = [];
  const c = { wall: col(spec.wall), accent: col(spec.accent || spec.wall), third: spec.detail ? col(spec.detail) : null }; c.top = col(spec.top || spec.accent || spec.wall); c.third ||= spec.scheme === 'akv' || spec.scheme === 'low' ? null : c.accent;
  const same = (a, b) => a.length === b.length && a.every((q, i) => q[0] === b[i][0] && q[1].equals(b[i][1])), stack = (...runs) => runs.filter(Boolean);
  /** Fields from columns of [top, colour], equal neighbours are joined. */
  const spread = columns => { const w = 1 / columns.length; for (let i = 0, from = 0; i < columns.length; i++) if (i === columns.length - 1 || !same(columns[i], columns[i + 1])) { let y = 0; for (const [top, color] of columns[i]) { if (top > y) out.push([from * w, (i + 1) * w, y, top, color]); y = top; } from = i + 1; } return out; };
  if (fin) { // brown storeys with white piers or coloured fins
    const tints = (spec.fins || []).map(col), y = level(3);
    return spread(Array.from({ length: Math.max(3, Math.round(l / 1.6)) }, (_, i) => stack([y, c.third], [level(n - 1), i % 2 ? c.third : end || !tints.length ? c.wall : tints[(i >> 1) % tints.length]], [h, c.wall])));
  }
  if (end && spec.scheme === 'akv') return spread(Array.from({ length: 8 }, (_, i) => i === 2 || i === 4 || i === 6 ? stack([level(3), GREY], [h - 0.8, LIGHT], [h, GREY]) : [[h, GREY]]));
  if (end && (spec.scheme === 'low' || spec.scheme === 'mir')) { const y = level(Math.round(n * 0.36)), b = c.third || c.accent; return spread(Array.from({ length: 10 }, (_, i) => i === 2 || i === 7 || i === 4 || i === 5 ? stack([y * 0.3, c.accent], [y, c.wall], [h * 0.86, b], [h, c.wall]) : stack([y, c.accent], [h, c.wall]))); }
  if (end && spec.scheme === 'geo') return [[0, 1, 0, h, c.wall.clone().lerp(MIST, 0.35)]];
  const count = l < 15 ? Math.max(1, Math.round(l / 3.3)) : Math.max(1, Math.round(l / 24)) * PER;
  return spread(Array.from({ length: count }, (_, i) => {
    const j = count < PER ? [0, 1, 2, 4, 5, 6][i] : i % PER, t = (i + 0.5) / count, runs = [];
    const add = (top, color) => { const q = runs[runs.length - 1]; if (q && q[1].equals(color)) q[0] = top; else runs.push([top, color]); };
    for (let f = 0; f < n; f++) {
      const [wall, kind, second, belt] = paint({ spec, c, f, n, j: end && spec.scheme === 'bays' && i && i < count - 1 ? 1 : j, t: back ? 1 - t : t, street: false, chance }), color = (kind === 'B' || kind === 'O') && second || wall;
      if (belt && belt !== 'pair' && runs.length) { runs[runs.length - 1][0] = level(f) - 0.5; add(level(f) + 0.5, belt); }
      add(level(f + 1), color);
    }
    return runs;
  }));
}

/** Tall house of a known estate. */
function tower(d, walls, h, spec, rnd, fronts, main, near) {
  if (spec.scheme === 'mall') return mall(d, walls, h, spec, rnd, fronts, near);
  if (spec.scheme === 'bazaar') return bazaar(d, walls, h, spec, rnd);
  if (spec.scheme === 'villa') return villa(d, walls, h, spec, rnd);
  if (spec.scheme === 'salon') return salon(d, walls, h, spec, rnd);
  if (spec.scheme === 'auto3') return auto3(d, walls, h, spec, rnd);
  if (spec.scheme === 'sever') return sever(d, walls, h, spec, rnd);
  if (spec.scheme === 'school') return school(d, walls, h, spec, rnd, near);
  if (spec.scheme === 'gates') return gates(d, walls, h, spec, rnd, near);
  const n = spec.floors, skin = spec.brick ? d.brick : d.plaster, paint = PATTERN[spec.scheme], s = STYLE.panel, frame = FRAME[0];
  const c = { wall: col(spec.wall), accent: col(spec.accent || spec.wall), third: spec.detail ? col(spec.detail) : null }; c.top = col(spec.top || spec.accent || spec.wall); c.third ||= spec.scheme === 'akv' || spec.scheme === 'low' ? null : c.accent;
  const first = spec.shops ? 4 : 3.3, storey = (h - 0.4 - first) / (n - 1), level = f => f ? first + storey * (f - 1) : 0, longest = Math.max(...walls.map(w => w.l)), line = spec.scheme === 'bays' || spec.scheme === 'brick5' ? col(spec.trim) : spec.scheme === 'long' ? c.wall.clone().multiplyScalar(0.55) : spec.scheme === 'pale' ? c.wall.clone().multiplyScalar(0.8) : null, chance = p => rnd() < p;
  const wide = Math.max(...walls.map((w, i) => fronts[i].dot > 0.4 ? w.l : 0)), axis = walls.find(w => w.l === longest);
  walls.forEach((w, wi) => {
    const mid = w.at(w.l / 2, 0, 0.7), end = longest > 24 && w.l > 7 && w.l < 21 && w.k0 > 0.3 && w.k1 > 0.3, street = fronts[wi].dot > 0.4 && w.l > wide * 0.5;
    if (!spec.open && near(mid[0], mid[2]) || w.l < 2) { const base = Math.min(3, n); w.flat(skin, 0, w.l, 0, level(base), 0, spec.scheme === 'akv' ? GREY : c.wall); w.flat(skin, 0, w.l, level(base), h, 0, c.wall); return; }
    if (spec.scheme === 'fins') return fins(d, w, skin, spec, c, n, h, level, wi, rnd);
    if (end && gable(d, w, skin, spec, c, n, h, level, rnd)) return;
    const parts = Math.max(1, Math.round(w.l / 24)), count = w.l < 15 ? Math.max(1, Math.round(w.l / 3.3)) : parts * PER, bay = w.l / count, shops = spec.shops && street, back = w.tx * axis.tx + w.tz * axis.tz < 0;
    for (let i = 0; i < count; i++) {
      const u0 = bay * i, u1 = u0 + bay, m = (u0 + u1) / 2, j = count < PER ? [0, 1, 2, 4, 5, 6][i] : i % PER, t = (i + 0.5) / count, run = { y: 0, c: null };
      const fill = (y, color) => { if (run.c !== color) { if (run.c) w.flat(skin, u0, u1, run.y, y, 0, run.c); run.y = y; run.c = color; } };
      let bayFrom = -1; const bayColors = [];
      for (let f = 0; f < n; f++) {
        const y0 = level(f), y1 = f === n - 1 ? h : level(f + 1), cell = [u0, u1, y0, y1], sd = Math.floor(rnd() * 1000) / 1000;
        let [wall, kind, second, belt] = paint({ spec, c, f, n, j, t: back ? 1 - t : t, street, chance });
        const door = !f && !shops && count >= PER && j === 3, shop = !f && shops, glass = (a, b, lo, hi, o, k) => w.flat(d.glass, a, b, lo, hi, o, WHITE, [[0, 0, sd, k], [1, 0, sd, k], [1, 1, sd, k], [0, 1, sd, k]]), bar = (a, b, lo, hi, o) => w.flat(d.wood, a, b, lo, hi, o, frame);
        if (bay < 1.6) { fill(y0, wall); continue; }
        const top = f === n - 1 ? level(f) + storey : y1;
        if (shop) { // glass front with a dark frame
          fill(y0, null); opening(d, w, skin, wall, cell, { u0: u0 + 0.22, u1: u1 - 0.22, y0: 0.3, y1: 2.95, depth: 0.25, kind: 1, seed: sd, frame: DARK, trim: null }, { ...s, hood: 0 });
          continue;
        }
        if (door) { fill(y0, null); entrance(d, w, skin, wall, cell, { frame, trim: null, door: DOORS[1], seed: sd }, s); continue; }
        if (kind === 'B') {
          fill(y0, wall); if (bayFrom < 0) bayFrom = f; bayColors.push(second);
          continue;
        }
        if (kind === 'W' && f && f < 3) { // real openings where they can be seen from the street
          fill(y0, null); opening(d, w, skin, wall, cell, { u0: m - 0.85, u1: m + 0.85, y0: y0 + 0.8, y1: y0 + 2.3, depth: 0.2, kind: 0, seed: sd, frame, trim: null }, s);
        } else {
          fill(y0, wall);
          const box = kind === 'W' ? [m - 0.85, m + 0.85, y0 + 0.8, y0 + 2.3, 0.03] : kind === 'L' ? [u0 + 0.14, u1 - 0.14, y0 + 1.05, top - 0.12, 0.05] : kind === 'S' ? [m - 1.15, m + 1.15, f ? y0 : 0.4, f ? top : y1 - 0.5, 0.05] : kind === 'F' ? [u0 + 0.5, u1 - 0.5, y0 + 0.9, top, 0.02] : null;
          if (box) {
            const [a, b, lo, hi, o] = box, k = kind === 'W' ? 0 : 2, parts = kind === 'L' ? 4 : kind === 'W' ? 2 : 3;
            glass(a, b, lo, hi, o, k);
            for (let q = 0; q <= parts; q++) { const u = a + (b - a) * (kind === 'W' && q === 1 ? 0.62 : q / parts); bar(Math.max(a, u - 0.035), Math.min(b, u + 0.035), lo, hi, o + 0.02); }
            bar(a, b, lo, lo + 0.07, o + 0.02); bar(a, b, hi - 0.07, hi, o + 0.02);
          }
          if (kind === 'L') w.box(skin, u0 + 0.08, u1 - 0.08, y0 + 0.04, y0 + 1.05, 0, 0.16, second, false);
          if (kind === 'F') w.flat(d.plaster, u0 + 0.5, u1 - 0.5, y0, y0 + 0.9, 0.02, second);
          if (kind === 'O') { // recess in shadow, slab and parapet
            w.flat(d.plaster, u0 + 0.12, u1 - 0.12, y0 + 1, top - 0.16, 0.01, spec.shade ||= wall.clone().multiplyScalar(0.34)); glass(m - 0.1, m + 1.1, y0 + 1, top - 0.45, 0.02, 0); bar(m - 0.15, m - 0.1, y0 + 1, top - 0.45, 0.03);
            w.box(skin, u0 + 0.06, u1 - 0.06, y0 - 0.1, y0 + 1.05, 0, 0.55, second);
          }
        }
        if (kind === 'W' && f && second) { const y = y0 + 0.8; w.flat(d.plaster, m + 0.9, Math.min(m + 1.5, u1), y, y + 1.5, 0.015, second); if (belt === 'pair') w.flat(d.plaster, Math.max(m - 1.5, u0), m - 0.9, y, y + 1.5, 0.015, second); }
        if (belt && belt !== 'pair' && kind !== 'S' && kind !== 'O') w.flat(skin, u0, u1, y0 - 0.45, y0 + (kind === 'L' ? 0 : 0.5), 0.02, belt);
        if (spec.scheme === 'family' && f > 1 && kind === 'W' && (f + j) % 2) { w.box(d.metal, m - 0.55, m + 0.55, y0 + 0.02, y0 + 0.78, 0.04, 0.5, DARK); } // black basket under the window
        else if (f && f < n - 1 && kind === 'W' && chance(0.07)) { w.box(d.metal, m - 0.4, m + 0.4, y0 + 0.1, y0 + 0.65, 0.05, 0.38, LIGHT); } // air conditioner
      }
      fill(h, null);
      if (bayFrom >= 0) {
        const a = u0 + 0.05, e = u1 - 0.05, o = 0.95, plan = j === 1 && street && spec.round !== false ? [[a, 0], [a + bay * 0.12, 0.6], [m - bay * 0.15, o], [m + bay * 0.15, o], [e - bay * 0.12, 0.6], [e, 0]] : [[a, 0], [a + 0.6, o], [e - 0.6, o], [e, 0]];
        bayWindow(d, skin, w, plan, Array.from({ length: n - bayFrom + 1 }, (_, k) => bayFrom + k === n ? h - 0.5 : level(bayFrom + k)), bayColors, line, rnd());
      }
      if (spec.scheme === 'geo' && spec.zones[Math.min(spec.zones.length - 1, Math.floor((back ? 1 - t : t) * spec.zones.length))] === 'F') for (const u of [u0, u1]) w.box(skin, u - 0.28, u + 0.28, level(1), h, 0, 0.35, c.wall);
      if (count >= PER && j === 3 && (spec.scheme === 'low' || spec.scheme === 'mir' || spec.scheme === 'bays' || spec.scheme === 'geo')) attic(d, skin, w, u0 - (spec.scheme === 'bays' ? 2.4 : 0), u1 + (spec.scheme === 'bays' ? 2.4 : 0), -3.2, 0.04, h, h + 2.4, spec.scheme === 'bays' ? c.top : c.third || c.accent);
    }
    if (line) for (let f = 1; f < n; f++) w.flat(d.trim, 0, w.l, level(f) - 0.05, level(f) + 0.05, 0.02, line);
    if (spec.scheme === 'pale') w.box(d.plaster, 0, w.l, 0, 0.95, 0, 0.09, c.accent);
    if (spec.scheme === 'geo') w.box(skin, 0, w.l, first - 0.45, first + 0.15, 0, 0.06, c.accent, false);
    if (shops) { w.box(d.metal, 0, w.l, 3.0, 3.85, 0, 0.14, spec.scheme === 'akv' ? GREY : c.third || DARK); boards(d, w, spec, rnd, first, count, 0, bay, -1, 0.14); }
    w.moulding(d.stone, [[0.07, 0], [0.07, 0.5], [0, 0.55]], col('#9b978f'));
    if (spec.annex && street && w.l > 24) annex(d, w, spec, rnd, near);
  });
  roof(d, walls, h, { ...spec, roofKind: 'flat' }, rnd, spec.scheme === 'bays' || spec.scheme === 'fins' ? c.top : c.wall, skin);
  if (spec.scheme === 'bays') for (const w of walls) w.moulding(d.trim, [[0, h - 0.75], [0.28, h - 0.55], [0.28, h - 0.35], [0.5, h - 0.1], [0.5, h + 0.1], [0, h + 0.2]], c.top);
  for (const w of walls) if (w.l > 24 && w.nx + w.nz * 0.3 > 0) for (let q = Math.round(w.l / 24), i = 0; i < q; i++) { const u = w.l * (i + 0.5) / q; attic(d, skin, w, u - 3.2, u + 3.2, -9, -4, h, h + 3.2, spec.scheme === 'bays' ? c.top : spec.scheme === 'akv' ? c.wall : c.third || c.wall); }
  if (spec.caps) for (const w of walls) { const a = w.l * (w.k0 ? 0.16 : 0), e = a + w.l * 0.22; attic(d, skin, w, a, e, -2.6, 0.05, h, h + 3.4, col(spec.caps)); } // coloured corners of a tower
}

/** End wall of a long house; false when it has to be an ordinary one. */
function gable(d, w, skin, spec, c, n, h, level, rnd) {
  const L = w.l, pane = (u, f) => { const y = level(f) + 0.8, sd = Math.floor(rnd() * 1000) / 1000; w.flat(d.glass, u - 0.65, u + 0.65, y, y + 1.5, 0.03, WHITE, [[0, 0, sd, 0], [1, 0, sd, 0], [1, 1, sd, 0], [0, 1, sd, 0]]); for (const [a, b, lo, hi] of [[-0.65, -0.58, 0, 1.5], [0.12, 0.19, 0, 1.5], [0.58, 0.65, 0, 1.5], [-0.65, 0.65, 0, 0.07], [-0.65, 0.65, 1.43, 1.5]]) w.flat(d.wood, u + a, u + b, y + lo, y + hi, 0.05, FRAME[0]); };
  const frame = (q, t, lo, hi, color) => { const a = L * q, e = L - a; for (const [x0, x1, y0, y1] of [[a, a + t, lo, hi], [e - t, e, lo, hi], [a + t, e - t, lo, lo + t], [a + t, e - t, hi - t, hi]]) w.flat(d.plaster, x0, x1, y0, y1, 0.02, color); };
  if (spec.scheme === 'akv') { // graphite with tall white and coloured boards in three tiers
    const tint = (spec.blocks || []).filter(Boolean).map(b => col(b[0])), y0 = level(3), tier = (h - y0 - 0.8) / 3;
    w.flat(skin, 0, L, 0, h, 0, GREY); w.flat(skin, 0, L * 0.06, y0, h, 0.01, c.wall);
    for (let k = 0; k < 3; k++) for (const [a, e, q] of k % 2 ? [[0.3, 0.44, 0], [0.47, 0.51, 1], [0.62, 0.76, 0], [0.86, 0.94, 0]] : [[0.24, 0.34, 0], [0.4, 0.54, 0], [0.57, 0.62, 1], [0.74, 0.88, 0]]) w.flat(d.plaster, L * a, L * e, y0 + tier * k + 0.5, y0 + tier * (k + 1) - 0.1, 0.03, q && tint.length ? tint[(k + q) % tint.length] : LIGHT);
    for (let f = 1; f < n; f++) pane(L * 0.14, f);
  } else if (spec.scheme === 'low' || spec.scheme === 'mir') { // nested frames, colours change at the belt
    const lv = level(Math.round(n * 0.36)), belt = c.third || c.accent;
    w.flat(skin, 0, L, 0, lv, 0, c.accent); w.flat(skin, 0, L, lv, h, 0, c.wall); w.flat(skin, 0, L, 0, level(1), 0.01, belt);
    if (spec.scheme === 'mir') { for (let k = 0; k < 7; k++) w.flat(d.plaster, L * k / 7, L * (k + 1) / 7, lv - 2.6, lv, 0.01, k % 2 ? c.accent : belt); }
    const over = (q, t, lo, hi) => { const a = L * q, e = L - a; for (const [x0, x1] of [[a, a + t], [e - t, e]]) w.flat(d.plaster, x0, x1, lo, lv - (spec.scheme === 'mir' ? 2.6 : 0), 0.02, c.wall), w.flat(d.plaster, x0, x1, lv, hi, 0.02, belt); w.flat(d.plaster, a + t, e - t, lo, lo + t, 0.02, c.wall); w.flat(d.plaster, a + t, e - t, hi - t, hi, 0.02, belt); };
    over(0.2, L * 0.1, lv * 0.22, h * 0.9);
    w.flat(d.plaster, L * 0.4, L * 0.6, lv, h * 0.82, 0.02, belt); w.flat(d.plaster, L * 0.4, L * 0.6, lv * 0.45, lv - (spec.scheme === 'mir' ? 2.6 : 0), 0.02, c.wall);
  } else if (spec.scheme === 'bays') { // round bay from the ground to the cornice
    const r = Math.min(L * 0.34, 4.6), m = L / 2, top = n - Math.min(1, spec.crown ?? 1), line = col(spec.trim);
    for (const [a, e] of [[0, m - r], [m + r, L]]) for (let f = 0; f < n; f++) { const k = f >= n - (spec.crown ?? 2) ? c.top : f < (spec.base || 0) ? c.third : c.wall; w.flat(skin, a, e, level(f), f === n - 1 ? h : level(f + 1), 0, k); if (f && e - a > 2) pane((a + e) / 2, f); }
    const pts = Array.from({ length: 8 }, (_, i) => { const a = Math.PI * (1 - i / 7); return [m + Math.cos(a) * r, Math.sin(a) * 2.6]; });
    bayWindow(d, skin, w, pts, Array.from({ length: n + 1 }, (_, f) => f === n ? h : level(f)), Array.from({ length: n }, (_, f) => f >= top ? c.top : c.accent), line, rnd());
    for (let f = 1; f < n; f++) for (const [a, e] of [[0, m - r], [m + r, L]]) w.flat(d.trim, a, e, level(f) - 0.05, level(f) + 0.05, 0.02, line);
  } else if (spec.scheme === 'geo') { w.flat(skin, 0, L, 0, h, 0, c.end ||= c.wall.clone().lerp(MIST, 0.35)); for (let y = level(1); y < h - 1; y += level(2) - level(1)) w.flat(d.trim, 0, L, y, y + 0.03, 0.01, SHADE); w.flat(skin, 0, L, 0, level(1), 0.01, c.accent); }
  else if (spec.scheme === 'bands') {
    w.flat(skin, 0, L, 0, level(2), 0, c.accent); w.flat(skin, 0, L, level(2), h, 0, c.wall);
    for (const f of [3, n - 4, n - 3, n - 2]) w.flat(skin, 0, L, level(f) - 0.5, level(f) + 0.5, 0.02, c.accent);
    for (let f = 1; f < n; f++) for (const q of [0.25, 0.75]) pane(L * q, f);
  } else return false;
  w.moulding(d.stone, [[0.07, 0], [0.07, 0.5], [0, 0.55]], col('#9b978f'));
  return true;
}

/** «Новая высота»: white frames over dark glass on the ends, coloured fins on the long sides, brown base. */
function fins(d, w, skin, spec, c, n, h, level, wi, rnd) {
  const grid = Math.abs(w.tx * 0.56 + w.tz * 0.83) < 0.5, count = Math.round(w.l / (grid ? 3.1 : 2.3)), bay = w.l / count, tints = (spec.fins || []).map(col), base = 3, brown = c.third, tier = (n - base - 2) / 4;
  w.flat(skin, 0, w.l, 0, h, 0, brown);
  for (let i = 0; i < count; i++) {
    const a = bay * i, e = a + bay, mid = i === count >> 1 || i === (count >> 1) - 1, open = !grid && i === Math.round(count * 0.3);
    for (let f = 0; f < n - 1; f++) {
      const y = level(f), sd = Math.floor(rnd() * 1000) / 1000, tall = mid && f >= base;
      const u0 = a + (tall ? 0.03 : 0.42), u1 = e - (tall ? 0.03 : 0.42), lo = y + (tall ? 0.05 : 0.75), hi = level(f + 1) - (tall ? 0 : 0.35);
      w.flat(d.glass, u0, u1, lo, hi, 0.03, WHITE, [[0, 0, sd, 2], [1, 0, sd, 2], [1, 1, sd, 2], [0, 1, sd, 2]]);
      for (const u of [u0, (u0 + u1) / 2, u1 - 0.06]) w.flat(d.wood, u, u + 0.06, lo, hi, 0.05, DARK);
      w.flat(d.wood, u0, u1, lo, lo + 0.07, 0.05, DARK);
      if (open && f >= base) w.box(skin, a, e, y - 0.1, y + 1.1, 0, 0.6, LIGHT);
    }
    if (!grid && i && tints.length) w.box(skin, a - 0.2, a + 0.2, level(base), level(n - 2), 0, 0.5, tints[(i * 5 + (i >> 1)) % tints.length]);
    if (grid && !(mid && i === count >> 1)) w.box(skin, a - (i ? 0.38 : 0), a + 0.38, level(base), h, 0, 0.4, c.wall);
  }
  if (grid) w.box(skin, w.l - 0.38, w.l, level(base), h, 0, 0.4, c.wall);
  for (let k = 0; k <= 4; k++) { const y = level(base) + (level(n - 2) - level(base)) * k / 4; w.box(skin, 0, w.l, y - 0.35, y + 0.35, 0, grid ? 0.42 : 0.56, c.wall); }
  w.box(skin, 0, w.l, h - storeyOf(level) * 1.1, h, 0, 0.45, c.wall);
}
const storeyOf = level => level(2) - level(1);

/** Low trade building: glass below, a panel belt with boards above. */
function mall(d, walls, h, spec, rnd, fronts, near) {
  const A = col(spec.mall || '#b98d74'), lip = h * (spec.glass || 0.55);
  walls.forEach((w, wi) => {
    const mid = w.at(w.l / 2, 0, 0.7); if (near(mid[0], mid[2])) { w.flat(d.plaster, 0, w.l, 0, h, 0, A); return; }
    w.flat(d.plaster, 0, w.l, lip, h, 0, A); w.flat(d.stone, 0, w.l, 0, 0.35, 0.02, SHADE);
    const n = Math.max(1, Math.round(w.l / 3)), bay = w.l / n;
    for (let i = 0; i < n; i++) { const sd = Math.floor(rnd() * 1000) / 1000; w.flat(d.glass, bay * i, bay * (i + 1), 0.35, lip, 0, WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]); w.box(i % 2 ? d.metal : d.plaster, bay * i - (i % 2 ? 0.05 : 0.35), bay * i + (i % 2 ? 0.05 : 0.35), 0.35, lip, 0, 0.12, i % 2 ? DARK : A); }
    w.box(d.metal, 0, w.l, lip, lip + 0.2, 0, 0.5, LIGHT); w.moulding(d.plaster, [[0, h - 0.5], [0.16, h - 0.5], [0.16, h], [-0.3, h]], LIGHT);
    if (fronts[wi].dot > 0.3 && w.l > 30) boards(d, w, spec, rnd, lip + 1.9, n, 0, bay, -1, 0.02);
  });
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, LIGHT);
}

/** «Фермер Базар»: dark glass and grey panels in a grid, white piers, an orange band under the roof. After the picture of its opening. */
function bazaar(d, walls, h, spec, rnd) {
  const orange = col(spec.accent), dark = col(spec.wall), grey = col(spec.mall), black = col('#22262a'), white = col('#eef0ef'), top = h - 1.35, rows = [0.5, 1.9, 3.5, 5.3, top];
  for (const w of walls) {
    w.flat(d.stone, 0, w.l, 0, 0.5, 0.03, black);
    const n = Math.max(2, Math.round(w.l / 1.7)), bay = w.l / n;
    for (let i = 0; i < n; i++) for (let r = 0; r < 4; r++) {
      const a = bay * i, e = a + bay, sd = Math.floor(rnd() * 1000) / 1000;
      if (r === 0 || r === 3 || (i * 7 + r * 3) % 11 < 3) w.flat(d.metal, a, e, rows[r], rows[r + 1], 0, r ? (i + r) % 2 ? grey : dark : dark);
      else w.flat(d.curtain, a, e, rows[r], rows[r + 1], 0, WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]);
    }
    for (let i = 0; i <= n; i++) w.box(d.metal, Math.max(0, bay * i - 0.03), Math.min(w.l, bay * i + 0.03), 0.5, top, 0, 0.06, black);
    for (const y of rows.slice(1)) w.box(d.metal, 0, w.l, y - 0.03, y + 0.03, 0, 0.05, black, false);
    for (const q of [0.06, 0.3, 0.7, 0.94]) for (const k of [0, 1]) w.box(d.metal, w.l * q - 0.85 + k * 0.87, w.l * q - 0.02 + k * 0.87, 0.3, top, 0, 0.16, white);
    w.moulding(d.metal, [[0, top], [0.55, top + 0.12], [0.62, h], [-0.4, h + 0.06]], orange);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, LIGHT);
}

const roomy = rnd => { const s = Math.floor(rnd() * 1000) / 1000; return [[0, 0, s, 1], [1, 0, s, 1], [1, 1, s, 1], [0, 1, s, 1]]; };

/** Hotel «Villa de Idalgo», Volgogradskaya 3: sand-coloured stone, banded piers and tall dark glass between them. After photos. */
function villa(d, walls, h, spec, rnd) {
  const stone = col(spec.wall), light = stone.clone().lerp(WHITE, 0.25), groove = stone.clone().multiplyScalar(0.68), dim = col('#66737c'), mid = h * 0.47;
  for (const w of walls) {
    const n = Math.max(1, Math.round(w.l / 4.4)), bay = w.l / n;
    w.flat(d.stone, 0, w.l, 0, 0.6, 0.06, groove); w.flat(d.plaster, 0, w.l, 0.6, h, 0, stone);
    if (w.l > 3) for (let i = 0; i < n; i++) for (const [y0, y1] of [[0.7, mid - 0.45], [mid + 0.35, h - 1.5]]) {
      const a = bay * i + 0.65, e = bay * (i + 1) - 0.65; w.flat(d.curtain, a, e, y0, y1, 0.03, dim, roomy(rnd));
      for (const u of [a, (a + e) / 2, e]) w.box(d.trim, u - 0.05, u + 0.05, y0, y1, 0.02, 0.1, col('#4a3f35')); w.box(d.trim, a, e, y1 - 0.9, y1 - 0.82, 0.02, 0.1, col('#4a3f35'));
    }
    for (let i = 0; i <= n; i++) { const a = Math.max(0, bay * i - 0.5), e = Math.min(w.l, bay * i + 0.5); w.box(d.plaster, a, e, 0, h - 1.1, 0, 0.3, light); for (let y = 0.9; y < h - 1.4; y += 0.62) w.flat(d.plaster, a, e, y, y + 0.06, 0.31, groove); }
    w.moulding(d.plaster, [[0, mid - 0.3], [0.38, mid - 0.2], [0.38, mid + 0.1], [0, mid + 0.2]], light);
    w.moulding(d.plaster, [[0, h - 1.2], [0.4, h - 1.1], [0.4, h - 0.9], [0.75, h - 0.45], [0.75, h - 0.15], [0, h]], light);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, light);
}

/** Car showroom: a glass hall under a deep metal band, workshop gates on the long walls. */
function salon(d, walls, h, spec, rnd) {
  const skin = col(spec.wall), seam = skin.clone().multiplyScalar(0.7), gate = col(spec.accent), dark = col('#2b3238'), dim = col('#7d8b95'), top = h * 0.68;
  for (const w of walls) {
    const n = Math.max(1, Math.round(w.l / 4)), bay = w.l / n; w.flat(d.stone, 0, w.l, 0, 0.35, 0.03, dark); w.flat(d.metal, 0, w.l, 0.35, h, 0, skin);
    for (let i = 0; i < n; i++) {
      const a = bay * i, e = a + bay, shop = w.l < 45 || i < n * 0.55;
      if (shop) { for (const [y0, y1] of [[0.35, 2.9], [2.95, top]]) w.flat(d.curtain, a + 0.04, e - 0.04, y0, y1, 0.03, dim, roomy(rnd)); w.box(d.metal, Math.max(0, a - 0.05), a + 0.05, 0.35, top, 0, 0.12, dark); }
      else { w.box(d.metal, a + 0.35, e - 0.35, 0.05, 3.6, 0, 0.06, gate); for (let y = 0.6; y < 3.5; y += 0.6) w.flat(d.metal, a + 0.35, e - 0.35, y, y + 0.03, 0.07, seam); w.flat(d.curtain, a + 0.2, e - 0.2, 4.3, top, 0.03, dim, roomy(rnd)); }
    }
    w.box(d.metal, 0, w.l, top, h, 0, 0.35, skin); for (let u = 2; u < w.l; u += 2) w.flat(d.metal, u - 0.015, u + 0.015, top, h, 0.36, seam);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, skin);
}

/** «3 AUTO», Volgogradskaya 9: grey cassettes, bronze glass in the middle of the narrow ends. After a photo. */
function auto3(d, walls, h, spec, rnd) {
  const skin = col(spec.wall), seam = skin.clone().multiplyScalar(0.72), bronze = col('#c08a66'), dark = col('#4b555d'), rows = Math.max(2, Math.round(h / 3.4)), step = (h - 0.6) / rows;
  for (const w of walls) {
    const narrow = w.l < 24, a = narrow ? w.l * 0.2 : 0, e = narrow ? w.l * 0.8 : 0, n = Math.max(1, Math.round(w.l / 3)), bay = w.l / n;
    w.flat(d.stone, 0, w.l, 0, 0.5, 0.03, dark); w.flat(d.metal, 0, w.l, 0.5, h, 0, skin);
    for (let y = 0.5; y < h; y += 1.1) w.flat(d.metal, 0, w.l, y, y + 0.03, 0.012, seam); for (let u = 1.5; u < w.l; u += 1.5) w.flat(d.metal, u - 0.015, u + 0.015, 0.5, h, 0.012, seam);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const c = bay * (i + 0.5); if (narrow && c > a - 0.6 && c < e + 0.6) continue; w.flat(d.curtain, c - bay * 0.4, c + bay * 0.4, step * r + 1.2, step * r + 2.7, 0.03, dark, roomy(rnd)); }
    if (narrow) {
      w.box(d.metal, a, e, 0, h + 1.6, 0, 1.2, skin); const k = Math.round((e - a) / 1.6), s = (e - a) / k;
      for (let r = 0; r < rows + 1; r++) for (let i = 0; i < k; i++) { const x0 = a + s * i + 0.04, x1 = a + s * (i + 1) - 0.04, y0 = step * r + 0.5, y1 = Math.min(h + 1.4, step * (r + 1) + 0.44); if (rnd() < 0.45) w.flat(d.curtain, x0, x1, y0, y1, 1.22, bronze, roomy(rnd)); else w.flat(d.metal, x0, x1, y0, y1, 1.22, col('#6e5a50').multiplyScalar(0.55 + rnd() * 0.3)); }
    }
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, skin);
}

/** Shopping centre «Север»: silver cassettes, low strips of windows in three rows, an olive canopy; the round corner is orange. After a photo of May 2018. */
function sever(d, walls, h, spec, rnd) {
  const silver = col(spec.wall), hot = col(spec.accent), olive = col('#6f6a33'), seam = col('#8a9095'), black = col('#23272b'), dim = col('#56626c'), [cx, cz, cr] = spec.hot;
  for (const w of walls) {
    const m = w.at(w.l / 2, 0), warm = Math.hypot(m[0] - cx, m[2] - cz) < cr, tone = warm ? hot : silver, n = Math.max(1, Math.round(w.l / 3.2)), bay = w.l / n;
    w.flat(d.stone, 0, w.l, 0, 0.45, 0.02, black);
    w.flat(d.metal, 0, w.l, 3.3, h, 0, tone); w.moulding(d.metal, [[0, h - 0.3], [0.12, h - 0.3], [0.12, h], [-0.4, h]], warm ? hot : LIGHT);
    for (let i = 0; i < n; i++) {
      const a = bay * i, e = a + bay, sd = Math.floor(rnd() * 1000) / 1000, pane = (y0, y1, x0, x1, o) => w.flat(d.curtain, x0, x1, y0, y1, o, y0 > 1 ? dim : WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]);
      pane(0.45, 3.3, a, e, 0); w.box(d.metal, Math.max(0, a - 0.06), a + 0.06, 0.45, 3.3, 0, 0.1, black);
      if (warm) { pane(4.6, h - 2, a + 0.15, e - 0.15, 0.03); continue; }
      if (w.l > 5) for (const y of [5.4, 9, 12.6]) if ((i * 5 + Math.round(y)) % 7) { pane(y, y + 0.95, a + 0.35, e - 0.35, 0.03); w.box(d.metal, a + 0.3, e - 0.3, y - 0.08, y, 0, 0.09, seam); }
    }
    for (let y = 4.5; y < h - 0.5; y += 1.2) w.flat(d.metal, 0, w.l, y - 0.02, y + 0.02, 0.012, warm ? black : seam);
    for (let u = 1.6; u < w.l; u += 1.6) w.flat(d.metal, u - 0.015, u + 0.015, 3.5, h - 0.3, 0.012, warm ? black : seam);
    if (w.l > 20) w.box(d.metal, 0, w.l, 3.3, 4, 0, 1.6, olive);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, LIGHT);
}

/** School of the 1980s: pale panels with wide windows, blind ends of ochre brick, a painted plinth. After photos of school 23, Prostornaya 4. */
function school(d, walls, h, spec, rnd, near) {
  const panel = col(spec.wall), brick = col(spec.accent), paint = col(spec.detail), seam = panel.clone().multiplyScalar(0.72), n = spec.floors, step = (h - 1.2) / n;
  for (const w of walls) {
    const p = w.at(w.l / 2, 0, 0.7), blind = w.l < 15 || near(p[0], p[2]), edge = blind ? 0 : Math.min(3, w.l * 0.1);
    if (blind) { w.flat(d.brick, 0, w.l, 1.1, h, 0, brick); w.flat(d.plaster, 0, w.l, 0, 1.1, 0.04, paint); continue; }
    w.flat(d.plaster, edge, w.l - edge, 1.1, h, 0, panel); w.flat(d.plaster, 0, w.l, 0, 1.1, 0.04, paint); for (const a of [0, w.l - edge]) w.box(d.brick, a, a + edge, 1.1, h, 0, 0.25, brick);
    const k = Math.max(1, Math.round((w.l - edge * 2) / 6)), bay = (w.l - edge * 2) / k;
    for (let f = 0; f < n; f++) {
      const y = 1.1 + step * f, lo = y + 0.75, hi = Math.min(y + step - 0.45, lo + 2.1); w.flat(d.plaster, edge, w.l - edge, y - 0.025, y + 0.025, 0.012, seam);
      for (let i = 0; i < k; i++) {
        const a = edge + bay * i + 0.4, e = a + bay - 0.8, sd = Math.floor(rnd() * 1000) / 1000; w.flat(d.glass, a, e, lo, hi, 0.03, WHITE, [[0, 0, sd, 0], [1, 0, sd, 0], [1, 1, sd, 0], [0, 1, sd, 0]]);
        for (let q = 0; q <= 4; q++) { const u = a + (e - a) * q / 4; w.box(d.trim, u - 0.04, u + 0.04, lo, hi, 0.02, 0.08, LIGHT); } w.box(d.trim, a, e, hi - 0.65, hi - 0.59, 0.02, 0.08, LIGHT); w.box(d.metal, a - 0.05, e + 0.05, lo - 0.08, lo, 0, 0.14, LIGHT);
        w.flat(d.plaster, a - 0.42, a - 0.38, y, y + step, 0.012, seam);
      }
    }
    w.moulding(d.metal, [[0, h - 0.25], [0.1, h - 0.25], [0.1, h], [-0.3, h]], LIGHT);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, LIGHT);
}

/** Workshop row: painted wall, pale band with small barred windows, coloured gates, a signboard along the roof. After a photo of Teatralnaya 37. */
function gates(d, walls, h, spec, rnd, near) {
  const skin = col(spec.wall), band = col(spec.top), gate = col(spec.accent), rim = spec.detail ? col(spec.detail) : null, dark = col('#2b3036'), rough = col('#a39a8c'), high = Math.min(3.3, h * 0.62);
  for (const w of walls) {
    const p = w.at(w.l / 2, 0, 0.7), k = Math.max(1, Math.round(w.l / 7)), bay = w.l / k;
    w.flat(d.stone, 0, w.l, 0, 0.8, 0.02, rough); w.flat(d.plaster, 0, w.l, 0.8, h * 0.62, 0, skin); w.flat(d.plaster, 0, w.l, h * 0.62, h, 0, band); if (w.l < 9 || near(p[0], p[2])) continue;
    for (let i = 0; i < k; i++) {
      const c = bay * (i + 0.5), open = rnd() < 0.18;
      w.flat(d.metal, c - 1.7, c + 1.7, 0.03, high, 0.04, open ? dark : gate); w.box(d.metal, c - 1.8, c + 1.8, high, high + 0.12, 0, 0.1, dark); for (const u of [-1.8, 1.7]) w.box(d.metal, c + u, c + u + 0.1, 0, high, 0, 0.1, dark);
      if (!open) { w.flat(d.metal, c - 0.02, c + 0.02, 0.05, high, 0.05, dark); w.flat(d.metal, c + 0.5, c + 1.2, 0.1, 2, 0.05, gate.clone().multiplyScalar(0.8)); }
      if (h > 4.6) { w.flat(d.curtain, c - 1, c + 1, h * 0.62 + 0.35, h * 0.62 + 1.15, 0.03, dark, roomy(rnd)); for (let q = -2; q <= 2; q++) w.flat(d.metal, c + q * 0.4 - 0.02, c + q * 0.4 + 0.02, h * 0.62 + 0.35, h * 0.62 + 1.15, 0.05, LIGHT); }
    }
    if (rim) w.box(d.metal, 0, w.l, h - 0.1, h + 0.25, -0.1, 0.12, rim);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, SHADE);
}

/** One-storey shop row built on to the street front. */
function annex(d, w, spec, rnd, near) {
  const o = 2.2, h = 4.1, A = col(spec.annex), n = Math.round(w.l / 3.4), bay = w.l / n, p = w.at(w.l / 2, 0, o + 0.5);
  if (near(p[0], p[2])) return;
  w.box(d.plaster, 0, w.l, 3.1, h, 0, o, A);
  for (let i = 0; i < n; i++) {
    const sd = Math.floor(rnd() * 1000) / 1000, a = bay * i + 0.3, e = bay * (i + 1) - 0.3;
    w.flat(d.plaster, a - 0.3, a, 0, 3.1, o, A); w.flat(d.plaster, e, e + 0.3, 0, 3.1, o, A); w.flat(d.stone, a, e, 0, 0.4, o, A);
    w.flat(d.glass, a, e, 0.4, 3.1, o - 0.1, WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]);
    for (const u of [a, (a + e) / 2, e - 0.06]) w.flat(d.wood, u, u + 0.06, 0.4, 3.1, o - 0.06, LIGHT);
  }
  for (const u of [0, w.l]) { const A4 = w.at(u, 0, u ? o : 0), B4 = w.at(u, 0, u ? 0 : o), up = ([x, , z]) => [x, 3.1, z]; face(d.plaster, A4, B4, up(B4), up(A4), A); }
  w.box(d.metal, -0.05, w.l + 0.05, h, h + 0.14, 0, o + 0.12, LIGHT);
  boards(d, w, spec, rnd, 4.05, n, 0, bay, -1, o);
}

/**
 * Adds one building. `b.p` is its outline [x, z…]; `near(x, z)` tells whether a point is inside another building,
 * `street(x, z)` returns the closest street point.
 */
export function buildFacade(d, b, spec, seed, near, street) {
  if (spec.parts) { // towers on a common low base
    spec.parts.forEach((q, i) => buildFacade(d, q, { ...spec, sign: null, shops: false, ...q, parts: null }, seed + i + 1, () => false, street));
    spec = { ...spec, parts: null, scheme: 'mall', floors: 2, height: spec.podium };
  }
  const s = STYLE[spec.style] || STYLE.merchant;
  let r = seed * 9301 + 49297;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 4; i++) rnd();
  const p = b.p, n = p.length / 2;
  let area = 0;
  for (let k = 0, j = n - 1; k < n; j = k++) area += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1];
  const order = Array.from({ length: n }, (_, k) => area < 0 ? k : n - 1 - k);
  let walls = order.map((k, i) => { const j = order[(i + 1) % n]; return new Wall(p[k * 2], p[k * 2 + 1], p[j * 2], p[j * 2 + 1]); }).filter(w => w.l > 0.05);
  walls.forEach((w, i) => { const v = walls[(i + 1) % walls.length], sin = w.tx * v.nx + w.tz * v.nz, cos = w.tx * v.tx + w.tz * v.tz, k = cos < -0.6 ? 0 : Math.tan(Math.atan2(sin, cos) / 2); w.k1 = k; v.k0 = k; });
  const wallC = col(spec.wall), base = wallC, trim = s.bare ? col(spec.trim || spec.wall) : col(spec.trim || '#ece7da'), skin = s.bare ? d.brick : s.boards ? d.boards : d.plaster;
  const floors = Math.max(1, spec.floors || 2), natural = s.first + s.storey * (floors - 1) + 0.5, h = spec.height || natural, k = (h - 0.5) / (natural - 0.5);
  const first = s.first * k, storey = s.storey * k, frame = FRAME[Math.floor(rnd() * (s.plain ? 2 : 4))], doorC = DOORS[Math.floor(rnd() * 4)];
  const fronts = walls.map(w => { const c = w.at(w.l / 2, 0, 0.1), q = street(c[0], c[2]), dx = q[0] - c[0], dz = q[1] - c[2], l = Math.hypot(dx, dz) || 1; return { dot: (dx * w.nx + dz * w.nz) / l, l }; });
  const main = walls.reduce((m, w, i) => fronts[i].dot > 0.5 && w.l - fronts[i].l * 0.4 > (m < 0 ? 2 : walls[m].l - fronts[m].l * 0.4) ? i : m, -1);
  if (s.glassy) return pavilion(d, walls, spec, rnd, fronts);
  if (s.clad) return hall(d, walls, h, spec, rnd);
  if (spec.scheme) return tower(d, walls, h, spec, rnd, fronts, main, near);
  const second = spec.accent && col(spec.accent);
  /** Colour of one bay: vertical strips of the second colour and a belt under the top floors. */
  const tone = (f, i) => {
    if (!second) return base;
    return (floors > 4 ? f > 0 && (i % 4 === 1 || f >= floors - 2) : !f) ? second : base;
  };
  let signed = false;
  walls.forEach((w, wi) => {
    const mid = w.at(w.l / 2, 0, 0.7), covered = near(mid[0], mid[2]), front = fronts[wi].dot > 0.25 && w.l > 2.2;
    if (covered || w.l < 1.5) { w.flat(skin, 0, w.l, 0, h, 0, wallC); }
    else {
      const pier = s.piers && front && w.l > 7 ? 0.55 : 0.15, count = Math.max(1, Math.round((w.l - pier * 2) / s.bay)), bay = (w.l - pier * 2) / count;
      const arched = spec.arched, shops = spec.shops && front, doorBay = wi === main ? count >> 1 : -1;
      w.flat(skin, 0, pier, 0, h, 0, wallC); w.flat(skin, w.l - pier, w.l, 0, h, 0, wallC);
      const top = first + storey * (floors - 1);
      if (h > top) w.flat(skin, pier, w.l - pier, top, h, 0, wallC);
      for (let f = 0; f < floors; f++) {
        const f0 = f ? first + storey * (f - 1) : 0, f1 = f0 + (f ? storey : first);
        for (let i = 0; i < count; i++) {
          const c0 = pier + bay * i, c1 = c0 + bay, c = (c0 + c1) / 2, cell = [c0, c1, f0, f1], sd = Math.floor(rnd() * 1000) / 1000;
          const wallC = tone(f, i);
          if (bay < 1.3) { w.flat(skin, c0, c1, f0, f1, 0, wallC); continue; }
          if (f > 5) { // high above the street: flat windows are enough
            const hw = Math.min(s.w / 2, bay / 2 - 0.3), y0 = f0 + s.sill * 0.9, y1 = Math.min(y0 + s.h, f1 - 0.3), glazed = s.balcony || s === STYLE.modern ? i % 3 === 0 : false, a = glazed ? c0 + 0.12 : c - hw, e = glazed ? c1 - 0.12 : c + hw, q = glazed ? f0 + 1.05 : y0, k = glazed ? 2 : 0;
            w.flat(skin, c0, c1, f0, f1, 0, wallC);
            if (glazed) w.box(skin, a, e, f0 + 0.05, q, 0, 0.5, second && !(i % 2) ? second : wallC), w.box(d.stone, a - 0.05, e + 0.05, f0 - 0.06, f0 + 0.06, 0, 0.56, WHITE);
            const o = glazed ? 0.47 : 0.03, t = glazed ? f1 - 0.12 : y1;
            w.flat(d.glass, a, e, q, t, o, WHITE, [[0, 0, sd, k], [1, 0, sd, k], [1, 1, sd, k], [0, 1, sd, k]]);
            for (const u of glazed ? [a + 0.03, (a * 2 + e) / 3, (a + e * 2) / 3, e - 0.03] : [a + 0.03, a + (e - a) * 0.62, e - 0.03]) w.flat(d.wood, u - 0.035, u + 0.035, q, t, o + 0.02, FRAME[0]);
            w.flat(d.wood, a, e, q, q + 0.06, o + 0.02, FRAME[0]); w.flat(d.wood, a, e, t - 0.06, t, o + 0.02, FRAME[0]);
            continue;
          }
          if (!f && i === doorBay) {
            entrance(d, w, skin, wallC, cell, { frame, trim: s.plain ? null : trim, door: doorC, arched, seed: sd }, s);
            continue;
          }
          if (!f && shops) {
            const hw = bay / 2 - 0.35, y0 = 0.55;
            opening(d, w, skin, wallC, cell, { u0: c - hw, u1: c + hw, y0, y1: Math.min(f1 - 0.85, 3.0), depth: 0.22, kind: 1, seed: sd, frame: frame.r > 0.8 ? DARK : frame, trim: s.plain ? null : trim }, { ...s, hood: 0 });
            continue;
          }
          const hw = Math.min(s.w / 2, bay / 2 - 0.3), sill = f0 + s.sill * (f ? 0.9 : 1.05), hh = Math.min(s.h, f1 - sill - (s.plain ? 0.35 : 0.75));
          const loggia = s.balcony && f && front && Math.abs(Math.sin((i + 1) * 12.9 + seed)) < s.balcony * 1.4;
          opening(d, w, skin, wallC, cell, { u0: c - hw, u1: c + hw, y0: loggia ? f0 + 0.15 : sill, y1: sill + hh, rise: arched && !(s === STYLE.classic && f > 1) ? hw : 0, kind: 0, seed: sd, frame, trim: front && !s.plain ? trim : null, pediment: f === 1 && i % 2 === 0 }, loggia ? { ...s, hood: 0 } : s);
          if (loggia && bay > 2.6) balcony(d, w, c, f0 + 0.12, sd, s.plain && rnd() < 0.6, wallC);
          if (s.seams) { w.flat(d.trim, c1 - 0.015, c1 + 0.015, f0, f1, 0.004, DARK); w.flat(d.trim, c0, c1, f1 - 0.015, f1 + 0.015, 0.004, DARK); }
        }
      }
      if (front && s.grooves && !shops) for (let y = s.plinth + 0.35; y < first - 0.3; y += 0.42) for (let i = 0; i <= count; i++) {
        const g0 = i ? pier + bay * i - bay / 2 + s.w / 2 + 0.18 : 0, g1 = i < count ? pier + bay * i + bay / 2 - s.w / 2 - 0.18 : w.l;
        w.flat(skin, g0, g1, y, y + 0.03, 0.004, DARK);
      }
      if (front && shops && !signed && count > 1) {
        signed = true;
        boards(d, w, spec, rnd, first, count, pier, bay, doorBay);
      }
      if (pier > 0.3) for (const u of [0, w.l - pier]) { // corner pilasters
        w.box(s.bare ? skin : d.trim, u, u + pier, s.plinth, h - 0.55, 0, 0.09, trim);
        w.box(s.bare ? skin : d.trim, u - 0.05, u + pier + 0.05, h - 0.72, h - 0.55, 0, 0.16, trim);
      }
      if (spec.columns && wi === main) { // portico in the middle of the main front
        const a = pier + bay * Math.max(0, (count >> 1) - 2), e = pier + bay * Math.min(count, (count >> 1) + 3), o = 2.2, m = Math.round((e - a) / bay);
        for (let i = 0; i <= m; i++) {
          const c = a + (e - a) * i / m, g = new THREE.CylinderGeometry(0.34, 0.42, h - 1.9, 14, 1, true).toNonIndexed(), P = g.attributes.position.array, N = g.attributes.normal.array, q = w.at(c, 0.4 + (h - 1.9) / 2, o);
          const v = d.trim.p.length / 3;
          for (let t = 0; t < P.length; t += 3) { d.trim.p.push(P[t] + q[0], P[t + 1] + q[1], P[t + 2] + q[2]); d.trim.n.push(N[t], N[t + 1], N[t + 2]); d.trim.c.push(trim.r, trim.g, trim.b); d.trim.t.push(Math.atan2(N[t], N[t + 2]), P[t + 1]); d.trim.a.push(0, 0, 0, 0); d.trim.i.push(v + t / 3); }
          w.box(d.trim, c - 0.5, c + 0.5, 0.18, 0.42, o - 0.5, o + 0.5, trim); w.box(d.trim, c - 0.5, c + 0.5, h - 1.52, h - 1.3, o - 0.5, o + 0.5, trim);
        }
        w.box(d.stone, a - 0.8, e + 0.8, 0, 0.18, 0, o + 0.9, WHITE);
        w.box(d.trim, a - 0.55, e + 0.55, h - 1.3, h - 0.3, 0, o + 0.5, trim); w.box(d.trim, a - 0.75, e + 0.75, h - 0.3, h, 0, o + 0.75, trim);
        const c = (a + e) / 2, hw = (e - a) / 2 + 0.75, g = hw * 0.34, F = o + 0.5;
        face(d.plaster, w.at(c - hw, h, F), w.at(c + hw, h, F), w.at(c, h + g, F), w.at(c, h + g, F), wallC);
        const tin = col(spec.roof || '#6b4038');
        face(d.metal, w.at(c + hw, h, F + 0.3), w.at(c + hw, h, -3), w.at(c, h + g, -3), w.at(c, h + g, F + 0.3), tin);
        face(d.metal, w.at(c, h + g, F + 0.3), w.at(c, h + g, -3), w.at(c - hw, h, -3), w.at(c - hw, h, F + 0.3), tin);
        for (const k of [1, -1]) { const A = w.at(c + hw * k, h, F + 0.25), B = w.at(c, h + g, F + 0.25), dn = ([x, y, z]) => [x, y - 0.25, z]; k > 0 ? face(d.trim, dn(A), A, B, dn(B), trim) : face(d.trim, dn(B), B, A, dn(A), trim); k > 0 ? face(d.trim, dn(B), dn(A), A, B, trim) : face(d.trim, dn(A), dn(B), B, A, trim); }
      }
      if (front && w.l > 5) for (const u of [0.28, w.l - 0.28]) { w.box(d.metal, u - 0.055, u + 0.055, 0.3, h - 0.15, 0.1, 0.21, TIN); w.box(d.metal, u - 0.12, u + 0.12, h - 0.35, h - 0.1, 0.08, 0.3, TIN); } // downpipes
      if (front && s.teeth) for (let u = 0.2; u < w.l - 0.2; u += 0.36) w.box(s.bare ? skin : d.trim, u, u + 0.17, h - 0.52, h - 0.36, 0, 0.17, trim);
    }
    if (s.plinth) w.moulding(d.stone, [[0.07, 0], [0.07, s.plinth - 0.06], [0, s.plinth]], col('#a59d90'));
    const T = s.bare ? skin : d.trim;
    if (s.band && floors > 1 && !covered) w.moulding(T, [[0, first - 0.22], [0.1, first - 0.18], [0.1, first - 0.06], [0.16, first - 0.03], [0.16, first + 0.03], [0, first + 0.06]], trim);
    if (s.cornice) { const o = s.cornice; w.moulding(T, [[0, h - 0.6], [0.07, h - 0.55], [0.07, h - 0.36], [o * 0.35, h - 0.33], [o * 0.45, h - 0.2], [o * 0.9, h - 0.16], [o, h - 0.02], [0, h]], trim); }
  });
  roof(d, walls, h, spec, rnd, wallC, skin);
  if (floors > 8) for (const w of walls) if (w.l > 24 && w.nx + w.nz * 0.3 > 0) for (let n = Math.round(w.l / 24), i = 0; i < n; i++) { // lift rooms, one per entrance
    const c = w.l * (i + 0.5) / n, q = w.at(c + 3, 0, -4), r = w.at(c - 3, 0, -4), e = w.at(c - 3, 0, -9), g = w.at(c + 3, 0, -9), t = second || base;
    for (const [a, b2] of [[r, q], [q, g], [g, e], [e, r]]) new Wall(a[0], a[2], b2[0], b2[2]).flat(skin, 0, Math.hypot(a[0] - b2[0], a[2] - b2[2]), h, h + 3.2, 0, t);
    cap(d.stone, [r, q, g, e].map(p => [p[0], p[2]]), h + 3.2, TIN);
  }
}

/** Warehouse of ribbed metal panels; a shop hall has its own function. */
function hall(d, walls, h, spec, rnd) {
  if (spec.sign) return hypermarket(d, walls, h, spec, rnd);
  const A = col(spec.wall), B = spec.accent ? col(spec.accent) : A, edge = 1.1, rib = A.clone().multiplyScalar(0.86), ribB = B.clone().multiplyScalar(0.86);
  for (const w of walls) {
    w.flat(d.metal, 0, w.l, 0.4, edge, 0, B); w.flat(d.metal, 0, w.l, edge, h, 0, A); w.flat(d.stone, 0, w.l, 0, 0.4, 0.02, col('#8b8a86'));
    for (let u = 0.5; u < w.l; u += 1) { w.box(d.metal, u - 0.06, u + 0.06, 0.4, edge, 0, 0.03, ribB, false); w.box(d.metal, u - 0.06, u + 0.06, edge, h, 0, 0.03, rib, false); }
    w.moulding(d.metal, [[0, h - 0.3], [0.12, h - 0.3], [0.12, h + 0.08], [-0.3, h + 0.08]], TIN);
    if (w.l < 15) continue;
    for (let u = 6; u < w.l - 4; u += 11) { // roller gates and a strip of windows
      w.box(d.metal, u - 2.1, u + 2.1, 0, 4.3, 0, 0.1, DARK); w.flat(d.metal, u - 1.95, u + 1.95, 0.05, 4.15, 0.11, col('#c9cdd0'));
      for (let y = 0.5; y < 4.1; y += 0.45) w.flat(d.metal, u - 1.95, u + 1.95, y, y + 0.05, 0.115, TIN);
      const sd = Math.floor(rnd() * 1000) / 1000; if (h > 6) { w.box(d.metal, u - 1.8, u + 1.8, 5.1, 6.1, 0, 0.05, DARK); w.flat(d.glass, u - 1.7, u + 1.7, 5.2, 6, 0.06, WHITE, [[0, 0, sd, 0], [1, 0, sd, 0], [1, 1, sd, 0], [0, 1, sd, 0]]); }
    }
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, col('#a3a5a5'));
}

/**
 * Hypermarket after the developer's pictures: yellow ribbed panels, blue edge, blue stripes of stepped length, a blue corner
 * tower with glass, grey portals before the doors, sunflower banners. `face` is the direction of the entrance.
 */
function hypermarket(d, walls, h, spec, rnd) {
  const Y = col(spec.wall), B = col(spec.accent), P = col('#b9bdc0'), rib = Y.clone().multiplyScalar(0.9), [fx, fz] = spec.face || [0, 1], n = walls.length;
  const m = walls.reduce((m, w, i) => w.nx * fx + w.nz * fz > walls[m].nx * fx + walls[m].nz * fz ? i : m, 0), main = walls[m];
  const prev = walls[(m + n - 1) % n], next = walls[(m + 1) % n], left = (spec.corner || [0, 0])[0] * prev.nx + (spec.corner || [0, 0])[1] * prev.nz > 0, side = left ? prev : next;
  const T = 13, H = h + 1.7, sd = () => Math.floor(rnd() * 1000) / 1000, pane = (w, a, e, lo, hi, o, k) => { const s = sd(); w.flat(d.glass, a, e, lo, hi, o, WHITE, [[0, 0, s, k], [1, 0, s, k], [1, 1, s, k], [0, 1, s, k]]); };
  for (const w of walls) {
    w.flat(d.metal, 0, w.l, 0.4, h, 0, Y); w.flat(d.stone, 0, w.l, 0, 0.4, 0.02, col('#8b8a86'));
    for (let y = 0.9; y < h - 1; y += 0.5) w.flat(d.metal, 0, w.l, y, y + 0.05, 0.012, rib);
    w.moulding(d.metal, [[0, h - 0.85], [0.1, h - 0.85], [0.1, h + 0.1], [-0.3, h + 0.1]], B);
    const shown = w === main || w === side, far = w === main ? !left : left; // the corner tower is at the start or at the end of the wall
    const from = u => far ? w.l - u : u, span = (a, b, f) => f(Math.min(from(a), from(b)), Math.max(from(a), from(b)));
    if (shown) {
      [[1.0, 1.9, 1], [2.9, 3.8, 0.82], [5.2, 6.1, 0.64]].forEach(([lo, hi, k], i) => span(T, T + (w.l - T) * k - i * 3, (a, e) => w.box(d.metal, a, e, lo, hi, 0, 0.05, B)));
      for (let u = T + 7; u < w.l - 6; u += 9.5) span(u, u + 4.2, (a, e) => { w.box(d.metal, a - 0.1, e + 0.1, 6.7, 7.7, 0, 0.06, DARK); pane(w, a, e, 6.8, 7.6, 0.07, 0); for (let q = 1; q < 4; q++) { const v = a + (e - a) * q / 4; w.flat(d.metal, v - 0.03, v + 0.03, 6.8, 7.6, 0.08, DARK); } });
      for (const u of w.l > 100 ? [T + 12, T + 38, T + 70] : [T + 14, T + 34]) span(u, u + 4, (a, e) => banner(d, w, a, e, 0.5, h + 0.6, B));
      // Tower: blue frame, glass between, a yellow belt with the disc, the name above.
      span(0, T, (a, e) => {
        w.flat(d.metal, a, e, 0.4, H, 0.55, B); w.box(d.metal, a - (far ? 0 : 0.7), e + (far ? 0.7 : 0), H - 0.25, H + 0.1, 0, 0.7, B);
        for (const u of [far ? a : e]) { const A = w.at(u, 0.4, far ? 0 : 0.55), C = w.at(u, 0.4, far ? 0.55 : 0), up = ([x, , z]) => [x, H, z]; face(d.metal, A, C, up(C), up(A), B); }
        const i0 = a + 1.7, i1 = e - 1.7;
        for (let q = 0; q < 6; q++) { const u = i0 + (i1 - i0) * q / 6, v = i0 + (i1 - i0) * (q + 1) / 6; pane(w, u, v, 0.15, 4.4, 0.57, 1); pane(w, u, v, 5.2, 6.9, 0.57, 2); w.box(d.metal, u - 0.06, u + 0.06, 0.15, 6.9, 0.55, 0.66, B); }
        w.box(d.metal, i0, i1, 7.1, 8.8, 0.55, 0.6, Y); disc(d, w, (a + e) / 2, 7.95, 0.72, 0.62, B, Y);
        word(d, w, (a + e) / 2 - 4.4, 9.15, 8.8, spec.sign, 0.74); w.box(d.metal, (a + e) / 2 - 4.5, (a + e) / 2 + 4.5, 9.1, 11.4, 0.5, 0.73, B);
      });
      // Grey portal over the way to the doors.
      for (const u of [1.5, T - 1.5, T + 9]) span(u - 0.45, u + 0.45, (a, e) => { w.box(d.stone, a, e, 0, 5, 4.4, 5.3, P); face(d.stone, w.at(e, 0, 4.4), w.at(a, 0, 4.4), w.at(a, 5, 4.4), w.at(e, 5, 4.4), P); });
      span(0.6, T + 10, (a, e) => { w.box(d.stone, a, e, 4.2, 4.9, 4.5, 5.2, P); face(d.stone, w.at(e, 4.2, 4.5), w.at(a, 4.2, 4.5), w.at(a, 4.9, 4.5), w.at(e, 4.9, 4.5), P); });
      for (const u of [1.5, T - 1.5]) span(u - 0.35, u + 0.35, (a, e) => w.box(d.stone, a, e, 4.2, 4.9, 0.5, 4.5, P));
    } else if (w.l > 60) { // back: gates of the docks every 11 m, small square windows above
      for (let u = 6, i = 0; u < w.l - 4; u += 11, i++) { w.box(d.metal, u - 2.1, u + 2.1, 0, 4.3, 0, 0.1, DARK); w.flat(d.metal, u - 1.95, u + 1.95, 0.05, 4.15, 0.11, B); for (let y = 0.5; y < 4.1; y += 0.45) w.flat(d.metal, u - 1.95, u + 1.95, y, y + 0.05, 0.115, DARK); }
      w.box(d.metal, 3, w.l - 3, 4.9, 5.2, 0, 2.6, Y); // canopy of the dock
      for (let u = 4; u < w.l - 3; u += 4) w.box(d.metal, u - 0.1, u + 1.1, 6.2, 7.3, 0, 0.05, DARK), pane(w, u, u + 1, 6.3, 7.2, 0.06, 0);
    } else for (let i = 0; i < 2; i++) w.box(d.metal, w.l * (0.3 + i * 0.4) - 0.6, w.l * (0.3 + i * 0.4) + 0.6, 0.1, 2.5, 0, 0.08, B);
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, col('#c9ccca'));
  const corner = left ? main.at(0, 0) : main.at(main.l, 0), q = (a, b) => [corner[0] + (left ? main.tx : -main.tx) * a + main.nx * b, corner[2] + (left ? main.tz : -main.tz) * a + main.nz * b], out = [q(-0.55, 0.55), q(T, 0.55), q(T, -T), q(-0.55, -T)];
  const ring = left ? [0, 1, 2, 3] : [1, 0, 3, 2];
  for (const [i, j] of [[1, 2], [2, 3]]) { const [a, b] = left ? [ring[i], ring[j]] : [out.indexOf(out[j]), out.indexOf(out[i])], A = out[a], C = out[b]; new Wall(A[0], A[1], C[0], C[1]).flat(d.metal, 0, Math.hypot(C[0] - A[0], C[1] - A[1]), h, H, 0, B); }
  cap(d.stone, out, H, col('#c9ccca'));
}

/** Flat disc on a wall with two strokes for the opening hours. */
function disc(d, w, c, y, r, o, color, ink) {
  for (let i = 0; i < 16; i += 2) { const p = k => { const a = (i + k) * Math.PI / 8; return w.at(c + Math.cos(a) * r, y + Math.sin(a) * r, o); }; face(d.metal, w.at(c, y, o), p(0), p(1), p(2), color); }
  for (const u of [-0.34, 0.1]) { w.flat(d.metal, c + u, c + u + 0.24, y - 0.32, y - 0.24, o + 0.01, ink); w.flat(d.metal, c + u + 0.08, c + u + 0.16, y - 0.3, y + 0.34, o + 0.01, ink); }
}

/** Tall sunflower banner in a blue frame: petals are flat blades fanned out from the lower corner. */
function banner(d, w, a, e, y0, y1, frame) {
  const W = e - a, sky = col('#3f9fc4'), gold = col('#f4c21c'), heart = col('#7a4a1c'), o = 0.14;
  w.box(d.metal, a - 0.5, e + 0.5, y0, y1, 0, o, frame); w.flat(d.plaster, a, e, y0 + 0.1, y1 - 0.6, o + 0.01, sky);
  const clip = (u, y) => w.at(Math.min(Math.max(u, a), e), Math.min(Math.max(y, y0 + 0.1), y1 - 0.6), o);
  for (let i = 0; i < 8; i++) { // blades with their roots at the lower right corner
    const g = (0.52 + i * 0.065) * Math.PI, r = (y1 - y0) * (0.86 - Math.abs(i - 1.5) * 0.09), cx = e - W * 0.1, cy = y0 + 1, p = (t, s) => { const q = clip(cx + Math.cos(g) * r * t - Math.sin(g) * s, cy + Math.sin(g) * r * t + Math.cos(g) * s), k = 0.02 + i * 0.006; return [q[0] + w.nx * k, q[1], q[2] + w.nz * k]; };
    face(d.plaster, p(0, 0), p(0.45, -0.55), p(1, 0), p(0.45, 0.55), i % 2 ? gold : gold.clone().multiplyScalar(0.84));
  }
  for (let i = 0; i < 4; i++) { const g = k => Math.PI * (0.5 + (i + k) / 8), p = k => { const q = clip(e + Math.cos(g(k)) * W * 0.6, y0 + 0.1 + Math.sin(g(k)) * W * 0.75); return [q[0] + w.nx * 0.08, q[1], q[2] + w.nz * 0.08]; }, c = w.at(e, y0 + 0.1, o + 0.08); face(d.plaster, c, p(0), p(0.5), p(1), heart); }
}

/**
 * Food hall pavilion after a photo of the open hall and two of November 2021: dark mirror glass from ground to roof, thin black
 * posts, an open frame of square tubes above the edge, a louvred band on the outer part of the short sides. Signs: foodhall.js.
 */
function pavilion(d, walls, spec, rnd, fronts) {
  const h = spec.height || 9, black = col('#17191c'), top = h - 0.45, levels = [2.75, 4.3, 6.35], light = col('#dfe3e5');
  walls.forEach((w, wi) => {
    const n = Math.max(1, Math.round(w.l / 1.5)), bay = w.l / n;
    w.flat(d.stone, 0, w.l, 0, 0.15, 0, col('#5f6163'));
    for (let i = 0; i < n; i += 3) { // rooms are wider than panes
      const a = bay * i, e = Math.min(w.l, a + bay * 3), sd = Math.floor(rnd() * 1000) / 1000;
      for (const [y0, y1] of [[0.15, 4.3], [4.3, top]]) w.flat(d.curtain, a, e, y0, y1, 0, WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]);
    }
    for (let i = 0; i <= n; i++) { const t = i % 4 ? 0.022 : 0.045; w.box(d.metal, Math.max(0, bay * i - t), Math.min(w.l, bay * i + t), 0.15, top, 0, i % 4 ? 0.035 : 0.08, black); }
    for (const y of levels) w.box(d.metal, 0, w.l, y - 0.025, y + 0.025, 0, 0.05, black, false);
    w.moulding(d.metal, [[0, top], [0.12, top], [0.12, h], [-0.5, h]], black);
    const both = (u0, u1, y0, y1, o) => { w.box(d.metal, u0, u1, y0, y1, o, o + 0.08, black); face(d.metal, w.at(u1, y0, o), w.at(u0, y0, o), w.at(u0, y1, o), w.at(u1, y1, o), black); };
    for (const y of [h + 0.55, h + 1.3]) both(0, w.l, y - 0.04, y + 0.04, 0);
    for (let i = 0; i <= n; i += 2) { const u = Math.min(Math.max(bay * i, 0.05), w.l - 0.05); both(u - 0.04, u + 0.04, h - 0.1, h + 1.3, 0); if (i % 4 === 0) both(u - 0.04, u + 0.04, h, h + 1.3, -1.2); }
    both(0, w.l, h + 1.26, h + 1.34, -1.2);
    if (w.l < 8) return;
    if (w.l < 22.6 && wi % 2) for (let k = 0; k < 9; k++) both(w.l * 0.5, w.l, h + 0.02 + k * 0.145, h + 0.12 + k * 0.145, 0.06); // louvres
    for (const q of [1, 3, 5]) { // white portals with dark doors, three to a side
      const c = Math.min(Math.max(bay * (Math.round(n * q / 6) + 0.5), 2), w.l - 2);
      w.box(d.metal, c - 1.05, c + 1.05, 0.15, 2.62, 0.02, 0.1, black);
      for (const [u0, u1] of [[c - 0.98, c - 0.05], [c + 0.05, c + 0.98]]) w.flat(d.curtain, u0, u1, 0.25, 2.5, 0.11, WHITE, [[0.3, 0.1, 0.37, 1], [0.7, 0.1, 0.37, 1], [0.7, 0.9, 0.37, 1], [0.3, 0.9, 0.37, 1]]);
      for (const u of [c - 1.1, c + 1.1]) w.box(d.metal, u - 0.06, u + 0.06, 0.15, 2.7, 0.02, 0.3, light);
      w.box(d.metal, c - 1.16, c + 1.16, 2.66, 2.8, 0.02, 0.3, light); for (const u of [c - 0.12, c + 0.1]) w.box(d.metal, u - 0.015, u + 0.015, 0.9, 1.6, 0.12, 0.17, light);
    }
  });
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, col('#d8d7d2'));
}
