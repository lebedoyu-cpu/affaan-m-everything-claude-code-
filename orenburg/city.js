// The city: map data, geometry, collisions and routing.
// World axes: x = east, y = up, z = south, in metres. Data files use decimetres with y = north.
import * as THREE from 'three';
import { farColours } from './facade.js';

export const TILE = 400;
const WIDTH = [15, 14, 11, 9, 7.5, 6.5, 6, 4.5];
/** Two-way streets with two lanes each way in spite of their class. */
const BROAD = { 'Салмышская улица': 15.6, 'проспект Дзержинского': 14.6, 'Волгоградская улица': 14.6, 'улица Родимцева': 14.2, 'улица Джангильдина': 14.6 };
const SPEED = [22, 17, 15, 13, 11, 9, 6, 5]; // m/s, for routing and traffic
const SLOPE = 0.06;
const FILES = { nodes: 343, roads: 1193, names: 29, walks: 97, rails: 36, buildings: 3272, areas: 118, trees: 1098, points: 10, streets: 60 };

export async function loadData(onProgress) {
  const total = Object.values(FILES).reduce((a, b) => a + b) * 1000;
  let got = 0;
  const entries = await Promise.all(Object.keys(FILES).map(async name => {
    const res = await fetch(`./data/${name}.json`);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    const reader = res.body.getReader(), chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onProgress(Math.min(got / total, 1));
    }
    return [name, JSON.parse(await new Blob(chunks).text())];
  }));
  return Object.fromEntries(entries);
}

/** Delta-encoded decimetres → flat [x, z, x, z…] in metres. */
function decode(a, from) {
  const out = new Float32Array(a.length - from);
  let x = 0, y = 0;
  for (let i = from, k = 0; i < a.length; i += 2) {
    x += a[i]; y += a[i + 1];
    out[k++] = x / 10; out[k++] = -y / 10;
  }
  return out;
}

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Collects triangles for one mesh. */
export class Mesher {
  constructor(extra = 0) { this.p = []; this.n = []; this.c = []; this.i = []; this.extra = extra; this.e = []; }
  vertex(x, y, z, nx, ny, nz, color, a) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    if (color) this.c.push(color.r, color.g, color.b);
    if (this.extra) this.e.push(...a);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  get empty() { return !this.i.length; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.extra) g.setAttribute('info', new THREE.Float32BufferAttribute(this.e, this.extra));
    g.setIndex(this.i);
    return g;
  }
}

/** Flat ribbon along a line of [x, y, z] points, mitred at corners. `tag(i)` gives [metres along, code] for the shader. */
function ribbon(m, pts, left, right = -left, lift = 0, tag = null) {
  const half = (left - right) / 2, mid = (left + right) / 2, bare = m.extra ? [0, 0, 0, 1] : undefined;
  let prev = -1;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[Math.min(i + 1, pts.length - 1)];
    let ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - b[0], vz = c[2] - b[2];
    const ul = Math.hypot(ux, uz) || 1, vl = Math.hypot(vx, vz) || 1;
    ux /= ul; uz /= ul; vx /= vl; vz /= vl;
    if (i === 0) { ux = vx; uz = vz; }
    if (i === pts.length - 1) { vx = ux; vz = uz; }
    let tx = ux + vx, tz = uz + vz;
    const tl = Math.hypot(tx, tz);
    if (tl < 0.2) { tx = ux; tz = uz; } else { tx /= tl; tz /= tl; }
    const k = 1 / Math.max(tx * ux + tz * uz, 0.6); // limits spikes at hairpins
    const nx = tz * k, nz = -tx * k; // points left of travel
    const t = tag?.(i), v = m.vertex(b[0] + nx * left, b[1] + lift, b[2] + nz * left, 0, 1, 0, null, t ? [left - mid, half, ...t] : bare);
    m.vertex(b[0] + nx * right, b[1] + lift, b[2] + nz * right, 0, 1, 0, null, t ? [right - mid, half, ...t] : bare);
    if (prev >= 0) { m.tri(prev, prev + 1, v); m.tri(prev + 1, v + 1, v); }
    prev = v;
  }
}

function disc(m, x, y, z, r, sides = 12) {
  const c = m.vertex(x, y, z, 0, 1, 0, null, [0, r, 0, 1]);
  for (let i = 0; i <= sides; i++) {
    const a = i / sides * Math.PI * 2;
    m.vertex(x + Math.cos(a) * r, y, z - Math.sin(a) * r, 0, 1, 0, null, [r, r, 0, 1]);
    if (i) m.tri(c, c + i, c + i + 1);
  }
}

function inside(poly, x, z) {
  let odd = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    if (poly[i + 1] > z !== poly[j + 1] > z &&
        x < (poly[j] - poly[i]) * (z - poly[i + 1]) / (poly[j + 1] - poly[i + 1]) + poly[i]) odd = !odd;
  }
  return odd;
}

function bounds(p) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]);
  }
  return [a, b, c, d];
}

export class City {
  constructor(data) {
    this.names = data.names;
    this.nodes = data.nodes.map(([x, y, h]) => ({ x: x / 10, z: -y / 10, h: h / 10, out: [] }));
    this.edges = data.roads.map((r, id) => {
      const [a, b, cls, name, flags] = r, p = decode(r, 5), at = new Float32Array(p.length / 2);
      for (let i = 1; i < at.length; i++) at[i] = at[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
      return { id, a, b, cls, name, way: flags & 3, bridge: !!(flags & 4), p, at, len: at[at.length - 1], w: !(flags & 3) && BROAD[data.names[name]] || WIDTH[cls],
               ha: this.nodes[a].h, hb: this.nodes[b].h };
    });
    for (const e of this.edges) {
      if (e.way !== 2) this.nodes[e.a].out.push({ e, to: e.b, dir: 1 });
      if (e.way !== 1) this.nodes[e.b].out.push({ e, to: e.a, dir: -1 });
    }
    this.degree = new Uint8Array(this.nodes.length);
    for (const e of this.edges) { this.degree[e.a]++; this.degree[e.b]++; }

    // Edges by 60 m cell.
    this.cells = new Map();
    for (const e of this.edges) {
      const seen = new Set();
      for (let i = 1; i < e.at.length; i++) {
        const n = Math.ceil((e.at[i] - e.at[i - 1]) / 20) || 1;
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = e.p[i * 2 - 2] + (e.p[i * 2] - e.p[i * 2 - 2]) * t, z = e.p[i * 2 - 1] + (e.p[i * 2 + 1] - e.p[i * 2 - 1]) * t;
          seen.add(Math.floor(x / 60) + ',' + Math.floor(z / 60));
        }
      }
      for (const key of seen) (this.cells.get(key) || this.cells.set(key, []).get(key)).push(e);
    }

    this.areas = data.areas.map(([kind, outer, ...holes]) => {
      const p = decode(outer, 0);
      return { kind, p, holes: holes.map(h => decode(h, 0)), box: bounds(p) };
    });
    this.water = this.areas.filter(a => a.kind === 'w');
    this.walks = data.walks.map(w => ({ wide: w[0], p: decode(w, 1) }));
    this.rails = data.rails.map(r => decode(r, 0));
    this.signals = data.points[0].map(([x, y]) => [x / 10, -y / 10]);
    this.stops = data.points[1].map(([x, y]) => [x / 10, -y / 10]);

    this.streets = data.streets;
    this.tiles = new Map();
    const tile = (i, j) => {
      const key = i + ',' + j;
      if (!this.tiles.has(key)) this.tiles.set(key, { i, j, raw: [], solid: null, trees: [], lamps: [] });
      return this.tiles.get(key);
    };
    // Data tiles count north; world tiles count south.
    for (const [i, j, ...list] of data.buildings) tile(i, -j - 1).raw = list;
    for (const [i, j, ...xy] of data.trees) {
      const t = tile(i, -j - 1).trees;
      for (let k = 0; k < xy.length; k += 2) t.push(xy[k] / 10, -xy[k + 1] / 10);
    }
    for (const e of this.edges) {
      if (e.cls > 3 || e.len < 12) continue;
      for (let s = 10 + hash(e.id) * 12; s < e.len - 4; s += 34) {
        const q = this.at(e, s);
        if (q.y > 0.3) continue;
        const side = (Math.floor(s / 34) + e.id) % 2 ? 1 : -1, off = e.w / 2 + 1.3;
        const x = q.x - q.dz * off * side, z = q.z + q.dx * off * side;
        tile(Math.floor(x / TILE), Math.floor(z / TILE)).lamps.push(x, z, Math.atan2(-q.dx * side, -q.dz * side) + Math.PI / 2);
      }
    }
  }

  // ------------------------------------------------------------ queries

  heightOn(e, s) {
    if (e.bridge) return e.ha + (e.hb - e.ha) * s / e.len;
    return Math.max(e.ha - s * SLOPE, e.hb - (e.len - s) * SLOPE, 0);
  }

  /** Point `s` metres along an edge, with the direction from a to b. */
  at(e, s) {
    s = Math.min(Math.max(s, 0), e.len);
    let i = 1;
    while (i < e.at.length - 1 && e.at[i] < s) i++;
    const d = e.at[i] - e.at[i - 1] || 1, t = (s - e.at[i - 1]) / d;
    const ax = e.p[i * 2 - 2], az = e.p[i * 2 - 1], bx = e.p[i * 2], bz = e.p[i * 2 + 1];
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / d, dz: (bz - az) / d, y: this.heightOn(e, s) };
  }

  /** Best road under or near a point. `y` picks the right level at overpasses. */
  road(x, z, y = null, reach = 30) {
    let best = null;
    const seen = new Set(), ci = Math.floor(x / 60), cj = Math.floor(z / 60);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const e of this.cells.get(i + ',' + j) || []) {
        if (seen.has(e)) continue;
        seen.add(e);
        const p = e.p;
        for (let k = 2; k < p.length; k += 2) {
          const ax = p[k - 2], az = p[k - 1], dx = p[k] - ax, dz = p[k + 1] - az;
          const t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
          const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
          if (d > reach) continue;
          const s = e.at[k / 2 - 1] + (e.at[k / 2] - e.at[k / 2 - 1]) * t, h = this.heightOn(e, s);
          if (y !== null && Math.abs(h - y) > 1.8) continue;
          const over = d - e.w / 2;
          if (!best || over < best.over) best = { e, d, over, s, x: px, z: pz, y: h };
        }
      }
    }
    return best;
  }

  nearestNode(x, z, main = false) {
    let best = -1, bd = 1e12;
    this.nodes.forEach((n, i) => {
      if (!n.out.length || (main && !n.out.some(o => o.e.cls <= 5))) return;
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  solids(i, j) {
    const t = this.tiles.get(i + ',' + j);
    if (!t) return [];
    if (!t.solid) t.solid = t.raw.map(b => { const p = decode(b, 2); return { kind: b[0], h: b[1] / 10, p, box: bounds(p) }; });
    return t.solid;
  }

  /** Building whose outline holds the point. */
  plot(x, z, skip) {
    const i = Math.floor(x / TILE), j = Math.floor(z / TILE);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++)
      for (const s of this.solids(a, b)) if (s !== skip && x > s.box[0] && x < s.box[2] && z > s.box[1] && z < s.box[3] && inside(s.p, x, z)) return s;
    return null;
  }

  /** Links the hand-made street descriptions to buildings and groups them by 100 m cell. */
  prepareStreets() {
    this.heroes = new Map();
    for (const spec of this.streets) {
      const b = this.plot(...spec.at);
      if (!b || b.hero || b.hidden) continue;
      b.hero = spec; b.cell = Math.floor(spec.at[0] / 100) + ',' + Math.floor(spec.at[1] / 100);
      if (!spec.height) spec.height = { merchant: [4.6, 8.3, 12], classic: [5.5, 9.6, 14], brick: [4.7, 8.4, 12.2], stalin: [5, 8.2, 11.6, 15.2], wooden: [3.5, 6.4] }[spec.style]?.[spec.floors - 1] ?? spec.floors * 2.95 + 0.9;
      b.h = spec.height; b.wall = spec.wall; if (spec.style === 'hall') b.style = 0;
      (this.heroes.get(b.cell) || this.heroes.set(b.cell, []).get(b.cell)).push(b);
    }
  }

  /** Everything small inside one 100 m cell: trees, heaps of snow along the kerbs, lanterns and benches. */
  dressing(key) {
    const [ci, cj] = key.split(',').map(Number), x0 = ci * 100, z0 = cj * 100, mine = (x, z) => x >= x0 && x < x0 + 100 && z >= z0 && z < z0 + 100;
    const t = this.tiles.get(Math.floor(ci / 4) + ',' + Math.floor(cj / 4)), trees = [], lanterns = [], benches = [], bank = new Mesher();
    if (t) for (let k = 0; k < t.trees.length; k += 2) if (mine(t.trees[k], t.trees[k + 1])) trees.push(k / 2);
    const heap = (line, seed) => { // line: [x, z, nx, nz], the normal points away from the road
      let prev = -1;
      line.forEach(([x, z, nx, nz], i) => {
        const end = i === 0 || i === line.length - 1, r = hash(seed + i * 1.7), h = end ? 0.02 : 0.16 + r * 0.34, w = 0.55 + hash(seed + i * 3.1) * 0.5;
        const v = m => bank.vertex(...m);
        const a = v([x, 0, z, -nx * 0.6, 0.8, -nz * 0.6]); v([x + nx * w * 0.45, h, z + nz * w * 0.45, -nx * 0.2, 1, -nz * 0.2]); v([x + nx * w * 0.8, h * 0.85, z + nz * w * 0.8, nx * 0.3, 0.95, nz * 0.3]); v([x + nx * w * 1.5, 0, z + nz * w * 1.5, nx * 0.5, 0.85, nz * 0.5]);
        if (prev >= 0) for (let q = 0; q < 3; q++) for (const [i0, i1, i2] of [[prev + q, a + q, prev + q + 1], [prev + q + 1, a + q, a + q + 1]]) { // facing up
          const P = bank.p, X = i => P[i * 3], Z = i => P[i * 3 + 2], up = (Z(i1) - Z(i0)) * (X(i2) - X(i0)) - (X(i1) - X(i0)) * (Z(i2) - Z(i0)) > 0;
          up ? bank.tri(i0, i1, i2) : bank.tri(i0, i2, i1);
        }
        prev = a;
      });
    };
    const blocked = (x, z, own) => { const r = this.road(x, z, 0, 12); return r && r.e !== own && r.over < 1.6; };
    const along = (len, point, half, own, seed) => {
      for (const side of [1, -1]) {
        let run = [];
        const flush = () => { if (run.length > 3) heap(run, seed + side); run = []; };
        for (let s = 1; s < len; s += 2.1) {
          const q = point(s), nx = -q.dz * side, nz = q.dx * side, x = q.x + nx * half, z = q.z + nz * half;
          if (!mine(x, z) || q.y > 0.05 || blocked(x, z, own) || hash(seed + s * 0.37 + side) < 0.06 || this.plot(x + nx, z + nz) || this.yard?.(x + nx, z + nz)) flush(); else run.push([x, z, nx, nz]);
        }
        flush();
      }
    };
    const seen = new Set();
    for (let x = x0; x < x0 + 130; x += 50) for (let z = z0; z < z0 + 130; z += 50) for (const e of this.cells.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)) || []) {
      if (seen.has(e) || e.bridge || e.len < 12) continue;
      seen.add(e); along(e.len, s => this.at(e, s), e.w / 2 + 0.15, e, e.id);
    }
    this.promenades ||= this.walks.filter(w => w.wide).map(w => ({ p: w.p, box: bounds(w.p) }));
    this.promenades.forEach(({ p, box: q }, id) => {
      if (q[0] > x0 + 110 || q[2] < x0 - 10 || q[1] > z0 + 110 || q[3] < z0 - 10) return;
      for (let k = 2; k < p.length; k += 2) {
        const l = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (l < 5) continue;
        const dx = (p[k] - p[k - 2]) / l, dz = (p[k + 1] - p[k - 1]) / l, point = s => ({ x: p[k - 2] + dx * s, z: p[k - 1] + dz * s, dx, dz, y: 0 });
        along(l, point, 5.1, null, id * 7 + k);
        for (let s = 6, i = 0; s < l - 3; s += 13, i++) {
          const side = i % 2 ? 1 : -1, c = point(s), x = c.x - dz * 5.5 * side, z = c.z + dx * 5.5 * side;
          if (!mine(x, z) || blocked(x, z) || this.plot(x, z)) continue;
          lanterns.push([x, z, Math.atan2(dx, dz)]);
          const b = point(s + 4), bx = b.x - dz * 4.5 * side, bz = b.z + dx * 4.5 * side;
          if (i % 3 === 1 && !blocked(bx, bz)) benches.push([bx, bz, Math.atan2(-dz * side, dx * side)]);
        }
      }
    });
    return { tile: t, trees, lanterns, benches, bank };
  }

  treePlace(o, t, k) {
    const x = t.trees[k * 2], z = t.trees[k * 2 + 1], s = 0.75 + hash(x * 3 + z) * 0.6;
    o.position.set(x, 0, z); o.rotation.set(0, x, 0); o.scale.set(s, s * (0.9 + hash(z) * 0.35), s); o.updateMatrix();
    return Math.floor(hash(x + z) * 3);
  }

  /** Closest point of a street or a wide walkway. */
  streetPoint(x, z) {
    const r = this.road(x, z, null, 60);
    let best = r ? [r.x, r.z] : [x, z + 1e3], bd = r ? r.d : 60;
    this.promenades ||= this.walks.filter(w => w.wide).map(w => ({ p: w.p, box: bounds(w.p) }));
    for (const { p, box: q } of this.promenades) {
      if (x < q[0] - bd || x > q[2] + bd || z < q[1] - bd || z > q[3] + bd) continue;
      for (let k = 2; k < p.length; k += 2) {
        const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], t = Math.min(Math.max(((x - p[k - 2]) * dx + (z - p[k - 1]) * dz) / (dx * dx + dz * dz || 1), 0), 1);
        const px = p[k - 2] + dx * t, pz = p[k - 1] + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < bd) { bd = d; best = [px, pz]; }
      }
    }
    return best;
  }

  /** Pushes a circle out of buildings; returns the push or null. */
  collide(x, z, r, y = 0) {
    let ox = 0, oz = 0, hit = false;
    const ti = Math.floor(x / TILE), tj = Math.floor(z / TILE);
    for (let i = ti - 1; i <= ti + 1; i++) for (let j = tj - 1; j <= tj + 1; j++) {
      for (const b of this.solids(i, j)) {
        if (b.h < y || x < b.box[0] - r || x > b.box[2] + r || z < b.box[1] - r || z > b.box[3] + r) continue;
        const p = b.p;
        let bd = 1e9, bx = 0, bz = 0;
        for (let k = 0, m = p.length - 2; k < p.length; m = k, k += 2) {
          const dx = p[k] - p[m], dz = p[k + 1] - p[m + 1];
          const t = Math.min(Math.max(((x - p[m]) * dx + (z - p[m + 1]) * dz) / (dx * dx + dz * dz || 1), 0), 1);
          const px = p[m] + dx * t - x, pz = p[m + 1] + dz * t - z, d = Math.hypot(px, pz);
          if (d < bd) { bd = d; bx = px; bz = pz; }
        }
        const within = inside(p, x, z);
        if (!within && bd >= r) continue;
        const k = (within ? bd + r : bd - r) / (bd || 1);
        ox += bx * k; oz += bz * k; hit = true;
      }
    }
    return hit ? { x: ox, z: oz } : null;
  }

  inWater(x, z) {
    return this.water.some(a => x > a.box[0] && x < a.box[2] && z > a.box[1] && z < a.box[3] &&
      inside(a.p, x, z) && !a.holes.some(h => inside(h, x, z)));
  }

  /** Closest spot to (x, z) with no building, road or water within `r`. */
  free(x, z, r) {
    for (let d = 0; d < 160; d += 5) {
      for (let k = 0; k < Math.max(1, d / 2); k++) {
        const a = k / Math.max(1, d / 2) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        const road = this.road(px, pz);
        if ((!road || road.over > r) && !this.collide(px, pz, r) && !this.inWater(px, pz)) return [px, pz];
      }
    }
    return [x, z];
  }

  /** A* over the street graph. Returns points [x, y, z] in the right-hand lane, or null. */
  route(from, to) {
    const N = this.nodes, goal = N[to], cost = new Map([[from, 0]]), came = new Map(), done = new Set();
    const heap = [[0, from]];
    const push = v => { heap.push(v); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
    const pop = () => {
      const top = heap[0], v = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; }
      return top;
    };
    while (heap.length) {
      const [, n] = pop();
      if (n === to) break;
      if (done.has(n)) continue;
      done.add(n);
      for (const o of N[n].out) {
        const g = cost.get(n) + o.e.len / SPEED[o.e.cls] + 0.4;
        if (g < (cost.get(o.to) ?? Infinity)) {
          cost.set(o.to, g); came.set(o.to, [n, o]);
          push([g + Math.hypot(N[o.to].x - goal.x, N[o.to].z - goal.z) / 22, o.to]);
        }
      }
    }
    if (from !== to && !came.has(to)) return null;
    const steps = [];
    for (let n = to; n !== from;) { const [p, o] = came.get(n); steps.unshift(o); n = p; }
    const pts = [];
    let length = 0;
    for (const o of steps) {
      length += o.e.len;
      const lane = laneOffset(o.e), n = Math.max(1, Math.round(o.e.len / 7));
      const trim = Math.min(o.e.len * 0.3, 5); // leaves room to round the corner
      for (let k = 0; k <= n; k++) {
        const s = trim + (o.e.len - 2 * trim) * k / n, q = this.at(o.e, o.dir > 0 ? s : o.e.len - s);
        pts.push([q.x - q.dz * lane * o.dir, q.y, q.z + q.dx * lane * o.dir, SPEED[o.e.cls]]);
      }
    }
    return { pts, length };
  }

  // ------------------------------------------------------------ static ground

  buildGround(scene, mats) {
    const add = (m, mat, order) => {
      if (m.empty) return;
      const mesh = new THREE.Mesh(m.geometry(), mat);
      mesh.renderOrder = order; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    };
    // In cells: the depth of a triangle kilometres long is not exact, and the ground would swallow the upper half of a near car.
    const base = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 100, 100).rotateX(-Math.PI / 2), mats.ground);
    base.renderOrder = -20; base.receiveShadow = true;
    scene.add(base);

    const layers = { g: mats.grass, f: mats.forest, p: mats.pitch, b: mats.sand, s: mats.paving, w: mats.water };
    Object.keys(layers).forEach((kind, order) => {
      const m = new Mesher();
      for (const a of this.areas) {
        if (a.kind !== kind) continue;
        const v2 = p => Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], -p[i * 2 + 1]));
        let outer = v2(a.p), holes = a.holes.map(v2);
        if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
        holes = holes.map(h => THREE.ShapeUtils.isClockWise(h) ? h : h.reverse());
        const first = m.p.length / 3;
        for (const q of [outer, ...holes].flat()) m.vertex(q.x, 0, -q.y, 0, 1, 0);
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outer, holes)) m.tri(first + i, first + j, first + k);
      }
      add(m, layers[kind], kind === 'w' ? -12 : -19 + order);
    });

    // Lines are split into 1.6 km chunks so that most are culled.
    const chunks = new Map();
    const chunk = (x, z) => {
      const key = Math.floor(x / 1600) + ',' + Math.floor(z / 1600);
      if (!chunks.has(key)) chunks.set(key, { walk: new Mesher(4), prom: new Mesher(4), rail: new Mesher(), side: new Mesher(4), road: new Mesher(4), mark: new Mesher(4), deck: new Mesher(4), wall: new Mesher(), deckMark: new Mesher(4) });
      return chunks.get(key);
    };
    const flat = p => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], 0, p[i * 2 + 1]]);
    for (const w of this.walks) ribbon(chunk(w.p[0], w.p[1])[w.wide ? 'prom' : 'walk'], flat(w.p), w.wide ? 5 : 1.1, undefined, 0, () => [0, 1]);
    for (const r of this.rails) {
      const c = chunk(r[0], r[1]);
      ribbon(c.rail, flat(r), 1.6);
      ribbon(c.mark, flat(r), 0.82, 0.7); ribbon(c.mark, flat(r), -0.7, -0.82);
    }
    const size = this.nodeSizes();
    // Crossroads lie under the streets, whose ragged edges open onto them.
    this.nodes.forEach((n, i) => {
      if (this.degree[i] < 1 || !n.out.length) return;
      const r = size[i], c = chunk(n.x, n.z);
      disc(n.h > 0.05 ? c.deck : c.road, n.x, n.h, n.z, r);
      if (n.h <= 0.05 && n.out.some(o => o.e.cls >= 1 && o.e.cls <= 6)) disc(c.side, n.x, 0, n.z, r + 2.4);
    });
    for (const e of this.edges) {
      const c = chunk(e.p[0], e.p[1]), up = e.ha > 0.05 || e.hb > 0.05 || e.bridge, half = e.w / 2, crossA = this.degree[e.a] > 2, crossB = this.degree[e.b] > 2;
      // Extra rows near junctions: ruts and lanes fade out there.
      const from = crossA ? size[e.a] : -9, to = crossB ? e.len - size[e.b] : e.len + 9, n = up ? Math.max(1, Math.ceil(e.len / 6)) : 0;
      const stops = [...new Set([...e.at, ...Array.from({ length: n }, (_, i) => e.len * i / n), ...[from, from + 7, to - 7, to].filter(s => s > 0.5 && s < e.len - 0.5)])].sort((a, b) => a - b);
      const pts = stops.map(s => { const q = this.at(e, s); return [q.x, q.y, q.z]; }), lanes = e.w >= 14 ? (e.way ? 2 : 4) : e.w < 5 || e.way ? 1 : 2;
      const open = s => Math.min(Math.max(Math.min(s - from, to - s) / 7, 0), 1);
      const mark = up ? c.deckMark : c.mark;
      if (e.cls >= 1 && e.cls <= 6 && !up) ribbon(c.side, pts, half + 2.4, undefined, 0, i => [stops[i], 1]);
      ribbon(up ? c.deck : c.road, pts, half, undefined, 0, i => [stops[i] + e.id % 97, lanes + 0.9 * open(stops[i])]);
      if (up) this.#walls(c.wall, pts, half);
      if (e.cls <= 3 && e.len > 14) {
        // Crossings for walkers where big streets meet.
        const busy = i => this.nodes[i].out.filter(o => o.e.cls <= 3).length > 2, zebra = (node, s, dir) => {
          if (up || e.len < 34 || this.degree[node] < 3 || !busy(node)) return false;
          const q = [s + dir * 1.2, s + dir * 5].map(t => { const a = this.at(e, t); return [a.x, a.y, a.z]; });
          ribbon(mark, dir > 0 ? q : q.reverse(), half - 0.35, undefined, 0, () => [0, 9]);
          return true;
        };
        const zA = zebra(e.a, size[e.a], 1), zB = zebra(e.b, e.len - size[e.b], -1);
        const gapA = zA ? size[e.a] + 7.5 : crossA ? half + 3 : 0, gapB = zB ? size[e.b] + 7.5 : crossB ? half + 3 : 0;
        const lineAt = (from, to, off, w) => {
          const seg = [];
          for (let s = from; ; s = Math.min(s + 6, to)) { const q = this.at(e, s); seg.push([q.x, q.y, q.z]); if (s >= to) break; }
          if (to > from) ribbon(mark, seg, off + w, off - w, up ? 0.03 : 0);
        };
        if (!e.way) {
          if (e.w >= 14) { lineAt(gapA, e.len - gapB, 0.2, 0.07); lineAt(gapA, e.len - gapB, -0.2, 0.07); }
          else for (let s = gapA; s + 3 < e.len - gapB; s += 9) lineAt(s, s + 3, 0, 0.08);
        }
        if (e.w >= 14) for (const off of e.way ? [0] : [e.w / 4, -e.w / 4]) for (let s = gapA; s + 3 < e.len - gapB; s += 9) lineAt(s, s + 3, off, 0.07);
        // Stop lines on the side of arriving cars.
        const stop = (s, side) => { const q = this.at(e, s), w = e.way ? half - 0.4 : half / 2 - 0.3, o = e.way ? 0 : side * (half / 2), a = [q.x + q.dz * (o + w), q.y, q.z - q.dx * (o + w)], b = [q.x + q.dz * (o - w), q.y, q.z - q.dx * (o - w)]; ribbon(mark, [a, b], 0.2); };
        if (zA && e.way !== 1) stop(size[e.a] + 6.4, 1);
        if (zB && e.way !== 2) stop(e.len - size[e.b] - 6.4, -1);
      }
    }
    for (const c of chunks.values()) {
      add(c.walk, mats.walk, -13); add(c.prom, mats.promenade, -12.5); add(c.rail, mats.rail, -11); add(c.side, mats.side, -10);
      add(c.road, mats.road, -9); add(c.mark, mats.mark, -8);
      add(c.deck, mats.deck, 0); add(c.wall, mats.wall, 0); add(c.deckMark, mats.deckMark, 1);
    }
  }

  /** Radius of the paved circle at every node. */
  nodeSizes() {
    return this.sizes ||= this.nodes.map(n => n.out.reduce((r, o) => Math.max(r, o.e.w / 2), 0));
  }

  /** Kerb stones with a slope of pavement behind them; they sink to the ground at crossings and side streets. */
  #kerbs(t, m) {
    const size = this.nodeSizes(), x0 = t.i * TILE, z0 = t.j * TILE, seen = new Set();
    const near = (x, z) => this.cells.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)) || [];
    for (let x = x0; x < x0 + TILE + 60; x += 60) for (let z = z0; z < z0 + TILE + 60; z += 60) for (const e of near(x, z)) {
      if (seen.has(e)) continue; seen.add(e);
      const c = this.at(e, e.len / 2);
      if (e.cls < 1 || e.cls > 6 || e.len < 9 || e.ha > 0.05 || e.hb > 0.05 || e.bridge || Math.floor(c.x / TILE) !== t.i || Math.floor(c.z / TILE) !== t.j) continue;
      const half = e.w / 2, from = this.degree[e.a] > 2 ? size[e.a] + 1 : 0, to = e.len - (this.degree[e.b] > 2 ? size[e.b] + 1 : 0), steps = Math.max(2, Math.ceil((to - from) / 3.2));
      if (to - from < 5) continue;
      const others = new Set(); for (let s = from; s <= to; s += 30) { const q = this.at(e, s); for (const o of near(q.x, q.z)) if (o !== e) others.add(o); }
      const list = [...others].map(o => ({ o, box: o.box ||= bounds(o.p) }));
      const covered = (x, z) => list.some(({ o, box }) => {
        const r = o.w / 2 + 0.9; if (x < box[0] - r || x > box[2] + r || z < box[1] - r || z > box[3] + r) return false;
        for (let k = 2; k < o.p.length; k += 2) { const ax = o.p[k - 2], az = o.p[k - 1], dx = o.p[k] - ax, dz = o.p[k + 1] - az, u = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1); if ((x - ax - dx * u) ** 2 + (z - az - dz * u) ** 2 < r * r) return true; }
        return false;
      });
      for (const side of [1, -1]) {
        const row = Array.from({ length: steps + 1 }, (_, k) => { const s = from + (to - from) * k / steps, q = this.at(e, s), nx = q.dz * side, nz = -q.dx * side; return { s, q, nx, nz, x: q.x + nx * half, z: q.z + nz * half }; });
        row.forEach((r, k) => { r.off = covered(r.x, r.z); });
        let prev = -1, last = null;
        row.forEach((r, k) => {
          if (r.off) { prev = -1; return; }
          const open = k === 0 && from > 0 || k === steps && to < e.len || row[k - 1]?.off || row[k + 1]?.off, h = open ? 0.015 : 0.13;
          // Straight stretches need no rows in between.
          if (last && !open && k < steps && !row[k + 1].off && prev >= 0 && Math.abs(r.q.dx * last.q.dz - r.q.dz * last.q.dx) < 1e-4 && Math.abs(r.q.dx * row[k + 1].q.dz - r.q.dz * row[k + 1].q.dx) < 1e-4 && !last.open && !row[k + 2]?.off && k + 1 < steps) return;
          const v = m.p.length / 3, { nx, nz } = r, at = (o, y, a, up) => m.vertex(r.x + nx * o, y, r.z + nz * o, nx * a, up, nz * a, null, [o, 0, r.s, 1]);
          at(-0.02, 0, -1, 0.1); at(0, h, -1, 0.1); at(0, h, 0, 1); at(0.17, h, 0, 1); at(0.21, h - 0.012, 0.05, 1); at(1.25, 0.004, 0.1, 1);
          if (prev >= 0) for (const a of [0, 2, 4]) { const i = prev + a, j = v + a; side > 0 ? m.i.push(i, i + 1, j, i + 1, j + 1, j) : m.i.push(i, j, i + 1, i + 1, j, j + 1); }
          prev = v; last = r; r.open = open;
        });
      }
    }
  }

  /** Sides of a raised road: embankment or beam below, railing above. */
  #walls(m, pts, half) {
    for (const side of [1, -1]) {
      let prev = -1;
      pts.forEach((b, i) => {
        const a = pts[Math.max(i - 1, 0)], c = pts[Math.min(i + 1, pts.length - 1)];
        const l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1, nx = (c[2] - a[2]) / l * side, nz = -(c[0] - a[0]) / l * side;
        const rail = Math.min(b[1], 0.9), x = b[0] + nx * half, z = b[2] + nz * half;
        const v = m.vertex(x, b[1] + rail, z, nx, 0, nz);
        m.vertex(x, b[1] > 4 ? b[1] - 1.1 : 0, z, nx, 0, nz);
        if (prev >= 0) { m.tri(prev, prev + 1, v); m.tri(prev + 1, v + 1, v); }
        prev = v;
      });
    }
  }

  // ------------------------------------------------------------ tiles

  buildTile(key, mats, geo) {
    const t = this.tiles.get(key), group = new THREE.Group();
    const m = new Mesher(4);
    const near = new Map(); // simple versions of the detailed houses, one mesh per 100 m
    this.solids(t.i, t.j).forEach((b, i) => {
      if (b.hidden) return;
      if (b.hero && !near.has(b.cell)) near.set(b.cell, new Mesher(4));
      building(b.hero ? near.get(b.cell) : m, b, t.i * 7919 + t.j * 104729 + i);
    });
    for (const [cell, q] of near) {
      const mesh = new THREE.Mesh(q.geometry(), mats.building);
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData.cell = cell; group.add(mesh);
    }
    if (!m.empty) {
      const mesh = new THREE.Mesh(m.geometry(), mats.building);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    const kerbs = new Mesher(4); this.#kerbs(t, kerbs);
    if (!kerbs.empty) { const mesh = new THREE.Mesh(kerbs.geometry(), mats.kerb); mesh.receiveShadow = true; group.add(mesh); }
    const o = new THREE.Object3D();
    const instances = (list, step, parts, place) => {
      if (!list.length) return;
      const meshes = parts.map(([g, mat, shadow]) => {
        const mesh = new THREE.InstancedMesh(g, mat, list.length / step);
        mesh.castShadow = shadow;
        group.add(mesh);
        return mesh;
      });
      for (let k = 0; k < list.length / step; k++) {
        place(k); o.updateMatrix();
        for (const mesh of meshes) mesh.setMatrixAt(k, o.matrix);
      }
      for (const mesh of meshes) mesh.computeBoundingSphere();
    };
    instances(t.trees, 2, [[geo.crown, mats.crown, true]], k => this.treePlace(o, t, k));
    group.userData.crowns = t.trees.length ? group.children.at(-1) : null;
    instances(t.lamps, 3, [[geo.pole, mats.pole, false], [geo.bulb, mats.bulb, false], [geo.glow, mats.glow, false]], k => {
      o.position.set(t.lamps[k * 3], 0, t.lamps[k * 3 + 1]); o.rotation.set(0, t.lamps[k * 3 + 2], 0); o.scale.setScalar(1);
    });
    return group;
  }
}

export const laneOffset = e => e.way ? 0 : e.w >= 14 ? e.w * 0.32 : e.w / 4;

const PLASTER = ['#d9cfbd', '#cdbfa6', '#e3d9c6', '#b9b4aa', '#c9a98a', '#d8d5cc', '#bfa58c', '#a9b0b3', '#dcc79b'].map(c => new THREE.Color(c));
const BRICK = ['#a5694f', '#b67d62', '#8f5b48', '#c39a7c', '#9c7a63', '#d6cbb8', '#8c8f8c', '#b98f5f'].map(c => new THREE.Color(c));
const ROOFS = ['#6b4038', '#4f5a5c', '#5b4a42', '#7a3f35', '#3f5148', '#6f7477'].map(c => new THREE.Color(c));
const TAR = new THREE.Color('#77756f');

/** `info` per vertex: metres along the wall, metres up, window style, height × 10 + random seed. Roofs have style −1. */
/** Colour fields of a distant wall, so that a house keeps its colours before the detailed one appears: [from, to, bottom, top, colour]. */
function painted(spec, h, bays, k, wall, l, back, gable, flip) {
  const known = spec?.scheme && farColours(spec, h, l, back, gable);
  if (known) return flip < 0 ? known : known.map(([a, e, y0, y1, c]) => [1 - e, 1 - a, y0, y1, c]);
  if (!spec?.accent || !spec.scheme) return [[0, 1, 0, h, wall]];
  const c = new THREE.Color(spec.accent), storey = h / spec.floors;
  if (spec.scheme === 'low') { const y = Math.round(spec.floors * 0.33) * storey; return [[0, 1, 0, y, c], [0, 1, y, h, wall]]; }
  const out = [], step = spec.scheme === 'zones' ? 5 : 2, base = storey * 2;
  for (let i = 0, n = 0; i < bays; i += step, n++) {
    const dark = spec.scheme === 'zones' ? (n + k) % 3 === 1 : n % 3 === 1, a = i / bays, e = Math.min(1, (i + step) / bays);
    if (dark) out.push([a, e, 0, h, c]); else out.push([a, e, 0, base, spec.scheme === 'strips' ? c : wall], [a, e, base, h, wall]);
  }
  return out;
}

const TRIM = ['#c9c4b8', '#a9a69e', '#8d8b86'].map(c => new THREE.Color(c)), SMOKE = new THREE.Color('#8a5a48');
/** Upright wall from a to b; the outer side is on the right-hand side of the map outline. Window styles are explained in look.js. */
function wallPiece(m, ax, az, bx, bz, y0, y1, color, u0, u1, style, w4) {
  const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
  const v = m.vertex(ax, y0, az, nx, 0, nz, color, [u0, y0, style, w4]);
  m.vertex(bx, y0, bz, nx, 0, nz, color, [u1, y0, style, w4]); m.vertex(ax, y1, az, nx, 0, nz, color, [u0, y1, style, w4]); m.vertex(bx, y1, bz, nx, 0, nz, color, [u1, y1, style, w4]);
  m.tri(v, v + 1, v + 2); m.tri(v + 1, v + 3, v + 2);
}
/** Level plate through the points [x, z]; `up` is 1 or −1. */
function plate(m, pts, y, up, color, w4) {
  const f = pts.map(([x, z]) => m.vertex(x, y, z, 0, up, 0, color, [0, y, -1, w4]));
  const [a, b, c] = pts, cw = ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])) * up < 0;
  for (let k = 2; k < f.length; k++) cw ? m.tri(f[0], f[k], f[k - 1]) : m.tri(f[0], f[k - 1], f[k]);
}
/** Box standing in front of a wall. `o`, `d`: start and direction of the wall, from…to along it. */
function bay(m, o, d, from, to, deep, y0, y1, color, style, u, w4, lid = color) {
  const nx = -d[1], nz = d[0], P = (s, q) => [o[0] + d[0] * s + nx * q, o[1] + d[1] * s + nz * q], a = P(from, -0.05), b = P(from, deep), c = P(to, deep), e = P(to, -0.05), w = to - from, door = style === 5;
  wallPiece(m, ...a, ...b, y0, y1, color, u, u + deep, door ? 0 : style, w4); wallPiece(m, ...b, ...c, y0, y1, color, door ? 0 : u + deep, door ? w : u + deep + w, style, w4); wallPiece(m, ...c, ...e, y0, y1, color, u + deep + w, u + deep * 2 + w, door ? 0 : style, w4);
  plate(m, [a, b, c, e], y1, 1, lid, w4); plate(m, [a, b, c, e], y0, -1, lid, w4);
}
/** Edge of a flat roof, balconies, porch and lift house: only for houses without a hand-made description. */
function dress(m, b, seed, style, w4, wall) {
  const { p, h, kind } = b, n = p.length / 2, sides = [];
  for (let k = 0; k < n; k++) { const j = (k + 1) % n, ax = p[k * 2], az = p[k * 2 + 1], l = Math.hypot(p[j * 2] - ax, p[j * 2 + 1] - az) || 1; sides.push({ ax, az, dx: (p[j * 2] - ax) / l, dz: (p[j * 2 + 1] - az) / l, l }); }
  if (kind !== 0 || n !== 4) { // parapet
    const edge = (k, out) => { const a = sides[(k + n - 1) % n], c = sides[k], nx = -a.dz - c.dz, nz = a.dx + c.dx, q = Math.max(nx * -c.dz + nz * c.dx, 0.8); return [c.ax + nx / q * out, c.az + nz / q * out]; };
    const color = TRIM[Math.floor(hash(seed + 3) * 3)], low = h - (style === 3 ? 0.5 : 0.28), high = h + (kind === 0 ? 0.12 : 0.55), out = kind === 0 ? 0.35 : 0.16;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, a = edge(k, out), c = edge(j, out), a1 = edge(k, -0.25), c1 = edge(j, -0.25), a0 = [sides[k].ax, sides[k].az], c0 = [sides[j].ax, sides[j].az];
      wallPiece(m, ...a, ...c, low, high, color, 0, sides[k].l, 0, w4); plate(m, [a, c, c0, a0], low, -1, color, w4); plate(m, [a, c, c1, a1], high, 1, color, w4); if (kind !== 0) wallPiece(m, ...c1, ...a1, h, high, color, 0, sides[k].l, 0, w4);
    }
  }
  const front = sides.reduce((a, c) => c.l > a.l ? c : a), floors = Math.floor((h + 0.01) / 3), o = [front.ax, front.az], d = [front.dx, front.dz];
  let u = 1000;
  if (style === 2) for (const q of sides) {
    const bays = Math.max(1, Math.round(q.l / 3)), step = q.l / bays;
    for (let i = 0; i < bays; i++) {
      const r = hash(seed * 1.3 + i * 7.7 + q.ax), c = (i + 0.5) * step, from = [q.ax, q.az], dir = [q.dx, q.dz];
      if (q === front && bays > 2 && (i % 6 === 2 || bays < 5 && i === 1)) {
        bay(m, from, dir, c - 0.92, c + 0.92, 0.25, 0, 2.55, wall, 5, 0, w4); bay(m, from, dir, c - 1.5, c + 1.5, 1.5, 2.62, 2.8, TRIM[1], 0, 0, w4);
      } else if (floors > 2 && i > 0 && i < bays - 1 && r < 0.36) { u += 10; bay(m, from, dir, c - 1.35, c + 1.35, 1, 3, floors * 3, wall, 4, u, w4); }
    }
  }
  const P = (s, q) => [o[0] + d[0] * s - d[1] * q, o[1] + d[1] * s + d[0] * q];
  const door = (c, w, deep, y) => { bay(m, o, d, c - w / 2, c + w / 2, deep, y, y + 0.16, TRIM[1], 0, 0, w4); bay(m, o, d, c - 0.92, c + 0.92, 0.2, 0, Math.min(2.55, y - 0.02), wall, 5, 0, w4); };
  const cell = front.l / Math.max(1, Math.round(front.l / 3));
  if (style === 1 && front.l > 6) door(cell * Math.floor(front.l / cell / 2), 1.8, 1.3, 2.35);
  if (style === 3 && front.l > 8) door(cell * (Math.floor(front.l / cell / 2) + 0.5), 4.4, 2.2, 2.75);
  const shaft = (s, q, w, l, y0, y1, color) => { const c = [P(s, q), P(s + w, q), P(s + w, q - l), P(s, q - l)]; if (!c.every(z => inside(p, ...z))) return; c.forEach((a, i) => wallPiece(m, ...a, ...c[(i + 1) % 4], y0, y1, color, 0, w, 0, w4)); plate(m, c, y1, 1, TRIM[1], w4); };
  if (style === 2 && floors > 3) for (let s = 8; s < front.l - 6; s += 18) shaft(s, -4, 3.4, 3.2, h, h + (floors > 8 ? 2.9 : 1.3), wall);
  if (kind === 0 && n === 4 && hash(seed + 9) < 0.7) shaft(front.l * (0.35 + 0.3 * hash(seed + 5)), -Math.min(3, b.short * 0.4), 0.55, 0.55, h + 0.3, h + b.rise + 0.9, SMOKE);
}

function building(m, b, seed) {
  if (b.hero?.parts) { // towers on a common low base
    for (const q of b.hero.parts) building(m, { p: q.p, h: b.h, kind: b.kind, wall: b.wall, style: b.style, hero: { ...b.hero, ...q, parts: null } }, seed);
    b = { ...b, h: b.hero.podium, style: 0, hero: { ...b.hero, parts: null, scheme: 'mall' } };
  }
  const { p, h, kind } = b, n = p.length / 2, r = hash(seed), r2 = hash(seed + 0.5);
  const wall = b.wall ? new THREE.Color(b.wall) : (kind === 1 || kind === 2 ? PLASTER : BRICK)[Math.floor(r * (kind === 1 || kind === 2 ? PLASTER : BRICK).length)];
  const style = b.style ?? (kind === 3 ? 0 : kind === 0 || h < 4 ? 1 : kind === 2 ? 3 : 2);
  let area = 0;
  for (let k = 0, j = n - 1; k < n; j = k++) area += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1];
  const flip = area > 0 ? 1 : -1;
  let along = 0, long = 0, axis;
  for (let i = 0; i < n; i++) { const k = flip < 0 ? i : (2 * n - 2 - i) % n, j = (k + 1) % n, x = p[j * 2] - p[k * 2], z = p[j * 2 + 1] - p[k * 2 + 1], l = Math.hypot(x, z); if (l > long) { long = l; axis = [x, z]; } }
  const w4 = Math.floor(h * 10) + (Math.floor(r * 63) + 0.5) / 64; // quantised: survives interpolation
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, ax = p[k * 2], az = p[k * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.05) continue;
    const nx = (bz - az) / l * flip, nz = -(bx - ax) / l * flip;
    // Whole number of windows per wall.
    const bays = Math.max(1, Math.round(l / 3)), u = bays * 3, s = l < 2 ? 0 : kind === 3 && l > long - 0.1 ? 6 : style;
    const gable = l > 7 && l < 21 && long > 24, back = ((bx - ax) * axis[0] + (bz - az) * axis[1]) < 0;
    for (const [t0, t1, y0, y1, c] of painted(b.hero, h, bays, k, wall, l, back, gable, flip)) {
      const at = t => [ax + (bx - ax) * t, az + (bz - az) * t], [x0, z0] = at(t0), [x1, z1] = at(t1);
      const v = m.vertex(x0, y0, z0, nx, 0, nz, c, [along + u * t0, y0, s, w4]);
      m.vertex(x1, y0, z1, nx, 0, nz, c, [along + u * t1, y0, s, w4]);
      m.vertex(x0, y1, z0, nx, 0, nz, c, [along + u * t0, y1, s, w4]);
      m.vertex(x1, y1, z1, nx, 0, nz, c, [along + u * t1, y1, s, w4]);
      if (flip > 0) { m.tri(v, v + 2, v + 1); m.tri(v + 1, v + 2, v + 3); } else { m.tri(v, v + 1, v + 2); m.tri(v + 1, v + 3, v + 2); }
    }
    along += u + 30;
  }
  const roof = kind === 0 ? ROOFS[Math.floor(r2 * ROOFS.length)] : TAR, flat = [0, h, -1, r];
  const quad = (a, b2, c, d) => {
    const u = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const l = Math.hypot(nx, ny, nz) || 1, up = ny < 0 ? -1 : 1;
    nx *= up / l; ny *= up / l; nz *= up / l;
    const f = [a, b2, c, d].filter(Boolean).map(q => m.vertex(q[0], q[1], q[2], nx, ny, nz, roof, flat));
    for (let k = 2; k < f.length; k++) up > 0 ? m.tri(f[0], f[k - 1], f[k]) : m.tri(f[0], f[k], f[k - 1]);
  };
  if (kind === 0 && n === 4) { // hipped roof
    const q = [0, 1, 2, 3].map(k => [p[k * 2], h, p[k * 2 + 1]]);
    const l01 = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]), l12 = Math.hypot(q[2][0] - q[1][0], q[2][2] - q[1][2]);
    if (l01 < l12) q.push(q.shift()); // the long side is 0–1
    const short = Math.min(l01, l12), rise = Math.min(short * 0.38, 3.2), inset = Math.min(short / 2 / Math.max(l01, l12), 0.45);
    b.short = short; b.rise = rise;
    if (!b.hero) { // eaves
      const e = q.map((c, k) => { const a = q[(k + 3) % 4], d = q[(k + 1) % 4], la = Math.hypot(a[0] - c[0], a[2] - c[2]) || 1, ld = Math.hypot(d[0] - c[0], d[2] - c[2]) || 1, w = 0.4; return [c[0] - ((a[0] - c[0]) / la + (d[0] - c[0]) / ld) * w, c[2] - ((a[2] - c[2]) / la + (d[2] - c[2]) / ld) * w]; });
      for (let k = 0; k < 4; k++) { const a = e[k], c = e[(k + 1) % 4], i = q[k], j = q[(k + 1) % 4]; wallPiece(m, ...a, ...c, h - 0.12, h + 0.02, TRIM[0], 0, 1, 0, w4); plate(m, [a, c, [j[0], j[2]], [i[0], i[2]]], h - 0.1, -1, TRIM[1], w4); }
      q.forEach((c, k) => { c[0] = e[k][0]; c[2] = e[k][1]; c[1] = h + 0.02; });
    }
    const mid = (a, b2) => [(a[0] + b2[0]) / 2, h + rise, (a[2] + b2[2]) / 2], e1 = mid(q[1], q[2]), e2 = mid(q[3], q[0]);
    const mix = (a, b2, t) => [a[0] + (b2[0] - a[0]) * t, a[1], a[2] + (b2[2] - a[2]) * t];
    const r1 = mix(e1, e2, inset), r0 = mix(e2, e1, inset);
    quad(q[0], q[1], r1, r0); quad(q[2], q[3], r0, r1); quad(q[1], q[2], r1); quad(q[3], q[0], r0);
    if (!b.hero) dress(m, b, seed, style, w4, wall);
    return;
  }
  const outline = Array.from({ length: n }, (_, k) => new THREE.Vector2(p[k * 2], -p[k * 2 + 1]));
  const first = m.p.length / 3;
  for (const q of outline) m.vertex(q.x, h, -q.y, 0, 1, 0, roof, flat);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline, [])) {
    const cw = (outline[j].x - outline[i].x) * (outline[k].y - outline[i].y) - (outline[k].x - outline[i].x) * (outline[j].y - outline[i].y) < 0;
    cw ? m.tri(first + i, first + k, first + j) : m.tri(first + i, first + j, first + k);
  }
  if (!b.hero && style && h > 2.5) dress(m, b, seed, style, w4, wall);
}
