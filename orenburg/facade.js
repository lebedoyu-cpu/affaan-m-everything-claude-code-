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

/**
 * Adds one building. `b.p` is its outline [x, z…]; `near(x, z)` tells whether a point is inside another building,
 * `street(x, z)` returns the closest street point.
 */
export function buildFacade(d, b, spec, seed, near, street) {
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
  const second = spec.accent && col(spec.accent), third = spec.detail && col(spec.detail), low = Math.round(floors * 0.33), scheme = spec.scheme;
  /** Colour of one bay: schemes follow pictures of the real estates. */
  const tone = (f, i, count, wi) => {
    if (!second) return base;
    if (scheme === 'low') return f < low || f >= floors - 1 && i % 8 < 3 || f < low + 2 && i % 8 > 5 ? second : base;
    if (scheme === 'zones') { const z = Math.floor(i / 5) + wi; return z % 3 === 1 && f < floors - (z % 2 ? 0 : 3) || f < 2 && z % 3 === 2 || i % 5 === 4 && f > 1 ? second : base; }
    if (scheme === 'strips') return f < 2 || i % 6 === 2 || i % 6 === 3 ? second : base;
    return (floors > 4 ? f > 0 && (i % 4 === 1 || f >= floors - 2) : !f) ? second : base;
  };
  let signed = false;
  walls.forEach((w, wi) => {
    const mid = w.at(w.l / 2, 0, 0.7), covered = near(mid[0], mid[2]), front = fronts[wi].dot > 0.25 && w.l > 2.2;
    if (covered || w.l < 1.5) { w.flat(skin, 0, w.l, 0, h, 0, wallC); }
    else if (scheme === 'low' && floors > 8 && w.l < 19 && w.l > 9) { // blind end wall with a tall painted frame
      const y = first + storey * (low - 1);
      w.flat(skin, 0, w.l, 0, y, 0, second); w.flat(skin, 0, w.l, y, h, 0, base);
      for (const [q, t] of [[0.24, 0.7], [0.38, 0.4]]) { const a = w.l * q, e = w.l - a, lo = h * (q * 0.9 - 0.1), hi = h * (1.07 - q * 0.45); w.box(d.plaster, a, a + t, lo, hi, 0, 0.05, second); w.box(d.plaster, e - t, e, lo, hi, 0, 0.05, second); w.box(d.plaster, a, e, lo, lo + t, 0, 0.05, second); w.box(d.plaster, a, e, hi - t, hi, 0, 0.05, second); }
    } else {
      const pier = s.piers && front && w.l > 7 ? 0.55 : 0.15, count = Math.max(1, Math.round((w.l - pier * 2) / s.bay)), bay = (w.l - pier * 2) / count;
      const arched = spec.arched, shops = spec.shops && front, doorBay = wi === main ? count >> 1 : -1;
      w.flat(skin, 0, pier, 0, h, 0, wallC); w.flat(skin, w.l - pier, w.l, 0, h, 0, wallC);
      const top = first + storey * (floors - 1);
      if (h > top) w.flat(skin, pier, w.l - pier, top, h, 0, wallC);
      for (let f = 0; f < floors; f++) {
        const f0 = f ? first + storey * (f - 1) : 0, f1 = f0 + (f ? storey : first);
        for (let i = 0; i < count; i++) {
          const c0 = pier + bay * i, c1 = c0 + bay, c = (c0 + c1) / 2, cell = [c0, c1, f0, f1], sd = Math.floor(rnd() * 1000) / 1000;
          // Two-colour towers: vertical strips of the second colour and a belt under the top floors.
          const wallC = tone(f, i, count, wi);
          if (bay < 1.3) { w.flat(skin, c0, c1, f0, f1, 0, wallC); continue; }
          if (f > 5) { // high above the street: flat windows are enough
            const hw = Math.min(s.w / 2, bay / 2 - 0.3), y0 = f0 + s.sill * 0.9, y1 = Math.min(y0 + s.h, f1 - 0.3), glazed = s.balcony || s === STYLE.modern ? i % 3 === 0 : false, a = glazed ? c0 + 0.12 : c - hw, e = glazed ? c1 - 0.12 : c + hw, q = glazed ? f0 + 1.05 : y0, k = glazed ? 2 : 0;
            w.flat(skin, c0, c1, f0, f1, 0, wallC);
            if (third && !glazed && i % 3 === 1) w.flat(d.plaster, e + 0.06, Math.min(e + 0.5, c1), q - 0.1, y1 + 0.1, 0.02, third);
            if (glazed) w.box(skin, a, e, f0 + 0.05, q, 0, 0.5, second && !(i % 2) ? second : wallC), w.box(d.stone, a - 0.05, e + 0.05, f0 - 0.06, f0 + 0.06, 0, 0.56, WHITE);
            const o = glazed ? 0.47 : 0.03, t = glazed ? f1 - 0.12 : y1;
            w.flat(d.glass, a, e, q, t, o, WHITE, [[0, 0, sd, k], [1, 0, sd, k], [1, 1, sd, k], [0, 1, sd, k]]);
            for (const u of glazed ? [a + 0.03, (a * 2 + e) / 3, (a + e * 2) / 3, e - 0.03] : [a + 0.03, a + (e - a) * 0.62, e - 0.03]) w.flat(d.wood, u - 0.035, u + 0.035, q, t, o + 0.02, FRAME[0]);
            w.flat(d.wood, a, e, q, q + 0.06, o + 0.02, FRAME[0]); w.flat(d.wood, a, e, t - 0.06, t, o + 0.02, FRAME[0]);
            continue;
          }
          if (!f && i === doorBay) {
            const hw = Math.min(0.85, bay / 2 - 0.25), y0 = 0.18;
            opening(d, w, skin, wallC, cell, { u0: c - hw, u1: c + hw, y0, y1: Math.min(f1 - 0.5, 3.1), rise: arched ? hw : 0, depth: 0.32, kind: 0, seed: sd, frame, trim: s.plain ? null : trim, door: doorC }, s);
            w.box(d.stone, c - hw - 0.35, c + hw + 0.35, 0, 0.18, 0, 1.0, WHITE);
            const y = Math.min(f1 - 0.25, 3.45);
            w.box(d.metal, c - hw - 0.5, c + hw + 0.5, y, y + 0.06, 0, 1.25, DARK);
            for (const q of [c - hw - 0.4, c + hw + 0.4]) face(d.metal, w.at(q, y - 0.6, 0.02), w.at(q, y, 1.15), w.at(q, y, 1.08), w.at(q, y - 0.68, 0.02), DARK), face(d.metal, w.at(q, y - 0.68, 0.02), w.at(q, y, 1.08), w.at(q, y, 1.15), w.at(q, y - 0.6, 0.02), DARK);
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
        const list = (Array.isArray(spec.sign) ? spec.sign : [spec.sign]).filter(Boolean);
        for (let i = 0, j = 0; i < count && j < 3; i += Math.max(2, Math.ceil(count / 3))) {
          if (i === doorBay) i++;
          const word = list[j] || SIGNS[Math.floor(rnd() * SIGNS.length)], id = Math.max(0, SIGNS.indexOf(word)), c = pier + bay * (i + 0.5), sw = Math.min(bay - 0.3, 2.5), sh = sw / 4, y = Math.min(first - 0.8, 3.15);
          if (i >= count) break;
          const v0 = 1 - (Math.floor(id / 2) + 1) / ROWS, q0 = (id % 2) / 2, N = [w.nx, 0, w.nz];
          w.box(d.metal, c - sw / 2, c + sw / 2, y, y + sh, 0.02, 0.12, DARK);
          d.sign.quad([w.at(c - sw / 2, y, 0.125), w.at(c + sw / 2, y, 0.125), w.at(c + sw / 2, y + sh, 0.125), w.at(c - sw / 2, y + sh, 0.125)], N, WHITE, [[q0, v0], [q0 + 0.5, v0], [q0 + 0.5, v0 + 1 / ROWS], [q0, v0 + 1 / ROWS]]);
          j++;
        }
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

/** Shop hall or warehouse of ribbed metal panels: `face` is the direction of the entrance. */
function hall(d, walls, h, spec, rnd) {
  const A = col(spec.wall), B = spec.accent ? col(spec.accent) : A, shop = !!spec.sign, rib = A.clone().multiplyScalar(0.86), ribB = B.clone().multiplyScalar(0.86), [fx, fz] = spec.face || [0, 1];
  const main = walls.reduce((m, w) => w.nx * fx + w.nz * fz > m.nx * fx + m.nz * fz ? w : m), edge = shop ? 3.4 : 1.1;
  for (const w of walls) {
    w.flat(d.metal, 0, w.l, 0.4, edge, 0, B); w.flat(d.metal, 0, w.l, edge, h, 0, A); w.flat(d.stone, 0, w.l, 0, 0.4, 0.02, col('#8b8a86'));
    for (let u = 0.5; u < w.l; u += 1) { w.box(d.metal, u - 0.06, u + 0.06, 0.4, edge, 0, 0.03, ribB, false); w.box(d.metal, u - 0.06, u + 0.06, edge, h, 0, 0.03, rib, false); }
    w.moulding(d.metal, [[0, h - 0.3], [0.12, h - 0.3], [0.12, h + 0.08], [-0.3, h + 0.08]], shop ? B : TIN);
    if (shop || w.l < 15) continue;
    for (let u = 6; u < w.l - 4; u += 11) { // roller gates and a strip of windows
      w.box(d.metal, u - 2.1, u + 2.1, 0, 4.3, 0, 0.1, DARK); w.flat(d.metal, u - 1.95, u + 1.95, 0.05, 4.15, 0.11, col('#c9cdd0'));
      for (let y = 0.5; y < 4.1; y += 0.45) w.flat(d.metal, u - 1.95, u + 1.95, y, y + 0.05, 0.115, TIN);
      const sd = Math.floor(rnd() * 1000) / 1000; if (h > 6) { w.box(d.metal, u - 1.8, u + 1.8, 5.1, 6.1, 0, 0.05, DARK); w.flat(d.glass, u - 1.7, u + 1.7, 5.2, 6, 0.06, WHITE, [[0, 0, sd, 0], [1, 0, sd, 0], [1, 1, sd, 0], [0, 1, sd, 0]]); }
    }
  }
  cap(d.stone, walls.map(w => [w.ax, w.az]), h, col('#a3a5a5'));
  const word = (w, c, y, sw, name, o) => { const id = SIGNS.indexOf(name), v0 = 1 - (Math.floor(id / 2) + 1) / ROWS, q0 = (id % 2) / 2, sh = sw / 4; d.sign.quad([w.at(c - sw / 2, y, o), w.at(c + sw / 2, y, o), w.at(c + sw / 2, y + sh, o), w.at(c - sw / 2, y + sh, o)], [w.nx, 0, w.nz], WHITE, [[q0, v0], [q0 + 0.5, v0], [q0 + 0.5, v0 + 1 / ROWS], [q0, v0 + 1 / ROWS]]); };
  if (!shop) return;
  // Entrance block standing out of the front, glass below, the name above.
  const c = main.l / 2, a = c - 13, e = c + 13, o = 3.5, H = h + 1.6;
  main.box(d.metal, a, e, 4.2, H, 0, o, B); main.box(d.metal, a - 0.1, e + 0.1, H, H + 0.12, 0, o + 0.1, TIN);
  for (let i = 0; i < 13; i++) { const u = a + 2 * i, sd = Math.floor(rnd() * 1000) / 1000; main.flat(d.glass, u, u + 2, 0.1, 4.2, o - 0.3, WHITE, [[0, 0, sd, 1], [1, 0, sd, 1], [1, 1, sd, 1], [0, 1, sd, 1]]); main.box(d.metal, u - 0.05, u + 0.05, 0, 4.2, o - 0.3, o - 0.2, DARK); }
  for (const u of [a, e - 0.5]) main.box(d.metal, u, u + 0.5, 0, 4.2, 0, o, B);
  word(main, c, 5, 20, spec.sign, o + 0.06);
  for (const w of walls) if (w !== main && w.l > 30) word(w, w.l / 2, h - 4.4, 14, spec.sign, 0.08);
}

/** Food hall pavilion after photos of the real one: dark mirror glass from ground to roof, thin black joints, a railing on the roof. */
function pavilion(d, walls, spec, rnd, fronts) {
  const h = spec.height || 9, black = col('#1d2124'), rows = 5, top = h - 0.45;
  const words = ['КАФЕ', 'РЕСТОРАН', 'ЦВЕТЫ', 'КОФЕЙНЯ', 'ПЕКАРНЯ', 'ПИЦЦА', 'МЯСО', 'ПРОДУКТЫ'];
  walls.forEach((w, wi) => {
    const n = Math.max(1, Math.round(w.l / 1.45)), bay = w.l / n, door = n >> 1, blind = wi % 4 === 1;
    w.flat(d.stone, 0, w.l, 0, 0.15, 0, col('#77787a'));
    for (let i = 0; i < n; i += 3) { // rooms are wider than panes
      const a = bay * i, e = Math.min(w.l, a + bay * 3), sd = Math.floor(rnd() * 1000) / 1000;
      for (const [y0, y1] of [[0.15, h * 0.48], [h * 0.48, top]]) w.flat(d.curtain, a, e, y0, y1, 0, WHITE, [[0, 0, sd, 3], [1, 0, sd, 3], [1, 1, sd, 3], [0, 1, sd, 3]]);
    }
    for (let i = 0; i <= n; i++) w.box(d.metal, Math.max(0, bay * i - 0.022), Math.min(w.l, bay * i + 0.022), 0.15, top, 0, 0.035, black);
    for (let k = 1; k < rows; k++) { const y = 0.15 + (top - 0.15) * k / rows; w.box(d.metal, 0, w.l, y - 0.018, y + 0.018, 0, 0.03, black, false); }
    w.box(d.metal, 0, w.l, h * 0.48 - 0.12, h * 0.48 + 0.12, 0, 0.02, black, false);
    w.moulding(d.metal, [[0, blind ? h - 1.5 : top], [0.14, blind ? h - 1.5 : top], [0.14, h], [-0.2, h]], black);
    // Railing round the roof.
    for (const y of [h + 0.45, h + 0.9]) w.box(d.metal, 0.2, w.l - 0.2, y - 0.025, y + 0.025, -0.25, -0.2, black);
    for (let u = 0.2; u <= w.l - 0.1; u += (w.l - 0.4) / Math.max(1, Math.round(w.l / 2.5))) w.box(d.metal, u - 0.025, u + 0.025, h, h + 0.9, -0.25, -0.2, black);
    if (w.l < 8) return;
    const c = bay * (door + 0.5); // doors with a light frame
    for (const u of [c - 1.1, c, c + 1.1]) w.box(d.metal, u - 0.05, u + 0.05, 0.15, 2.55, 0.02, 0.09, TIN);
    w.box(d.metal, c - 1.15, c + 1.15, 2.5, 2.62, 0.02, 0.09, TIN);
    for (const [k, at] of [[0, 0.2], [1, 0.5], [2, 0.8]]) {
      const id = Math.max(0, SIGNS.indexOf(!k && spec.sign || words[Math.floor(rnd() * words.length)])), sw = 2.8, sh = sw / 4, u = w.l * at, y = h * 0.48 - sh / 2, v0 = 1 - (Math.floor(id / 2) + 1) / ROWS, q0 = (id % 2) / 2;
      w.box(d.metal, u - sw / 2, u + sw / 2, y, y + sh, 0.04, 0.16, DARK);
      d.sign.quad([w.at(u - sw / 2, y, 0.17), w.at(u + sw / 2, y, 0.17), w.at(u + sw / 2, y + sh, 0.17), w.at(u - sw / 2, y + sh, 0.17)], [w.nx, 0, w.nz], WHITE, [[q0, v0], [q0 + 0.5, v0], [q0 + 0.5, v0 + 1 / ROWS], [q0, v0 + 1 / ROWS]]);
      w.flat(d.wood, u - 0.5, u + 0.5, 0.5, 2.4, 0.05, k % 2 ? col('#e3b21f') : col('#b3261e')); // posters on the glass
    }
  });
  cap(d.metal, walls.map(w => [w.ax, w.az]), h, col('#6b6f72'));
}
