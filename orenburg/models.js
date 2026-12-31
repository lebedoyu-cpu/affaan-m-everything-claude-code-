// Vehicles, street furniture, people and landmarks, all built from code.
// Vehicles point along −z; y = 0 is the road.
import * as THREE from 'three';

const M = new THREE.Matrix4();

/** Joins geometries into one. Items: [geometry, matrix?, color?]. */
export function merge(items) {
  const p = [], n = [], c = [];
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [src, matrix = M.identity(), color] of items) {
    const g = src.index ? src.toNonIndexed() : src;
    const pos = g.attributes.position, nor = g.attributes.normal, col = color && new THREE.Color(color);
    nm.getNormalMatrix(matrix);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix); p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z);
      if (col) c.push(col.r, col.g, col.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  if (c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, n = 16, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);

/** Smooth body through cross-sections [z, bottom, top, half width, tumblehome]. */
function loft(sections, power = 5) {
  const R = 28, pos = [], idx = [];
  for (const [z, lo, hi, w, lean = 0] of sections) {
    for (let k = 0; k < R; k++) {
      const a = k / R * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power);
      const y = s * f;
      pos.push(c * f * w * (1 - lean * Math.max(y, 0)), (lo + hi) / 2 + y * (hi - lo) / 2, z);
    }
  }
  for (let i = 0; i < sections.length - 1; i++) for (let k = 0; k < R; k++) {
    const a = i * R + k, b = i * R + (k + 1) % R;
    idx.push(a, a + R, b, b, a + R, b + R);
  }
  for (const [ring, flip] of [[0, false], [sections.length - 1, true]]) {
    const c = pos.length / 3, [z, lo, hi] = sections[ring];
    pos.push(0, (lo + hi) / 2, z);
    for (let k = 0; k < R; k++) { const a = ring * R + k, b = ring * R + (k + 1) % R; flip ? idx.push(c, b, a) : idx.push(c, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx.reverse());
  g.computeVertexNormals();
  return g;
}

/** Panel from four corners, given counter-clockwise from outside. */
function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}

// len, width, wheel radius, axle positions; body sections; cabin: [front base z, front roof z, rear roof z, rear base z, belt y, roof y].
const SPEC = {
  sedan: { name: 'Седан', top: 46, power: 6.5, L: 4.4, W: 1.76, r: 0.32, ax: [-1.32, 1.28], belt: 0.94,
    body: [[-2.2, 0.36, 0.62, 0.68], [-2.12, 0.26, 0.74, 0.8], [-1.6, 0.22, 0.86, 0.87], [-0.8, 0.22, 0.94, 0.88], [0.9, 0.22, 0.97, 0.88], [1.5, 0.24, 0.98, 0.87], [2.08, 0.28, 0.94, 0.82], [2.2, 0.4, 0.84, 0.74]],
    cabin: [-0.95, -0.2, 0.95, 1.62, 0.92, 1.44] },
  hatch: { name: 'Хэтчбек', top: 44, power: 7, L: 3.95, W: 1.72, r: 0.31, ax: [-1.22, 1.2], belt: 0.97,
    body: [[-1.97, 0.36, 0.64, 0.66], [-1.88, 0.26, 0.78, 0.79], [-1.4, 0.22, 0.9, 0.85], [-0.7, 0.22, 0.98, 0.86], [1.2, 0.22, 1.02, 0.86], [1.85, 0.26, 1.0, 0.82], [1.97, 0.38, 0.9, 0.76]],
    cabin: [-0.98, -0.3, 1.45, 1.86, 0.96, 1.5] },
  suv: { name: 'Внедорожник', top: 48, power: 7.5, L: 4.85, W: 1.96, r: 0.4, ax: [-1.45, 1.42], belt: 1.17,
    body: [[-2.42, 0.5, 0.86, 0.8], [-2.34, 0.4, 1.04, 0.92], [-1.7, 0.36, 1.14, 0.97], [-0.9, 0.36, 1.18, 0.98], [1.5, 0.36, 1.2, 0.98], [2.3, 0.4, 1.18, 0.95], [2.42, 0.5, 1.08, 0.88]],
    cabin: [-1.05, -0.42, 2.0, 2.34, 1.15, 1.8] },
  sport: { name: 'Спорткар', top: 70, power: 12, L: 4.4, W: 1.9, r: 0.34, ax: [-1.32, 1.3], belt: 0.86,
    body: [[-2.2, 0.26, 0.42, 0.72], [-2.08, 0.16, 0.56, 0.88], [-1.5, 0.14, 0.76, 0.95], [-0.8, 0.14, 0.82, 0.93], [0.5, 0.14, 0.86, 0.93], [1.3, 0.14, 0.92, 0.97], [2.05, 0.2, 0.9, 0.92], [2.2, 0.34, 0.78, 0.84]],
    cabin: [-0.85, 0.02, 0.62, 1.75, 0.83, 1.2] },
  van: { name: 'Маршрутка', top: 36, power: 5, L: 5.6, W: 2.06, r: 0.36, ax: [-1.75, 1.45], belt: 1.3,
    body: [[-2.8, 0.46, 0.86, 0.84], [-2.7, 0.36, 1.02, 0.98], [-2.1, 0.32, 1.2, 1.02], [-1.6, 0.32, 1.32, 1.03], [2.6, 0.32, 1.34, 1.03], [2.8, 0.4, 1.3, 1.0]],
    cabin: [-1.95, -1.15, 2.72, 2.79, 1.28, 2.3] },
};
export const VEHICLES = { sedan: SPEC.sedan, hatch: SPEC.hatch, suv: SPEC.suv, sport: SPEC.sport, van: SPEC.van, heli: { name: 'Вертолёт', top: 75, power: 9, L: 8, W: 2.2, r: 0.3, fly: true } };

/** Geometry buckets for a vehicle; `wheel` is separate so that it can turn. */
function carParts(s) {
  const b = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] };
  const { W, r, ax, cabin: [fb, fr, rr, rb, by, ry] } = s, h = W / 2, zf = s.body[0][0], zr = s.body.at(-1)[0];
  b.paint.push([loft(s.body)]);
  // Greenhouse: glass shell, painted roof and pillars.
  const wb = h - 0.09, wt = h - 0.27, up = ry - by;
  const roofSections = [[fr - 0.04, ry - 0.05, ry - 0.01, wt - 0.05], [fr + 0.16, ry - 0.06, ry + 0.035, wt], [(fr + rr) / 2, ry - 0.06, ry + 0.06, wt + 0.01], [rr - 0.14, ry - 0.06, ry + 0.035, wt], [rr + 0.04, ry - 0.05, ry - 0.01, wt - 0.05]];
  b.paint.push([loft(roofSections, 4)]);
  const P = (x, y, z) => [x, y, z];
  b.glass.push([quad(P(wb, by, fb), P(-wb, by, fb), P(-wt, ry, fr), P(wt, ry, fr))]);
  b.glass.push([quad(P(-wb, by, rb), P(wb, by, rb), P(wt, ry, rr), P(-wt, ry, rr))]);
  for (const k of [1, -1]) {
    const q = [P(k * wb, by, rb), P(k * wb, by, fb), P(k * wt, ry, fr), P(k * wt, ry, rr)];
    b.glass.push([k > 0 ? quad(...q) : quad(q[1], q[0], q[3], q[2])]);
    const bar = (z0, z1, t = 0.07) => {
      const a = new THREE.Vector3(k * wb, by - 0.02, z0), c = new THREE.Vector3(k * wt, ry, z1), d = c.clone().sub(a);
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(1, 0, 0)).setPosition(a.clone().add(c).multiplyScalar(0.5));
      b.paint.push([box(0.05, t, d.length()), m]);
    };
    bar(fb, fr); bar(rb, rr, 0.12);
    const n = s === SPEC.van ? 4 : s === SPEC.sport ? 1 : 2;
    for (let i = 1; i < n + (s === SPEC.sport ? 1 : 0); i++) bar(fb + (rb - fb) * (i / n) * 0.96 + 0.1, fr + (rr - fr) * i / n, 0.08);
    // Mirrors, handles, sills, door gaps.
    b.dark.push([box(0.2, 0.13, 0.1), at(k * (h + 0.07), by + 0.1, fb + 0.32)]);
    b.dark.push([box(0.03, 0.09, ax[1] - ax[0] - 2 * r - 0.16), at(k * (h - 0.02), s.body[2][1] + 0.09, (ax[0] + ax[1]) / 2)]);
    for (const z of [fb + 0.36, (fb + rb) / 2 + 0.1]) {
      b.dark.push([box(0.012, by - s.body[2][1] - 0.2, 0.014), at(k * (h - 0.004), (by + s.body[2][1]) / 2 + 0.03, z)]);
      b.chrome.push([box(0.03, 0.03, 0.16), at(k * (h + 0.005), by - 0.12, z + 0.72)]);
    }
    // Wheel arches.
    for (const z of ax) b.dark.push([cyl(r + 0.07, 0.05, 24), at(k * (h - 0.022), r, z, 0, 0, Math.PI / 2)]);
    // Lights.
    const y1 = (s.body[1][1] + s.body[1][2]) / 2 + 0.1, y2 = (s.body.at(-1)[1] + s.body.at(-1)[2]) / 2 + 0.1;
    const tall = s === SPEC.suv || s === SPEC.van ? 0.17 : 0.11;
    b.head.push([loft([[-0.05, -tall / 2, tall / 2, 0.13], [0.05, -tall / 2, tall / 2, 0.19]], 4), at(k * (h - 0.3), y1, zf + 0.04, 0, k * -0.32)]);
    b.tail.push([loft([[-0.05, -tall / 2, tall / 2, 0.19], [0.04, -tall / 2, tall / 2, 0.16]], 4), at(k * (h - 0.26), y2, zr - 0.03, 0, k * 0.25)]);
  }
  const y1 = (s.body[1][1] + s.body[1][2]) / 2;
  b.dark.push([box(W * 0.5, 0.15, 0.06), at(0, y1 + 0.08, zf + 0.0)], [box(W * 0.74, 0.12, 0.08), at(0, s.body[1][1] + 0.12, zf + 0.06)]);
  b.dark.push([box(W * 0.72, 0.14, 0.08), at(0, s.body.at(-1)[1] + 0.02, zr - 0.03)]);
  b.chrome.push([box(W * 0.5, 0.018, 0.07), at(0, y1 + 0.165, zf - 0.005)], [box(W * 0.5, 0.012, 0.07), at(0, y1 + 0.08, zf - 0.005)]);
  if (s === SPEC.suv) for (const k of [1, -1]) b.dark.push([box(0.05, 0.05, rr - fr - 0.3), at(k * (h - 0.36), ry + 0.09, (fr + rr) / 2)]);
  if (s === SPEC.sport) b.dark.push([box(W * 0.84, 0.03, 0.26), at(0, 1.06, zr - 0.18)], [box(0.05, 0.18, 0.12), at(0.5, 0.97, zr - 0.18)], [box(0.05, 0.18, 0.12), at(-0.5, 0.97, zr - 0.18)]);
  return b;
}
function wheelParts(r) {
  const turn = at(0, 0, 0, 0, 0, Math.PI / 2), dark = [[cyl(r, 0.22, 24), turn]], chrome = [[cyl(r * 0.62, 0.235, 20), turn]];
  for (let i = 0; i < 5; i++) dark.push([box(0.24, r * 0.34, r * 0.13), at(0, Math.cos(i * 1.2566 + 0.63) * r * 0.38, Math.sin(i * 1.2566 + 0.63) * r * 0.38, i * 1.2566 + 0.63)]);
  return { dark, chrome };
}
function heliParts() {
  const b = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] };
  b.paint.push([loft([[-1.2, 0.75, 1.5, 0.8], [-0.4, 0.55, 2.3, 1.05], [0.8, 0.6, 2.35, 1.05], [1.8, 1.0, 2.2, 0.7], [2.6, 1.5, 2.05, 0.3], [6, 1.75, 2.0, 0.13]], 2.6)]);
  b.glass.push([loft([[-2.15, 1.05, 1.35, 0.25], [-1.9, 0.8, 1.7, 0.62], [-1.2, 0.72, 2.15, 0.9], [-0.5, 0.75, 2.33, 1.0]], 2.4)]);
  b.paint.push([box(0.1, 1.3, 0.7), at(0, 2.4, 5.8, -0.35)], [box(1.7, 0.06, 0.45), at(0, 1.9, 4.6)]);
  b.dark.push([cyl(0.09, 0.6), at(0, 2.6, 0.3)]);
  for (const k of [1, -1]) {
    b.glass.push([box(0.03, 0.7, 0.9), at(k * 1.05, 1.65, 0.4)]);
    b.dark.push([cyl(0.05, 3.4, 8), at(k * 1.05, 0.06, 0.2, Math.PI / 2)]);
    for (const z of [-0.6, 1]) b.dark.push([cyl(0.035, 0.75, 6), at(k * 0.9, 0.38, z, 0, 0, k * 0.4)]);
    b.tail.push([box(0.1, 0.1, 0.1), at(k * 0.85, 1.9, 4.6)]);
  }
  b.head.push([new THREE.SphereGeometry(0.13, 10, 8), at(0, 0.68, -1.1)]);
  return b;
}

const cache = {};
function parts(type) {
  if (!cache[type]) {
    const b = type === 'heli' ? heliParts() : carParts(SPEC[type]);
    const geo = {};
    for (const k in b) if (b[k].length) geo[k] = merge(b[k]);
    if (SPEC[type]) {
      const w = wheelParts(SPEC[type].r);
      geo.wheel = { dark: merge(w.dark), chrome: merge(w.chrome) };
    }
    cache[type] = geo;
  }
  return cache[type];
}

export const carMats = {
  glass: new THREE.MeshStandardMaterial({ color: '#11161b', metalness: 0.6, roughness: 0.08, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: '#17181a', metalness: 0.1, roughness: 0.75 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#c3c7cb', metalness: 0.9, roughness: 0.25 }),
  head: new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.15, emissive: '#fff1d0', emissiveIntensity: 0.2 }),
  tail: new THREE.MeshStandardMaterial({ color: '#8a1414', roughness: 0.25, emissive: '#ff1a10', emissiveIntensity: 0.15 }),
};
export const paintMat = color => new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.32 });

export function plateTexture(text) {
  const c = document.createElement('canvas');
  c.width = 520; c.height = 112;
  const g = c.getContext('2d'), [, a, num, b, reg] = /^(.)(\d{3})(..)(\d{2,3})$/.exec(text) || [0, ...['А', '056', 'РЕ', '56']];
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 520, 112);
  g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(6, 6, 508, 100);
  g.beginPath(); g.moveTo(392, 6); g.lineTo(392, 106); g.stroke();
  g.fillStyle = '#111'; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  g.font = '700 86px "Golos Text", Arial'; g.fillText(num, 178, 88);
  g.font = '700 70px "Golos Text", Arial'; g.fillText(a, 58, 88); g.fillText(b, 318, 88);
  g.font = '700 54px "Golos Text", Arial'; g.fillText(reg, 453, 60);
  g.font = '600 24px "Golos Text", Arial'; g.fillText('RUS', 436, 94);
  [['#fff', 74], ['#1c4fb0', 81], ['#d0202a', 88]].forEach(([k, y]) => { g.fillStyle = k; g.fillRect(468, y, 34, 7); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Drivable vehicle: returns { group, wheels, setColor, setPlate, rotor }. */
export function makeVehicle(type, color, plate) {
  const geo = parts(type), group = new THREE.Group(), paint = paintMat(color), s = VEHICLES[type], wheels = [];
  const lights = { head: carMats.head.clone(), tail: carMats.tail.clone() };
  for (const k of ['paint', 'glass', 'dark', 'chrome', 'head', 'tail']) {
    if (!geo[k]) continue;
    const m = new THREE.Mesh(geo[k], k === 'paint' ? paint : lights[k] || carMats[k]);
    m.castShadow = k === 'paint' || k === 'glass' || k === 'dark';
    group.add(m);
  }
  if (geo.wheel) for (const [i, z] of s.ax.entries()) for (const k of [1, -1]) {
    const pivot = new THREE.Group(), w = new THREE.Group();
    const d = new THREE.Mesh(geo.wheel.dark, carMats.dark);
    d.castShadow = true;
    w.add(d, new THREE.Mesh(geo.wheel.chrome, carMats.chrome));
    pivot.add(w); pivot.position.set(k * (s.W / 2 - 0.095), s.r, z);
    group.add(pivot);
    wheels.push({ pivot, w, front: i === 0 });
  }
  const out = { group, wheels, lights, type, spec: s, setColor: c => paint.color.set(c) };
  if (s.body) {
    const mat = new THREE.MeshBasicMaterial({ map: plateTexture(plate), color: '#cfcfcf' }), g = new THREE.PlaneGeometry(0.52, 0.112);
    const front = new THREE.Mesh(g, mat), rear = new THREE.Mesh(g, mat);
    front.position.set(0, s.body[1][1] + 0.13, s.body[0][0] - 0.03); front.rotation.y = Math.PI;
    rear.position.set(0, (s.body.at(-1)[1] + s.body.at(-1)[2]) / 2 + (type === 'van' ? 0.05 : -0.06), s.body.at(-1)[0] + 0.03);
    group.add(front, rear);
    out.setPlate = t => { mat.map.dispose(); mat.map = plateTexture(t); };
    out.plateMat = mat;
  } else {
    out.setPlate = () => {};
    const blade = new THREE.Mesh(merge([[box(0.22, 0.03, 10), at(0, 0, 0)], [box(10, 0.03, 0.22), at(0, 0, 0)]]), carMats.dark);
    const tail = new THREE.Mesh(merge([[box(0.03, 0.1, 1.5)], [box(0.03, 1.5, 0.1)]]), carMats.dark);
    blade.position.set(0, 2.9, 0.3); tail.position.set(0.12, 2.4, 5.8);
    blade.castShadow = true;
    group.add(blade, tail);
    out.rotor = { blade, tail };
  }
  return out;
}

/** Many cars at once, one draw call per part and type. */
export class Fleet {
  constructor(scene, types, count) {
    this.sets = {};
    this.paint = paintMat('#ffffff');
    for (const type of types) {
      const g = parts(type), s = SPEC[type], wheel = k => s.ax.flatMap(z => [1, -1].map(x => [g.wheel[k], at(x * (s.W / 2 - 0.095), s.r, z)]));
      const geo = { paint: g.paint, glass: g.glass, dark: merge([[g.dark], ...wheel('dark')]), chrome: merge([[g.chrome], ...wheel('chrome')]), head: g.head, tail: g.tail };
      this.sets[type] = Object.entries(geo).map(([k, gg]) => {
        const m = new THREE.InstancedMesh(gg, k === 'paint' ? this.paint : carMats[k], count);
        m.frustumCulled = false; m.count = 0; m.castShadow = k === 'paint' || k === 'dark';
        scene.add(m);
        return m;
      });
    }
    this.o = new THREE.Object3D();
  }
  begin() { for (const t in this.sets) for (const m of this.sets[t]) m.count = 0; }
  add(type, x, y, z, yaw, pitch, color) {
    const o = this.o, set = this.sets[type], i = set[0].count;
    if (i >= set[0].instanceMatrix.count) return;
    o.position.set(x, y, z); o.rotation.set(pitch, yaw, 0, 'YXZ'); o.updateMatrix();
    for (const m of set) { m.setMatrixAt(i, o.matrix); m.count = i + 1; }
    set[0].setColorAt(i, color);
  }
  end() {
    for (const t in this.sets) for (const m of this.sets[t]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}

/** One-piece car for parked rows. */
export function parkedGeometry() {
  const g = parts('sedan'), s = SPEC.sedan;
  return merge([[g.paint, at(0, 0, 0), '#ffffff'], [g.glass, at(0, 0, 0), '#15191d'], [g.dark, at(0, 0, 0), '#141414'], [g.head, at(0, 0, 0), '#c9ced2'], [g.tail, at(0, 0, 0), '#7a1212'],
    ...s.ax.flatMap(z => [1, -1].flatMap(x => [[g.wheel.dark, at(x * 0.785, s.r, z), '#161616'], [g.wheel.chrome, at(x * 0.785, s.r, z), '#8d9195']]))]);
}

export function streetGeometry() {
  // Crossed cards with a painted tree; normals lean outwards so the light wraps around.
  const p = [], n = [], uv = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, c = Math.cos(a) * 3.1, s = Math.sin(a) * 3.1, v = p.length / 3;
    p.push(-c, 0, -s, c, 0, s, c, 7.4, s, -c, 7.4, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (const m of [-1, 1, 1, -1]) n.push(m * c * 0.12, 0.8, m * s * 0.12);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); crown.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  crown.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); crown.setIndex(idx);
  const glow = new THREE.CircleGeometry(9, 20).rotateX(-Math.PI / 2).translate(-1.7, 0.03, 0), count = glow.attributes.position.count;
  glow.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => i < 3 ? 1 : 0), 3));
  return {
    crown,
    pole: merge([[cyl(0.1, 8, 7, 0.06), at(0, 4, 0)], [cyl(0.045, 1.9, 6), at(-0.9, 8, 0, 0, 0, Math.PI / 2)]]),
    bulb: box(0.6, 0.1, 0.24).translate(-1.8, 7.95, 0), glow,
  };
}

const COATS = ['#2c3440', '#5b2f35', '#3f4a3a', '#6b5a45', '#30506b', '#7a3d2c', '#8d8a86', '#222226'];
export function personGeometry() {
  return {
    body: merge([[loft([[-0.17, 0.8, 1.45, 0.19], [0, 0.72, 1.52, 0.27], [0.17, 0.8, 1.45, 0.19]], 2.6), at(0, 0, 0), '#ffffff'],
      [cyl(0.07, 0.62, 7), at(0.3, 1.16, 0, 0, 0, 0.12), '#ffffff'], [cyl(0.07, 0.62, 7), at(-0.3, 1.16, 0, 0, 0, -0.12), '#ffffff'],
      [new THREE.SphereGeometry(0.13, 10, 8), at(0, 1.66, -0.01), '#c99a7c'], [new THREE.SphereGeometry(0.145, 10, 6, 0, 7, 0, 1.5), at(0, 1.69, 0.01), '#7a7672']]),
    leg: merge([[cyl(0.08, 0.8, 7), at(0, -0.4, 0), '#23262b'], [box(0.13, 0.09, 0.27), at(0, -0.78, -0.05), '#151515']]),
    coats: COATS.map(c => new THREE.Color(c)),
  };
}

// ------------------------------------------------------------------ landmarks

const WHITE = '#e9e4d8', BRICK = '#a4553f', GREEN = '#3c7a62', STONE = '#b9b1a2', BLUE = '#2f6f9c';
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 20);
const onion = r => lathe([[r * 0.72, 0], [r * 0.98, r * 0.35], [r, r * 0.7], [r * 0.8, r * 1.2], [r * 0.4, r * 1.65], [r * 0.12, r * 2.05], [0.01, r * 2.3]]);
const crossAt = (x, y, z, s = 1) => [[box(0.16 * s, 2 * s, 0.16 * s), at(x, y + s, z)], [box(1 * s, 0.16 * s, 0.16 * s), at(x, y + 1.35 * s, z)], [box(0.55 * s, 0.14 * s, 0.14 * s), at(x, y + 0.75 * s, z, 0, 0, 0.35)]];
const crescent = (x, y, z, s = 1) => [[new THREE.TorusGeometry(0.5 * s, 0.09 * s, 6, 14, 4.6), at(x, y + 0.7 * s, z, 0, 0, -0.72)], [cyl(0.05 * s, 0.5 * s, 6), at(x, y, z)]];

function minaret(h, r, sides = 8) {
  return [[cyl(r * 1.35, h * 0.16, sides), at(0, h * 0.08, 0), WHITE], [cyl(r, h * 0.56, sides, r * 0.78), at(0, h * 0.44, 0), WHITE], [cyl(r * 1.15, h * 0.035, sides), at(0, h * 0.73, 0), STONE],
    [cyl(r * 0.6, h * 0.1, sides), at(0, h * 0.79, 0), WHITE], [cyl(r * 0.85, h * 0.16, sides, 0.02), at(0, h * 0.92, 0), GREEN]];
}

/** Builds landmarks and returns places the player can drive to. */
export function buildLandmarks(city, scene, mats, geo) {
  const add = (x, z, yaw, plain, gold, y = 0) => {
    const g = new THREE.Group();
    if (plain?.length) { const m = new THREE.Mesh(merge(plain), mats.plain); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (gold?.length) { const m = new THREE.Mesh(merge(gold), mats.gold); m.castShadow = true; g.add(m); }
    g.position.set(x, y, z); g.rotation.y = yaw;
    scene.add(g);
    return g;
  };
  /** Footprint of the map building at a point. */
  const plot = (x, z) => {
    const i = Math.floor(x / 400), j = Math.floor(z / 400);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++)
      for (const s of city.solids(a, b)) if (x > s.box[0] && x < s.box[2] && z > s.box[1] && z < s.box[3] && polyHas(s.p, x, z)) return s;
    return null;
  };
  const polyHas = (p, x, z) => { let o = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) o = !o; return o; };
  const set = (x, z, h, kind = 2) => { const s = plot(x, z); if (s) { s.h = h; s.kind = kind; } return s; };

  // Caravanserai: courtyard complex, octagonal mosque, minaret.
  Object.assign(set(-528, -185, 8.5) || {}, { wall: WHITE, style: 1 }); set(-479, -153, 9.5, 3);
  add(-479, -153, 0, [[cyl(8.2, 14, 8), at(0, 7, 0), WHITE], [cyl(8.8, 0.7, 8), at(0, 14.2, 0), STONE], [cyl(8.4, 2, 8, 7.4), at(0, 15.4, 0), WHITE], [lathe([[7.5, 0], [7.4, 2.5], [6.2, 5.6], [3.6, 8.2], [0.3, 9.4], [0, 10.6]]), at(0, 16.3, 0), GREEN],
    ...Array.from({ length: 8 }, (_, i) => [box(1.4, 6, 0.3), at(Math.sin(i * Math.PI / 4 + Math.PI / 8) * 7.5, 7.5, Math.cos(i * Math.PI / 4 + Math.PI / 8) * 7.5, 0, i * Math.PI / 4 + Math.PI / 8), '#2b3c48'])], crescent(0, 26.8, 0, 1.6));
  add(-491, -129, 0, minaret(36, 3.4), crescent(0, 36, 0, 1.4));

  // Clock tower over the guardhouse, embankment.
  set(578, 1616, 8);
  const tower = [[box(6.4, 15, 6.4), at(0, 7.5, 0), BRICK], [box(7, 0.6, 7), at(0, 15.2, 0), WHITE], [box(5.6, 6.5, 5.6), at(0, 18.6, 0), BRICK], [box(6.2, 0.5, 6.2), at(0, 22, 0), WHITE], [cyl(4.1, 6, 4, 0.1), at(0, 25.2, 0, 0, Math.PI / 4), '#4a4f55']];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
    tower.push([cyl(1.9, 0.2, 24), at(s * 2.85, 18.7, c * 2.85, Math.PI / 2, 0, -a), '#f3efe2'], [box(0.16, 1.4, 0.1), at(s * 2.98, 19.2, c * 2.98, 0, a), '#222'], [box(0.9, 0.16, 0.1), at(s * 2.98 + c * 0.4, 18.7, c * 2.98 - s * 0.4, 0, a), '#222']);
    tower.push([box(1.5, 3, 0.2), at(s * 3.2, 9, c * 3.2, 0, a), '#37302c']);
  }
  add(564, 1612, 0.33, tower, [[new THREE.SphereGeometry(0.35, 10, 8), at(0, 28.4, 0)]]);

  // St Nicholas cathedral.
  set(1454, 408, 13);
  const church = [[cyl(3.4, 9, 12), at(0, 17, 0), WHITE]], domes = [[onion(3.7), at(0, 21.4, 0)], ...crossAt(0, 29.6, 0, 1.3)];
  for (const [x, z] of [[8, 8], [-8, 8], [8, -8], [-8, -8]]) { church.push([cyl(1.7, 5.5, 10), at(x, 15.5, z), WHITE]); domes.push([onion(1.9), at(x, 18.1, z)], ...crossAt(x, 22.3, z, 0.8)); }
  add(1454, 408, 0.5, church, domes);
  add(1431, 422, 0.5, [[box(6, 24, 6), at(0, 12, 0), WHITE], [cyl(2.4, 4, 10), at(0, 26, 0), WHITE]], [[onion(2.5), at(0, 27.8, 0)], ...crossAt(0, 33.3, 0, 1)]);

  // Mosques.
  set(285, -703, 9);
  add(279, -696, 0.6, [[lathe([[5, 0], [4.9, 1.6], [3.8, 4], [1.6, 5.6], [0, 6.6]]), at(0, 9, 0), GREEN]], crescent(0, 15.7, 0, 1));
  add(294, -713, 0, minaret(27, 1.9), crescent(0, 27, 0, 1));
  set(-413, 902, 9);
  add(-413, 902, 0, minaret(30, 2.3).map(([g, m, c]) => [g, m, c === WHITE ? BRICK : c]), crescent(0, 30, 0, 1.1));

  // House of Soviets.
  Object.assign(set(-273, 320, 21) || {}, { wall: '#d8cdb8' });
  // Water tower near the centre.
  add(500, -513, 0, [[cyl(4.2, 16, 12, 3.6), at(0, 8, 0), BRICK], [cyl(5, 6, 12, 5.2), at(0, 19, 0), BRICK], [cyl(5.6, 3.6, 12, 0.3), at(0, 23.8, 0), '#4a4f55']]);
  // Observation tower.
  add(955, 1481, 0, [[cyl(3, 14, 8, 2.4), at(0, 7, 0), BRICK], [cyl(3.6, 1.2, 8), at(0, 14.5, 0), STONE]]);

  // Chkalov monument at the top of the stairs to the river.
  add(442, 1712, -0.33, [[cyl(4.5, 0.6, 24), at(0, 0.3, 0), STONE], [cyl(1.5, 7, 16, 1.2), at(0, 3.9, 0), '#86594c'], [loft([[-0.35, 8.6, 11.4, 0.4], [0, 8.5, 11.7, 0.62], [0.35, 8.6, 11.4, 0.4]], 2.5), at(0, 0, 0), '#4d4a40'],
    [cyl(0.24, 1.9, 8), at(0.25, 8.2, 0), '#4d4a40'], [cyl(0.24, 1.9, 8), at(-0.25, 8.2, 0), '#4d4a40'], [new THREE.SphereGeometry(0.36, 12, 10), at(0, 12.1, 0), '#4d4a40'], [cyl(0.18, 1.8, 8), at(0.75, 10.4, 0, 0.3, 0, 0.35), '#4d4a40'], [cyl(0.18, 1.8, 8), at(-0.75, 10.4, 0, 0.3, 0, -0.35), '#4d4a40']]);

  // Pedestrian bridge "Europe–Asia": deck, pylons, cables.
  const A = new THREE.Vector3(455, 0, 1769), B = new THREE.Vector3(528, 0, 1961), len = A.distanceTo(B), yaw = Math.atan2(B.x - A.x, B.z - A.z), mid = A.clone().lerp(B, 0.5);
  const br = [[box(6.4, 0.7, len), at(0, 7.4, 0), STONE]];
  for (const k of [1, -1]) {
    br.push([box(0.12, 1.1, len), at(k * 3.1, 8.2, 0), BLUE], [box(5, 7.2, 1.6), at(0, 3.6, k * 62), STONE], [box(8, 0.8, 0.8), at(0, 24, k * 62), WHITE]);
    for (const x of [3.6, -3.6]) {
      br.push([box(0.8, 25, 0.9), at(x, 12.5, k * 62), WHITE]);
      const n = 26;
      for (let i = 0; i < n; i++) {
        const z0 = 62 * k * (1 - i / n), z1 = 62 * k * (1 - (i + 1) / n), f = z => 9 + 15 * (z / 62) ** 2, dy = f(z1) - f(z0), dz = z1 - z0;
        br.push([box(0.14, 0.14, Math.hypot(dy, dz) + 0.05), at(x * 0.88, (f(z0) + f(z1)) / 2, (z0 + z1) / 2, -Math.atan2(dy, dz) + (dz < 0 ? Math.PI : 0)), '#6d7378']);
        if (i % 2) br.push([box(0.05, f(z1) - 8, 0.05), at(x * 0.88, (f(z1) + 8) / 2, z1), '#6d7378']);
      }
      const e = len / 2 - 62, l = Math.hypot(e, 16);
      br.push([box(0.14, 0.14, l), at(x * 0.88, 16, k * (62 + e / 2), k * Math.atan2(16, e)), '#6d7378']);
    }
  }
  add(mid.x, mid.z, yaw, br);

  // Cable car next to the bridge.
  const E = new THREE.Vector3(500, 0, 1670), S = new THREE.Vector3(551, 0, 1922);
  for (const p of [E, S]) { const g = plot(p.x, p.z); if (!g) add(p.x, p.z, yaw, [[box(9, 6, 12), at(0, 3, 0), '#c8ccd0'], [box(10, 0.5, 13), at(0, 6.2, 0), BLUE], [cyl(0.4, 13, 8), at(0, 6.5, 0), STONE]]); }
  const cable = add((E.x + S.x) / 2, (E.z + S.z) / 2, Math.atan2(S.x - E.x, S.z - E.z), [[box(0.07, 0.07, E.distanceTo(S)), at(1.6, 13, 0), '#333'], [box(0.07, 0.07, E.distanceTo(S)), at(-1.6, 13, 0), '#333']]);
  const cabins = [1.6, -1.6].map((x, i) => {
    const c = new THREE.Mesh(merge([[box(1.7, 1.9, 1.7), at(0, -2.6, 0), i ? '#c6473a' : '#2f6fb0'], [box(1.75, 0.8, 1.4), at(0, -2.3, 0), '#1a2228'], [box(1.4, 0.8, 1.75), at(0, -2.3, 0), '#1a2228'], [cyl(0.05, 1.7, 6), at(0, -0.8, 0), '#333']]), mats.plain);
    c.position.set(x, 13, 0); cable.add(c);
    return c;
  });

  // "Europe–Asia" stele by the road bridge.
  const road = city.road(-496, 2280, 0, 90), sx = road ? road.x : -496, sz = road ? road.z : 2280, spot = city.free(sx + 14, sz, 3);
  add(spot[0], spot[1], 0, [[box(1.6, 15, 1.6), at(0, 7.5, 0), WHITE], [box(3, 0.6, 3), at(0, 0.3, 0), STONE]], [[new THREE.SphereGeometry(1.2, 18, 14), at(0, 16.1, 0)]]);

  // New Year tree on Lenin square, December and January.
  const month = new Date().getMonth(), festive = month === 11 || month === 0, sq = city.free(-190, 345, 9);
  if (festive) {
    const tree = [], balls = [];
    for (let i = 0; i < 7; i++) tree.push([new THREE.ConeGeometry(6.6 - i * 0.85, 5, 14), at(0, 3.6 + i * 2.7, 0, 0, i), i % 2 ? '#23553a' : '#1c4a33']);
    for (let i = 0; i < 90; i++) { const t = i / 90, r = 6.4 * (1 - t) + 0.3, a = i * 2.4; balls.push([new THREE.SphereGeometry(0.28, 6, 5), at(Math.cos(a) * r, 2.2 + t * 20, Math.sin(a) * r), ['#ffcf5a', '#ff5a4a', '#7fd0ff', '#ffffff'][i % 4]]); }
    const fir = new THREE.Mesh(merge(tree), mats.people); fir.position.set(sq[0], 0, sq[1]); fir.castShadow = true; scene.add(fir);
    add(sq[0], sq[1], 0, null, [[new THREE.OctahedronGeometry(1.2), at(0, 24.2, 0)]]);
    const lights = new THREE.Mesh(merge(balls), new THREE.MeshBasicMaterial({ vertexColors: true }));
    lights.position.set(sq[0], 0, sq[1]); scene.add(lights);
  }
  return { cabins, half: E.distanceTo(S) / 2 - 8, square: sq, festive };
}

export const PLACES = [
  ['Железнодорожный вокзал', -1660, -735], ['Автовокзал', -1790, -385], ['Караван-Сарай', -395, -90], ['Дом Советов', -230, 345],
  ['Набережная Урала', 600, 1690], ['Памятник Чкалову', 430, 1690], ['Мост «Европа — Азия»', 470, 1750], ['Часовая башня', 560, 1590],
  ['Драматический театр', 160, 985], ['ЦУМ', 165, 205], ['Никольский собор', 1450, 420], ['Центральная мечеть', 285, -700],
  ['Университет (ОГУ)', 390, -660], ['ТРК «Гулливер»', -575, -4560], ['ТРК «Армада»', 6780, -640], ['Стадион «Оренбург»', -100, -4030],
  ['ДКиС «Газовик»', 1310, 690], ['Музей космонавтики', 930, 1130], ['Аквапарк «Лимпопо»', 5700, -4800], ['Парк Гагарина', 4660, -600],
  ['Парк 50-летия СССР', 2250, -6580], ['Парк «Тополя»', -650, 120], ['Стела «Европа — Азия»', -496, 2280], ['Кинотеатр «Сокол»', 2070, -2820],
].map(([name, x, z]) => ({ name, x, z }));
