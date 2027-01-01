// Landmarks of the old centre after photos: chime tower, guardhouse museum, Chkalov monument, footbridge with its stairs.
// Every landmark has its own frame: walls are described as in facade.js (u along, y up, o outwards), sizes in metres.
import * as THREE from 'three';
import { Detail } from './facade.js';
import { merge } from './models.js';

const col = c => new THREE.Color(c), PI = Math.PI;
const WHITE = col('#f0ede6'), DARK = col('#1d1b1a'), BRICK = col('#b5643f'), OLD = col('#9c6650'), SAND = col('#b8a888'), GREY = col('#8d8a84'), MAROON = col('#6f1f22');
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3().setScalar(s));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
const lathe = (pts, n = 12) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);

// ------------------------------------------------------------------ walls

/** Face with corners counter-clockwise from its visible side; uv in metres. */
function face(skin, a, b, c, d, color) {
  const A = new THREE.Vector3(...a), ex = new THREE.Vector3(...b).sub(A), e2 = new THREE.Vector3(...c).sub(A), e3 = new THREE.Vector3(...d).sub(A);
  const n = ex.clone().cross(e2); if (n.lengthSq() < 1e-10) n.copy(e2).cross(e3); if (n.lengthSq() < 1e-10) return;
  n.normalize(); if (ex.lengthSq() < 1e-8) ex.copy(e2); ex.normalize();
  const ey = n.clone().cross(ex), base = new THREE.Vector2(A.dot(ex), A.y);
  skin.quad([a, b, c, d], n.toArray(), color, [new THREE.Vector3(), new THREE.Vector3(...b).sub(A), e2, e3].map(v => [base.x + v.dot(ex), base.y + v.dot(ey)]));
}

class Wall {
  /** From (ax, az) to (bx, bz), left to right seen from outside. */
  constructor(ax, az, bx, bz) {
    this.ax = ax; this.az = az; this.l = Math.hypot(bx - ax, bz - az);
    this.tx = (bx - ax) / this.l; this.tz = (bz - az) / this.l; this.nx = -this.tz; this.nz = this.tx;
  }
  at(u, y, o = 0) { return [this.ax + this.tx * u + this.nx * o, y, this.az + this.tz * u + this.nz * o]; }
  /** Flat outline with holes, counter-clockwise; `info` gives the four free values of glass. */
  poly(skin, pts, o, color, holes = [], info) {
    const all = [...pts, ...holes.flat()], v = skin.p.length / 3, v2 = l => l.map(p => new THREE.Vector2(...p));
    for (const [u, y] of all) { skin.p.push(...this.at(u, y, o)); skin.n.push(this.nx, 0, this.nz); skin.c.push(color.r, color.g, color.b); skin.t.push(u, y); skin.a.push(...info ? info(u, y) : [0, 0, 0, 0]); }
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v2(pts), holes.map(v2))) {
      const cw = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[k][0] - all[i][0]) * (all[j][1] - all[i][1]) < 0;
      skin.i.push(v + i, v + (cw ? k : j), v + (cw ? j : k));
    }
  }
  /** Edges of an outline between two depths; `inwards` for the sides of an opening. */
  edges(skin, pts, o0, o1, color, inwards = false) {
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; inwards ? face(skin, this.at(...b, o0), this.at(...a, o0), this.at(...a, o1), this.at(...b, o1), color) : face(skin, this.at(...a, o0), this.at(...b, o0), this.at(...b, o1), this.at(...a, o1), color); });
  }
  plate(skin, pts, o0, o1, color, holes = []) { this.poly(skin, pts, o1, color, holes); this.edges(skin, pts, o0, o1, color); for (const h of holes) this.edges(skin, h, o0, o1, color, true); }
  box(skin, u0, u1, y0, y1, o0, o1, color) { this.plate(skin, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], o0, o1, color); }
}

const rect = (u0, u1, y0, y1) => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
const disc = (u, y, r, n = 20) => Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * 2 * PI) * r, y + Math.sin(i / n * 2 * PI) * r]);
/** Pointed arch over the bottom corners. */
function ogive(c, w, y0, ys, ya, n = 7) {
  const h = w / 2, rise = ya - ys, R = (h * h + rise * rise) / (2 * h), end = Math.asin(Math.min(rise / R, 1)), arc = Array.from({ length: n + 1 }, (_, i) => [h - R + Math.cos(end * i / n) * R, ys + Math.sin(end * i / n) * R]);
  return [[c - h, y0], [c + h, y0], ...arc.map(([u, y]) => [c + Math.max(u, 0), y]), ...arc.slice(0, -1).reverse().map(([u, y]) => [c - u, y])];
}
const wallsOf = pts => pts.map((p, i) => new Wall(...p, ...pts[(i + 1) % pts.length]));
/** Outline moved outwards; walls run left to right seen from outside. */
function grow(pts, by) {
  const w = wallsOf(pts);
  return pts.map((p, i) => { const a = w[(i + w.length - 1) % w.length], b = w[i], k = by / (1 + a.nx * b.nx + a.nz * b.nz); return [p[0] + (a.nx + b.nx) * k, p[1] + (a.nz + b.nz) * k]; });
}
/** Moulding round an outline; the profile runs upwards as [o, y]. */
function ring(skin, pts, profile, color) {
  for (let i = 1; i < profile.length; i++) {
    const [o0, y0] = profile[i - 1], [o1, y1] = profile[i], a = grow(pts, o0), b = grow(pts, o1);
    pts.forEach((_, k) => { const j = (k + 1) % pts.length; face(skin, [a[k][0], y0, a[k][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[k][0], y1, b[k][1]], color); });
  }
}
function lid(skin, pts, y, color) { const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; face(skin, [p[0], y, p[1]], [q[0], y, q[1]], [c[0], y, c[1]], [c[0], y, c[1]], color); }); }
/** Hipped tin roof over the rectangle x0…x1, z0…z1. */
function hip(skin, x0, x1, z0, z1, y, rise, color) {
  const w = x1 - x0, l = z1 - z0, i = Math.min(w, l) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = w > l ? [x0 + i, y + rise, cz] : [cx, y + rise, z0 + i], b = w > l ? [x1 - i, y + rise, cz] : [cx, y + rise, z1 - i];
  const A = [x0, y, z1], B = [x1, y, z1], C = [x1, y, z0], D = [x0, y, z0];
  if (w > l) { face(skin, A, B, b, a, color); face(skin, C, D, a, b, color); face(skin, B, C, b, b, color); face(skin, D, A, a, a, color); }
  else { face(skin, B, C, a, b, color); face(skin, D, A, b, a, color); face(skin, A, B, b, b, color); face(skin, C, D, a, a, color); }
}
const square = s => [[-s, s], [s, s], [s, -s], [-s, -s]];
/** Battlements: blocks with narrow slots between them. */
function merlons(skin, pts, y0, y1, thick, step, gap, color) {
  for (const w of wallsOf(pts)) {
    const n = Math.max(1, Math.round(w.l / step)), s = w.l / n;
    for (let i = 0; i < n; i++) {
      const a = s * i + (i ? gap / 2 : 0), b = s * (i + 1) - (i < n - 1 ? gap / 2 : 0);
      w.box(skin, a, b, y0, y1, -thick, 0, color);
      const back = new Wall(...[w.at(b, 0, -thick), w.at(a, 0, -thick)].flatMap(q => [q[0], q[2]])); back.poly(skin, rect(0, b - a, y0, y1), 0, color);
    }
    w.box(skin, 0, w.l, y0, y0 + (y1 - y0) * 0.32, -thick, -0.02, color);
  }
}

// ------------------------------------------------------------------ painted parts

/** One sheet: dial of the guardhouse, dial of the chimes, inscription of the monument. */
function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'), R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const circle = (r, fill, line, w = 4) => { g.beginPath(); g.arc(0, 0, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
  g.save(); g.translate(256, 256); circle(250, '#cfcabd'); circle(238, '#b9b7b0', '#8b877c', 5); circle(150, '#c6c3bb', '#8b877c', 3);
  R.forEach((t, i) => { g.save(); g.rotate(i * PI / 6); g.translate(0, -194); g.fillStyle = '#22211f'; g.font = 'bold 62px Georgia, "Times New Roman", serif'; g.scale(0.78, 1); g.fillText(t, 0, 0); g.restore(); });
  g.restore();
  g.save(); g.translate(768, 256); // dark plate with copper rings, gilded numerals around it
  g.fillStyle = '#6a4434'; g.fillRect(-165, -165, 330, 330); g.strokeStyle = '#a06a48'; g.lineWidth = 7; g.strokeRect(-158, -158, 316, 316);
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.save(); g.translate(x * 128, y * 128); circle(19, null, '#c98a58', 6); g.restore(); }
  circle(140, '#7d5240', '#d08a52', 14); circle(104, '#6b4435', '#b87848', 7); circle(66, '#8a5a44', '#d08a52', 6);
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * PI / 6); g.translate(0, -(i % 3 ? 222 : 216)); if (i % 3) circle(13, '#e9a90f', '#b27a06', 3); else { circle(35, '#f0bd28', '#7a4a10', 4); g.rotate(-i * PI / 6); g.fillStyle = '#3a1c0c'; g.font = 'bold 36px Georgia, serif'; g.fillText(R[i], 0, 2); } g.restore(); }
  g.restore();
  g.fillStyle = '#a5694a'; g.font = 'bold 128px Georgia, "Times New Roman", serif'; g.fillText('В.П. ЧКАЛОВ', 512, 680, 980); g.font = 'bold 92px Georgia, serif'; g.fillText('1904 – 1938', 512, 850);
  // Colour is spread into the empty parts, otherwise small letters get black edges.
  const img = g.getImageData(0, 0, 1024, 1024), q = img.data;
  for (let i = 0; i < q.length; i += 4) if (i >= q.length / 2) { q[i] = 165; q[i + 1] = 105; q[i + 2] = 74; } else if (q[i + 3] < 128) { q[i] = 122; q[i + 1] = 74; q[i + 2] = 20; }
  const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.3, alphaTest: 0.35, roughness: 0.6, metalness: 0.15 });
}
const PICTURE = { guard: [0, 0.5, 0.5, 1], chimes: [0.5, 0.5, 1, 1], name: [0, 0, 1, 0.5] };
function picture(name, w, h, matrix) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [x0, y0, x1, y1] = PICTURE[name];
  for (let i = 0; i < 4; i++) uv.setXY(i, x0 + (x1 - x0) * uv.getX(i), y0 + (y1 - y0) * uv.getY(i));
  return g.applyMatrix4(matrix);
}
function joined(list) {
  const g = new THREE.BufferGeometry(), idx = [];
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new THREE.Float32BufferAttribute(list.flatMap(q => [...q.attributes[k].array]), k === 'uv' ? 2 : 3));
  list.forEach((q, i) => idx.push(...[...q.index.array].map(v => v + i * 4))); g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ bronze

/**
 * Smooth body grown from limbs. A limb is [a, b, radius at a, radius at b, flatness in z, softness of the joint].
 * The surface is found on a grid (surface nets), so joints melt into each other like cast bronze.
 */
function sculpt(limbs, cell, tone, folds) {
  const L = limbs.map(([a, b, r0, r1 = r0, f = 1, k = 0.1]) => { const d = b.map((v, i) => v - a[i]); d[2] /= f; return { a, d, r0, dr: r1 - r0, f, k, q: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1 }; });
  let near = L; // limbs that matter at the place being worked on
  const field = (x, y, z) => {
    let s = 9;
    for (const { a, d, r0, dr, f, k, q } of near) {
      const X = x - a[0], Y = y - a[1], Z = (z - a[2]) / f, t = Math.min(Math.max((X * d[0] + Y * d[1] + Z * d[2]) / q, 0), 1);
      const e = (Math.sqrt((X - d[0] * t) ** 2 + (Y - d[1] * t) ** 2 + (Z - d[2] * t) ** 2) - r0 - dr * t) * Math.min(f, 1), h = Math.max(k - Math.abs(s - e), 0) / k;
      s = Math.min(s, e) - h * h * k * 0.25;
    }
    return Math.max(s + folds(x, y, z), 0.01 - y); // flat underside
  };
  const lo = [0, 1, 2].map(i => Math.min(...limbs.map(([a, b, r0, r1 = r0, f = 1]) => Math.min(a[i], b[i]) - Math.max(r0, r1) * (i === 2 ? Math.max(f, 1) : 1))) - cell * 2);
  const hi = [0, 1, 2].map(i => Math.max(...limbs.map(([a, b, r0, r1 = r0, f = 1]) => Math.max(a[i], b[i]) + Math.max(r0, r1) * (i === 2 ? Math.max(f, 1) : 1))) + cell * 2);
  const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell)), id = (i, j, k) => i + nx * (j + ny * k), v = new Float32Array(nx * ny * nz), spot = new Int32Array(nx * ny * nz).fill(-1);
  // Blocks of 5³ points: those far from the surface only get a sign, the rest look at nearby limbs.
  const Q = 5, R = Q * cell * 0.87, bx = Math.ceil(nx / Q), by = Math.ceil(ny / Q), sets = [], single = L.map(l => [l]);
  for (let K = 0; K < nz; K += Q) for (let J = 0; J < ny; J += Q) for (let I = 0; I < nx; I += Q) {
    const C = [I, J, K].map((g, q) => lo[q] + (g + (Q - 1) / 2) * cell), own = single.map(l => { near = l; return field(...C); }), best = Math.min(...own), deep = Math.abs(best) > R * 1.5 + 0.2;
    near = deep ? null : L.filter((_, n) => own[n] < best + R * 2.6 + 0.3); sets.push(near);
    for (let k = K; k < Math.min(K + Q, nz); k++) for (let j = J; j < Math.min(J + Q, ny); j++) for (let i = I; i < Math.min(I + Q, nx); i++) v[id(i, j, k)] = deep ? best : field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const p = [], n = [], c = [], idx = [], corner = [0, 1, 2, 3, 4, 5, 6, 7].map(b => [b & 1, b >> 1 & 1, b >> 2]), base = col(tone), e = 0.02;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k), inside = v[o] < 0; if (inside === v[o + 1] < 0 && inside === v[o + nx] < 0 && inside === v[o + nx + 1] < 0 && inside === v[o + nx * ny] < 0 && inside === v[o + nx * ny + 1] < 0 && inside === v[o + nx * ny + nx] < 0 && inside === v[o + nx * ny + nx + 1] < 0) continue;
    near = sets[Math.floor(i / Q) + bx * (Math.floor(j / Q) + by * Math.floor(k / Q))] || L;
    const val = corner.map(([a, b, d]) => v[id(i + a, j + b, k + d)]), sum = [0, 0, 0]; let m = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) { const b = a | bit; if (val[a] < 0 !== val[b] < 0) { const t = val[a] / (val[a] - val[b]); for (let q = 0; q < 3; q++) sum[q] += corner[a][q] + (corner[b][q] - corner[a][q]) * t; m++; } }
    if (!m) continue;
    const P = [i, j, k].map((g, q) => lo[q] + (g + sum[q] / m) * cell), N = new THREE.Vector3(...[0, 1, 2].map(q => { const A = [...P], B = [...P]; A[q] += e; B[q] -= e; return field(...A) - field(...B); })).normalize();
    spot[id(i, j, k)] = p.length / 3; p.push(...P); n.push(N.x, N.y, N.z);
    const hollow = Math.min(Math.max(field(P[0] + N.x * 0.16, P[1] + N.y * 0.16, P[2] + N.z * 0.16) / 0.16, 0), 1), s = 0.62 + hollow * 0.45 + N.y * 0.06; // darker in the folds
    c.push(base.r * s, base.g * s, base.b * s);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[id(i, j, k)] < 0;
    for (const [d, s, t] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (a === v[id(i + d[0], j + d[1], k + d[2])] < 0) continue;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => spot[id(i - s[0] * x - t[0] * y, j - s[1] * x - t[1] * y, k - s[2] * x - t[2] * y)]);
      a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ 1. chime tower, Sovetskaya 27

function chimes(d, signs, gold, extra) {
  const TIN = col('#2f5348'), LIME = col('#4fae12'), MINT = col('#158a5c');
  const tier = (s, y0, y1, rise, strip, holes = () => []) => { // brick square with white corners, a low gable on each side
    wallsOf(square(s)).forEach((w, k) => {
      const l = s * 2, h = holes(k), top = [[l, y1], [s, y1 + rise], [0, y1]];
      w.poly(d.brick, [[0, y0], [l, y0], ...top], 0, BRICK, h);
      w.box(d.trim, 0, strip, y0, y1 - 0.1, 0, 0.09, WHITE); w.box(d.trim, l - strip, l, y0, y1 - 0.1, 0, 0.09, WHITE);
      w.plate(d.trim, [[0, y1 - 0.55], [s, y1 + rise - 0.55], [l, y1 - 0.55], ...top], 0, 0.11, WHITE);
      const o = 0.38, q = (u, y, e) => w.at(u, y, e), E = -o, F = l + o, drop = rise * o / s; // roof: two slopes behind each gable
      const lo = y1 - drop + 0.06, hi = y1 + rise + 0.06, mid = q(s, hi, -s);
      face(d.metal, q(E, lo, o), q(s, hi, o), mid, mid, TIN); face(d.metal, q(s, hi, o), q(F, lo, o), mid, mid, TIN);
      w.plate(d.metal, [[E, lo - 0.16], [s, hi - 0.16], [F, lo - 0.16], [F, lo], [s, hi], [E, lo]], 0, o, TIN);
    });
  };
  const pair = (w, c, y0, y1, crown) => { // two narrow windows in one white stepped frame
    const a = 0.52, g = 0.9;
    for (const k of [-1, 1]) {
      const u = c + k * g, r = rect(u - a, u + a, y0, y1);
      w.edges(d.trim, r, -0.25, 0, WHITE, true); w.poly(d.glass, r, -0.22, WHITE, [], (x, y) => [(x - u + a) / (2 * a), (y - y0) / (y1 - y0), 0.37 + k * 0.2 + y0 * 0.013, 0]);
      for (const x of [u - a + 0.04, u, u + a - 0.04]) w.box(d.wood, x - 0.035, x + 0.035, y0, y1, -0.22, -0.15, WHITE);
      for (const y of [y0 + 0.04, y0 + (y1 - y0) * 0.68, y1 - 0.04]) w.box(d.wood, u - a, u + a, y - 0.035, y + 0.035, -0.22, -0.15, WHITE);
    }
    const o = g + a, t = 0.3, hole = [rect(c - o, c - g + a, y0, y1), rect(c + g - a, c + o, y0, y1)], e = o + t, m = y1 - 0.55, top = y1 + 0.42;
    w.plate(d.trim, [[c - e - 0.25, y0 - 0.3], [c + e + 0.25, y0 - 0.3], [c + e + 0.25, y0 + 0.35], [c + e, y0 + 0.35], [c + e, m], [c + e + 0.22, m], [c + e + 0.22, top], [c - e - 0.22, top], [c - e - 0.22, m], [c - e, m], [c - e, y0 + 0.35], [c - e - 0.25, y0 + 0.35]], 0, 0.1, WHITE, hole);
    if (crown) { w.plate(d.trim, [[c - 0.75, top], [c + 0.75, top], [c + 0.5, top + 0.22], [c + 0.22, top + 0.3], [c + 0.16, top + 0.62], [c, top + 0.95], [c - 0.16, top + 0.62], [c - 0.22, top + 0.3], [c - 0.5, top + 0.22]], 0, 0.14, WHITE); }
  };
  const twin = (c, y0, y1) => [-1, 1].map(k => rect(c + k * 0.9 - 0.52, c + k * 0.9 + 0.52, y0, y1));
  const open = k => k === 0 || k === 3; // the two sides towards the park and the street
  tier(4, 0, 17.5, 1.1, 0.85, k => open(k) ? [...twin(4, 12.7, 15), ...twin(4, 6.7, 9.1)] : []);
  wallsOf(square(4)).forEach((w, k) => {
    w.box(d.stone, -0.16, 8.16, 0, 1.3, 0, 0.16, GREY);
    if (!open(k)) return;
    pair(w, 4, 12.7, 15, true); pair(w, 4, 6.7, 9.1, false);
    for (const [y, h] of [[14.35, 0.14], [12.4, 0.14], [8.35, 0.12], [6.4, 0.14], [4.35, 0.34]]) for (const [a, b] of y < 5 ? [[0.8, 7.2]] : [[0.8, 2.05], [5.95, 7.2]]) w.box(d.trim, a, b, y, y + h, 0, 0.07, WHITE);
    w.box(d.metal, 1.35, 2.05, 2.3, 3.3, 0, 0.06, DARK); // plaque
    if (k) { w.box(d.trim, 5.1, 6.4, 1.3, 3.6, 0, 0.08, WHITE); w.box(d.wood, 5.3, 6.2, 1.3, 3.4, 0.05, 0.1, MAROON); return; }
    // Porch: steps, four white piers, a gable on them, a black door with gilded panels.
    const c = 4.35, p0 = c - 2.3, p1 = c + 2.3;
    for (let i = 0; i < 7; i++) w.box(d.stone, p0 - 0.1, p1 + 0.1, i * 0.18, (i + 1) * 0.18, 0, 1.5 + (6 - i) * 0.3, GREY);
    for (const u of [p0, p1 - 0.5]) for (const o of [0, 1.0]) w.box(d.trim, u, u + 0.5, 1.26, 4.5, o, o + 0.5, WHITE);
    w.box(d.trim, p0 - 0.12, p1 + 0.12, 4.4, 4.9, 0, 1.62, WHITE);
    w.plate(d.trim, [[p0 - 0.12, 4.9], [p1 + 0.12, 4.9], [c, 6]], 0, 1.55, WHITE);
    w.plate(d.metal, [[p0 - 0.35, 4.84], [c, 6.02], [p1 + 0.35, 4.84], [p1 + 0.35, 4.94], [c, 6.14], [p0 - 0.35, 4.94]], 0, 1.85, TIN);
    w.box(d.trim, c - 1.5, c + 1.5, 1.26, 4.4, 0, 0.1, WHITE);
    w.box(d.wood, c - 0.85, c + 0.85, 1.26, 4.1, 0.06, 0.16, DARK);
    for (const u of [c - 0.43, c + 0.43]) for (let i = 0; i < 4; i++) { const y = 1.45 + i * 0.66; w.plate(d.wood, rect(u - 0.3, u + 0.3, y, y + 0.52), 0.16, 0.19, col('#c79a2b'), [rect(u - 0.24, u + 0.24, y + 0.06, y + 0.46)]); w.box(d.wood, u - 0.13, u + 0.13, y + 0.15, y + 0.37, 0.16, 0.19, col('#c79a2b')); }
  });
  // Second tier: round windows.
  tier(3.4, 17.5, 21.8, 0.9, 0.75, () => [disc(3.4, 19.9, 0.42)]);
  wallsOf(square(3.4)).forEach(w => { w.plate(d.trim, disc(3.4, 19.9, 0.72), 0, 0.12, WHITE, [disc(3.4, 19.9, 0.42)]); w.edges(d.trim, disc(3.4, 19.9, 0.42), -0.25, 0, WHITE, true); w.poly(d.glass, disc(3.4, 19.9, 0.42), -0.2, WHITE, [], (u, y) => [(u - 2.98) / 0.84, (y - 19.48) / 0.84, 0.2, 0]); w.box(d.wood, 3.37, 3.43, 19.5, 20.3, -0.2, -0.14, WHITE); w.box(d.wood, 3, 3.8, 19.87, 19.93, -0.2, -0.14, WHITE); });
  // Third tier: shutters, dials.
  tier(2.65, 21.8, 29.1, 0.55, 0.62);
  wallsOf(square(2.65)).forEach((w, k) => {
    const c = 2.65, y0 = 23, y1 = 25.15, a = Math.atan2(w.nx, w.nz), pin = (u, y, o) => { const q = w.at(u, y, o); return at(q[0], q[1], q[2], 0, a); };
    w.plate(d.trim, [[c - 1.05, y0 - 0.2], [c + 1.05, y0 - 0.2], [c + 1.05, y1 + 0.3], [c - 1.05, y1 + 0.3]], 0, 0.1, WHITE);
    for (const s of [-1, 1]) { w.box(d.wood, c + s * 0.4 - 0.37, c + s * 0.4 + 0.37, y0, y1, 0.08, 0.16, col('#561321')); for (let i = 0; i < 6; i++) for (const e of [-0.2, 0.2]) gold.push([ball(0.045, 6), pin(c + s * 0.4 + e, y0 + 0.2 + i * 0.35, 0.17)]); }
    const y = 27.25; w.box(d.metal, c - 1.28, c + 1.28, y - 1.28, y + 1.28, 0, 0.1, col('#6a4434'));
    signs.push(picture('chimes', 4, 4, pin(c, y, 0.13)));
    for (let i = 0; i < 12; i++) { const r = i % 3 ? 1.735 : 1.69, q = i * PI / 6; if (i % 3) gold.push([ball(0.1, 8), pin(c + Math.sin(q) * r, y + Math.cos(q) * r, 0.14)]); }
    for (const [t, l, h] of [[0.03, 1.1, 0.13], [0.52, 0.75, 0.17]]) gold.push([box(h, l, 0.05), pin(c, y, 0.24).multiply(at(0, 0, 0, 0, 0, -t)).multiply(at(0, l / 2 - 0.15, 0))], [cyl(0.02, 0.28, 4, 0.13), pin(c, y, 0.24).multiply(at(0, 0, 0, 0, 0, -t)).multiply(at(0, l, 0))]);
    gold.push([ball(0.15, 8), pin(c, y, 0.24)]);
  });
  // Belfry: bells hang outside on beams under green canopies.
  const s = 2.1;
  wallsOf(square(s)).forEach(w => {
    const a = Math.atan2(w.nx, w.nz), pin = (u, y, o) => { const q = w.at(u, y, o); return at(q[0], q[1], q[2], 0, a); }, hole = rect(0.68, s * 2 - 0.68, 30.1, 31.9);
    w.poly(d.brick, rect(0, s * 2, 29, 33.3), 0, BRICK, [hole]); w.edges(d.brick, hole, -0.9, 0, BRICK, true); w.poly(d.brick, hole, -0.85, col('#8a6a5a'));
    for (const u of [0, s * 2 - 0.62]) w.box(d.trim, u, u + 0.62, 29, 32.75, 0, 0.09, WHITE);
    face(d.metal, w.at(0.5, 31.55, 0.95), w.at(s * 2 - 0.5, 31.55, 0.95), w.at(s * 2 - 0.5, 32.2, 0), w.at(0.5, 32.2, 0), MINT); w.plate(d.metal, rect(0.5, s * 2 - 0.5, 31.42, 31.56), 0.9, 0.96, MINT); face(d.metal, w.at(s * 2 - 0.5, 31.5, 0.95), w.at(0.5, 31.5, 0.95), w.at(0.5, 32.15, 0), w.at(s * 2 - 0.5, 32.15, 0), MINT);
    for (const y of [31.35, 30]) extra.push([box(s * 2 - 1.1, 0.1, 0.1), pin(s, y, 0.72), '#5b4a3c']);
    for (const u of [0.68, s * 2 - 0.68]) extra.push([box(0.1, 1.5, 0.1), pin(u, 30.7, 0.72), '#5b4a3c'], [box(0.1, 0.1, 0.8), pin(u, 30.02, 0.4), '#5b4a3c'], [box(0.1, 0.1, 0.8), pin(u, 31.35, 0.4), '#5b4a3c']);
    for (const [u, r, o] of [[1.02, 0.16, 0.72], [1.4, 0.2, 0.72], [1.85, 0.25, 0.68], [2.65, 0.47, 0.55], [1.2, 0.18, 0.1], [1.75, 0.22, 0.1]]) extra.push([lathe([[0, 1.5], [0.28, 1.48], [0.5, 1.2], [0.6, 0.6], [0.78, 0.2], [1, 0], [0.9, 0]].map(([x, y]) => [x * r, y * r]), 14), pin(u, 31.28 - r * 1.6, o), '#7d8270']);
    for (let u = 0.1; u < s * 2; u += 0.24) w.box(d.brick, u, u + 0.12, 32.78, 32.95, 0, 0.13, BRICK); // dentils
  });
  ring(d.brick, square(s), [[0.05, 32.95], [0.14, 32.97], [0.14, 33.1], [0.24, 33.12], [0.24, 33.3]], BRICK);
  const e = grow(square(s), 0.4); ring(d.metal, e, [[-0.3, 33.28], [0, 33.3], [0, 33.4]], LIME);
  e.forEach((p, k) => { const q = e[(k + 1) % 4]; face(d.metal, [p[0], 33.4, p[1]], [q[0], 33.4, q[1]], [0, 36, 0], [0, 36, 0], LIME); });
  // Spire with a bird and a sun.
  extra.push([ball(0.2, 10), at(0, 36.05, 0), '#e8e4da'], [cyl(0.09, 3.6, 8, 0.05), at(0, 37.6, 0), '#4b2a25'], [box(1.5, 0.035, 0.035), at(0.05, 39.25, 0), '#4b2a25']);
  const bird = new Wall(-1.25, 0, 0, 0), shape = [[0, 0.95], [0.25, 0.72], [0.5, 0.62], [0.62, 0.4], [0.82, 0.22], [1.05, 0.3], [0.95, 0.44], [0.82, 0.48], [0.66, 0.72], [0.4, 0.86]], tin = d.metal, ochre = col('#b98a1e');
  for (const k of [1, -1]) { const w = k > 0 ? bird : new Wall(0, 0, -1.25, 0); w.poly(tin, (k > 0 ? shape : shape.map(([u, y]) => [1.25 - u, y]).reverse()).map(([u, y]) => [u, y + 38.9]), 0.03, ochre); }
  gold.push([new THREE.TorusGeometry(0.15, 0.05, 6, 14), at(0.95, 39.25, 0)]); for (let i = 0; i < 12; i++) gold.push([box(0.035, 0.2, 0.03), at(0.95, 39.25, 0, 0, 0, i * PI / 6).multiply(at(0, 0.26, 0))]);
}

/** Wall of the same building along the park: small windows by the tower, great arched ones further on, white trims, porches. */
function parkWing(d, extra) {
  const w = new Wall(4, 3.85, 58.7, 3.85), H = 13.9, holes = [], A = 15.5, TIN = col('#2f5348'), jobs = [];
  const plain = (c, a, y0, y1) => { const h = rect(c - a, c + a, y0, y1); holes.push(h); jobs.push(() => {
    w.edges(d.trim, h, -0.25, 0, WHITE, true); w.poly(d.glass, h, -0.22, WHITE, [], (x, y) => [(x - c + a) / (2 * a), (y - y0) / (y1 - y0), (c * 0.137 + y0 * 0.071) % 1, 0]);
    for (const x of [c - a + 0.04, c, c + a - 0.04]) w.box(d.wood, x - 0.035, x + 0.035, y0, y1, -0.22, -0.15, WHITE); for (const y of [y0 + 0.04, y1 - 0.04]) w.box(d.wood, c - a, c + a, y - 0.035, y + 0.035, -0.22, -0.15, WHITE);
    w.plate(d.trim, [[c - a - 0.5, y0 - 0.2], [c + a + 0.5, y0 - 0.2], [c + a + 0.5, y0 + 0.2], [c + a + 0.16, y0 + 0.2], [c + a + 0.16, y1 - 0.5], [c + a + 0.5, y1 - 0.5], [c + a + 0.5, y1 + 0.3], [c - a - 0.5, y1 + 0.3], [c - a - 0.5, y1 - 0.5], [c - a - 0.16, y1 - 0.5], [c - a - 0.16, y0 + 0.2], [c - a - 0.5, y0 + 0.2]], 0, 0.07, WHITE, [h]);
  }); };
  const arch = (c, r, y0, y1) => { const top = Array.from({ length: 13 }, (_, i) => [c + Math.cos(i * PI / 12) * r, y1 + Math.sin(i * PI / 12) * r]), h = [[c - r, y0], [c + r, y0], ...top]; holes.push(h); jobs.push(() => {
    w.edges(d.brick, h, -0.25, 0, BRICK, true); w.poly(d.glass, h, -0.22, WHITE, [], (x, y) => [(x - c + r) / (2 * r), (y - y0) / (y1 + r - y0), (c * 0.137) % 1, 0]);
    for (const k of [-1, -0.33, 0.33, 1]) { const x = c + k * (r - 0.05), e = y1 + Math.sqrt(Math.max(r * r - (x - c) ** 2, 0)); w.box(d.wood, x - 0.05, x + 0.05, y0, e, -0.22, -0.13, WHITE); } for (const y of [y0 + 0.05, y1]) w.box(d.wood, c - r, c + r, y - 0.05, y + 0.05, -0.22, -0.13, WHITE);
    for (let i = 0; i < 12; i++) { const k = 1 - 0.1 / r, q = ([x, y]) => [c + (x - c) * k, y1 + (y - y1) * k]; w.poly(d.wood, [q(top[i]), top[i], top[i + 1], q(top[i + 1])], -0.13, WHITE); }
    w.plate(d.trim, rect(c - 0.25, c + 0.25, y1 + r - 0.05, y1 + r + 0.65), 0, 0.1, WHITE); for (const k of [-1, 1]) w.box(d.trim, c + k * (r + 0.28) - 0.28, c + k * (r + 0.28) + 0.28, y1 - 0.35, y1 + 0.3, 0, 0.1, WHITE);
  }); };
  const porches = [6.8, 29];
  for (let i = 0; i < 6; i++) { const c = 1.6 + i * 2.35; plain(c, 0.58, 10.5, 12.2); plain(c, 0.58, 6.3, 8); if (Math.abs(c - porches[0]) > 2.4) plain(c, 0.58, 1.9, 3.8); }
  for (let i = 0; i < 8; i++) { const c = A + 3 + i * 4.75; arch(c, 1.65, 9.6, 10.5); for (const k of [-1, 1]) { plain(c + k * 1.15, 0.5, 6.1, 7.6); if (Math.abs(c + k * 1.15 - porches[1]) > 2.6) plain(c + k * 1.15, 0.5, 1.9, 3.7); } }
  w.poly(d.brick, rect(0, w.l, 0, H), 0, BRICK, holes); jobs.forEach(f => f());
  const end = new Wall(58.7, 3.85, 58.7, 3.4); end.poly(d.brick, rect(0, end.l, 0, H), 0, BRICK);
  w.box(d.stone, 0, w.l + 0.1, 0, 1.25, 0, 0.12, GREY); w.box(d.trim, 0, w.l + 0.06, 4.4, 4.62, 0, 0.1, WHITE);
  for (const [y, o] of [[13.1, 0.08], [13.35, 0.18], [13.6, 0.3]]) w.box(d.brick, 0, w.l + o, y, y + 0.27, 0, o, BRICK);
  for (const u of [A - 0.7, w.l - 0.7]) w.box(d.trim, u, u + 0.75, 1.25, 13.1, 0, 0.12, WHITE);
  for (const c of porches) {
    const p0 = c - 1.9, p1 = c + 1.9;
    for (let i = 0; i < 5; i++) w.box(d.stone, p0 - 0.1, p1 + 0.1, i * 0.18, (i + 1) * 0.18, 0, 1.6 + (4 - i) * 0.3, GREY);
    for (const u of [p0, p1 - 0.5]) w.box(d.trim, u, u + 0.5, 0.9, 3.9, 1, 1.5, WHITE);
    w.box(d.trim, p0, p1, 0.9, 3.9, 0, 0.14, WHITE); w.box(d.trim, p0 - 0.1, p1 + 0.1, 3.8, 4.2, 0, 1.6, WHITE); w.box(d.wood, c - 0.9, c + 0.9, 0.9, 3.3, 0.1, 0.18, DARK); w.poly(d.glass, rect(c - 0.75, c + 0.75, 1.2, 3.1), 0.19, WHITE, [], (x, y) => [(x - c + 0.75) / 1.5, (y - 1.2) / 1.9, 0.44, 1]);
    w.plate(d.metal, [[p0 - 0.3, 4.2], [p1 + 0.3, 4.2], [c, 5]], 0, 1.85, TIN);
  }
  // Veranda of the café: a flat dark roof on posts.
  w.box(d.metal, 37, 53.5, 3.5, 3.75, 0, 4, col('#3a3a3a')); for (let u = 37.2; u < 53.5; u += 3.22) extra.push([box(0.14, 3.5, 0.14), at(4 + u, 1.75, 3.85 + 3.85), '#33302e']);
}

// ------------------------------------------------------------------ 2. guardhouse museum

function guardhouse(d, signs, extra, stone, bronze) {
  const ROOF = col('#3c4a46'), GREEN = col('#3f6b52'), LIGHT = col('#d8ceb8');
  // x runs along the front from the tower to the south, z towards the square.
  const block = (x0, x1, z0, z1, h, rise, tin, eave = 0.45) => {
    const o = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    ring(d.brick, o, [[0, 0], [0, h]], OLD); ring(d.stone, o, [[0, 0], [0.14, 0], [0.14, 0.8], [0, 0.95]], LIGHT);
    ring(d.stone, o, [[0, h - 0.8], [0.1, h - 0.76], [0.1, h - 0.35], [0.26, h - 0.2], [0.26, h]], SAND); ring(d.stone, o, [[0, h - 1.55], [0.08, h - 1.52], [0.08, h - 1.35], [0, h - 1.3]], SAND);
    ring(d.metal, o, [[0.2, h], [eave, h], [eave, h + 0.1]], ROOF); hip(d.metal, x0 - eave, x1 + eave, z0 - eave, z1 + eave, h + 0.1, rise, tin);
    return wallsOf(o);
  };
  const front = block(0, 22.6, -12.8, 0, 6.5, 1.9, ROOF); block(-2.3, 6.9, -12, -5, 9.4, 1.5, GREEN); block(-5.4, 7, -27.7, -10.7, 9.4, 2.2, GREEN);
  for (const [x, z] of [[6.5, -5.4], [-1.9, -5.4], [6.6, -11.2]]) { ring(d.brick, [[x - 0.6, z + 0.6], [x + 0.6, z + 0.6], [x + 0.6, z - 0.6], [x - 0.6, z - 0.6]], [[0, 9], [0, 10.7], [0.1, 10.75], [0.1, 10.95]], OLD); lid(d.stone, [[x - 0.7, z + 0.7], [x + 0.7, z + 0.7], [x + 0.7, z - 0.7], [x - 0.7, z - 0.7]], 10.95, SAND); }
  const glass = (w, pts, u0, u1, y0, y1, o, seed) => w.poly(d.glass, pts, o, WHITE, [], (u, y) => [(u - u0) / (u1 - u0), (y - y0) / (y1 - y0), seed, 0]);
  const double = (w, c, y0 = 2.1, y1 = 3.75) => { // a pair of windows in a stone frame with a hood
    w.plate(d.stone, rect(c - 1.05, c + 1.05, y0 - 0.1, y1 + 0.15), 0, 0.1, SAND, [-1, 1].map(k => rect(c + k * 0.5 - 0.36, c + k * 0.5 + 0.36, y0, y1)));
    for (const k of [-1, 1]) { const a = c + k * 0.5 - 0.36, b = a + 0.72; glass(w, rect(a, b, y0, y1), a, b, y0, y1, 0.015, 0.3 + k * 0.11 + c * 0.017); for (const u of [a + 0.04, b - 0.04]) w.box(d.wood, u - 0.04, u + 0.04, y0, y1, 0.015, 0.06, MAROON); w.box(d.wood, (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, y0, y1, 0.015, 0.05, MAROON); for (const y of [y0 + 0.04, y0 + 1.1, y1 - 0.04]) w.box(d.wood, a, b, y - 0.035, y + 0.035, 0.015, 0.06, MAROON); }
    w.box(d.stone, c - 1.22, c + 1.22, y1 + 0.15, y1 + 0.45, 0, 0.16, SAND); w.box(d.stone, c - 1.26, c + 1.26, y1 + 0.45, y1 + 0.55, 0, 0.24, SAND);
    for (const k of [-1, 1]) w.box(d.stone, c + k * 1.1 - 0.12, c + k * 1.1 + 0.12, y1 - 0.15, y1 + 0.15, 0, 0.16, SAND);
    w.box(d.stone, c - 1.18, c + 1.18, y0 - 0.25, y0 - 0.1, 0, 0.2, SAND);
  };
  const vent = (w, c, y) => { w.plate(d.stone, disc(c, y, 0.3, 14), 0, 0.07, col('#7d4034'), [disc(c, y, 0.22, 14)]); w.poly(d.metal, disc(c, y, 0.22, 14), 0.02, DARK); };
  for (const u of [1.65, 4.3, 16.1, 18.8, 21.3]) double(front[0], u); vent(front[0], 3.2, 4.75); vent(front[0], 17.2, 4.75); vent(front[0], 19.8, 4.75);
  for (const u of [2.5, 6, 9.5]) double(front[1], u); for (const u of [3, 6.5, 10, 13.5]) double(front[2], u);
  // Faceted porch with pointed arches, battlements and the year in green brick.
  const bay = [[5.7, 0.9], [8, 3.2], [12.2, 3.2], [14.5, 0.9], [14.5, -1], [5.7, -1]], H = 7.1, Y0 = 2.05, YS = 3.6, YA = 5.05;
  wallsOf(bay).forEach((w, k) => {
    if (k > 2) return w.poly(d.brick, rect(0, w.l, 0, H), 0, OLD);
    const c = w.l / 2, door = k === 1, wide = door ? 1.8 : 1.6, y0 = door ? 0.95 : Y0, hole = ogive(c, wide, y0, YS, YA);
    w.poly(d.brick, rect(0, w.l, 0, H), 0, OLD, [hole]); w.edges(d.brick, hole, -0.3, 0, OLD, true);
    glass(w, hole, c - wide / 2, c + wide / 2, y0, YA, -0.26, 0.31 + k * 0.13);
    const arch = (a, b, o0, o1, skin, tone, low) => { const A = ogive(c, wide + a * 2, low, YS, YA + a * 1.25).slice(1, -1), B = ogive(c, wide + b * 2, low, YS, YA + b * 1.25).slice(1, -1); const full = (q, e) => [...q, [c - wide / 2 - e, low]]; w.plate(skin, [...full(B, b), ...full(A, a).reverse()], o0, o1, tone); };
    arch(0, 0.3, 0, 0.13, d.stone, SAND, YS - 0.35); arch(0.3, 0.38, 0, 0.19, d.stone, SAND, YS - 0.35);
    for (const e of [-1, 1]) w.box(d.stone, c + e * (wide / 2 + 0.19) - 0.2, c + e * (wide / 2 + 0.19) + 0.2, YS - 0.5, YS - 0.3, 0, 0.2, SAND);
    arch(-0.09, 0, -0.26, -0.14, d.wood, MAROON, y0);
    w.box(d.wood, c - wide / 2, c + wide / 2, YS - 0.08, YS + 0.1, -0.26, -0.13, MAROON);
    // Tracery: bars bent along the arch and crossing each other.
    for (const t of [0.33, 0.66]) for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const f = s => { const R = wide / 2, x = -R + 2 * R * t + 2 * R * (1 - Math.cos(s * 1.15)), y = YS + Math.sin(s * 1.15) * 2 * R; return [c + e * x, y]; }, a = f(i / 6), b = f((i + 1) / 6), inside = ([u, y]) => { const r = ogive(c, wide, y0, YS, YA, 12), j = r.findIndex((p, n) => n > 1 && p[1] >= y); return j > 0 && Math.abs(u - c) < r[j][0] - c + 0.02; }; if (!inside(a) || !inside(b)) break; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * 0.025, ny = (b[0] - a[0]) / l * 0.025; const q = [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]; w.poly(d.wood, q, -0.15, MAROON); }
    if (door) {
      w.box(d.wood, c - wide / 2, c + wide / 2, y0, YS - 0.08, -0.26, -0.18, DARK);
      for (const e of [-1, 1]) for (const [a, b] of [[1.15, 1.75], [1.9, 3.3]]) w.plate(d.wood, rect(c + e * 0.44 - 0.33, c + e * 0.44 + 0.33, a, b), -0.18, -0.14, col('#2c2522'), [rect(c + e * 0.44 - 0.25, c + e * 0.44 + 0.25, a + 0.08, b - 0.08)]);
      w.box(d.metal, c - 1.95, c - 1.3, 4.35, 4.8, 0, 0.05, MAROON); w.box(d.metal, c - 1.8, c - 1.3, 2.75, 3.05, 0, 0.05, MAROON); w.box(d.metal, c + 1.3, c + 1.7, 2.6, 3.1, 0, 0.05, col('#c9a13a'));
      const font = { 1: ['0100', '1100', '0100', '0100', '0100', '0100', '1110'], 8: ['0110', '1001', '1001', '0110', '1001', '1001', '0110'], 5: ['1111', '1000', '1110', '0001', '0001', '1001', '0110'], 6: ['0110', '1001', '1000', '1110', '1001', '1001', '0110'] };
      [...'1856'].forEach((t, i) => font[t].forEach((row, r) => [...row].forEach((v, x) => { if (+v) w.box(d.brick, c - 1.62 + i * 0.86 + x * 0.17, c - 1.62 + i * 0.86 + x * 0.17 + 0.17, 6.62 - r * 0.15, 6.77 - r * 0.15, 0, 0.05, col('#24503a')); })));
      for (let i = 0; i < 5; i++) w.box(d.stone, c - 1.7, c + 1.7, i * 0.19, (i + 1) * 0.19, 0, 0.9 + (4 - i) * 0.34, LIGHT);
    } else {
      for (const u of [c - wide / 6, c + wide / 6]) w.box(d.wood, u - 0.025, u + 0.025, y0, YS, -0.26, -0.18, MAROON);
      for (const y of [y0 + 0.05, y0 + 0.52, y0 + 1.04]) w.box(d.wood, c - wide / 2, c + wide / 2, y - 0.03, y + 0.03, -0.26, -0.18, MAROON);
      w.box(d.stone, c - wide / 2 - 0.25, c + wide / 2 + 0.25, y0 - 0.16, y0, -0.1, 0.16, SAND);
    }
  });
  ring(d.stone, bay, [[0, 0], [0.14, 0], [0.14, 0.8], [0, 0.95]], LIGHT);
  ring(d.stone, bay, [[0, H - 0.1], [0.1, H - 0.05], [0.14, H + 0.15], [0.3, H + 0.3], [0.3, H + 0.42], [0, H + 0.5]], SAND);
  merlons(d.brick, bay, H + 0.5, H + 1.75, 0.4, 0.9, 0.15, OLD); lid(d.metal, bay, H + 0.55, ROOF);
  // Tower: square with cut corners, stone belts, dials, slots, battlements.
  const X0 = -5.1, X1 = 0.2, Z0 = -1.8, Z1 = 3.5, q = 1.05, T = [[X0 + q, Z1], [X1 - q, Z1], [X1, Z1 - q], [X1, Z0 + q], [X1 - q, Z0], [X0 + q, Z0], [X0, Z0 + q], [X0, Z1 - q]];
  ring(d.brick, T, [[0, 0], [0, 16.2]], OLD); ring(d.brick, T, [[0.12, 0], [0.12, 1.1], [0, 1.25]], OLD);
  for (const [y, e] of [[4.9, 0.1], [9.7, 0.13], [12.6, 0.2], [15.55, 0.22]]) ring(d.stone, T, [[0, y - 0.16], [e, y], [e, y + 0.16], [0, y + 0.3]], SAND);
  merlons(d.brick, T, 15.85, 17.3, 0.45, 0.85, 0.16, OLD); lid(d.metal, T, 15.95, ROOF);
  wallsOf(T).forEach((w, k) => {
    if (k % 2) return;
    const c = w.l / 2, a = Math.atan2(w.nx, w.nz), pin = (u, y, o) => { const p = w.at(u, y, o); return at(p[0], p[1], p[2], 0, a); }, y = 14.15;
    w.plate(d.stone, disc(c, y, 1.22, 28), 0, 0.16, LIGHT, [disc(c, y, 1.02, 28)]); signs.push(picture('guard', 2.1, 2.1, pin(c, y, 0.05)));
    for (const [t, l, h] of [[1.05, 0.85, 0.07], [0.09, 0.6, 0.1]]) extra.push([box(h, l, 0.03), pin(c, y, 0.1).multiply(at(0, 0, 0, 0, 0, -t)).multiply(at(0, l / 2 - 0.12, 0)), '#1b1a19']);
    for (const u of [-0.42, 0.42]) { w.box(d.metal, c + u - 0.07, c + u + 0.07, 10.35, 11.85, 0, 0.02, DARK); if (k < 4) w.box(d.metal, c + u - 0.07, c + u + 0.07, 7, 8.5, 0, 0.02, DARK); }
  });
  // Low stone wall along the green with an opening for the walk; balls on the southern part.
  const rail = (x0, z0, x1, z1, balls) => {
    const w = new Wall(x0, z0, x1, z1), b = new Wall(x1 - w.nx * 0.5, z1 - w.nz * 0.5, x0 - w.nx * 0.5, z0 - w.nz * 0.5);
    for (const v of [w, b]) { v.box(d.stone, 0, v.l, 0, 0.85, -0.05, 0, LIGHT); for (let r = 0; r < 4; r++) for (let u = r % 2 * 0.3; u < v.l - 0.2; u += 0.62) v.box(d.stone, u + 0.015, Math.min(u + 0.6, v.l), 0.02 + r * 0.21, 0.215 + r * 0.21, 0, 0.035, col(['#d8ceb8', '#cdbf9f', '#dcd5c5', '#c9bda4'][Math.round(u * 7 + r * 3) % 4])); }
    w.box(d.stone, -0.08, w.l + 0.08, 0.85, 1, -0.6, 0.1, LIGHT); face(d.stone, w.at(-0.08, 1, 0.1), w.at(w.l + 0.08, 1, 0.1), w.at(w.l + 0.08, 1, -0.6), w.at(-0.08, 1, -0.6), LIGHT);
    for (const [u, e] of [[0, 1], [w.l, -1]]) { const a = w.at(u, 0, 0), c = w.at(u, 0, -0.5), f = e > 0 ? [c, a] : [a, c]; face(d.stone, f[0], f[1], [f[1][0], 0.85, f[1][2]], [f[0][0], 0.85, f[0][2]], LIGHT); }
    if (balls) for (let u = 0.6; u < w.l; u += 1.4) { const p = w.at(u, 1.2, -0.25); stone.push([ball(0.26, 12), at(...p), '#cfc6b3']); }
  };
  rail(1.8, 18, 8.2, 18.3, false); rail(12, 18.2, 17.2, 18.4, true); rail(17.2, 18.4, 21.5, 13, true);
  // Seated poet with a book on a rock.
  const P = sculpt([
    [[-0.1, 0.2, -0.2], [0.05, 1.0, -0.25], 1.0, 0.62, 1, 0.2], [[0.5, 0.1, 0], [0.3, 0.8, -0.2], 0.75, 0.5, 1, 0.2], // rock
    [[0, 1.55, -0.3], [0.05, 2.5, -0.35], 0.44, 0.46, 0.75, 0.2], [[-0.38, 2.65, -0.35], [0.45, 2.62, -0.35], 0.24, 0.24, 1, 0.2], [[0.02, 2.85, -0.3], [0, 3.05, -0.25], 0.17, 0.16, 1, 0.1], // body
    [[-0.02, 3.22, -0.14], [-0.02, 3.48, -0.22], 0.17, 0.25, 1.1, 0.08], [[-0.2, 3.2, -0.16], [-0.28, 3.5, -0.27], 0.09, 0.15, 1, 0.06], [[0.16, 3.2, -0.16], [0.24, 3.5, -0.27], 0.09, 0.15, 1, 0.06], [[-0.2, 3.66, -0.12], [0.16, 3.66, -0.14], 0.12, 0.13, 1, 0.08], [[-0.02, 3.42, 0.02], [-0.02, 3.3, 0.06], 0.04, 0.055, 1, 0.07], [[-0.12, 3.46, 0], [0.08, 3.46, 0], 0.05, 0.05, 1, 0.06], [[-0.3, 2.72, -0.17], [-0.04, 2.3, 0], 0.08, 0.07, 1, 0.06], [[0.34, 2.72, -0.17], [0.08, 2.3, 0], 0.08, 0.07, 1, 0.06], [[0.02, 2.92, -0.18], [0.02, 2.82, -0.14], 0.1, 0.08, 1, 0.06], // head, whiskers, nose
    [[0.22, 1.5, -0.15], [0.3, 1.62, 0.75], 0.33, 0.27, 1, 0.14], [[0.3, 1.62, 0.75], [0.1, 0.5, 0.95], 0.24, 0.16, 1, 0.08], [[0.1, 0.45, 0.95], [0.05, 0.3, 1.3], 0.14, 0.11, 1, 0.06], // leg on the ground
    [[-0.2, 1.55, -0.15], [-0.2, 1.85, 0.75], 0.33, 0.27, 1, 0.14], [[-0.2, 1.85, 0.75], [-0.75, 0.95, 1.1], 0.24, 0.15, 1, 0.08], [[-0.75, 0.9, 1.1], [-1.1, 0.72, 1.3], 0.13, 0.11, 1, 0.06], // crossed leg
    [[-0.55, 2.6, -0.35], [-0.72, 2.05, 0], 0.23, 0.2, 1, 0.08], [[-0.72, 2.05, 0], [-0.25, 2.2, 0.42], 0.18, 0.1, 1, 0.06], [[0.6, 2.6, -0.35], [0.82, 1.95, -0.05], 0.23, 0.21, 1, 0.08], [[0.82, 1.95, -0.05], [0.35, 1.95, 0.5], 0.19, 0.11, 1, 0.06], // arms
    [[-0.35, 2.02, 0.5], [0.45, 2.0, 0.55], 0.08, 0.08, 2.4, 0.05], [[0.55, 2.2, -0.6], [0.75, 0.5, -0.55], 0.25, 0.45, 0.8, 0.2], [[-0.45, 2.2, -0.6], [-0.5, 0.6, -0.6], 0.25, 0.4, 0.8, 0.2], // book, tails of the coat
  ], 0.06, '#7d8684', (x, y, z) => y > 3.35 && z < -0.03 ? 0.014 * Math.sin(x * 26) * Math.sin(y * 24 + z * 18) : y < 2.3 ? 0.022 * Math.sin(x * 9 + y * 4 + Math.sin(z * 6) * 1.5) : 0);
  bronze.push([P, at(4.6, 0, 14.4, 0, 0.12, 0)]);
}

// ------------------------------------------------------------------ 3. Chkalov monument

function pilot(d, signs, bronze) {
  const LIGHT = col('#d3c9bf'), LOW = col('#b9aea4');
  for (const [s, y0, y1] of [[3.4, 0, 0.22], [2.9, 0.22, 0.44], [2.3, 0.44, 0.66]]) { ring(d.stone, square(s), [[0, y0], [0, y1]], LOW); lid(d.stone, square(s), y1, LOW); }
  ring(d.plaster, square(1.42), [[0.08, 0.66], [0, 1.1], [-0.1, 6.95]], LIGHT); ring(d.trim, square(1.32), [[0, 6.95], [0.03, 7], [-0.05, 7.03]], LIGHT); lid(d.trim, square(1.3), 7.02, LIGHT);
  signs.push(picture('name', 2.1, 1.05, at(0, 5.15, 1.365, -0.017)));
  const Y = 7.28, disk = Array.from({ length: 28 }, (_, i) => [-Math.cos(i / 28 * 2 * PI) * 1.2, Math.sin(i / 28 * 2 * PI) * 1.05]);
  ring(d.trim, disk, [[0.04, 7], [0.04, Y - 0.04], [0, Y]], col('#9a7a4a')); lid(d.trim, disk, Y, col('#9a7a4a'));
  // x to the right of the viewer, z towards him; the jacket hangs over his right shoulder.
  const body = [
    [[-0.13, 5.36, 0.07], [-0.13, 5.66, 0], 0.21, 0.28, 1.12, 0.08], [[-0.13, 5.24, 0.14], [-0.13, 5.3, 0.12], 0.17, 0.2, 1, 0.1], [[-0.13, 5.56, 0.29], [-0.13, 5.43, 0.35], 0.045, 0.06, 1, 0.06], [[-0.25, 5.6, 0.22], [-0.01, 5.6, 0.22], 0.07, 0.07, 1, 0.06], [[-0.2, 5.3, 0.27], [-0.06, 5.3, 0.27], 0.045, 0.045, 1, 0.05], [[-0.27, 5.45, 0.17], [-0.25, 5.4, 0.18], 0.08, 0.08, 1, 0.08], [[0.01, 5.45, 0.17], [-0.01, 5.4, 0.18], 0.08, 0.08, 1, 0.08], // head, nose, brow, lips
    [[-0.4, 5.47, 0], [-0.4, 5.55, -0.02], 0.05, 0.06, 1, 0.04], [[0.14, 5.47, 0], [0.14, 5.55, -0.02], 0.05, 0.06, 1, 0.04], [[-0.3, 5.84, 0.14], [-0.02, 5.93, 0.12], 0.07, 0.1, 1, 0.08], [[-0.1, 5.82, 0.02], [-0.13, 5.6, -0.14], 0.22, 0.22, 1, 0.1], // ears, hair
    [[-0.11, 4.85, -0.02], [-0.12, 5.25, 0], 0.25, 0.2, 1, 0.06], [[-0.1, 4.98, 0.01], [-0.11, 5.04, 0.02], 0.27, 0.26, 1, 0.02], // neck, collar
    [[-0.5, 4.58, -0.03], [0.44, 4.58, -0.03], 0.27, 0.27, 1, 0.16], [[-0.02, 4.3, 0], [-0.04, 3.55, 0], 0.55, 0.45, 0.72, 0.16], [[-0.27, 4.4, 0.27], [-0.25, 4.32, 0.28], 0.24, 0.22, 0.7, 0.05], [[0.25, 4.4, 0.27], [0.23, 4.32, 0.28], 0.24, 0.22, 0.7, 0.05], // shoulders, chest
    [[-0.05, 3.4, 0.02], [-0.02, 3.1, 0], 0.47, 0.5, 0.8, 0.1], // hips
    [[-0.3, 2.9, 0], [-0.44, 1.7, 0.1], 0.37, 0.26, 1, 0.08], [[0.28, 2.9, 0], [0.5, 1.7, 0.14], 0.37, 0.26, 1, 0.08], // breeches
    [[-0.42, 1.6, 0.06], [-0.36, 0.3, 0], 0.27, 0.22, 1, 0.08], [[0.48, 1.6, 0.08], [0.6, 0.3, 0], 0.27, 0.22, 1, 0.08], // high boots
    [[-0.36, 0.17, -0.1], [-0.42, 0.13, 0.55], 0.18, 0.15, 1, 0.1], [[0.6, 0.17, -0.1], [0.9, 0.13, 0.48], 0.18, 0.15, 1, 0.1],
    [[0.6, 4.62, -0.03], [1.05, 3.9, -0.1], 0.27, 0.2, 1, 0.12], [[1.05, 3.88, -0.1], [0.62, 3.42, 0.3], 0.21, 0.15, 1, 0.08], [[0.84, 3.64, 0.1], [0.7, 3.5, 0.24], 0.23, 0.22, 1, 0.04], [[0.62, 3.42, 0.32], [0.5, 3.2, 0.42], 0.14, 0.1, 1, 0.06], // arm on the hip
    [[-0.72, 3.6, 0.1], [-0.62, 2.85, 0.28], 0.2, 0.14, 1, 0.08], [[-0.62, 2.82, 0.3], [-0.5, 2.55, 0.38], 0.14, 0.09, 1, 0.08], // arm under the jacket
    [[-0.78, 4.66, -0.02], [-1.05, 3.5, 0.02], 0.34, 0.42, 1.05, 0.14], [[-1.05, 3.5, 0.02], [-0.92, 2.78, 0.02], 0.42, 0.28, 1.1, 0.14], [[-0.62, 4.75, 0.12], [-0.72, 3.5, 0.25], 0.22, 0.24, 1, 0.1], // jacket
    [[-0.95, 4.92, 0.18], [-0.45, 4.98, 0.22], 0.15, 0.15, 1, 0.05], [[-0.42, 4.95, 0.22], [-0.52, 4.2, 0.4], 0.14, 0.1, 1, 0.05], [[-0.95, 4.92, -0.2], [-0.4, 4.98, -0.25], 0.16, 0.16, 1, 0.05], // fur collar
  ];
  for (const [x, z] of [[-0.42, 0.06], [0.5, 0.08]]) for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, c = Math.cos(a), s = Math.sin(a); body.push([[x + c * 0.27, 1.4, z + s * 0.27], [x + c * 0.29, 1.08 - i % 3 * 0.03, z + s * 0.29], 0.1, 0.11, 1, 0.05]); } // fur tops
  const folds = (x, y, z) => x < -0.62 && y > 2.5 && y < 4.8 ? 0.035 * Math.sin(Math.atan2(z, x + 0.9) * 9 + y * 0.9) : y > 5.6 && z < 0.24 ? 0.018 * Math.sin(x * 34 + Math.sin(y * 9) * 2) : y > 1.5 && y < 3.2 ? 0.02 * Math.sin(y * 15 + Math.abs(x) * 9 + z * 9) * Math.min(3.2 - y, 1) : y > 3.4 && y < 4 && x > 0.5 ? 0.016 * Math.sin((x - y) * 26) : 0;
  bronze.push([sculpt(body, 0.062, '#93a398', folds), at(0, Y, 0)]);
  // Belt.
  bronze.push([new THREE.TorusGeometry(0.5, 0.035, 6, 32), at(-0.04, 3.45, 0.02, PI / 2, 0.06, 0).scale(new THREE.Vector3(1.04, 0.84, 1)).premultiply(at(0, Y, 0)), '#6f7f76']);
}

// ------------------------------------------------------------------ 4. footbridge, stairs, pergolas

const PALE = '#eeece6';
const baluster = lathe([[0.075, 0], [0.075, 0.07], [0.045, 0.12], [0.1, 0.27], [0.085, 0.38], [0.04, 0.55], [0.06, 0.6], [0.075, 0.66]], 6);

/** White balustrade between two points [x, y, z], posts at the ends. */
function balustrade(list, a, b, posts = [1, 1]) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), dy = b[1] - a[1], yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, l), L = Math.hypot(l, dy), mid = y => at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + y, (a[2] + b[2]) / 2, pitch, yaw, 0).multiply(at(0, 0, 0));
  const rx = new THREE.Matrix4(), turn = y => rx.makeRotationY(yaw).clone().setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + y, (a[2] + b[2]) / 2).multiply(at(0, 0, 0, pitch));
  list.push([box(0.3, 0.16, L), turn(0.1), PALE], [box(0.3, 0.13, L), turn(0.9), PALE]);
  const n = Math.round(l / 0.27);
  for (let i = 1; i < n; i++) { const t = i / n; list.push([baluster, at(a[0] + dx * t, a[1] + dy * t + 0.17, a[2] + dz * t), PALE]); }
  [a, b].forEach((p, i) => { if (posts[i]) list.push([box(0.5, 1.25, 0.5), at(p[0], p[1] + 0.5, p[2], 0, yaw), PALE], [box(0.62, 0.12, 0.62), at(p[0], p[1] + 1.15, p[2], 0, yaw), PALE]); });
}

function bridge(len, white, far, lamp) {
  const TOP = 7.75, W = 3.35, near = len / 2 - 62, steel = '#d9dcdc';
  // z runs along the bridge from the city bank; the deck starts at z = 0.
  far.push([box(6.7, 0.25, len), at(0, TOP - 0.12, len / 2), '#a9a49a'], [box(4.6, 0.75, len - 2), at(0, TOP - 0.6, len / 2), PALE]);
  for (const k of [1, -1]) {
    far.push([box(0.3, 0.55, len), at(k * W, TOP - 0.15, len / 2), PALE], [box(0.09, 0.08, len), at(k * W, TOP + 1.12, len / 2), PALE], [box(0.05, 0.05, len), at(k * W, TOP + 0.3, len / 2), PALE]);
    for (let z = 0.2; z < len; z += 0.42) far.push([box(0.035, 0.85, 0.035), at(k * W, TOP + 0.7, z), PALE]);
    for (let z = 2.5; z < len; z += 5) far.push([box(0.2, 1.25, 0.2), at(k * W, TOP + 0.62, z), PALE], [ball(0.13, 6), at(k * W, TOP + 1.34, z), PALE]);
  }
  for (const [z, e] of [[near, 1], [len - near, -1]]) { // round white pylons with dark balls
    for (const x of [-4, 4]) {
      far.push([cyl(0.62, 24.6, 16, 0.5), at(x, 12.3, z), PALE], [cyl(0.72, 0.35, 16), at(x, 24.6, z), PALE], [cyl(0.3, 0.3, 10), at(x, 24.9, z), '#4a4d4f'], [ball(0.52, 14), at(x, 25.4, z), '#3f4446'], [box(1.5, 1.2, 1.5), at(x, 0.6, z), '#c9c4ba']);
      for (const s of [-54, -36, -18, 18, 36, 54]) { const end = z + s; if (end < 1 || end > len - 1) continue; const h = 23.6 - TOP, l = Math.hypot(s, h); far.push([cyl(0.055, l, 5), at(x * 0.93, (23.6 + TOP) / 2, z + s / 2, Math.atan2(s, -h), 0, 0), steel]); }
    }
    far.push([box(8, 0.7, 0.7), at(0, 22.9, z), PALE], [box(8.6, 0.6, 1), at(0, 6.5, z), PALE], [box(5, 6.4, 1.7), at(0, 3.2, z), '#cfcbc2']);
  }
  for (const x of [-2, 2]) far.push([cyl(0.45, 6.8, 14), at(x, 3.4, 23), PALE], [cyl(0.45, 6.8, 14), at(x, 3.4, len - 20), PALE]);

  // Stairs from the city: the real slope is replaced by a white staircase up to the deck.
  const n = 44, rise = TOP / n, tread = 0.255, rest = 1.4, S = [[0, TOP]], half = n / 2, z1 = -half * tread, z2 = z1 - rest, z3 = z2 - half * tread;
  for (let i = 0; i < n; i++) { const z = -i * tread - (i >= half ? rest : 0), deep = i === half - 1 ? tread + rest : tread, h = TOP - (i + 1) * rise; if (h > 0.02) white.push([box(6.4, h, deep), at(0, h / 2, z - deep / 2), i % 2 ? '#c3beb4' : '#cbc6bc']); }
  const side = [[0.05, 0], [0.05, TOP - 0.05], [0, TOP - 0.05], [z1, TOP / 2], [z2, TOP / 2], [z3, 0]];
  for (const k of [1, -1]) { // side walls with a blind arch; they stop short of the children's railway, which runs under the deck at z = 2
    const shape = new THREE.Shape(side.map(([z, y]) => new THREE.Vector2(z, y))); shape.holes.push(new THREE.Path([[-4, 0.3], [-0.7, 0.3], ...Array.from({ length: 11 }, (_, i) => [-2.35 + Math.cos(i * PI / 10) * 1.65, 2.4 + Math.sin(i * PI / 10) * 1.5])].map(p => new THREE.Vector2(...p))));
    white.push([new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }), at(k * 3.45 + 0.25, 0, 0, 0, -PI / 2), PALE], [box(0.1, 3.9, 3.5), at(k * 3.3, 2.05, -2.35), '#9a958b']);
    balustrade(white, [k * 3.45, TOP, 0], [k * 3.45, TOP / 2, z1]); balustrade(white, [k * 3.45, TOP / 2, z1], [k * 3.45, TOP / 2, z2], [0, 1]); balustrade(white, [k * 3.45, TOP / 2, z2], [k * 3.45, 0.02, z3]);
    for (const [y, z] of [[TOP, 0], [TOP / 2, z2], [0, z3]]) { white.push([cyl(0.06, 1.9, 8), at(k * 3.45, y + 2.1, z), '#26292b']); lamp.push([ball(0.25, 12), at(k * 3.45, y + 3.2, z)]); }
    // Pergola beside the stairs: two rows of columns, a heavy white slab with rosettes, balustrade at the back.
    const x0 = 5.6, x1 = 13.4, zs = [-10.2, -6.6];
    for (let i = 0; i < 4; i++) for (const z of zs) {
      const x = k * (x0 + (x1 - x0) * i / 3);
      white.push([box(0.95, 0.9, 0.95), at(x, 0.45, z), PALE], [lathe([[0.42, 0], [0.42, 0.1], [0.34, 0.2], [0.34, 1.3], [0.28, 3.1], [0.3, 3.14], [0.3, 3.2], [0.4, 3.34]], 14), at(x, 0.9, z), PALE], [box(0.9, 0.18, 0.9), at(x, 4.33, z), PALE]);
    }
    const cx = k * (x0 + x1) / 2, w = x1 - x0;
    for (const z of zs) { white.push([box(w + 1.1, 0.62, 0.62), at(cx, 4.72, z), PALE]); for (let i = 0; i < 9; i++) white.push([cyl(0.15, 0.05, 10), at(cx - w / 2 + w * i / 8, 4.72, z + (z < -8 ? -0.33 : 0.33), PI / 2), '#cfcac0']); }
    white.push([box(w + 1.9, 0.24, zs[1] - zs[0] + 1.9), at(cx, 5.15, (zs[0] + zs[1]) / 2), PALE], [box(w + 1.5, 0.12, zs[1] - zs[0] + 1.5), at(cx, 5.33, (zs[0] + zs[1]) / 2), PALE], [box(w + 1.6, 0.14, zs[1] - zs[0] + 1.6), at(cx, 0.05, (zs[0] + zs[1]) / 2), '#b5afa4']);
    for (let i = 0; i < 3; i++) { const g = w / 3; balustrade(white, [k * (x0 + g * i + 0.45), 0.1, zs[1]], [k * (x0 + g * (i + 1) - 0.45), 0.1, zs[1]], [0, 0]); }
    balustrade(white, [k * x1, 0.1, zs[0] + 0.45], [k * x1, 0.1, zs[1] - 0.45], [0, 0]);
  }
  return { z3 };
}

// ------------------------------------------------------------------ placing

/**
 * Builds the landmarks. `mats` holds the shared materials together with those of `facadeMaterials`.
 * Call it after `prepareStreets()` and before the first tile is built.
 */
export function buildCentre(city, scene, mats) {
  const skin = new Proxy(mats, { get: (m, k) => m[k] || m.plain }), signMat = sheet(), out = [];
  const put = (name, x, z, yaw, { d, signs = [], lists = [], casts = [] }) => {
    const g = d ? d.group(skin) : new THREE.Group(); g.name = name; g.position.set(x, 0, z); g.rotation.y = yaw;
    for (const [list, mat, shadow = true] of lists) if (list.length) { const m = new THREE.Mesh(merge(list), mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    for (const [form, matrix] of casts) { const m = new THREE.Mesh(form.applyMatrix4(matrix), mats.furniture); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (signs.length) { const m = new THREE.Mesh(joined(signs), signMat); m.receiveShadow = true; g.add(m); }
    scene.add(g); out.push(g); return g;
  };
  /** Keeps cars out: an unseen outline in the list of solid bodies, given in the frame of a landmark. */
  const block = (g, pts, h) => {
    g.updateMatrixWorld(); const p = pts.flatMap(([x, z]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [v.x, v.z]; }), xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2);
    const mid = [0, 1].map(i => pts.length && p.reduce((s, v, k) => s + (k % 2 === i ? v : 0), 0) / pts.length), list = city.solids(Math.floor(mid[0] / 400), Math.floor(mid[1] / 400));
    list.push({ kind: 3, h, p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], hidden: true });
  };

  { // Chime tower on the corner of the building, half a metre in front of both walls; the building itself is red brick.
    const b = city.plot(4, 590), d = new Detail(), signs = [], gold = [], extra = [];
    if (b) {
      const look = { style: 'brick', floors: 3, wall: '#b5643f', trim: '#f0ede6', roof: '#1f8f5a', height: 14, arched: false };
      b.h = 14; b.wall = look.wall; if (b.hero) Object.assign(b.hero, look);
    }
    chimes(d, signs, gold, extra); if (b) parkWing(d, extra);
    const g = put('chimes', 7.05, 587.66, PI + 0.336, { d, signs, lists: [[gold, mats.gold], [extra, mats.furniture]] });
    block(g, square(4), 33);
  }
  { // Guardhouse instead of the plain block of the map.
    const b = city.plot(575, 1617), d = new Detail(), signs = [], extra = [], stone = [], bronze = [];
    if (b) { b.hidden = true; b.h = 9; }
    guardhouse(d, signs, extra, stone, bronze);
    const g = put('guardhouse', 565.9, 1614.2, -1.218, { d, signs, lists: [[[...extra, ...stone], mats.furniture]], casts: bronze });
    block(g, [[1.8, 18.1], [8.2, 18.4], [8.2, 17.8], [1.8, 17.5]], 1); block(g, [[12, 18.3], [17.2, 18.5], [21.6, 13], [21.1, 12.7], [17, 17.8], [12, 17.7]], 1); block(g, [[3.6, 15.5], [5.8, 15.5], [5.8, 13.4], [3.6, 13.4]], 3.5); block(g, [[5.7, 0.9], [8, 3.2], [12.2, 3.2], [14.5, 0.9], [14.5, -1], [5.7, -1]], 8);
  }
  { // Chkalov looks at the city, his back to the river; the pedestal stands square to the bridge.
    const d = new Detail(), signs = [], bronze = [];
    pilot(d, signs, bronze);
    const [figure, ...belt] = bronze, g = put('chkalov', 442, 1712, PI + 0.363, { d, signs, lists: [[belt, mats.furniture]], casts: [figure] });
    block(g, square(2.3), 13);
  }
  { // Footbridge between the banks.
    const a = new THREE.Vector2(455, 1769), b = new THREE.Vector2(528, 1961), white = [], far = [], lamp = [];
    const { z3 } = bridge(a.distanceTo(b), white, far, lamp), g = put('footbridge', a.x, a.y, Math.atan2(b.x - a.x, b.y - a.y), { lists: [[white, mats.plain], [far, mats.plain], [lamp, mats.bulb, false]] });
    block(g, [[-3.7, 0], [3.7, 0], [3.7, z3], [-3.7, z3]], 7.7);
    for (const k of [1, -1]) for (const z of [-10.2, -6.6]) for (let i = 0; i < 4; i++) { const x = k * (5.6 + 2.6 * i); block(g, [[x - 0.5, z + 0.5], [x + 0.5, z + 0.5], [x + 0.5, z - 0.5], [x - 0.5, z - 0.5]], 5.3); }
  }
  return out;
}
