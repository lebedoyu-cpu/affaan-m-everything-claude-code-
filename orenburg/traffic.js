// Other cars, walkers and traffic lights around the player.
import * as THREE from 'three';
import { Fleet, personGeometry } from './models.js';
import { laneOffset } from './city.js';

const LIMIT = [17, 14, 13, 11, 10, 8, 6, 5];
const COLORS = ['#e9eaea', '#b9bdc0', '#2a2d31', '#7d1f22', '#23456b', '#d6d2c6', '#5c6468', '#3f5a45', '#8a6a3f'].map(c => new THREE.Color(c));
const TYPES = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'van', 'g63'];
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Traffic {
  constructor(city, scene, mats, cars, walkers) {
    this.city = city;
    this.fleet = new Fleet(scene, ['sedan', 'hatch', 'suv', 'van', 'sport', 'g63'], cars + 12);
    this.cars = Array.from({ length: cars }, () => ({ type: pick(TYPES), color: pick(COLORS), v: 8, dead: true, x: 1e6, z: 1e6, y: 0, yaw: 0, pitch: 0 }));
    this.phase = 0;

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

  /** Free distance ahead of a pose, looking at other cars and at `extra`. */
  gap(self, extra) {
    let best = 60;
    const fx = -Math.sin(self.yaw), fz = -Math.cos(self.yaw);
    const test = c => {
      if (c === self || c.dead || Math.abs(c.y - self.y) > 3) return;
      const dx = c.x - self.x, dz = c.z - self.z, f = dx * fx + dz * fz;
      if (f > 0 && f < best && Math.abs(dx * fz - dz * fx) < 1.7 + f * 0.03) best = f;
    };
    this.cars.forEach(test);
    if (extra) test(extra);
    return best;
  }

  update(dt, player) {
    const { city } = this, before = Math.floor(this.phase);
    this.phase += dt;
    if (Math.floor(this.phase) !== before) this.#show();
    this.fleet.begin();
    for (const c of this.cars) {
      if (!c.dead && Math.hypot(c.x - player.x, c.z - player.z) > 340) c.dead = true;
      if (c.dead) {
        const e = this.#spot(player.x, player.z, c.x > 1e5 ? 40 : 170, 290, e => e.cls <= 5 && e.len > 20);
        if (!e) continue;
        const dir = e.way ? (e.way === 1 ? 1 : -1) : Math.random() < 0.5 ? 1 : -1;
        c.o = { e, dir, to: dir > 0 ? e.b : e.a }; c.s = Math.random() * e.len * 0.7; c.v = 6; c.stuck = 0;
        this.#lane(c); c.x = c.tx; c.z = c.tz; c.y = c.ty; c.yaw = c.tyaw;
        if (this.cars.some(q => q !== c && !q.dead && Math.hypot(q.x - c.x, q.z - c.z) < 9) || Math.hypot(player.x - c.x, player.z - c.z) < 25) { c.x = 1e6; continue; }
        c.dead = false;
      }
      const left = c.o.e.len - c.s, gap = this.gap(c, player);
      let want = LIMIT[c.o.e.cls];
      if (left < 18) want = Math.min(want, 5 + left * 0.35);
      want = Math.min(want, Math.max(0, (gap - 6.5) * 0.9));
      const q = c.dir2 || { dx: 0, dz: 1 };
      if (left > 3 && left < 28 && !this.green(c.o.to, q.dx, q.dz)) want = Math.min(want, Math.max(0, (left - 7) * 0.7));
      c.v += Math.max(-9 * dt, Math.min(2.6 * dt, want - c.v));
      c.stuck = c.v < 0.3 ? c.stuck + dt : 0;
      if (c.stuck > 30) { c.dead = true; continue; }
      c.s += c.v * dt;
      while (c.s > c.o.e.len) {
        const rest = c.s - c.o.e.len, outs = city.nodes[c.o.to].out;
        let next = outs.filter(n => n.e !== c.o.e && n.e.cls <= 5);
        if (!next.length) next = outs.filter(n => n.e !== c.o.e);
        if (!next.length) next = outs;
        if (!next.length) { c.dead = true; break; }
        c.o = pick(next); c.s = rest;
        if (c.o.e.len < 0.5) break;
      }
      if (c.dead) continue;
      this.#lane(c);
      const k = Math.min(1, dt * (1.5 + c.v * 0.55));
      c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.y += (c.ty - c.y) * k;
      c.yaw += turn(c.yaw, c.tyaw) * Math.min(1, dt * 4.5);
      this.fleet.add(c.type, c.x, c.y, c.z, c.yaw, 0, c.color);
    }
    for (const r of this.remote) this.fleet.add(r.type, r.x, r.y, r.z, r.yaw, 0, r.color);
    this.fleet.end();
    this.#walk(dt, player);
  }

  #lane(c) {
    const { e, dir } = c.o, q = this.city.at(e, dir > 0 ? c.s : e.len - c.s), off = laneOffset(e) * dir;
    c.tx = q.x - q.dz * off; c.tz = q.z + q.dx * off; c.ty = q.y;
    c.dir2 = { dx: q.dx * dir, dz: q.dz * dir };
    c.tyaw = Math.atan2(-c.dir2.dx, -c.dir2.dz);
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
      p.dodge += ((close < 5 && player.v > 1.5 ? 2.6 : 0) - p.dodge) * Math.min(1, dt * 6);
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
