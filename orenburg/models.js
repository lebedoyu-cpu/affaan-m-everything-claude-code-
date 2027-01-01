// Vehicles, street furniture, people and landmarks, all built from code.
// Vehicles point along −z; y = 0 is the road.
import * as THREE from 'three';
import { carShell, carWheel } from './cars.js';
import { offroadShell, offroadWheel } from './offroad.js';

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

// Length, width, wheel radius, axles; `line` is the bonnet–belt–boot height along the car, `cabin` the glasshouse.
// lamps and rear: [inner edge 0…1 across, how far round the corner, lower, upper edge].
const SPEC = {
  sedan: { name: 'Седан', top: 46, power: 6.5, L: 4.5, W: 1.8, r: 0.32, ax: [-1.36, 1.3], low: 0.2,
    line: [[-2.2, 0.72], [-1.7, 0.83], [-0.95, 0.93], [0.4, 0.96], [1.3, 1.0], [2.2, 1.0]], crown: 0.05,
    cabin: { zf0: -1.12, zf1: -0.28, zr0: 1.72, zr1: 0.92, w0: 0.8, w1: 0.6, top: 1.47 }, posts: [0.47, 0.88],
    lamps: [0.62, 0.86, 0.62, 0.8], rear: [0.5, 0.86, 0.62, 0.84], grille: [0.5, 0.76], doors: [-0.72, 0.3, 1.02], handles: [0.1, 0.86] },
  hatch: { name: 'Хэтчбек', top: 44, power: 7, L: 4.0, W: 1.74, r: 0.31, ax: [-1.24, 1.26], low: 0.2,
    line: [[-1.95, 0.76], [-1.5, 0.88], [-0.95, 0.96], [0.4, 1.0], [1.9, 1.06]],
    cabin: { zf0: -1.16, zf1: -0.38, zr0: 1.84, zr1: 1.42, w0: 0.78, w1: 0.6, top: 1.5 }, posts: [0.44, 0.82],
    lamps: [0.56, 0.78, 0.62, 0.84], rear: [0.66, 0.88, 0.62, 0.95], grille: [0.5, 0.72], doors: [-0.76, 0.24, 1.0], handles: [0.06, 0.82] },
  suv: { name: 'Внедорожник', top: 48, power: 7.5, L: 4.8, W: 1.96, r: 0.39, ax: [-1.45, 1.42], low: 0.32, arch: 0.08,
    line: [[-2.3, 0.98], [-1.8, 1.08], [-1.0, 1.15], [0.4, 1.17], [2.3, 1.2]],
    cabin: { zf0: -1.18, zf1: -0.5, zr0: 2.24, zr1: 1.94, w0: 0.9, w1: 0.73, top: 1.8 }, posts: [0.38, 0.74],
    lamps: [0.58, 0.86, 0.64, 0.86], rear: [0.72, 0.9, 0.6, 0.97], grille: [0.44, 0.84], doors: [-0.84, 0.24, 1.16], handles: [0.02, 0.95] },
  g63: { name: 'G63 2026', top: 67, power: 11, L: 4.87, W: 1.98, r: 0.41, ax: [-1.5, 1.39], square: true },
  sport: { name: 'Спорткар', top: 70, power: 12, L: 4.4, W: 1.9, r: 0.34, ax: [-1.32, 1.3], low: 0.14,
    line: [[-2.15, 0.56], [-1.3, 0.78], [-0.7, 0.82], [0.5, 0.84], [1.3, 0.93], [2.15, 0.88]],
    cabin: { zf0: -1.1, zf1: -0.05, zr0: 1.85, zr1: 0.65, w0: 0.8, w1: 0.54, top: 1.22 }, posts: [0.66],
    lamps: [0.56, 0.84, 0.68, 0.84], rear: [0.3, 0.9, 0.7, 0.82], grille: [0.3, 0.42], doors: [-0.66, 0.66], handles: [0.5] },
  van: { name: 'Маршрутка', top: 36, power: 5, L: 5.6, W: 2.06, r: 0.36, ax: [-1.8, 1.5], low: 0.3, arch: 0.07,
    line: [[-2.75, 0.98], [-2.3, 1.18], [-1.9, 1.3], [2.8, 1.32]], nose: [[0, 0.96], [0.15, 1], [0.5, 0.995], [0.85, 0.95], [1, 0.87]], tail: [[0, 0.97], [0.12, 1], [0.4, 0.985], [1, 0.965]],
    cabin: { zf0: -2.32, zf1: -1.35, zr0: 2.72, zr1: 2.66, w0: 0.97, w1: 0.86, top: 2.36 }, posts: [0.2, 0.47, 0.74],
    lamps: [0.6, 0.9, 0.56, 0.84], rear: [0.84, 0.95, 0.5, 0.95], grille: [0.42, 0.66], doors: [-1.2, -0.1, 1.0], handles: [-0.3] },
};
export const VEHICLES = { sedan: SPEC.sedan, hatch: SPEC.hatch, suv: SPEC.suv, g63: SPEC.g63, sport: SPEC.sport, van: SPEC.van, heli: { name: 'Вертолёт', top: 75, power: 9, L: 8, W: 2.2, r: 0.3, fly: true } };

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
function parts(type, level = 2) {
  const key = type + level;
  if (!cache[key]) {
    const shell = type === 'heli' ? { parts: heliParts() } : (SPEC[type].square ? offroadShell : carShell)(SPEC[type], level), b = shell.parts, geo = { plates: shell.plates };
    for (const k in b) if (b[k].length) geo[k] = merge(b[k]);
    if (SPEC[type]) { const w = (SPEC[type].square ? offroadWheel : carWheel)(SPEC[type].r, level); geo.wheel = { dark: merge(w.dark), chrome: merge(w.chrome) }; }
    cache[key] = geo;
  }
  return cache[key];
}

export const carMats = {
  glass: new THREE.MeshStandardMaterial({ color: '#1a2226', metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: '#17181a', metalness: 0.1, roughness: 0.75, side: THREE.DoubleSide }),
  chrome: new THREE.MeshStandardMaterial({ color: '#c3c7cb', metalness: 0.9, roughness: 0.25 }),
  head: new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.15, emissive: '#fff1d0', emissiveIntensity: 0.2 }),
  tail: new THREE.MeshStandardMaterial({ color: '#8a1414', roughness: 0.25, emissive: '#ff1a10', emissiveIntensity: 0.15 }),
};
export const paintMat = color => new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06 });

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
  const geo = parts(type), group = new THREE.Group(), body = new THREE.Group(), paint = paintMat(color), s = VEHICLES[type], wheels = [];
  const lights = { head: carMats.head.clone(), tail: carMats.tail.clone() };
  for (const k of ['paint', 'glass', 'dark', 'chrome', 'head', 'tail']) {
    if (!geo[k]) continue;
    const m = new THREE.Mesh(geo[k], k === 'paint' ? paint : lights[k] || carMats[k]);
    m.castShadow = k === 'paint' || k === 'glass' || k === 'dark';
    body.add(m);
  }
  if (geo.wheel) for (const [i, z] of s.ax.entries()) for (const k of [1, -1]) {
    const pivot = new THREE.Group(), w = new THREE.Group();
    const d = new THREE.Mesh(geo.wheel.dark, carMats.dark);
    d.castShadow = true;
    w.add(d, new THREE.Mesh(geo.wheel.chrome, carMats.chrome));
    pivot.add(w); pivot.position.set(k * (s.W / 2 - 0.115), s.r, z);
    group.add(pivot);
    wheels.push({ pivot, w, front: i === 0 });
  }
  group.add(body);
  const out = { group, body, wheels, lights, type, spec: s, setColor: c => paint.color.set(c) };
  if (!s.fly) {
    const mat = new THREE.MeshBasicMaterial({ map: plateTexture(plate), color: '#cfcfcf' }), g = new THREE.PlaneGeometry(0.52, 0.112);
    const front = new THREE.Mesh(g, mat), rear = new THREE.Mesh(g, mat);
    front.position.set(...geo.plates[0]); front.rotation.y = Math.PI; front.position.z -= 0.012;
    rear.position.set(...geo.plates[1]); rear.position.z += 0.012;
    body.add(front, rear);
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
      const g = parts(type, 1), s = SPEC[type], wheel = k => s.ax.flatMap(z => [1, -1].map(x => [g.wheel[k], at(x * (s.W / 2 - 0.115), s.r, z)]));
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
  const g = parts('sedan', 0), s = SPEC.sedan;
  return merge([[g.paint, at(0, 0, 0), '#ffffff'], [g.glass, at(0, 0, 0), '#15191d'], [g.dark, at(0, 0, 0), '#141414'], [g.head, at(0, 0, 0), '#c9ced2'], [g.tail, at(0, 0, 0), '#7a1212'],
    ...s.ax.flatMap(z => [1, -1].flatMap(x => [[g.wheel.dark, at(x * (s.W / 2 - 0.115), s.r, z), '#161616'], [g.wheel.chrome, at(x * (s.W / 2 - 0.115), s.r, z), '#8d9195']]))]);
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
  ['Парк 50-летия СССР', 2250, -6580], ['Парк «Тополя»', -650, 120], ['«Город еды»', 4995, -6925], ['Улица Поляничко', 5000, -5985], ['Стела «Европа — Азия»', -496, 2280], ['Кинотеатр «Сокол»', 2070, -2820],
].map(([name, x, z]) => ({ name, x, z }));

/** Branching tree for close views: limbs of wood and cards of fine twigs or leaves. */
export function treeGeometry(seed) {
  let n = seed;
  const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  const limbs = [], cards = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const grow = (p, dir, len, r, level) => {
    const end = p.clone().addScaledVector(dir, len), r2 = r * (level ? 0.55 : 0.72), g = new THREE.CylinderGeometry(r2, r, len, level > 1 ? 4 : 7, 1, true);
    limbs.push([g, new THREE.Matrix4().compose(p.clone().lerp(end, 0.5), q.setFromUnitVectors(up, dir), new THREE.Vector3(1, 1, 1))]);
    if (level > 1) for (let k = 0; k < 2; k++) {
      const s = 1.5 + rnd() * 0.9, c = new THREE.PlaneGeometry(s, s).translate(0, s * 0.42, 0), d = dir.clone().add(new THREE.Vector3(rnd() - 0.5, 0.25, rnd() - 0.5).multiplyScalar(0.7)).normalize();
      cards.push([c, new THREE.Matrix4().compose(p.clone().lerp(end, 0.3 + k * 0.6), q.setFromUnitVectors(up, d).clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6)), new THREE.Vector3(1, 1, 1))]);
    }
    if (level > 2) return;
    const count = level ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i + rnd() * 0.6) / count * Math.PI * 2, tilt = (level ? 0.55 : 0.5) + rnd() * 0.35, side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      grow(p.clone().lerp(end, i ? 0.55 + 0.45 * rnd() : 1), dir.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).add(new THREE.Vector3(0, 0.18, 0)).normalize(), len * (0.58 + rnd() * 0.2), r2 * 0.8, level + 1);
    }
  };
  grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((rnd() - 0.5) * 0.1, 1, (rnd() - 0.5) * 0.1).normalize(), 3, 0.19, 0);
  const twigs = new THREE.BufferGeometry(), P = [], N = [], U = [], v = new THREE.Vector3();
  for (const [g, m] of cards) { const t = g.toNonIndexed(); for (let i = 0; i < t.attributes.position.count; i++) { v.fromBufferAttribute(t.attributes.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.y -= 4; v.normalize(); N.push(v.x, Math.abs(v.y) * 0.6 + 0.4, v.z); U.push(t.attributes.uv.getX(i), t.attributes.uv.getY(i)); } }
  twigs.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); twigs.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); twigs.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return { limbs: merge(limbs), twigs };
}

/** Old-style lantern, bench and bin for walking streets. */
export function furnitureGeometry() {
  const iron = '#22282b', plank = '#8a5f3c';
  const lantern = merge([[cyl(0.17, 0.5, 8, 0.12), at(0, 0.25, 0), iron], [cyl(0.06, 3.1, 8, 0.045), at(0, 2, 0), iron], [cyl(0.1, 0.1, 8), at(0, 1.2, 0), iron], [box(1.1, 0.05, 0.05), at(0, 3.35, 0), iron],
    ...[-0.5, 0.5].flatMap(x => [[cyl(0.05, 0.16, 6), at(x, 3.45, 0), iron], [cyl(0.24, 0.16, 6, 0.04), at(x, 4.0, 0), iron], [cyl(0.03, 0.12, 6, 0.01), at(x, 4.13, 0), iron]])]);
  const lamp = merge([-0.5, 0.5].map(x => [cyl(0.1, 0.4, 6, 0.18), at(x, 3.72, 0)]));
  const bench = merge([...[0, 1, 2, 3].map(i => [box(1.8, 0.035, 0.095), at(0, 0.45, -0.18 + i * 0.115), plank]), ...[0, 1, 2].map(i => [box(1.8, 0.095, 0.035), at(0, 0.6 + i * 0.12, 0.25 + i * 0.025, -0.2), plank]),
    ...[-0.75, 0.75].flatMap(x => [[box(0.05, 0.45, 0.05), at(x, 0.22, -0.15), iron], [box(0.05, 0.95, 0.05), at(x, 0.45, 0.24, -0.1), iron], [box(0.05, 0.05, 0.5), at(x, 0.42, 0.03), iron], [box(0.05, 0.04, 0.45), at(x, 0.66, 0), iron]]),
    [cyl(0.2, 0.65, 10, 0.23), at(1.5, 0.35, 0), iron]]);
  return { lantern, lamp, bench };
}

/** Yard of «Город еды» after photos: two rows of pavilions under one light gallery roof, yellow roof letters, thujas, a yellow crossing. */
export function foodCity(city, scene, mats, street) {
  // Grid of the pavilions: u = −1…2 along the rows, v = 0…1 across.
  const A = [4967.1, -6988.3], U = [-21.6, -23.5], V = [-23.6, 22.2], LU = Math.hypot(...U), yaw = Math.atan2(-U[1], U[0]), P = (u, v) => [A[0] + U[0] * u + V[0] * v, A[1] + U[1] * u + V[1] * v];
  const solid = [], lamp = [], iron = '#23272a', yellow = '#f0b90f';
  const put = (list, u, v, parts) => { const [x, z] = P(u, v), M0 = at(x - A[0], 0, z - A[1], 0, yaw); for (const [g, m, c] of parts) list.push([g, M0.clone().multiply(m || new THREE.Matrix4()), c]); };
  // Gallery between the rows.
  const len = LU * 3 + 22, wide = 12.5;
  put(solid, 0.5, 0.5, [[box(len, 0.3, wide), at(0, 9.9, 0), '#d2b584'], [box(len + 0.4, 0.5, 0.25), at(0, 9.8, wide / 2), iron], [box(len + 0.4, 0.5, 0.25), at(0, 9.8, -wide / 2), iron]]);
  for (let i = 0; i <= 15; i++) { const x = -len / 2 + 0.3 + (len - 0.6) * i / 15; put(solid, 0.5, 0.5, [[box(0.18, 0.35, wide), at(x, 9.5, 0), iron], ...(i % 3 ? [] : [[box(0.25, 9.6, 0.25), at(x, 4.8, wide / 2 - 0.6), iron], [box(0.25, 9.6, 0.25), at(x, 4.8, 0.6 - wide / 2), iron]])]); put(lamp, 0.5, 0.5, [-3, 0, 3].map(z => [new THREE.SphereGeometry(0.13, 8, 6), at(x, 8.4 - Math.abs(z) * 0.1, z)])); }
  put(solid, 0.5, 0.5, [[lathe([[2.8, 0], [2.9, 0.5], [2.6, 0.55], [2.4, 0.5], [2.3, 0.3], [0.5, 0.3], [0.4, 1.5], [1.3, 1.8], [1.35, 1.92], [0.3, 1.85], [0.2, 2.6], [0, 2.7]], 32), at(0, 0, 0), '#b9b2a6'], [cyl(2.35, 0.05, 32), at(0, 0.34, 0), '#9fb9c6']]);
  // Yellow tables in the gallery and along the fronts, thujas by the glass.
  const table = (u, v) => put(solid, u, v, [[cyl(0.45, 0.05, 14), at(0, 0.76, 0), yellow], [cyl(0.05, 0.75, 6), at(0, 0.38, 0), iron], ...[0, 1, 2, 3].map(i => [cyl(0.19, 0.46, 10), at(Math.cos(i * 1.571) * 0.85, 0.23, Math.sin(i * 1.571) * 0.85), yellow])]);
  for (let i = 0; i < 12; i++) if (i < 5 || i > 6) { table(-1.2 + i * 0.31, 0.44); table(-1.05 + i * 0.31, 0.56); }
  const thuja = (u, v, h) => put(solid, u, v, [[cyl(0.42, h * 0.55, 9, 0.5), at(0, h * 0.3, 0), '#39502f'], [cyl(0.5, h * 0.62, 9, 0.03), at(0, h * 0.78, 0), '#415a35'], [cyl(0.34, 0.35, 10, 0.4), at(0, 0.17, 0), '#4a4a48']]);
  for (let i = 0; i < 16; i++) for (const v of [-0.5, 1.5]) if (i % 4) thuja(-1.36 + i * 0.25, v, 2.3 + (i * 7 % 5) * 0.12);
  // Crossing from the car park.
  for (let i = 0; i < 12; i++) put(solid, -1.72, 0.5, [[box(5, 0.03, 0.55), at(0, 0.03, (i - 5.5) * 1.1), i % 2 ? '#e9e9e4' : yellow]]);
  // Strings of bulbs along the roof edges, lanterns below.
  for (const v of [-0.33, 1.33]) for (let i = 0; i < 90; i++) put(lamp, -1.42 + i * 3.84 / 89, v, [[new THREE.SphereGeometry(0.07, 6, 4), at(0, 9.25 - Math.sin(i / 8 * Math.PI) ** 2 * 0.35, 0)]]);
  for (let i = 0; i < 6; i++) for (const v of [-0.62, 1.62]) { put(solid, -1.5 + i * 0.8, v, [[street.lantern, null, iron]]); put(lamp, -1.5 + i * 0.8, v, [[street.lamp]]); }
  // Roof letters on a truss, towards the car park and towards the road.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g2 = c.getContext('2d'); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillStyle = '#fff'; g2.font = '800 128px "Unbounded", sans-serif';
  let s = 128; while (g2.measureText('РЫНОК ЕДЫ').width > 1000 && (s -= 4) > 40) g2.font = `800 ${s}px "Unbounded", sans-serif`;
  g2.fillText('РЫНОК ЕДЫ', 512, 84);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ color: '#f5b80c', alphaMap: t, alphaTest: 0.5, roughness: 0.5, emissive: '#f5b80c', emissiveIntensity: 0.25 }), edge = face.clone(); edge.color.set('#8a6505'); edge.emissiveIntensity = 0.1;
  const g = new THREE.Group(); g.position.set(A[0], 0, A[1]);
  for (const [u, v, turn] of [[-1.36, 0.5, 0], [0.5, -0.3, 1]]) {
    const [x, z] = P(u, v), q = new THREE.Group(), dir = turn ? [-V[0], -V[1]] : [-U[0], -U[1]];
    q.position.set(x - A[0], 11.9, z - A[1]); q.rotation.y = Math.atan2(dir[0], dir[1]);
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.34), k < 6 ? edge : face); m.position.z = k * 0.05; m.castShadow = k === 6; q.add(m); }
    const back = new THREE.Mesh(merge([[box(14.5, 0.09, 0.09), at(0, 0.6, -0.1), iron], [box(14.5, 0.09, 0.09), at(0, -0.6, -0.1), iron], ...Array.from({ length: 8 }, (_, i) => [box(0.09, 3.4, 0.09), at(-7.2 + i * 2.06, -0.9, -0.12), iron])]), mats.furniture);
    q.add(back); g.add(q);
  }
  const a = new THREE.Mesh(merge(solid), mats.furniture), b = new THREE.Mesh(merge(lamp), mats.bulb);
  a.castShadow = a.receiveShadow = true; g.add(a, b); scene.add(g);
  return g;
}

/** River side of the embankment: stone balustrade with iron railings, following the two riverside walks. */
export function embankment(city, scene, mats) {
  const stone = [], iron = [];
  for (const w of city.walks) {
    if (!w.wide || w.p.length < 40 || w.p[1] < 1290 || Math.abs(w.p[0] - 438) > 3 && Math.abs(w.p[0] - 1295) > 3) continue;
    for (let k = 2; k < w.p.length; k += 2) {
      const [x0, z0, x1, z1] = w.p.slice(k - 2, k + 2), l = Math.hypot(x1 - x0, z1 - z0); if (l < 2) continue;
      let nx = -(z1 - z0) / l, nz = (x1 - x0) / l; if (nz < 0) { nx = -nx; nz = -nz; } // the river is to the south
      const yaw = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(l / 3.2)), step = l / n;
      for (let i = 0; i < n; i++) {
        const c = (i + 0.5) / n, x = x0 + (x1 - x0) * c + nx * 7.4, z = z0 + (z1 - z0) * c + nz * 7.4, here = m => at(x, 0, z, 0, yaw).multiply(m);
        if (x > 440 && x < 545 && z > 1735 && z < 1800) continue; // landing of the footbridge
        stone.push([box(0.5, 1.15, 0.5), here(at(-step / 2, 0.57, 0)), '#cfc7b8'], [box(0.62, 0.12, 0.62), here(at(-step / 2, 1.2, 0)), '#ddd6c8'], [box(step, 0.3, 0.36), here(at(0, 0.15, 0)), '#bdb5a6']);
        iron.push([box(step - 0.5, 0.06, 0.07), here(at(0, 1.05, 0)), '#23282b'], [box(step - 0.5, 0.04, 0.05), here(at(0, 0.42, 0)), '#23282b']);
        for (let u = -step / 2 + 0.42; u < step / 2 - 0.3; u += 0.3) iron.push([box(0.025, 0.65, 0.025), here(at(u, 0.72, 0)), '#23282b']);
      }
    }
  }
  for (const list of [stone, iron]) if (list.length) { // pieces of 200 m, so that distant ones are not drawn
    const cells = new Map();
    for (const q of list) { const key = Math.floor(q[1].elements[12] / 200); (cells.get(key) || cells.set(key, []).get(key)).push(q); }
    for (const c of cells.values()) { const m = new THREE.Mesh(merge(c), mats.furniture); m.castShadow = m.receiveShadow = true; scene.add(m); }
  }
}
