// Yards of the district round «Город еды»: drives, marked bays with cars, playgrounds, courts, benches, fences.
// Houses, roads, paths, lawns and trees come from the map; what stands between them is filled in by rules and never touches them.
import * as THREE from 'three';
import { Mesher, TILE } from './city.js';
import { carMats, merge, parkedGeometry } from './models.js';
import { shared } from './look.js';

const X0 = 4330, Z0 = -7120, X1 = 5420, Z1 = -5630, CELL = 0.5, NX = (X1 - X0) / CELL, NZ = (Z1 - Z0) / CELL;
const INNER = [4350, -7100, 5400, -5650];
// What a cell of the plan holds.
const HOUSE = 1, ROAD = 2, WALK = 4, SIDE = 8, TREE = 16, AREA = 32, KEEP = 64, TAKEN = 128, ALL = 255;
const SEE = 500, SMALL = 220, LOW = 150, NEAR = 32, NEAR_MAX = 18, HALF = TILE / 2;
// Seen from afar; what lies low is drawn only within LOW metres and without shadows, the rest within SMALL.
const FAR = new Set(['bins', 'net', 'hoop', 'shelter', 'flag', 'lorry', 'booth', 'play', 'spiral', 'tram']), FLAT = new Set(['kerb', 'fence', 'hedge', 'bollard']);

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const mat = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, n = 6, top = r) => new THREE.CylinderGeometry(top, r, h, n);
/** Box without bottom and ends, for long rows; `thin` keeps only front and back. */
const rail = (w, h, d, thin = false) => { const g = box(w, h, d), i = [...g.index.array]; g.setIndex(thin ? i.slice(24) : [...i.slice(12, 18), ...i.slice(24)]); return g; };
const tone = (c => k => c[k] ||= new THREE.Color(k))({});

const RED = '#c8342b', YELLOW = '#eab420', GREEN = '#3c9440', BLUE = '#2b66b0', IRON = '#3a4147', WOOD = '#9a6b42', STEEL = '#9aa2a8', WHITE = '#e6e7e4';

/** A place on the ground: u runs along the angle, v to the left of it. */
class Frame {
  constructor(x, z, ux, uz) { const l = Math.hypot(ux, uz) || 1; Object.assign(this, { x, z, ux: ux / l, uz: uz / l }); this.yaw = Math.atan2(-this.uz, this.ux); }
  at(u, v) { return [this.x + this.ux * u + this.uz * v, this.z + this.uz * u - this.ux * v]; }
  rect(u0, u1, v0, v1) { return [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)]; }
  moved(u, v) { const [x, z] = this.at(u, v); return new Frame(x, z, this.ux, this.uz); }
}

/** Plan of the district in half-metre cells. */
class Plan {
  constructor() { this.g = new Uint8Array(NX * NZ); }
  get(x, z) { const i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? KEEP : this.g[j * NX + i]; }
  line(ax, az, bx, bz, r, bit) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 15) || 1;
    for (let k = 0; k < n; k++) this.#piece(ax + (bx - ax) * k / n, az + (bz - az) * k / n, ax + (bx - ax) * (k + 1) / n, az + (bz - az) * (k + 1) / n, r, bit);
  }
  #piece(ax, az, bx, bz, r, bit) {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((Math.max(ax, bx) + r - X0) / CELL)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.floor((Math.max(az, bz) + r - Z0) / CELL));
    const dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = X0 + (i + 0.5) * CELL - ax, z = Z0 + (j + 0.5) * CELL - az, t = Math.min(Math.max((x * dx + z * dz) / q, 0), 1);
      if ((x - dx * t) ** 2 + (z - dz * t) ** 2 <= r * r) this.g[j * NX + i] |= bit;
    }
  }
  /** Outline [x, z, x, z…] with everything inside, widened by r. */
  fill(p, r, bit) {
    const n = p.length;
    let a = 1e9, b = -1e9;
    for (let i = 1; i < n; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); }
    for (let j = Math.max(0, Math.floor((a - Z0) / CELL)); j <= Math.min(NZ - 1, Math.floor((b - Z0) / CELL)); j++) {
      const z = Z0 + (j + 0.5) * CELL, cuts = [];
      for (let i = 0, k = n - 2; i < n; k = i, i += 2) if (p[i + 1] > z !== p[k + 1] > z) cuts.push((p[k] - p[i]) * (z - p[i + 1]) / (p[k + 1] - p[i + 1]) + p[i]);
      cuts.sort((u, v) => u - v);
      for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.round((cuts[c] - X0) / CELL)); i < Math.min(NX, Math.round((cuts[c + 1] - X0) / CELL)); i++) this.g[j * NX + i] |= bit;
    }
    if (r) for (let i = 0, k = n - 2; i < n; k = i, i += 2) this.line(p[k], p[k + 1], p[i], p[i + 1], r, bit);
  }
  clear(f, u0, u1, v0, v1, mask = ALL) {
    const n = Math.max(1, Math.ceil((u1 - u0) / 0.45)), m = Math.max(1, Math.ceil((v1 - v0) / 0.45));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [x, z] = f.at(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j / m); if (this.get(x, z) & mask) return false; }
    return true;
  }
  take(f, u0, u1, v0, v1, bit = TAKEN) { this.fill(f.rect(u0, u1, v0, v1).flat(), 0, bit); }
  /** Widest free rectangle round the middle of f, up to L × W; returns [u0, u1, v0, v1] or null. */
  grow(f, L, W, start = 3) {
    const r = [-start, start, -start, start], open = [1, 1, 1, 1];
    if (!this.clear(f, ...r)) return null;
    while (open.some(Boolean)) for (let k = 0; k < 4; k++) {
      if (!open[k]) continue;
      if ((k < 2 ? r[1] - r[0] >= L : r[3] - r[2] >= W)) { open[k] = 0; continue; }
      const q = [...r], s = k % 2 ? 1 : -1; q[k] += s;
      const edge = [...q]; edge[k % 2 ? k - 1 : k + 1] = r[k];
      if (this.clear(f, ...edge)) r[k] = q[k]; else open[k] = 0;
    }
    return r;
  }
}

// ---------------------------------------------------------------- equipment

/** Small models, each a single geometry with colours; x is the long side, y = 0 the ground. */
function models() {
  const G = list => { const g = merge(list); return { p: g.attributes.position.array, n: g.attributes.normal.array, c: g.attributes.color.array }; };
  const posts = (xs, zs, h, r, c) => xs.flatMap(x => zs.map(z => [cyl(r, h, 6), mat(x, h / 2, z), c]));
  const roof = (w, y, c) => [cyl(w * 0.75, w * 0.62, 4, 0.04), mat(0, y, 0, 0, Math.PI / 4), c];
  const move = (list, x, z) => list.map(([g, m, c]) => [g, mat(x, 0, z).multiply(m), c]);
  const tower = (h, top, side) => [...posts([-0.75, 0.75], [-0.75, 0.75], h + 1.95, 0.06, YELLOW), [box(1.5, 0.1, 1.5), mat(0, h, 0), WOOD], roof(2, h + 2.5, top), [box(0.06, 0.75, 1.4), mat(-0.75, h + 0.45, 0), side], [box(1.4, 0.75, 0.06), mat(0, h + 0.45, -0.75), side]];
  const slope = (h, l) => Math.atan2(h, l);
  const slide = (h, l, c) => { const a = slope(h - 0.25, l), s = Math.hypot(h, l); return [[box(s, 0.06, 0.6), mat(0.75 + l / 2, (h + 0.25) / 2, 0, 0, 0, -a), c], ...[-0.32, 0.32].map(z => [box(s, 0.24, 0.05), mat(0.75 + l / 2, (h + 0.25) / 2 + 0.12, z, 0, 0, -a), YELLOW]), [box(0.6, 0.05, 0.6), mat(0.95 + l, 0.25, 0), c]]; };
  const arc = (r, t, c, m, part = Math.PI, n = 10) => [new THREE.TorusGeometry(r, t, 5, n, part), m, c];
  const swingFrame = (l, h) => [...[-l / 2, l / 2].flatMap(x => [-1, 1].map(k => [cyl(0.05, h * 1.08, 6), mat(x, h / 2, k * 0.55, k * -0.46), k > 0 ? RED : BLUE])), [cyl(0.055, l + 0.3, 6), mat(0, h, 0, 0, 0, Math.PI / 2), GREEN]];
  const seat = (x, h, c, tilt = 0) => [[box(0.5, 0.05, 0.22), mat(x, 0.5, 0), c], ...[-0.22, 0.22].map(k => [box(0.02, h - 0.5, 0.02), mat(x + k, (h + 0.5) / 2, 0), IRON])];
  const bin = (x, c) => [[box(1.15, 1.05, 0.95), mat(x, 0.65, 0), c], [box(1.2, 0.08, 1.0), mat(x, 1.22, 0), IRON]];
  const shelterPost = [-2.6, 0, 2.6];
  const truck = (c, l) => [
    [box(2.44, 2.55, l), mat(0, 2.3, 0), '#ffffff'], [box(2.3, 0.25, l), mat(0, 0.95, 0), IRON], [box(2.3, 2.15, 1.9), mat(0, 1.75, -l / 2 - 1.5), c], [box(2.32, 0.8, 0.1), mat(0, 2.2, -l / 2 - 2.44), '#151b20'], [box(2.34, 0.6, 0.9), mat(0, 2.2, -l / 2 - 1.75), '#151b20'],
    [box(2.3, 0.45, 0.16), mat(0, 0.7, -l / 2 - 2.5), '#23272b'], ...[-0.8, 0.8].map(x => [box(0.36, 0.2, 0.06), mat(x, 0.85, -l / 2 - 2.58), '#e9edf0']), ...[-0.9, 0.9].map(x => [box(0.3, 0.18, 0.06), mat(x, 0.9, l / 2 + 0.02), '#8a1414']), [box(0.04, 2.4, 0.03), mat(0, 2.3, l / 2 + 0.01), STEEL],
    ...[-l / 2 - 1.4, l / 2 - 2.2, l / 2 - 1.05].flatMap(z => [-1, 1].map(k => [cyl(0.48, 0.32, 12), mat(k * 1.02, 0.48, z, 0, 0, Math.PI / 2), '#17181a']))];
  return {
    play: G([...tower(1.5, RED, GREEN), ...slide(1.5, 2.3, BLUE), ...move(tower(1.15, GREEN, RED), -2.9, 0), [box(1.5, 0.08, 0.9), mat(-1.45, 1.3, 0, 0, 0, 0.16), WOOD], ...[-0.45, 0.45].flatMap(z => [0.35, 0.75].map(y => [box(1.5, 0.05, 0.05), mat(-1.45, 1.35 + y, z, 0, 0, 0.16), BLUE])),
      ...[0, 1, 2, 3].map(i => [box(0.5, 0.06, 0.8), mat(-3.75 - i * 0.3, 1 - i * 0.26, 0), i % 2 ? YELLOW : RED]), [cyl(0.05, 2.9, 6), mat(0, 1.45, 1.15), RED], [box(0.06, 0.06, 0.5), mat(0, 2.85, 0.95), RED]]),
    spiral: G([...tower(2, YELLOW, BLUE), ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.62; return [box(0.75, 0.1, 0.85), mat(0.95 + Math.sin(a) * 1.05, 1.9 - i * 0.2, Math.cos(a) * 1.05 - 0.1, 0.18, a, 0), YELLOW]; }), [cyl(0.07, 2.4, 6), mat(0.95, 1.2, -0.1), IRON],
      ...Array.from({ length: 6 }, (_, i) => [cyl(0.025, 1.3, 5), mat(-0.8 - (5 - i) * 0.16, 0.25 + i * 0.33, 0, Math.PI / 2), i % 2 ? RED : GREEN]), ...[-0.65, 0.65].map(z => [cyl(0.04, 2.25, 5), mat(-1.25, 1.02, z, 0, 0, -0.45), RED])]),
    swing: G([...swingFrame(3.2, 2.3), ...seat(-0.75, 2.3, YELLOW), ...seat(0.75, 2.3, RED)]),
    nest: G([...swingFrame(2.4, 2.5), [new THREE.TorusGeometry(0.55, 0.07, 5, 14), mat(0, 0.55, 0, Math.PI / 2), BLUE], [cyl(0.5, 0.03, 10), mat(0, 0.53, 0), IRON], ...[-0.5, 0.5].flatMap(x => [[cyl(0.015, 2, 4), mat(x * 0.95, 1.5, 0, 0, 0, x * 0.25), IRON]])]),
    carousel: G([[cyl(1.05, 0.08, 16), mat(0, 0.25, 0), BLUE], [cyl(0.07, 0.95, 8), mat(0, 0.5, 0), IRON], [new THREE.TorusGeometry(0.95, 0.03, 5, 18), mat(0, 0.85, 0, Math.PI / 2), YELLOW], ...[0, 1, 2, 3].flatMap(i => { const a = i * Math.PI / 2; return [[cyl(0.025, 0.65, 5), mat(Math.cos(a) * 0.95, 0.55, Math.sin(a) * 0.95), YELLOW], [box(0.5, 0.05, 0.3), mat(Math.cos(a) * 0.65, 0.5, Math.sin(a) * 0.65, 0, -a), i % 2 ? RED : GREEN]]; })]),
    dome: G([0, 1, 2, 3].flatMap(i => [arc(1.7, 0.035, [RED, BLUE, YELLOW, GREEN][i], mat(0, 0, 0, 0, i * Math.PI / 4))]).concat([0.75, 1.35].map(y => [new THREE.TorusGeometry(Math.sqrt(1.7 ** 2 - y * y), 0.03, 5, 16), mat(0, y, 0, Math.PI / 2), YELLOW]))),
    bars: G([...posts([-1.4, 0, 1.4], [0], 2.4, 0.05, BLUE), ...[[-0.7, 2.3], [0.7, 1.9]].map(([x, y]) => [cyl(0.03, 1.4, 6), mat(x, y, 0, 0, 0, Math.PI / 2), YELLOW]), ...[0.4, 0.8, 1.2, 1.6, 2].map(y => [cyl(0.025, 1.4, 5), mat(-0.7, y, 0, 0, 0, Math.PI / 2), RED])]),
    sand: G([...[-1.5, 1.5].flatMap(k => [[box(3.2, 0.3, 0.16), mat(0, 0.15, k), k > 0 ? RED : BLUE], [box(0.16, 0.3, 3.2), mat(k, 0.15, 0), k > 0 ? YELLOW : GREEN]]), [cyl(0.07, 2.1, 6), mat(0, 1.05, 0), WOOD], [cyl(1.25, 0.5, 10, 0.06), mat(0, 2.25, 0), RED]]),
    rocker: G([[new THREE.TorusGeometry(0.11, 0.035, 5, 10), mat(0, 0.12, 0, Math.PI / 2), IRON], [cyl(0.1, 0.4, 6), mat(0, 0.25, 0), IRON], [box(0.85, 0.42, 0.22), mat(0, 0.66, 0), GREEN], [box(0.3, 0.42, 0.2), mat(0.42, 0.98, 0, 0, 0, -0.3), YELLOW], [box(0.05, 0.05, 0.6), mat(0.25, 0.98, 0), RED]]),
    tram: G([...[-2.5, 0, 2.5].flatMap((x, i) => [[box(2.1, 0.75, 1.3), mat(x, 0.6, 0), [GREEN, WHITE, RED][i]], [box(2.2, 0.08, 1.45), mat(x, 1.95, 0), [GREEN, YELLOW, GREEN][i]], ...posts([x - 0.95, x + 0.95], [-0.6, 0.6], 1.95, 0.04, WHITE), ...[-0.6, 0.6].map(k => [cyl(0.24, 1.36, 10), mat(x + k, 0.24, 0, Math.PI / 2), IRON])]), [box(0.5, 0.9, 1.1), mat(3.75, 0.65, 0, 0, 0, 0.18), WHITE]]),
    bench: G([[box(1.8, 0.06, 0.42), mat(0, 0.45, 0), WOOD], [box(1.8, 0.34, 0.05), mat(0, 0.78, 0.22, -0.18), WOOD], ...[-0.7, 0.7].flatMap(x => [[box(0.06, 0.45, 0.4), mat(x, 0.22, 0), IRON], [box(0.05, 0.5, 0.05), mat(x, 0.68, 0.22, -0.18), IRON]]), [cyl(0.19, 0.6, 8, 0.23), mat(1.35, 0.32, 0.05), '#4c5358']]),
    table: G([[box(1.9, 0.06, 0.75), mat(0, 0.74, 0), WOOD], ...[-0.85, 0.85].map(k => [box(1.9, 0.05, 0.3), mat(0, 0.44, k), WOOD]), ...[-0.7, 0.7].flatMap(x => [[box(0.08, 0.72, 0.6), mat(x, 0.36, 0), IRON], [box(0.08, 0.06, 1.9), mat(x, 0.38, 0), IRON]])]),
    bins: G([[box(7.4, 0.12, 3), mat(0, 0.06, 0), '#8b8d8c'], [box(7.4, 1.6, 0.06), mat(0, 0.95, 1.45), '#5d7f52'], ...[-3.67, 3.67].map(x => [box(0.06, 1.6, 2.9), mat(x, 0.95, 0), '#5d7f52']), ...posts([-3.62, 0, 3.62], [1.4], 2.4, 0.05, IRON), ...posts([-3.62, 3.62], [-1.3], 2.2, 0.05, IRON), [box(7.8, 0.08, 3.3), mat(0, 2.35, 0, 0.06), '#76807a'],
      ...move([...bin(-2.6, GREEN), ...bin(-1.3, GREEN), ...bin(0, BLUE), ...bin(1.3, GREEN), ...bin(2.6, YELLOW)], 0, 0.55)]),
    // Two-metre pieces, centred.
    fence: G([[box(0.07, 0.56, 0.07), mat(-1, 0.28, 0), '#ffffff'], [rail(2, 0.05, 0.04), mat(0, 0.5, 0), '#ffffff'], [rail(2, 0.04, 0.03, true), mat(0, 0.2, 0), '#ffffff'], ...[-0.5, 0, 0.5].map(x => [rail(0.04, 0.5, 0.03, true), mat(x, 0.25, 0), '#ffffff'])]),
    kerb: G([[rail(2, 0.14, 0.16), mat(0, 0.07, 0), '#a9a9a5']]),
    hedge: G([[box(2, 0.62, 0.7), mat(0, 0.31, 0), '#4f5338'], [box(1.9, 0.14, 0.5), mat(0, 0.69, 0), '#5d6044']]),
    net: G([[box(0.08, 3.2, 0.08), mat(-1, 1.6, 0), '#2f6b48'], ...[0.08, 1, 2, 3.15].map(y => [rail(2, 0.045, 0.03, y < 3), mat(0, y, 0), '#2f6b48']), ...Array.from({ length: 7 }, (_, i) => [rail(0.018, 3.1, 0.018, true), mat(-0.75 + i * 0.25, 1.6, 0), '#4f8163'])]),
    wall: G([[box(2, 1.9, 0.05), mat(0, 1.05, 0), '#aeb6ba'], [cyl(0.05, 2.1, 5), mat(-1, 1.05, 0), IRON]]),
    hoop: G([[cyl(0.08, 3.4, 6), mat(0, 1.7, 0), IRON], [box(0.08, 0.08, 1), mat(0, 3.3, 0.5), IRON], [box(1.8, 1.05, 0.05), mat(0, 3.4, 1), WHITE], [box(0.6, 0.45, 0.02), mat(0, 3.25, 1.035), RED], [new THREE.TorusGeometry(0.23, 0.02, 4, 12), mat(0, 3.02, 1.28, Math.PI / 2), RED],
      ...[-1.5, 1.5].map(x => [cyl(0.05, 2, 6), mat(x, 1, 1.1), WHITE]), [cyl(0.05, 3, 6), mat(0, 2, 1.1, 0, 0, Math.PI / 2), WHITE]]),
    shelter: G([...posts(shelterPost, [-1.1, 1.1], 2.3, 0.05, IRON), ...[-1, 1].map(k => [box(5.5, 0.07, 1.35), mat(0, 2.42, k * 0.62, k * 0.16), '#2f62ad']), [box(5.3, 0.06, 0.05), mat(0, 1, 1.1), STEEL], [box(5.3, 0.06, 0.05), mat(0, 1, -1.1), STEEL],
      ...[-0.55, 0.55].flatMap(z => Array.from({ length: 11 }, (_, i) => { const x = -2.3 + i * 0.44; return [[box(0.03, 0.5, 0.5), mat(x, 0.72, z), STEEL], [box(0.42, 0.03, 0.5), mat(x, 0.5, z), STEEL]]; }).flat()), ...[-0.55, 0.55].map(z => [box(4.8, 0.05, 0.05), mat(0, 0.98, z + 0.27), YELLOW])]),
    flag: G([[cyl(0.09, 9, 8, 0.05), mat(0, 4.5, 0), WHITE], [cyl(0.3, 0.12, 8), mat(0, 0.06, 0), '#8b8d8c'], ...[0, 1, 2, 3].map(i => [box(0.36, 2.6, 0.02), mat(0.24 + i * 0.35, 7.5, Math.sin(i * 1.5) * 0.06, 0, [0.25, -0.12, -0.3, 0.1][i]), '#ffffff'])]),
    bollard: G([[cyl(0.11, 0.75, 8), mat(0, 0.37, 0), YELLOW], [cyl(0.115, 0.14, 8), mat(0, 0.58, 0), IRON]]),
    lorry: G(truck('#ffffff', 6.4)), pallet: G([...[0, 1, 2, 3].map(i => [box(1.2, 0.12, 0.8), mat(0, 0.08 + i * 0.16, 0), i % 2 ? '#8a6a47' : '#a27c53']), [box(1.05, 0.8, 0.7), mat(0, 1.02, 0), '#b9a37c']]),
    gate: G([[box(0.5, 1.15, 0.4), mat(0, 0.57, 0), RED], ...[0, 1, 2, 3, 4, 5].map(i => [box(0.8, 0.1, 0.05), mat(0.55 + i * 0.8, 1, 0.1), i % 2 ? RED : WHITE])]),
    booth: G([[box(2.4, 2.5, 2), mat(0, 1.25, 0), '#d4d6d3'], [box(2.44, 0.8, 1.4), mat(0, 1.6, 0), '#27323a'], [box(1.6, 0.8, 2.04), mat(0, 1.6, 0), '#27323a'], [box(2.8, 0.14, 2.4), mat(0, 2.57, 0), BLUE]]),
  };
}

/** Plain parked car for the distance. */
function plainCar() {
  const P = [], C = [], quad = (a, b, c, d, t) => { const k = tone(t); for (const q of [a, b, c, a, c, d]) { P.push(...q); C.push(k.r, k.g, k.b); } };
  const body = [[-2.14, 0.3, 0.62], [-2.05, 0.28, 0.76], [-1, 0.26, 0.9], [1.35, 0.26, 0.96], [2.08, 0.28, 0.95], [2.15, 0.34, 0.7]], w = [0.66, 0.8, 0.85, 0.85, 0.8, 0.72];
  for (let i = 0; i + 1 < body.length; i++) {
    const [z, l, h] = body[i], [y, m, g] = body[i + 1], a = w[i], b = w[i + 1];
    quad([-a * 0.92, h, z], [-b * 0.92, g, y], [b * 0.92, g, y], [a * 0.92, h, z], '#ffffff');
    for (const k of [1, -1]) { const q = [[k * a, l, z], [k * a * 0.92, h, z], [k * b * 0.92, g, y], [k * b, m, y]]; if (k < 0) q.reverse(); quad(...q, '#ffffff'); }
  }
  quad([0.66, 0.3, -2.14], [-0.66, 0.3, -2.14], [-0.6, 0.62, -2.14], [0.6, 0.62, -2.14], '#22262a'); quad([-0.72, 0.34, 2.15], [0.72, 0.34, 2.15], [0.66, 0.7, 2.15], [-0.66, 0.7, 2.15], '#ffffff');
  for (const k of [1, -1]) { quad([k * 0.62 + 0.15, 0.62, -2.15], [k * 0.62 - 0.15, 0.62, -2.15], [k * 0.6 - 0.15, 0.74, -2.12], [k * 0.6 + 0.15, 0.74, -2.12], '#cfd6da'); quad([k * 0.62 - 0.16, 0.7, 2.155], [k * 0.62 + 0.16, 0.7, 2.155], [k * 0.62 + 0.14, 0.86, 2.13], [k * 0.62 - 0.14, 0.86, 2.13], '#7a1212'); }
  const A = [[-0.74, 0.93, -1.02], [0.74, 0.93, -1.02], [0.74, 0.97, 1.6], [-0.74, 0.97, 1.6]], B = [[-0.55, 1.41, -0.26], [0.55, 1.41, -0.26], [0.55, 1.41, 0.84], [-0.55, 1.41, 0.84]], ink = '#15191d';
  quad(A[1], A[0], B[0], B[1], ink); quad(A[2], A[1], B[1], B[2], ink); quad(A[3], A[2], B[2], B[3], ink); quad(A[0], A[3], B[3], B[0], ink); quad(B[0], B[3], B[2], B[1], '#ffffff');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const hub = [-1.36, 1.3].flatMap(z => [1, -1].map(k => [new THREE.CircleGeometry(0.31, 8), mat(k * 0.868, 0.31, z, 0, k * Math.PI / 2), '#161616']));
  const wheels = merge(hub), all = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) all.setAttribute(k, new THREE.Float32BufferAttribute([...g.attributes[k].array, ...wheels.attributes[k].array], 3));
  return all;
}

// ---------------------------------------------------------------- building

/** Fills the yards. Call once, before the city tiles are made: trees, lamps and obstacles are added to them. */
export function buildYards(city, scene, mats) {
  const plan = new Plan(), kit = models(), tiles = new Map(), cars = [], marks = [], stats = {};
  const inner = (x, z) => x > INNER[0] && x < INNER[2] && z > INNER[1] && z < INNER[3];
  const tile = (x, z) => {
    const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    if (!tiles.has(key)) { const [i, j] = key.split(',').map(Number); tiles.set(key, { i, j, drive: new Mesher(), pave: new Mesher(), line: new Mesher(), tint: new Mesher(), heap: new Mesher(), low: new Map(), near: new Map(), far: new Map(), cars: new Map() }); }
    return tiles.get(key);
  };
  const count = k => { stats[k] = (stats[k] || 0) + 1; };

  // ---- flat things
  const poly = (layer, pts, color) => {
    let a = 0;
    for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) a += pts[k][0] * pts[i][1] - pts[i][0] * pts[k][1];
    const m = tile(...pts[0])[layer], c = color && tone(color), v = pts.map(([x, z]) => m.vertex(x, 0, z, 0, 1, 0, c));
    for (let i = 2; i < v.length; i++) a < 0 ? m.tri(v[0], v[i - 1], v[i]) : m.tri(v[0], v[i], v[i - 1]);
  };
  const rect = (layer, f, u0, u1, v0, v1, color) => poly(layer, f.rect(u0, u1, v0, v1), color);
  const round = (layer, f, u, v, ru, rv, color, n = 20) => poly(layer, Array.from({ length: n }, (_, i) => f.at(u + Math.cos(i / n * Math.PI * 2) * ru, v + Math.sin(i / n * Math.PI * 2) * rv)), color);
  const strip = (layer, f, a, b, w, color) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; poly(layer, [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(q => f.at(...q)), color); };
  const ring = (layer, f, u, v, r, w, color, from = 0, to = Math.PI * 2, n = 18) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; poly(layer, [[a, r - w / 2], [a, r + w / 2], [b, r + w / 2], [b, r - w / 2]].map(([t, q]) => f.at(u + Math.cos(t) * q, v + Math.sin(t) * q)), color); } };
  const frameLine = (f, u0, u1, v0, v1, w, color) => { for (const q of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]]) strip('tint', f, ...q, w, color); };

  // ---- standing things
  /** Copies a model into the tile; `turn` is extra rotation, `k` stretches it along x, `tint` colours the white parts. */
  const put = (name, f, u, v, turn = 0, k = 1, tint = null) => {
    const g = kit[name], [x, z] = f.at(u, v), set = tile(x, z)[FAR.has(name) ? 'far' : FLAT.has(name) ? 'low' : 'near'], key = Math.floor(x / HALF) + ',' + Math.floor(z / HALF), t = set.get(key) || set.set(key, { p: [], n: [], c: [] }).get(key), yaw = f.yaw + turn, c = Math.cos(yaw), s = Math.sin(yaw), q = tint && tone(tint);
    for (let i = 0; i < g.p.length; i += 3) {
      const a = g.p[i] * k, b = g.p[i + 2], m = g.n[i], n = g.n[i + 2], white = q && g.c[i] > 0.99 && g.c[i + 1] > 0.99;
      t.p.push(x + a * c + b * s, g.p[i + 1], z - a * s + b * c); t.n.push(m * c + n * s, g.n[i + 1], n * c - m * s);
      white ? t.c.push(q.r, q.g, q.b) : t.c.push(g.c[i], g.c[i + 1], g.c[i + 2]);
    }
  };
  /** Row of two-metre pieces from a to b. */
  const row = (name, f, a, b, tint) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2)), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) put(name, f, a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n, turn, l / n / 2, tint);
  };
  /** Obstacle without a picture of its own. */
  const block = (f, u0, u1, v0, v1, h) => {
    const p = new Float32Array(f.rect(u0, u1, v0, v1).flat()), xs = [p[0], p[2], p[4], p[6]], zs = [p[1], p[3], p[5], p[7]], i = Math.floor(f.at((u0 + u1) / 2, 0)[0] / TILE), [cx, cz] = f.at((u0 + u1) / 2, (v0 + v1) / 2), key = [Math.floor(cx / TILE), Math.floor(cz / TILE)];
    if (!city.tiles.has(key.join())) return;
    city.solids(...key); city.tiles.get(key.join()).solid.push({ kind: 3, h, p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], hidden: true, yard: true });
    return i;
  };
  const note = (kind, f, u0, u1, v0, v1) => { marks.push({ kind, p: f.rect(u0, u1, v0, v1) }); count(kind); };
  const tree = (f, u, v) => { const [x, z] = f.at(u, v), t = city.tiles.get(Math.floor(x / TILE) + ',' + Math.floor(z / TILE)); if (t) { t.trees.push(x, z); marks.push({ kind: 'tree', p: f.rect(u - 0.3, u + 0.3, v - 0.3, v + 0.3) }); count('tree'); } };
  /** Lamp post with its head over (+u) when turn is zero. */
  const lamp = (f, u, v, turn = 0) => { const [x, z] = f.at(u, v), t = city.tiles.get(Math.floor(x / TILE) + ',' + Math.floor(z / TILE)); if (t) { t.lamps.push(x, z, f.yaw + turn + Math.PI); marks.push({ kind: 'lamp', p: f.rect(u - 0.15, u + 0.15, v - 0.15, v + 0.15) }); count('lamp'); } };
  const PAINT = ['#e8e8e6', '#e2e2df', '#9ea3a7', '#6f757a', '#34383d', '#1c1f22', '#7c2226', '#2b4c74', '#cbc4b2', '#4c6350', '#a33a22', '#5c7f9e'];
  const car = (f, u, v, turn, seed) => {
    const q = f.moved(u, v), yaw = f.yaw + turn + (hash(seed + 3) - 0.5) * 0.05, one = { x: q.x, z: q.z, yaw, c: PAINT[Math.floor(hash(seed) * PAINT.length)], k: hash(seed + 9) < 0.3 ? 1.13 : 1 };
    const g = new Frame(q.x, q.z, -Math.sin(yaw), -Math.cos(yaw));
    if (g.rect(-2.25, 2.25, -0.9, 0.9).some(([x, z]) => { const r = city.road(x, z, 0, 9); return r && r.over < 0.15; }) || cars.some(c => (c.x - q.x) ** 2 + (c.z - q.z) ** 2 < 4.4)) return;
    cars.push(one); const set = tile(q.x, q.z).cars, key = Math.floor(q.x / HALF) + ',' + Math.floor(q.z / HALF);
    (set.get(key) || set.set(key, []).get(key)).push(one); block(g, -2.2, 2.2, -0.88, 0.88, 1.4); note('car', g, -2.2, 2.2, -0.9, 0.9);
  };
  const heap = (f, u, v, r, h, seed) => {
    const [x, z] = f.at(u, v), m = tile(x, z).heap, N = 10, top = m.vertex(x, h, z, 0, 1, 0), rings = [[0.45, 0.78], [0.8, 0.36], [1.05, 0]];
    let prev = null;
    for (const [q, y] of rings) {
      const ids = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, k = 0.8 + hash(seed + i * 1.7 + q) * 0.35; return m.vertex(x + Math.cos(a) * r * q * k, h * y * (0.85 + hash(seed + i) * 0.3), z + Math.sin(a) * r * q * k * 0.8, Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6); });
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; prev ? (m.tri(prev[i], prev[j], ids[i]), m.tri(prev[j], ids[j], ids[i])) : m.tri(top, ids[j], ids[i]); }
      prev = ids;
    }
    count('heap');
  };

  // ---------------------------------------------------------------- the map on the plan
  const near = [], halls = [];
  for (let i = Math.floor(X0 / TILE); i <= Math.floor(X1 / TILE); i++) for (let j = Math.floor(Z0 / TILE); j <= Math.floor(Z1 / TILE); j++) {
    for (const b of city.solids(i, j)) {
      if (b.box[2] < X0 || b.box[0] > X1 || b.box[3] < Z0 || b.box[1] > Z1) continue;
      plan.fill(b.p, 0.8, HOUSE);
      if (b.hero?.style === 'hall') halls.push(b); else if (b.h >= 20 && b.h < 200) near.push(b);
    }
    const t = city.tiles.get(i + ',' + j);
    if (t) for (let k = 0; k < t.trees.length; k += 2) plan.line(t.trees[k], t.trees[k + 1], t.trees[k], t.trees[k + 1], 0.9, TREE);
    if (t) for (let k = 0; k < t.lamps.length; k += 3) plan.line(t.lamps[k], t.lamps[k + 1], t.lamps[k], t.lamps[k + 1], 0.6, TREE);
  }
  const lanes = new Set();
  for (let x = X0; x <= X1 + 60; x += 60) for (let z = Z0; z <= Z1 + 60; z += 60) for (const e of city.cells.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)) || []) lanes.add(e);
  for (const e of lanes) for (let k = 2; k < e.p.length; k += 2) {
    plan.line(e.p[k - 2], e.p[k - 1], e.p[k], e.p[k + 1], e.w / 2 + (e.cls < 7 ? 0.35 : 0.1), ROAD);
    if (e.cls < 7) plan.line(e.p[k - 2], e.p[k - 1], e.p[k], e.p[k + 1], e.w / 2 + 2.9, SIDE);
  }
  for (const { wide, p } of city.walks) for (let k = 2; k < p.length; k += 2) if (p[k] > X0 - 200 && p[k] < X1 + 200 && p[k + 1] > Z0 - 200 && p[k + 1] < Z1 + 200) plan.line(p[k - 2], p[k - 1], p[k], p[k + 1], wide ? 5.3 : 1.3, WALK);
  for (const a of city.areas) if (a.box[2] > X0 && a.box[0] < X1 && a.box[3] > Z0 && a.box[1] < Z1) plan.fill(a.p, 0.3, AREA);
  { // the food hall keeps its own yard
    const A = [4967.1, -6988.3], U = [-21.6, -23.5], V = [-23.6, 22.2];
    plan.fill([[-2.05, -1], [2.8, -1], [2.8, 2], [-2.05, 2]].flatMap(([u, v]) => [A[0] + U[0] * u + V[0] * v, A[1] + U[1] * u + V[1] * v]), 0, KEEP);
  }
  /** Distance to the nearest tall house, and that house. */
  const tall = (x, z) => {
    let best = [1e9, null];
    for (const b of near) {
      if (x < b.box[0] - 90 || x > b.box[2] + 90 || z < b.box[1] - 90 || z > b.box[3] + 90) continue;
      const p = b.p;
      for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) { const dx = p[i] - p[k], dz = p[i + 1] - p[k + 1], t = Math.min(Math.max(((x - p[k]) * dx + (z - p[k + 1]) * dz) / (dx * dx + dz * dz || 1), 0), 1), d = Math.hypot(p[k] + dx * t - x, p[k + 1] + dz * t - z); if (d < best[0]) best = [d, b]; }
    }
    return best;
  };
  /** Walls of a house as frames: u along the wall, v outwards. */
  const walls = b => {
    const p = b.p, n = p.length / 2, out = [];
    let a = 0;
    for (let k = 0, j = n - 1; k < n; j = k++) a += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1];
    for (let k = 0; k < n; k++) { let i = k, j = (k + 1) % n; if (a < 0) [i, j] = [j, i]; const l = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); if (l > 1) out.push({ l, f: new Frame(p[i * 2], p[i * 2 + 1], p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]) }); }
    return out;
  };
  const along = b => walls(b).reduce((m, w) => w.l > m.l ? w : m).f;

  // ---------------------------------------------------------------- «Лента» and the warehouses
  /** Asphalt in metre-wide strips wherever nothing else lies. */
  const apron = (f, u0, u1, v0, v1, holds) => {
    for (let v = v0; v < v1; v++) { let from = null; for (let u = u0; u <= u1; u++) { const [x, z] = f.at(u + 0.5, v + 0.5), ok = u < u1 && !(plan.get(x, z) & (AREA | KEEP | SIDE)) && !city.plot(x, z) && holds(x, z); if (ok && from === null) from = u; if (!ok && from !== null) { rect('drive', f, from, u, v, v + 1); from = null; } } }
  };
  const around = (list, r) => (x, z) => list.some(b => { if (x < b.box[0] - r || x > b.box[2] + r || z < b.box[1] - r || z > b.box[3] + r) return false; const p = b.p; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) { const dx = p[i] - p[k], dz = p[i + 1] - p[k + 1], t = Math.min(Math.max(((x - p[k]) * dx + (z - p[k + 1]) * dz) / (dx * dx + dz * dz || 1), 0), 1); if (Math.hypot(p[k] + dx * t - x, p[k + 1] + dz * t - z) < r) return true; } return false; });
  const lorry = (f, u, v, turn, seed) => {
    const q = f.moved(u, v), yaw = f.yaw + turn, g = new Frame(q.x, q.z, -Math.sin(yaw), -Math.cos(yaw));
    if (!plan.clear(g, -3.6, 6, -1.35, 1.35)) return false;
    put('lorry', g, 0, 0, -Math.PI / 2, 1, ['#dfe2e1', '#2f5f9e', '#c9ccca', '#9c3b2d', '#e6e3d8'][Math.floor(hash(seed) * 5)]);
    plan.take(g, -3.8, 6.2, -1.5, 1.5); block(g, -3.4, 5.9, -1.25, 1.25, 3.4); note('lorry', g, -3.3, 5.8, -1.25, 1.25); return true;
  };
  const shop = halls.find(b => b.hero.sign), stores = halls.filter(b => !b.hero.sign);
  if (shop) {
    const all = walls(shop).sort((a, b) => b.l - a.l), c = shop.hero.face, front = all.reduce((m, w) => { const d = w => -(w.f.uz * c[0] * -1 + w.f.ux * c[1]); return d(w) > d(m) ? w : m; });
    const f = front.f, l = front.l;
    const lot = [4958, -6905, 5023, -6968, 5071, -6890, 5008, -6863], within = (x, z) => { let odd = false; for (let i = 0, k = 6; i < 8; k = i, i += 2) if (lot[i + 1] > z !== lot[k + 1] > z && x < (lot[k] - lot[i]) * (z - lot[i + 1]) / (lot[k + 1] - lot[i + 1]) + lot[i]) odd = !odd; return odd; }, edge = around([shop], 24);
    apron(f, -60, l + 60, -130, 110, (x, z) => edge(x, z) || within(x, z)); // the shop and the car park of the map
    rect('pave', f, -2, l + 2, 0.6, 5.4);
    plan.take(f, l / 2 - 14, l / 2 + 14, 0, 7.5);
    for (const u of [6.5, l - 6.5]) if (plan.clear(f, u - 2.9, u + 2.9, 1.6, 4.6, ROAD | TAKEN | KEEP | WALK | TREE)) { put('shelter', f, u, 3.1); plan.take(f, u - 3, u + 3, 1.5, 4.7); block(f, u - 2.7, u + 2.7, 1.9, 4.3, 2.4); note('shelter', f, u - 2.7, u + 2.7, 1.9, 4.3); }
    for (let u = 1; u < l; u += 1.6) if (plan.clear(f, u - 0.1, u + 0.1, 5, 5.3, ROAD | KEEP)) { put('bollard', f, u, 5.15); count('bollard'); }
    // Flags between the long side and the street.
    const side = all.find(w => w !== front && w.l > 60 && plan.get(...w.f.at(w.l / 2, 45)) !== undefined && city.road(...w.f.at(w.l / 2, 28), 0, 20)?.e.cls < 6) || all[0];
    for (let i = 0, n = 0; i < 60 && n < 7; i++) { const u = side.l * 0.5 - 9 + n * 3 + Math.max(0, i - 30), v = 16 - i % 30 * 0.5; if (v > 3 && plan.clear(side.f, u - 0.4, u + 0.4, v - 0.4, v + 0.4)) { put('flag', side.f, u, v, 0, 1, n % 2 ? '#ffd21a' : '#1f4f9c'); plan.take(side.f, u - 0.5, u + 0.5, v - 0.5, v + 0.5); note('flag', side.f, u - 0.3, u + 0.3, v - 0.3, v + 0.3); n++; i = -1; if (n > 6) break; } }
  }
  if (stores.length) {
    const f = along(stores[0]), mid = f;
    apron(mid, -130, 150, -130, 130, around(stores, 11));
  }
  for (const b of halls) walls(b).forEach((w, wi) => {
    if (w.l < 15 || b === shop && w.f.uz * b.hero.face[0] - w.f.ux * b.hero.face[1] > -0.7 /* docks only at the back */) return;
    for (let u = 6, i = 0; u < w.l - 4; u += 11, i++) { // gates stand every 11 m, see hall() in facade.js
      const seed = b.box[0] + wi * 17 + i * 5.3;
      if (hash(seed) < (b === shop ? 0.35 : 0.5)) { if (!lorry(w.f, u, 4.9, Math.PI, seed) && hash(seed + 2) < 0.6) lorry(w.f, u + 3.5, 2.6, Math.PI / 2, seed); }
      for (let k = 0; k < 3; k++) { const a = u + 3.2 + k * 1.5; if (hash(seed + k + 7) < 0.55 && a < w.l - 1 && plan.clear(w.f, a - 0.6, a + 0.6, 1.25, 2.1)) { put('pallet', w.f, a, 1.6); plan.take(w.f, a - 0.7, a + 0.7, 0.9, 2.1); note('pallet', w.f, a - 0.6, a + 0.6, 1.2, 2); } }
    }
  });

  // ---------------------------------------------------------------- fronts of tall houses
  for (const b of near) {
    const all = walls(b).filter(w => w.l > 19);
    /** Free depth to the nearest drive in front of the wall. */
    const look = w => { let sum = 0, hits = 0; for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) for (let v = 1.5; v < 24; v += 0.5) { const q = plan.get(...w.f.at(w.l * t, v)); if (q & HOUSE) break; if (q & ROAD) { const r = city.road(...w.f.at(w.l * t, v), 0, 9); if (r?.e.cls === 7) { sum += v; hits++; } break; } } return hits > 2 ? sum / hits : 99; };
    for (const w of all) w.gap = look(w);
    for (const w of all) {
      const twin = all.find(q => q !== w && q.f.ux * w.f.ux + q.f.uz * w.f.uz < -0.95 && Math.abs((q.f.x - w.f.x) * w.f.uz - (q.f.z - w.f.z) * w.f.ux) < 26);
      if (w.gap > 23 || twin && (twin.used || twin.gap < w.gap)) continue;
      w.used = true;
      const f = w.f, gap = w.gap, back = gap >= 12.5 ? gap - 5.9 : gap, v1 = Math.max(back - 0.25, 2.2), v0 = Math.max(v1 - 2, 1), n = Math.max(1, Math.round(w.l / 24)), wallMask = ROAD | KEEP | TAKEN | TREE;
      const lawn = v0 - 0.2;
      // Pavement along the house in short pieces, so that it bends round whatever is in the way.
      for (let u = -1; u < w.l + 1; u += 2) if (plan.clear(f, u, u + 2, v0, v1, ROAD | KEEP | TAKEN)) { rect('pave', f, u, u + 2, v0, v1); if (plan.clear(f, u, u + 2, v0 - 0.3, v0, wallMask)) put('kerb', f, u + 1, v0 - 0.08); }
      const doors = Array.from({ length: n }, (_, i) => w.l * (i + 0.5) / n);
      doors.forEach((u, i) => {
        rect('pave', f, u - 1.6, u + 1.6, 0.05, v0);
        if (back < gap && plan.clear(f, u - 1.5, u + 1.5, v1, gap - 0.4, ROAD | KEEP | TAKEN)) { rect('pave', f, u - 1.5, u + 1.5, v1, gap + 0.2); plan.take(f, u - 1.5, u + 1.5, v1, gap); }
        count('entrance');
        if (lawn > 2.6) for (const k of [-1, 1]) { const a = u + k * 2.1; if (plan.clear(f, a - 0.5, a + 0.5, 1, 3, wallMask)) { rect('pave', f, a - 0.55, a + 0.55, 0.9, 3.2); put('bench', f, a, 1.95, k * -Math.PI / 2); note('bench', f, a - 0.35, a + 0.35, 0.9, 3.4); } }
        // Front gardens between the entrances.
        const a = i ? u - w.l / n + 3 : 1, e = u - 3, z = i === n - 1 ? [[a, e], [u + 3, w.l - 1]] : [[a, e]];
        if (lawn > 2.4) for (const [p, q] of z) if (q - p > 3) {
          const tint = [GREEN, YELLOW, BLUE][Math.floor(hash(b.box[0] + i) * 3)];
          for (let s = p; s + 1.99 < q; s += 2) if (plan.clear(f, s, s + 2, lawn - 0.5, lawn - 0.1, wallMask)) put('fence', f, s + 1, lawn - 0.3, 0, 1, tint);
          if (hash(b.box[1] + i) < 0.6) for (let s = p + 1; s + 2 < q; s += 2.05) if (plan.clear(f, s, s + 2, 1, 1.9, wallMask)) { put('hedge', f, s + 1, 1.45); count('hedge'); }
        }
      });
      plan.take(f, -1, w.l + 1, 0, v1 + 0.1);
    }
  }

  // ---------------------------------------------------------------- bays along the drives of the map
  const bay = 2.6, deep = 5.2;
  const park = (e, side) => {
    const spots = [];
    for (let s = 2.5; s + bay < e.len - 2; s += bay) {
      const q = city.at(e, s + bay / 2);
      let ok = inner(q.x, q.z) && q.y < 0.05;
      const f = new Frame(q.x, q.z, q.dx, q.dz), v0 = e.w / 2 + 0.05, v = side > 0 ? [v0 + 0.55, v0 + deep] : [-v0 - deep, -v0 - 0.55], far = ok && tall(...f.at(0, side * 5));
      ok &&= far[0] > 2.5 && (far[0] < 40 || around(halls, 75)(q.x, q.z)) && plan.clear(f, -bay / 2, bay / 2, ...v);
      spots.push(ok ? { f, v0, v } : null);
    }
    for (let i = 0; i < spots.length;) {
      if (!spots[i]) { i++; continue; }
      let j = i; while (j < spots.length && spots[j]) j++;
      let run = spots.slice(i, j); i = j;
      const green = Math.hypot(run[0].f.x - 4858, run[0].f.z + 6549) < 130 || around(halls, 60)(run[0].f.x, run[0].f.z);
      if (run.length < 3 || !green && hash(e.id + side * 3 + i) < 0.42) continue;
      const shopYard = around([shop].filter(Boolean), 75)(run[0].f.x, run[0].f.z), full = shopYard ? 0.5 : 0.5 + hash(e.id + side) * 0.25;
      run.forEach(({ f, v0, v }, k) => {
        const isle = run.length > 11 && k % 11 === 10 && k < run.length - 2, a = side * v0, z = side * (v0 + deep), [lo, hi] = a < z ? [a, z] : [z, a], seed = e.id * 31.7 + side * 7 + k * 1.9 + i;
        if (isle) { rect('pave', f, -bay / 2, bay / 2, lo, hi); for (const u of [-1.2, 1.2]) row('kerb', f, [u, lo + 0.4], [u, hi]); row('kerb', f, [-1.2, a + side * 0.4], [1.2, a + side * 0.4]); k % 22 === 10 ? lamp(f, 0, side * (v0 + 1.4), side * -Math.PI / 2) : tree(f, 0, side * (v0 + 2.8)); note('island', f, -1.3, 1.3, v[0], v[1]); }
        else {
          rect('drive', f, -bay / 2 - 0.05, bay / 2 + 0.05, lo - 0.1, hi);
          strip('line', f, [-bay / 2, a + side * 0.3], [-bay / 2, z], 0.11); if (k === run.length - 1 || !run[k + 1]) strip('line', f, [bay / 2, a + side * 0.3], [bay / 2, z], 0.11);
          put('kerb', f, 0, z + side * 0.05, 0, 1.3); count('bay');
          if (hash(seed) < full) car(f, (hash(seed + 4) - 0.5) * 0.3, side * (v0 + 2.75 + (hash(seed + 5) - 0.5) * 0.3), (side > 0 ? 0 : Math.PI) + (hash(seed + 6) < 0.72 ? 0 : Math.PI), seed);
        }
        plan.take(f, -bay / 2 - 0.1, bay / 2 + 0.1, v[0] - 0.1, v[1] + 0.1);
      });
      const end = run[run.length - 1];
      if (hash(e.id + i) < 0.5 && plan.clear(end.f, bay / 2 + 0.4, bay / 2 + 3.4, ...end.v)) { const u = bay / 2 + 1.9, v = side * (end.v0 + 2.9); heap(end.f, u, v, 1.5, 1 + hash(i) * 0.7, e.id + i); plan.take(end.f, bay / 2 + 0.3, bay / 2 + 3.5, ...end.v); }
    }
  };
  const service = [...lanes].filter(e => e.cls === 7 && !e.bridge && e.ha + e.hb === 0 && e.len > 11).sort((a, b) => b.len - a.len);
  for (const e of service) for (const side of hash(e.id) < 0.5 ? [1, -1] : [-1, 1]) park(e, side);

  // ---------------------------------------------------------------- waste sheds
  const sheds = [];
  for (const e of service) for (const side of [1, -1]) for (let s = 8; s < e.len - 8; s += 6) {
    const q = city.at(e, s), f = new Frame(q.x, q.z, q.dx * -side, q.dz * -side), v = e.w / 2 + 2.3; // v looks away from the drive
    const [x, z] = f.at(0, -v), g = new Frame(x, z, -f.ux, -f.uz);
    if (!inner(x, z) || sheds.some(k => Math.hypot(k[0] - x, k[1] - z) < 125) || !plan.clear(g, -4.2, 4.2, -1.5, 1.8)) continue;
    const d = tall(x, z)[0]; if (d < 16 || d > 45) continue;
    rect('drive', g, -4, 4, -2.4, 1.7); put('bins', g, 0, 0, Math.PI); plan.take(g, -4.4, 4.4, -2, 2); block(g, -3.75, 3.75, -1.5, 1.5, 2.3); note('bins', g, -3.75, 3.75, -1.5, 1.5); sheds.push([x, z]);
  }

  // ---------------------------------------------------------------- yards
  const PADS = ['#b4583f', '#5f9a4f', '#c9a13a', '#3f78a8', '#8d8f92'];
  const shade = (f, u, v, kind = 'tree') => { if (plan.clear(f, u - 0.4, u + 0.4, v - 0.4, v + 0.4, ALL & ~TAKEN)) kind === 'tree' ? tree(f, u, v) : lamp(f, u, v, kind); };
  const toys = ['play', 'swing', 'sand', 'spiral', 'carousel', 'nest', 'dome', 'rocker', 'bars', 'tram'], room = { play: [5.6, 2.6], spiral: [2.8, 2.8], swing: [2.4, 2.2], nest: [2, 2.2], carousel: [1.7, 1.7], dome: [2.2, 2.2], bars: [2, 1.2], sand: [2, 2], rocker: [1.1, 1], tram: [4.4, 1.5] };
  /** One piece of equipment on its soft pad. */
  const toy = (f, name, u, v, turn, seed) => {
    const [a, b] = room[name], col = PADS[Math.floor(hash(seed) * 4)];
    name === 'sand' ? rect('tint', f, u - 1.5, u + 1.5, v - 1.5, v + 1.5, '#cdb88c') : round('tint', f, u, v, a + 0.5, b + 0.6, col, 18);
    put(name, f, u, v, turn); note('toy', f, u - a * 0.7, u + a * 0.7, v - b * 0.7, v + b * 0.7);
    if (['play', 'spiral', 'tram'].includes(name)) block(f, u - (name === 'play' ? 3.9 : name === 'tram' ? 3.6 : 0.9), u + (name === 'tram' ? 3.9 : 1), v - 0.8, v + 0.8, 2);
  };
  /** Low fence round a place with gates in the middle of the long sides. */
  const hem = (f, [u0, u1, v0, v1], gates, tints) => {
    const mid = (u0 + u1) / 2, w = 1.6;
    let i = 0;
    const go = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5) return; const n = Math.round(l / 2); for (let k = 0; k < n; k++) put('fence', f, a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n, Math.atan2(b[1] - a[1], b[0] - a[0]), l / n / 2, tints[i++ % tints.length]); };
    for (const v of [v0, v1]) { go([u0, v], [mid - w, v]); go([mid + w, v], [u1, v]); }
    for (const u of [u0, u1]) gates ? (go([u, v0], [u, (v0 + v1) / 2 - w]), go([u, (v0 + v1) / 2 + w], [u, v1])) : go([u, v0], [u, v1]);
  };
  const playground = (f, r, seed) => {
    const [u0, u1, v0, v1] = [r[0] + 1, r[1] - 1, r[2] + 1, r[3] - 1], L = u1 - u0, W = v1 - v0, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    rect('pave', f, u0 + 0.5, u1 - 0.5, v0 + 0.5, v1 - 0.5);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) round('tint', f, mu + a * L * 0.25, mv + b * W * 0.25, L * 0.2, W * 0.19, PADS[Math.floor(hash(seed + a * 2 + b) * 4)], 22);
    hem(f, [u0, u1, v0, v1], false, [RED, YELLOW, GREEN, BLUE]);
    const cols = Math.max(1, Math.floor((L - 2) / 8.5)), rows = Math.max(1, Math.floor((W - 2) / 6.5));
    let n = Math.floor(hash(seed) * 3);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = u0 + 1 + (L - 2) * (i + 0.5) / cols, v = v0 + 1 + (W - 2) * (j + 0.5) / rows, name = !i && !j ? 'play' : i === cols - 1 && j === rows - 1 && cols > 1 ? 'spiral' : toys[1 + n++ % (toys.length - 1)], big = room[name][0] > 3;
      const pick = big && ((L - 2) / cols < 9 && name === 'tram') ? 'swing' : name;
      toy(f, pick, u, v, hash(seed + i + j * 3) < 0.5 ? 0 : Math.PI, seed + i * 3 + j);
    }
    for (let u = u0 + 4; u < u1 - 3; u += 9) for (const [v, t] of [[v0 + 1, Math.PI], [v1 - 1, 0]]) { if (Math.abs(u - mu) < 2.6) continue; put('bench', f, u, v, t); count('bench'); }
    for (const [u, v] of [[u0 - 0.5, v0 - 0.5], [u1 + 0.5, v1 + 0.5]]) shade(f, u, v, u < mu ? 0.6 : Math.PI + 0.6);
    note('playground', f, u0, u1, v0, v1);
  };
  const court = (f, r, seed) => {
    const mu = (r[0] + r[1]) / 2, mv = (r[2] + r[3]) / 2, L = Math.min(r[1] - r[0] - 1.6, 30), W = Math.min(r[3] - r[2] - 1.6, 17), g = f.moved(mu, mv), a = L / 2, b = W / 2, [field, edge] = [['#3f8a55', '#a8503a'], ['#2f6ea3', '#3f8a55'], ['#a8503a', '#3f7a50']][Math.floor(hash(seed) * 3)], line = '#eceee9';
    rect('tint', g, -a, a, -b, b, edge); rect('tint', g, -a + 1.3, a - 1.3, -b + 1.1, b - 1.1, field);
    frameLine(g, -a + 1.4, a - 1.4, -b + 1.2, b - 1.2, 0.12, line); strip('tint', g, [0, -b + 1.2], [0, b - 1.2], 0.12, line); ring('tint', g, 0, 0, 1.9, 0.12, line);
    for (const k of [-1, 1]) { const e = k * (a - 1.4), q = k * (a - 7); for (const v of [-2.2, 2.2]) strip('tint', g, [e, v], [q, v], 0.12, line); strip('tint', g, [q, -2.2], [q, 2.2], 0.12, line); ring('tint', g, q, 0, 2.2, 0.12, line, k > 0 ? Math.PI / 2 : -Math.PI / 2, k > 0 ? Math.PI * 1.5 : Math.PI / 2, 10); put('hoop', g, k * (a - 0.5), 0, k > 0 ? -Math.PI / 2 : Math.PI / 2); }
    row('net', g, [-a, b], [a, b]); row('net', g, [-a, -b], [-1.5, -b]); row('net', g, [1.5, -b], [a, -b]); row('net', g, [a, -b], [a, b]); row('net', g, [-a, b], [-a, -b]);
    for (const q of [[-a, a, b - 0.1, b + 0.1], [-a, -1.5, -b - 0.1, 0.1 - b], [1.5, a, -b - 0.1, 0.1 - b], [a - 0.1, a + 0.1, -b, b], [-a - 0.1, 0.1 - a, -b, b]]) block(g, ...q, 3);
    shade(g, -a - 0.6, -b - 0.6, 0.6); shade(g, a + 0.6, b + 0.6, Math.PI + 0.6);
    note('court', g, -a, a, -b, b);
  };
  const garden = (f, r, seed) => {
    const [u0, u1, v0, v1] = [r[0] + 0.6, r[1] - 0.6, r[2] + 0.6, r[3] - 0.6], L = u1 - u0, W = v1 - v0, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, R = Math.min(W * 0.26, 3.4);
    strip('pave', f, [u0, mv], [u1, mv], 1.8); strip('pave', f, [mu, v0], [mu, v1], 1.8); round('pave', f, mu, mv, R, R);
    ring('tint', f, mu, mv, R * 0.45, 0.25, '#8d8f92'); put('hedge', f, mu, mv, 0.4, 0.5);
    for (const k of [-1, 1]) { const t = k > 0 ? 0 : Math.PI; put('bench', f, mu + 1.9 * 0, mv + k * (R - 0.5), t); count('bench'); }
    if (hash(seed) < 0.5 && L > 13) { toy(f, 'bars', mu - L * 0.3, mv + W * 0.25, 0, seed); put('table', f, mu + L * 0.3, mv - W * 0.25); count('table'); }
    for (const [a, b] of [[-0.36, -0.34], [0.36, 0.34], [0.36, -0.34], [-0.2, 0.36], [0.2, -0.36]]) if (hash(seed + a * 9 + b) < 0.8) shade(f, mu + L * a, mv + W * b);
    shade(f, mu + R + 0.6, mv + 1.4, 0); note('garden', f, u0, u1, v0, v1);
  };
  /** Long green between two houses after the developer's picture: round places on an axis, slanting paths, equipment between them. */
  const boulevard = (f, r) => {
    const [u0, u1, v0, v1] = [r[0] + 0.6, r[1] - 0.6, r[2] + 0.6, r[3] - 0.6], L = u1 - u0, W = v1 - v0, mv = (v0 + v1) / 2, n = Math.max(2, Math.round(L / 34)), step = L / n, P = i => u0 + step * (i + 0.5);
    for (const v of [v0 + 1.1, v1 - 1.1]) strip('pave', f, [u0, v], [u1, v], 2.2);
    for (const u of [u0 + 1.1, u1 - 1.1]) strip('pave', f, [u, v0], [u, v1], 2.2);
    for (const [v, k] of [[v0, -1], [v1, 1]]) row('kerb', f, [u0, v], [u1, v], null, k);
    for (let i = 0; i < n; i++) {
      const c = P(i), R = 4.6;
      for (const a of [-1, 1]) for (const b of [-1, 1]) strip('pave', f, [c, mv], [c + a * step * 0.48, b > 0 ? v1 - 1.5 : v0 + 1.5], 1.9);
      strip('pave', f, [c, v0 + 1], [c, v1 - 1], 1.9);
      round('pave', f, c, mv, R, R); ring('tint', f, c, mv, R - 0.3, 0.3, '#b4583f'); ring('tint', f, c, mv, 1.5, 0.3, '#8d8f92');
      put('hedge', f, c, mv, 0.6, 0.55); put('hedge', f, c, mv, 0.6 + Math.PI / 2, 0.55);
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 * (k * 2 + 1), u = c + Math.cos(a) * (R - 1.1), v = mv + Math.sin(a) * (R - 1.1); put('bench', f, u, v, a - Math.PI / 2); count('bench'); }
      // Play places left and right of the round, in the wide triangles.
      const set = [['play', 'swing'], ['spiral', 'carousel'], ['tram', 'nest'], ['dome', 'sand']];
      for (const a of [-1, 1]) { const pair = set[(i * 2 + (a > 0 ? 1 : 0)) % 4], u = c + a * step * 0.33; toy(f, pair[0], u, mv + (i % 2 ? -1 : 1) * W * 0.09, a > 0 ? 0 : Math.PI, i * 5 + a); toy(f, pair[1], u + a * step * 0.06, mv - (i % 2 ? -1 : 1) * W * 0.17, 0, i * 7 + a + 2); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) { shade(f, c + a * step * 0.3, mv + b * W * 0.42); if ((a + b + i) % 4) shade(f, c + a * step * 0.13, mv + b * W * 0.35); }
      for (const b of [-1, 1]) { shade(f, c + 1.8, mv + b * W * 0.26, b > 0 ? 0 : Math.PI); shade(f, c - step * 0.46, mv + b * (W / 2 - 2.9), b * Math.PI / 2); }
    }
    note('boulevard', f, u0, u1, v0, v1);
  };
  const site = (f, L, W, make, seed, least) => { const r = plan.grow(f, L, W); if (!r || r[1] - r[0] < least[0] || r[3] - r[2] < least[1]) return false; make(f, r, seed); plan.take(f, ...r); return true; };
  const axis = new Frame(4858, -6549, 0.62, 0.785);
  site(axis, 130, 60, boulevard, 1, [50, 22]);
  // Three courts on the open ground east of the long house, as in the developer's picture.
  for (const [x, z] of [[4905, -6668], [4926, -6641], [4946, -6614]]) site(new Frame(x, z, 0.785, -0.62), 32, 19, court, x, [26, 15]);

  // The rest: the largest free places near tall houses, by turns a playground, a court or a small garden.
  const spots = [];
  for (let x = INNER[0] + 8; x < INNER[2]; x += 10) for (let z = INNER[1] + 8; z < INNER[3]; z += 10) {
    if (plan.get(x, z) & ALL) continue;
    const [d, b] = tall(x, z); if (d < 9 || d > 52) continue;
    const a = along(b), f = new Frame(x, z, a.ux, a.uz), r = plan.grow(f, 32, 20, 4);
    if (r) spots.push({ f, s: (r[1] - r[0]) * (r[3] - r[2]) - d * 1.5 });
  }
  spots.sort((a, b) => b.s - a.s);
  const made = [];
  for (const { f, s } of spots) {
    if (s < 90 || plan.get(f.x, f.z) & TAKEN) continue;
    const r = plan.grow(f, 32, 20, 4); if (!r) continue;
    const L = r[1] - r[0], W = r[3] - r[2], clash = (k, d) => made.some(m => m.k === k && Math.hypot(m.x - f.x, m.z - f.z) < d), seed = f.x * 0.37 + f.z * 0.11;
    const k = L > 24 && W > 14.5 && !clash('court', 190) && clash('playground', 120) ? 'court' : L > 15 && W > 9.5 && !clash('playground', 92) ? 'playground' : Math.min(L, W) > 8.9 && !clash('garden', 78) && !clash('playground', 34) ? 'garden' : null;
    if (!k) continue;
    (k === 'court' ? court : k === 'playground' ? playground : garden)(f, r, seed); plan.take(f, ...r); made.push({ k, x: f.x, z: f.z });
  }

  // ---------------------------------------------------------------- meshes
  const group = new THREE.Group(), list = [], pieces = [];
  const like = (m, o) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return Object.assign(c, o); };
  const soft = like(mats.mark, { vertexColors: true }); soft.color.set('#ffffff');
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.4 });
  const plain = plainCar(), full = parkedGeometry(), o = new THREE.Object3D();
  const stand = (c, k = 1) => { o.position.set(c.x, 0, c.z); o.rotation.set(0, c.yaw, 0); o.scale.set(k, c.k * k, k); o.updateMatrix(); return o.matrix; };
  let triangles = 0;
  for (const t of tiles.values()) {
    const g = new THREE.Group();
    g.userData.box = [t.i * TILE, t.j * TILE, (t.i + 1) * TILE, (t.j + 1) * TILE];
    const add = (mesh, order, shadow = false) => { mesh.renderOrder = order; mesh.receiveShadow = true; mesh.castShadow = shadow; mesh.matrixAutoUpdate = false; g.add(mesh); return mesh; };
    // Between the lawns (−14) and the paths and roads of the map, which are painted over.
    for (const [layer, m, order] of [['drive', mats.road, -13.8], ['pave', mats.promenade, -13.6], ['tint', soft, -13.4], ['line', mats.mark, -13.2]]) if (!t[layer].empty) { triangles += t[layer].i.length / 3; add(new THREE.Mesh(t[layer].geometry(), m), order); }
    if (!t.heap.empty) { triangles += t.heap.i.length / 3; g.userData.heap = add(new THREE.Mesh(t.heap.geometry(), mats.bank), 0); }
    for (const [set, see] of [[t.low, LOW], [t.near, SMALL], [t.far, SEE]]) for (const [key, s] of set) {
      const q = new THREE.BufferGeometry(), [i, j] = key.split(',').map(Number);
      for (const [k, v] of [['position', s.p], ['normal', s.n], ['color', s.c]]) q.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.Mesh(q, mats.furniture); m.userData = { box: [i * HALF, j * HALF, (i + 1) * HALF, (j + 1) * HALF], see }; triangles += s.p.length / 9; pieces.push(add(m, 0, see > LOW));
    }
    for (const row of t.cars.values()) { const m = new THREE.InstancedMesh(plain, paint, row.length); row.forEach((c, i) => { c.mesh = m; c.i = i; m.setMatrixAt(i, stand(c)); m.setColorAt(i, tone(c.c)); }); m.computeBoundingSphere(); triangles += row.length * plain.attributes.position.count / 3; add(m, 0, true); }
    group.add(g); list.push(g);
  }
  const close = new THREE.InstancedMesh(full, paint, NEAR_MAX); // detailed cars round the viewer
  close.count = 0; close.receiveShadow = true; close.frustumCulled = false; close.setColorAt(0, tone('#ffffff')); group.add(close);
  let lx = 1e9, lz = 1e9, shown = [];
  const update = ({ x, y, z }) => {
    const off = ([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), y * 0.7, Math.max(b - z, 0, z - d));
    for (const m of pieces) m.visible = off(m.userData.box) < m.userData.see;
    for (const g of list) {
      g.visible = off(g.userData.box) < SEE;
      if (g.userData.heap) g.userData.heap.visible = shared.snow.value > 0.5;
    }
    if (paint.envMap !== carMats.dark.envMap) { paint.envMap = carMats.dark.envMap; paint.envMapIntensity = carMats.dark.envMapIntensity; paint.needsUpdate = true; }
    if (Math.hypot(x - lx, z - lz) < 4) return;
    lx = x; lz = z;
    const pick = y > NEAR ? [] : cars.map(c => [(c.x - x) ** 2 + (c.z - z) ** 2, c]).filter(q => q[0] < NEAR * NEAR).sort((a, b) => a[0] - b[0]).slice(0, NEAR_MAX);
    pick.forEach(([, c], i) => { close.setMatrixAt(i, stand(c)); close.setColorAt(i, tone(c.c)); });
    for (const c of shown) c.mesh.setMatrixAt(c.i, stand(c));
    shown = pick.map(q => q[1]);
    for (const c of shown) c.mesh.setMatrixAt(c.i, stand(c, 0.8)); // the plain copy hides inside and casts the shadow
    for (const m of new Set(cars.map(c => c.mesh))) if (m.parent.visible) m.instanceMatrix.needsUpdate = true;
    close.count = pick.length; close.instanceMatrix.needsUpdate = close.instanceColor.needsUpdate = true;
  };
  // Runs by itself before every picture.
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) { before.apply(this, a); update(a[2].position); };
  scene.add(group);
  /** True on ground that belongs to a yard: no heaps of snow and no street parking there. */
  city.yard = (x, z) => city.lot?.(x, z) || x > X0 && x < X1 && z > Z0 && z < Z1 && !!(plan.get(x, z) & TAKEN);
  return { group, update, stats, marks, triangles, cars };
}
