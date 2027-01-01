// Other cars, walkers and traffic lights around the player.
import * as THREE from 'three';
import { Fleet, personGeometry, VEHICLES } from './models.js';
import { laneOffset } from './city.js';
import { glide, overlap, setup, strike } from './physics.js';

const LIMIT = [17, 14, 13, 11, 10, 8, 6, 5];
const COLORS = ['#e9eaea', '#b9bdc0', '#2a2d31', '#7d1f22', '#23456b', '#d6d2c6', '#5c6468', '#3f5a45', '#8a6a3f'].map(c => new THREE.Color(c));
// Share of each kind among the other cars: Prioras everywhere, the costly ones rarely.
const SHARE = { sedan: 16, hatch: 16, suv: 14, priora: 18, van: 7, gle: 3, g63: 2, m5: 2, maybach: 1, brabus: 1 }, TYPES = Object.entries(SHARE).flatMap(([k, n]) => Array(n).fill(k));
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const RED = new THREE.Color(1.6, 0.06, 0.03), AMBER = new THREE.Color(1.7, 0.75, 0.05);
const sizes = {}, size = type => sizes[type] ||= (s => { const q = setup(s.type, s.spec); return { hl: q.hl, hw: q.hw, mass: q.mass, inertia: q.inertia, lamp: s.spec.r * 1.4 + 0.3 }; })(type in VEHICLES && !VEHICLES[type].fly ? { type, spec: VEHICLES[type] } : { type: 'sedan', spec: VEHICLES.sedan });
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Traffic {
  constructor(city, scene, mats, cars, walkers) {
    this.city = city;
    this.fleet = new Fleet(scene, [...Object.keys(SHARE), 'sport'], cars + 12);
    this.cars = Array.from({ length: cars }, (_, id) => ({ id, type: pick(TYPES), color: pick(COLORS), v: 8, dead: true, x: 1e6, z: 1e6, y: 0, yaw: 0, pitch: 0 }));
    this.phase = 0;
    this.grip = 1; this.held = new Map(); this.zones = new Map(); this.loose = new Set(); // pushed cars without drivers
    const lamps = this.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.09, 0.06), new THREE.MeshBasicMaterial({ toneMapped: false }), cars * 6 + 8);
    lamps.frustumCulled = false; lamps.count = 0; lamps.setColorAt(0, RED); scene.add(lamps);

    // Traffic lights belong to the closest junction; its first street sets the axes.
    this.lit = new Map();
    const list = [];
    for (const [x, z] of city.signals) {
      const r = city.road(x, z, 0, 40);
      if (!r) continue;
      const d = [r.e.a, r.e.b].map(n => Math.hypot(city.nodes[n].x - x, city.nodes[n].z - z)), n = d[0] < d[1] ? r.e.a : r.e.b;
      const q = city.at(r.e, r.s), first = city.nodes[n].out[0] || { e: r.e };
      if (!this.lit.has(n)) { const f = city.at(first.e, first.e.len / 2); this.lit.set(n, Math.atan2(f.dx, f.dz)); }
      list.push({ x: x - q.dz * (r.e.w / 2 + 1), z: z + q.dx * (r.e.w / 2 + 1), yaw: Math.atan2(q.dx, q.dz), axis: this.lit.get(n) });
    }
    this.lights = list;
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 3.4, 0.14).translate(0, 1.7, 0), mats.pole, list.length);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1.1, 0.34).translate(0, 3.6, 0), mats.pole, list.length);
    const lens = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), list.length);
    this.lens = lens;
    this.o = new THREE.Object3D();
    list.forEach((l, i) => {
      this.o.position.set(l.x, 0, l.z); this.o.rotation.set(0, l.yaw, 0); this.o.updateMatrix();
      post.setMatrixAt(i, this.o.matrix); head.setMatrixAt(i, this.o.matrix);
    });
    for (const m of [post, head, lens]) { m.frustumCulled = false; scene.add(m); }
    this.#show();

    const p = personGeometry();
    this.people = Array.from({ length: walkers }, () => ({ dead: true, x: 1e6, z: 1e6, t: Math.random() * 9, dodge: 0, coat: pick(p.coats) }));
    this.body = new THREE.InstancedMesh(p.body, mats.people, walkers + 1);
    this.legs = new THREE.InstancedMesh(p.leg, mats.people, walkers * 2 + 2);
    for (const m of [this.body, this.legs]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
    this.guest = null; // taxi passenger: { x, z, yaw }
    this.remote = [];
  }

  /** Green for a heading at a junction? */
  green(node, dx, dz) {
    const axis = this.lit.get(node);
    if (axis === undefined) return true;
    const along = Math.abs(Math.cos(Math.atan2(dx, dz) - axis)) > 0.7, t = this.phase % 24;
    return along ? t < 10 : t > 12 && t < 22;
  }

  #show() {
    const red = new THREE.Color('#ff2b1c'), green = new THREE.Color('#22e06a'), amber = new THREE.Color('#ffb21c'), t = this.phase % 24;
    this.lights.forEach((l, i) => {
      const along = Math.abs(Math.cos(l.yaw - l.axis)) > 0.7, go = along ? t < 10 : t > 12 && t < 22, wait = along ? t >= 10 && t <= 12 : t >= 22;
      this.o.position.set(l.x, go ? 3.27 : wait ? 3.6 : 3.93, l.z); this.o.rotation.set(0, l.yaw, 0); this.o.updateMatrix();
      this.lens.setMatrixAt(i, this.o.matrix); this.lens.setColorAt(i, go ? green : wait ? amber : red);
    });
    this.lens.instanceMatrix.needsUpdate = true; this.lens.instanceColor.needsUpdate = true;
  }

  #spot(px, pz, near, far, ok) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = near + Math.random() * (far - near), x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      const list = (this.city.cells.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)) || []).filter(ok);
      if (list.length) return pick(list);
    }
    return null;
  }

  /** Nearest obstacle ahead of a pose: { gap: metres between the bumpers, v: its speed along the heading, c }. `extra` is the player. */
  lead(self, extra) {
    const fx = -Math.sin(self.yaw), fz = -Math.cos(self.yaw), A = size(self.type), best = { gap: 60, v: 30, c: null };
    const test = (c, sure) => {
      if (c === self || c.dead || Math.abs((c.y || 0) - self.y) > 3) return;
      const dx = c.x - self.x, dz = c.z - self.z, f = dx * fx + dz * fz;
      if (f < 0 || f > 70) return;
      const l = dx * fz - dz * fx, B = size(c.type), cos = Math.cos(c.yaw - self.yaw), k = Math.abs(cos), s = Math.sqrt(1 - k * k), g = f - A.hl - B.hl * k - B.hw * s, room = Math.abs(l) - A.hw - B.hw * k - B.hl * s;
      if (g > best.gap) return;
      const still = sure || c.free; if (!still && self.bold > 0 && (cos < 0.7 || g < 0.6)) return;
      if (!still && cos < 0.7 && self.claim >= 0 && c.claim >= 0 && self.zone === c.zone) return; // both were let into the junction, so their paths do not meet
      if (room > 0.25 + f * 0.012) { // not in the way yet: will the paths cross?
        if (k > 0.75 || f > 32 || !(c.v > 1) || self.arc != null || !this.#first(c, self, extra)) return;
        const v = Math.max(self.v, 2), wx = -Math.sin(c.yaw) * c.v - fx * v, wz = -Math.cos(c.yaw) * c.v - fz * v, t = -(dx * wx + dz * wz) / (wx * wx + wz * wz || 1), room = v * t - 6;
        if (t < 0 || t > 3 || Math.hypot(dx + wx * t, dz + wz * t) > 3.6 || room < v * v / 11) return; // too late to stop: clear the crossing instead
        if (room < best.gap) Object.assign(best, { gap: room, v: 0, c }); return;
      }
      if (!still && !c.pass && cos < -0.6 && g > 2.5) return; // oncoming, on its own side
      if (!still && k < 0.7 && extra !== null && !this.#first(c, self, extra) && g > 0.6) return;
      Object.assign(best, { gap: Math.max(g, 0), v: (c.v || 0) * Math.max(cos, 0), c });
    };
    for (const c of this.cars) test(c, false);
    for (const c of this.loose) test(c, true);
    if (extra) test(extra, true);
    return best;
  }
  /** Who goes first where paths cross: the player, then the lower number. */
  #first(c, self, extra) { return c === extra || !!c.free || (extra === null ? c.arc !== null : c.id < self.id); }

  update(dt, player) {
    const before = Math.floor(this.phase);
    this.phase += dt;
    if (Math.floor(this.phase) !== before) this.#show();
    this.fleet.begin(); this.lamps.count = 0;
    for (const c of this.cars) {
      const far = Math.hypot(c.x - player.x, c.z - player.z);
      if (!c.dead && (far > 340 || c.free && c.rest > 20 && far > 110)) c.dead = true;
      if (c.dead && !this.#enter(c, player)) continue;
      if (c.free) this.#slide(c, dt); else this.#go(c, dt, player, far);
      if (c.dead) continue;
      this.fleet.add(c.type, c.x, c.y, c.z, c.yaw, c.pitch, c.color); this.#lights(c);
    }
    for (const r of this.remote) this.fleet.add(r.type, r.x, r.y, r.z, r.yaw, 0, r.color);
    this.fleet.end();
    this.lamps.instanceMatrix.needsUpdate = true; if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    this.#walk(dt, player);
  }

  /** Puts a car on a street away from the player. */
  #enter(c, player) {
    const e = this.#spot(player.x, player.z, c.x > 1e5 ? 40 : 170, 290, e => e.cls <= 5 && e.len > 20);
    if (!e) return false;
    const dir = e.way ? (e.way === 1 ? 1 : -1) : Math.random() < 0.5 ? 1 : -1;
    Object.assign(c, { o: { e, dir, to: dir > 0 ? e.b : e.a }, s: Math.random() * e.len * 0.6, v: 6, acc: 0, stuck: 0, wait: 0, pass: 0, side: 0, free: null, bold: 0, claim: -1, cut: 0, arc: null, prev: null, mood: 0.88 + Math.random() * 0.24, pitch: 0 });
    this.#choose(c);
    const q = this.#lane(c.o, c.s); Object.assign(c, { x: q.x, z: q.z, y: q.y, yaw: Math.atan2(-q.dx, -q.dz) });
    if (this.cars.some(q => q !== c && !q.dead && Math.hypot(q.x - c.x, q.z - c.z) < 11) || Math.hypot(player.x - c.x, player.z - c.z) < 25) { c.x = 1e6; c.dead = true; return false; }
    c.dead = false; return true;
  }

  /** Point of the lane `s` metres along a street in the direction of travel. */
  #lane(o, s, side = 0) {
    const q = this.city.at(o.e, o.dir > 0 ? s : o.e.len - s), off = laneOffset(o.e) - side, dx = q.dx * o.dir, dz = q.dz * o.dir;
    return { x: q.x - dz * off, z: q.z + dx * off, y: q.y, dx, dz };
  }

  /** Picks the next street early, so that the car can signal and slow down, and draws the curve into it. */
  #choose(c) {
    const { city } = this, o = c.o, outs = city.nodes[o.to].out;
    let list = outs.filter(n => n.e !== o.e && n.e.cls <= 5); if (!list.length) list = outs.filter(n => n.e !== o.e); if (!list.length) list = outs;
    if (!list.length) { c.next = null; return; }
    const end = this.#lane(o, o.e.len), cos = n => { const q = this.#lane(n, 0); return q.dx * end.dx + q.dz * end.dz; }, ahead = list.filter(n => cos(n) > 0.8);
    const next = c.next = ahead.length && Math.random() < 0.55 ? pick(ahead) : pick(list), cut = Math.max(o.e.w, next.e.w) / 2 + 3;
    c.cutA = Math.min(cut, o.e.len * 0.4); c.cutB = Math.min(cut, next.e.len * 0.4);
    const a = this.#lane(o, o.e.len - c.cutA), b = this.#lane(next, c.cutB), dot = a.dx * b.dx + a.dz * b.dz, chord = Math.hypot(b.x - a.x, b.z - a.z), h = chord * (0.34 + 0.33 * ((1 - dot) / 2) ** 2);
    const P = [a.x, a.z, a.x + a.dx * h, a.z + a.dz * h, b.x - b.dx * h, b.z - b.dz * h, b.x, b.z];
    const at = t => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map(i => k[0] * P[i] + k[1] * P[2 + i] + k[2] * P[4 + i] + k[3] * P[6 + i]); };
    let len = 0, last = at(0); for (let i = 1; i <= 8; i++) { const q = at(i / 8); len += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; }
    c.curve = { at, len: Math.max(len, 0.5), y0: a.y, y1: b.y, pts: Array.from({ length: 9 }, (_, i) => at(i / 8)), from: o, into: next };
    c.bend = Math.atan2(a.dz * b.dx - a.dx * b.dz, dot); // positive turns left
  }

  /** The point a driver aims at. Moves on along the lane and through the curves of junctions. */
  #aim(c) {
    if (c.arc !== null) { const t = Math.min(c.arc / c.curve.len, 0.98), [x, z] = c.curve.at(t); if (c.side < 0.05) return { x, z }; const [a, b] = c.curve.at(t + 0.02), l = Math.hypot(a - x, b - z) || 1; return { x: x + (b - z) / l * c.side, z: z - (a - x) / l * c.side }; }
    return this.#lane(c.o, c.s, c.side);
  }
  #step(c, d) {
    if (c.arc !== null) {
      if ((c.arc += d) < c.curve.len) return;
      c.s = c.cutB + c.arc - c.curve.len; c.cut = c.cutB + 2; c.prev = c.o; c.o = c.next; c.arc = null; this.#choose(c); return;
    }
    c.s += d;
    if (c.next && c.s > c.o.e.len - c.cutA) c.arc = Math.max(0, c.s - c.o.e.len + c.cutA);
  }

  /** Crossings of wide streets consist of several nodes: one number for all of them. */
  #zone(n) {
    if (this.zones.has(n)) return this.zones.get(n);
    const all = new Set([n]); for (const a of all) { if (all.size > 9) break; for (const o of this.city.nodes[a].out) if (o.e.len < 20 && o.e.cls <= 5) all.add(o.to); }
    const id = Math.min(...[...all].map(a => this.zones.get(a) ?? a)); for (const a of all) this.zones.set(a, id); return id;
  }
  /** Lets a car into a junction when its path meets nobody who is already in it. */
  #enterJunction(c, player) {
    const n = c.o.to, zone = this.#zone(n), set = this.held.get(zone) || this.held.set(zone, new Set()).get(zone), pv = player.v || 0;
    if (Math.abs(pv) > 1 && Math.abs((player.y || 0) - c.y) < 3) for (let t = 0; t < 3.2; t += 0.25) { const x = player.x - Math.sin(player.yaw) * pv * t, z = player.z - Math.cos(player.yaw) * pv * t; if (c.curve.pts.some(a => Math.abs(a[0] - x) < 3.2 && Math.abs(a[1] - z) < 3.2)) return false; }
    for (const h of set) {
      if (h === c) continue;
      if (h.dead || h.claim < 0 || h.zone !== zone) { set.delete(h); continue; }
      if (h.arc === null && h.claim !== h.o.to && h.s > h.cut) continue; // already out of its curve
      const q = h.way; if (q.from.e === c.o.e && q.from.dir === c.o.dir || q.into.e === c.o.e && q.into.dir === c.o.dir) continue; // the same lane: they just follow
      if (q.pts.some(a => c.curve.pts.some(b => Math.abs(a[0] - b[0]) < 2.9 && Math.abs(a[1] - b[1]) < 2.9 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.9))) return false;
    }
    set.add(c); c.claim = n; c.zone = zone; c.way = c.curve; return true;
  }

  #go(c, dt, player, far) {
    const { city } = this, B = size(c.type), reach = 3.4 + c.v * 0.3;
    for (let i = 0; i < 40; i++) { // keep the aim ahead of the bonnet
      if (!c.next && c.s >= c.o.e.len) { c.dead = true; return; }
      const q = this.#aim(c); if (Math.hypot(q.x - c.x, q.z - c.z) >= reach) break;
      if (c.arc === null && c.next && c.claim !== c.o.to && c.s + 0.3 > c.o.e.len - c.cutA) { if (c.bold > 0) { c.claim = c.o.to; c.zone = this.#zone(c.claim); c.way = c.curve; } else if (!this.#enterJunction(c, player)) break; }
      this.#step(c, 0.3);
    }
    const q = this.#aim(c), away = Math.hypot(q.x - c.x, q.z - c.z);
    if (away > 25) { c.dead = far > 60; if (!c.dead) { const n = this.#lane(c.o, c.s); c.x = n.x; c.z = n.z; } return; }

    // Wished speed: the limit, bends ahead and the curve of the junction.
    let top = LIMIT[c.o.e.cls] * c.mood;
    const slowFor = (v, d) => { top = Math.min(top, Math.sqrt(v * v + 2 * 1.7 * Math.max(d, 0))); }, tight = c.next ? Math.max(3, Math.sqrt(2.3 * c.curve.len / Math.max(Math.abs(c.bend), 0.05))) : 3;
    const left = c.o.e.len - c.cutA - c.s + away; // to the start of the curve
    if (c.arc !== null) slowFor(tight, 0);
    else {
      slowFor(tight, left);
      let a = this.#lane(c.o, c.s); for (const d of [8, 16, 26]) { if (c.s + d > c.o.e.len) break; const b = this.#lane(c.o, c.s + d), k = Math.abs(Math.atan2(a.dz * b.dx - a.dx * b.dz, a.dx * b.dx + a.dz * b.dz)); if (k > 0.1) slowFor(Math.max(3, Math.sqrt(2.3 * 9 / k)), d - 6); a = b; }
    }
    const block = this.lead(c, player), fixed = block.c && (block.c === player && !(Math.abs(player.v) > 0.5) || block.c.free || block.c.still);
    // Around a car that stands in the way.
    if (fixed && block.gap < 14 && c.v < 1 && !c.pass) { c.wait += dt; if (c.wait > 3 && (c.arc !== null || left > 12) && this.#clear(c, c.wait > 12 ? 20 : 38)) { c.pass = 1; c.by = block.c; } } else if (!c.pass) c.wait = Math.max(0, c.wait - dt);
    if (c.pass) { const o = c.by, f = -(o.x - c.x) * Math.sin(c.yaw) - (o.z - c.z) * Math.cos(c.yaw); if (f < -8 || Math.hypot(o.x - c.x, o.z - c.z) > 22 || o.dead) { c.pass = 0; c.wait = 0; } top = Math.min(top, 3.5); }
    c.side += Math.max(-dt * 1.6, Math.min(dt * 1.6, (c.pass ? 3.3 : 0) - c.side));

    // Car following with a comfortable gap, and a stop line at a red light.
    let acc = 1.9 * (1 - Math.min((c.v / Math.max(top, 0.5)) ** 4, 2.2));
    const keep = (gap, v, s0) => { const dv = c.v - v, want = s0 + Math.max(0, c.v * 1.1 + c.v * dv / 4.1), g = Math.max(gap, 0.2); acc = Math.min(acc, gap < s0 * 0.5 && v < 0.5 ? -6 : 1.9 * (1 - (want / g) ** 2)); };
    if (!(c.pass && block.c === c.by)) keep(block.gap, block.v, fixed ? 6 : 1.8); else if (block.gap < 0.5) { acc = Math.min(acc, -6); if (c.v < 0.1 && (c.hold = (c.hold || 0) + dt) > 2) { c.hold = 0; c.back = 1.6; } }
    const line = left - B.hl - 0.8;
    if (c.claim >= 0 && c.arc === null && (c.claim !== c.o.to ? c.s - away > Math.min(c.cut, c.o.e.len * 0.5) : c.stuck > 1)) c.claim = -1; // through, or standing before the line
    if (c.arc === null && c.next && c.claim !== c.o.to && line < 4 + c.v * c.v / 4 && block.gap > line && this.green(c.o.to, this.#lane(c.o, c.s).dx, this.#lane(c.o, c.s).dz) && !this.#enterJunction(c, player) && !(c.bold > 0)) { keep(Math.max(line, 0.1) + 1, 0, 1); c.queue = true; } else c.queue = false;
    if (c.arc === null && c.next) { const d = this.#lane(c.o, c.s); if (line > -1.5 && line < 45 && !this.green(c.o.to, d.dx, d.dz) && c.v * c.v / (2 * Math.max(line, 0.1)) < 4.5) keep(Math.max(line, 0.1) + 1, 0, 1); }
    acc = Math.max(-8, acc); c.acc += (acc - c.acc) * Math.min(1, dt * (acc < -4 ? 14 : 5));
    c.v = Math.max(0, c.v + c.acc * dt);
    if (c.back > 0) { c.back -= dt; c.x += Math.sin(c.yaw) * dt * 1.5; c.z += Math.cos(c.yaw) * dt * 1.5; c.v = 0; }
    c.stuck = c.v < 0.3 ? c.stuck + dt : 0;
    if (c.bold > 0) c.bold -= dt; else if (c.queue && c.stuck > 6 + c.id % 5 || c.stuck > 4 + c.id % 7 && block.c && !fixed && block.gap < 4 && (block.gap < 0.5 || Math.cos(block.c.yaw - c.yaw) < 0.7)) c.bold = 3; // two drivers waiting for each other: one goes
    if (c.stuck > 35 && far > 70) { c.dead = true; return; }

    // The car moves where its wheels point; no sideways drifting.
    const a = turn(c.yaw, Math.atan2(c.x - q.x, c.z - q.z)), bend = Math.max(-0.22, Math.min(0.22, 2 * Math.sin(a) / Math.max(away, 3)));
    c.turn = (c.turn || 0) + (bend - (c.turn || 0)) * Math.min(1, dt * 9); c.yaw += c.v * c.turn * dt;
    c.x -= Math.sin(c.yaw) * c.v * dt; c.z -= Math.cos(c.yaw) * c.v * dt;
    const h = s => s < 0 && c.prev ? city.heightOn(c.prev.e, c.prev.dir > 0 ? c.prev.e.len + s : -s) : city.heightOn(c.o.e, Math.max(0, Math.min(c.o.e.len, c.o.dir > 0 ? s : c.o.e.len - s)));
    if (c.o.e.bridge || c.o.e.ha + c.o.e.hb > 0 || c.y > 0.01) {
      const s = c.arc === null ? c.s - away : c.o.e.len - c.cutA + c.arc - away, y = c.arc !== null && s > c.o.e.len - c.cutA ? c.curve.y0 + (c.curve.y1 - c.curve.y0) * (s - c.o.e.len + c.cutA) / c.curve.len : h(s);
      const dy = y - c.y; c.y += Math.max(-4 * dt, Math.min(4 * dt, dy)); const slope = c.arc === null && s > 2 ? (h(s + 1) - h(s - 1)) / 2 : 0; c.pitch += (Math.atan(slope) - c.pitch) * Math.min(1, dt * 5);
    } else c.y = c.pitch = 0;
  }
  /** No oncoming car on the other half of the road. */
  #clear(c, far) {
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    return !this.cars.some(q => q !== c && !q.dead && !q.free && Math.cos(q.yaw - c.yaw) < 0.2 && (q.x - c.x) * fx + (q.z - c.z) * fz > -3 && Math.hypot(q.x - c.x, q.z - c.z) < far);
  }

  // ------------------------------------------------------------ collisions

  /** The car as a rigid body for an impact. */
  solid(c) {
    if (c.free) return c.free;
    const s = size(c.type), v = c.v || 0;
    return { x: c.x, z: c.z, yaw: c.yaw, hl: s.hl, hw: s.hw, vx: -Math.sin(c.yaw) * v, vz: -Math.cos(c.yaw) * v, w: v * (c.turn || 0), mass: s.mass, inertia: s.inertia };
  }
  /** Takes the wheel away from a driver after a hit of `v` m/s. */
  struck(c, body, v) {
    c.shock = Math.max(c.free ? c.shock : 0, v); c.rest = 0; c.free = body; c.claim = -1; c.v = 0; c.pass = 0; this.#follow(c);
  }
  #follow(c) { const b = c.free; c.x = b.x; c.z = b.z; c.yaw = b.yaw; }

  #slide(c, dt) {
    const b = c.free, { city } = this, moves = glide(b, this.grip * 0.85, dt);
    if (moves) {
      c.rest = 0;
      if (c.y < 1) { const h = city.collide(b.x, b.z, b.hw + 0.3, 0.1), l = h && Math.hypot(h.x, h.z); if (l) strike(b, null, { nx: h.x / l, nz: h.z / l, depth: l, px: b.x - h.x / l * b.hw, pz: b.z - h.z / l * b.hw }); }
      if (c.y > 0.6) { const r = city.road(b.x, b.z, c.y), over = r && r.over + b.hw; if (r && over > 0 && r.d > 0.01) { const nx = (r.x - b.x) / r.d, nz = (r.z - b.z) / r.d; strike(b, null, { nx, nz, depth: over, px: b.x - nx * b.hw, pz: b.z - nz * b.hw }); } }
      for (const q of this.cars) {
        if (q === c || q.dead || Math.abs(q.x - b.x) > 7 || Math.abs(q.z - b.z) > 7 || Math.abs(q.y - c.y) > 2) continue;
        const o = this.solid(q), hit = overlap(b, o); if (hit) this.struck(q, o, strike(b, o, hit));
      }
    } else if ((c.rest += dt) > (c.shock < 4 ? 1.5 : 7) && c.shock < 9 && this.#regain(c)) return;
    this.#follow(c);
  }
  /** Drives on after a light knock when the lane is close and ahead. */
  #regain(c) {
    const p = c.o.e.p, e = c.o.e; let best = 1e9, s = 0;
    for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2], az = p[k - 1], dx = p[k] - ax, dz = p[k + 1] - az, t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * t - c.x, az + dz * t - c.z); if (d < best) { best = d; s = e.at[k / 2 - 1] + (e.at[k / 2] - e.at[k / 2 - 1]) * t; } }
    if (c.o.dir < 0) s = e.len - s;
    const q = this.#lane(c.o, s), a = turn(c.yaw, Math.atan2(-q.dx, -q.dz));
    if (best > e.w / 2 + 2 || Math.abs(a) > 1 || s > e.len - c.cutA - 2) return false;
    Object.assign(c, { s, arc: null, v: 0, acc: 0, turn: 0, stuck: 0, free: null, side: 0, wait: 0 }); return true;
  }

  /** Brake lights, indicators and hazard lights as small glowing boxes at the corners. */
  #lights(c) {
    const blink = this.phase * 1.5 % 1 < 0.5, near = c.arc !== null || c.next && c.o.e.len - c.cutA - c.s < 38, way = c.free ? 2 : c.pass ? 1 : c.side > 0.4 ? -1 : near && Math.abs(c.bend) > 0.45 && Math.abs(c.bend) < 2.9 ? Math.sign(c.bend) : 0;
    const stop = !c.free && (c.acc < -0.7 || c.v < 0.3), B = size(c.type), m = this.lamps, o = this.o, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    const put = (f, r, y, color, w) => { const i = m.count++; o.position.set(c.x - s * f + k * r, c.y + y + f * c.pitch, c.z - k * f - s * r); o.rotation.set(0, c.yaw, 0); o.scale.set(w, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, color); };
    if (stop) for (const r of [1, -1]) put(-B.hl * 0.965, r * B.hw * 0.56, B.lamp + 0.08, RED, 0.9);
    if (way && blink) for (const r of way === 2 ? [1, -1] : [-way]) { put(-B.hl * 0.95, r * B.hw * 0.68, B.lamp, AMBER, 0.6); put(B.hl * 0.935, r * B.hw * 0.66, B.lamp - 0.05, AMBER, 0.6); }
    o.scale.setScalar(1);
  }

  #walk(dt, player) {
    const o = this.o, { body, legs } = this;
    let n = 0;
    const put = (x, z, yaw, swing, coat, wave = 0) => {
      o.position.set(x, Math.abs(Math.sin(swing)) * 0.04, z); o.rotation.set(0, yaw, wave); o.updateMatrix();
      body.setMatrixAt(n, o.matrix); body.setColorAt(n, coat);
      for (const k of [0, 1]) {
        const s = k ? 0.1 : -0.1;
        o.position.set(x + Math.cos(yaw) * s, 0.84, z - Math.sin(yaw) * s); o.rotation.set(Math.sin(swing + k * Math.PI) * 0.5 * (swing ? 1 : 0), yaw, 0, 'YXZ'); o.updateMatrix();
        legs.setMatrixAt(n * 2 + k, o.matrix);
      }
      o.rotation.order = 'XYZ';
      n++;
    };
    for (const p of this.people) {
      if (!p.dead && Math.hypot(p.x - player.x, p.z - player.z) > 190) p.dead = true;
      if (p.dead) {
        const e = this.#spot(player.x, player.z, p.x > 1e5 ? 15 : 90, 170, e => e.cls >= 1 && e.cls <= 5 && e.len > 25 && !e.bridge && e.ha + e.hb < 0.1);
        if (!e) continue;
        Object.assign(p, { e, s: Math.random() * e.len, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, v: 1.1 + Math.random() * 0.6, dead: false });
      }
      p.s += p.v * p.dir * dt; p.t += dt * p.v * 5;
      if (p.s < 2 || p.s > p.e.len - 2) p.dir = p.s < 2 ? 1 : -1;
      const q = this.city.at(p.e, p.s), close = Math.hypot(p.x - player.x, p.z - player.z);
      p.dodge += ((close < 5 + Math.abs(player.v) * 0.5 && player.v > 1.5 ? 2.6 : 0) - p.dodge) * Math.min(1, dt * 6);
      const off = (p.e.w / 2 + 1.5 + p.dodge) * p.side;
      p.x = q.x - q.dz * off; p.z = q.z + q.dx * off;
      put(p.x, p.z, Math.atan2(-q.dx * p.dir, -q.dz * p.dir), p.t, p.coat);
    }
    if (this.guest) put(this.guest.x, this.guest.z, this.guest.yaw, 0, new THREE.Color('#e0a22e'), Math.sin(this.phase * 5) * 0.08);
    body.count = n; legs.count = n * 2;
    body.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
  }
}
