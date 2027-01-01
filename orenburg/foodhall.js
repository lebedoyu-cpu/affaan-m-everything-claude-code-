// «Город еды» round the eight glass pavilions (their walls are in facade.js): gates with letters, tenants' signs, posters,
// thujas, strings of bulbs, the cleared car park. After a photo of the open food hall (Yandex Maps) and two of November 2021.
// Names of tenants come from listings; where each of them trades, apart from the corner by the yellow gate, is a guess.
import * as THREE from 'three';
import { merge } from './models.js';
import { shared } from './look.js';

const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, n = 16, top = r) => new THREE.CylinderGeometry(top, r, h, n);
const IRON = '#1b1e21', YELLOW = '#f2bb10', H = 9;
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** One picture with all signs; `cells` tells where each of them is and its proportions. */
function atlas() {
  const c = document.createElement('canvas'), S = 2048; c.width = c.height = S;
  const g = c.getContext('2d'), cells = {};
  let x = 0, y = 0, row = 0;
  const cell = (key, w, h, draw) => {
    if (x + w > S) { x = 0; y += row; row = 0; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore();
    cells[key] = { u0: (x + 2) / S, u1: (x + w - 2) / S, v0: 1 - (y + h - 2) / S, v1: 1 - (y + 2) / S, ratio: w / h };
    x += w; row = Math.max(row, h);
  };
  const fill = (k, a, b, w, h) => { g.fillStyle = k; g.fillRect(a, b, w, h); };
  const word = (t, cx, cy, wide, size, k, weight = 800) => { g.fillStyle = k; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = `${weight} ${size}px "Unbounded", sans-serif`; while (g.measureText(t).width > wide && (size -= 2) > 10); g.fillText(t, cx, cy); };
  const bucket = (cx, cy, s) => { for (const i of [0, 1, 2, 3, 4]) { g.fillStyle = i % 2 ? '#e4002b' : '#fff'; g.beginPath(); const a = -s / 2 + i * s / 5, b = a + s / 5; g.moveTo(cx + a, cy - s * 0.35); g.lineTo(cx + b, cy - s * 0.35); g.lineTo(cx + b * 0.76, cy + s * 0.6); g.lineTo(cx + a * 0.76, cy + s * 0.6); g.fill(); } for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#c27a2c' : '#dc9a45'; g.beginPath(); g.arc(cx - s * 0.42 + i * s * 0.14, cy - s * (0.42 + 0.1 * (i % 2)), s * 0.14, 0, 7); g.fill(); } };
  cell('rostics', 320, 320, (w, h) => { fill('#fff', 0, 0, w, h); fill('#e4002b', 0, 0, 74, h); fill('#e4002b', w - 74, 0, 74, h); bucket(w / 2, 130, 120); word("ROSTIC'S", w / 2, 268, 166, 40, '#b00020'); });
  cell('poster1', 240, 400, (w, h) => { fill('#e01128', 0, 0, w, h); bucket(w / 2, 180, 150); word("ROSTIC'S", w / 2, 340, 200, 40, '#fff'); });
  cell('poster2', 240, 400, (w, h) => { fill('#e01128', 0, 0, w, h); word('ОСТРЫЕ', w / 2, 70, 200, 44, '#fff'); word('КРЫЛЬЯ', w / 2, 120, 200, 44, '#fff'); bucket(w / 2, 270, 140); });
  cell('chio', 300, 300, (w, h) => { fill('#15171a', 0, 0, w, h); g.fillStyle = '#e2272b'; g.beginPath(); g.arc(150, 150, 138, 0, 7); g.fill(); word('ЧИО', 150, 112, 210, 84, '#fff'); word('ЧИО', 150, 196, 210, 84, '#16181b'); });
  cell('chioline', 600, 130, (w, h) => { fill('#f4f4f2', 0, 0, w, h); fill('#15171a', 8, 8, w - 16, h - 16); word('ЧИО ЧИО', 200, 66, 320, 70, '#fff'); word('ЯПОНСКАЯ КУХНЯ', 480, 66, 200, 30, '#f4f4f2', 600); });
  const bar = (key, t, back, ink, w = 680, h = 120) => cell(key, w, h, () => { fill(back, 0, 0, w, h); word(t, w / 2, h / 2 + 3, w - 50, 76, ink); });
  bar('market', 'ФЕРМЕРСКИЙ РЫНОК', '#f2bb10', '#1b1e21', 900); bar('grizzly', 'GRIZZLY', '#1a1a1a', '#f0e3c8'); bar('hanguk', 'HANGUK', '#ffffff', '#c8202f'); bar('meat', 'ХОЧУ МЯСА', '#7d1018', '#ffffff');
  bar('sweet', 'SWEETHEART', '#f6cdd6', '#8c1f45'); bar('coffee', 'СЧАСТЬЕ & РАДОСТИ', '#3a1a16', '#f8e6c4', 900); bar('bread', 'ПЕКАРНЯ', '#f5ead2', '#7a4416'); bar('flowers', 'ЦВЕТЫ', '#245b3c', '#ffffff'); bar('pizza', 'ДОДО ПИЦЦА', '#ff6900', '#ffffff'); bar('fish', 'АЗИЯ ТУТ', '#9c1f24', '#ffffff'); bar('cheese', 'SHAMELESS', '#101113', '#ffffff'); bar('court', 'ГОРОЖАНЕ БАР', '#23313f', '#f3dfbd');
  const round = (key, back, ink, t) => cell(key, 160, 160, (w, h) => { fill('#15171a', 0, 0, w, h); g.fillStyle = back; g.beginPath(); g.arc(80, 80, 74, 0, 7); g.fill(); word(t, 80, 84, 120, 56, ink); });
  round('dot1', '#e2272b', '#fff', 'ЧИО'); round('dot2', '#f4f4f2', '#15171a', 'WOK'); round('dot3', '#f2bb10', '#15171a', 'ЕДА'); round('dot4', '#245b3c', '#fff', '24');
  cell('flag', 150, 460, (w, h) => { fill('#f2bb10', 0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); word('ГОРОД ЕДЫ', 0, 4, 420, 62, '#1b1e21'); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, cells };
}

/** Letters cut from a picture, several planes deep, with bulbs that glow. */
function letters(text, wide, { face, hole, bulb, side, egg }) {
  const W = 2048, K = 300, tall = wide * K / W, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = b.width = W; c.height = b.height = K;
  const g = c.getContext('2d'), q = b.getContext('2d'), group = new THREE.Group(); g.textBaseline = 'middle';
  let s = 260; do g.font = `800 ${s}px "Unbounded", sans-serif`; while (g.measureText(text).width > W - 40 && (s -= 4) > 60);
  const x0 = (W - g.measureText(text).width) / 2, first = g.measureText(text[0]).width, o = g.measureText(text[1]).width;
  g.fillStyle = face;
  if (egg) { g.fillText(text[0], x0, K / 2); g.fillText(text.slice(2), x0 + g.measureText(text.slice(0, 2)).width, K / 2); } else g.fillText(text, x0, K / 2);
  q.fillStyle = '#000'; q.fillRect(0, 0, W, K); g.globalCompositeOperation = 'source-atop';
  for (let y = 22, r = 0; y < K; y += 25, r++) for (let x = 12 + r % 2 * 12; x < W; x += 25) {
    g.fillStyle = hole; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = bulb; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
    q.fillStyle = '#ffc070'; q.beginPath(); q.arc(x, y, 8, 0, 7); q.fill();
  }
  const map = new THREE.CanvasTexture(c), glow = new THREE.CanvasTexture(b); map.colorSpace = glow.colorSpace = THREE.SRGBColorSpace; map.anisotropy = glow.anisotropy = 8;
  const front = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.45, metalness: 0.15, emissive: '#ffffff', emissiveMap: glow }), edge = new THREE.MeshStandardMaterial({ map, color: side, alphaTest: 0.5, roughness: 0.6 }), plane = new THREE.PlaneGeometry(wide, tall);
  for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(plane, k < 7 ? edge : front); m.position.z = 0.02 + k * 0.045; m.castShadow = k === 7; if (k === 7) m.onBeforeRender = () => { front.emissiveIntensity = 0.15 + shared.night.value * 3; }; group.add(m); }
  return { group, tall, egg: ((x0 + first + o * 0.5) / W - 0.5) * wide };
}

const tree = seed => { // thuja: a narrow cone with a ragged surface
  const g = new THREE.CylinderGeometry(0.02, 0.52, 3.5, 14, 16, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3.5 + 0.5, k = (0.78 + 0.34 * hash(seed + i % 15 * 3.1 + Math.floor(i / 15) * 7.7)) * Math.min(1, 0.55 + y * 4) * (1 + 0.5 * y * (1 - y)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  for (let i = 14; i < p.count; i += 15) { p.setX(i, p.getX(i - 14)); p.setZ(i, p.getZ(i - 14)); }
  g.computeVertexNormals(); return g;
};

export function foodHall(city, scene, mats) {
  const spots = city.streets.filter(s => s.style === 'pavilion' && !s.row), C = [4943.5, -6988.5], L = Math.hypot(21.6, 23.5), ux = -21.6 / L, uz = -23.5 / L;
  // Own axes: x along the rows, z towards the main road and its car park.
  const local = (x, z) => [(x - C[0]) * ux + (z - C[1]) * uz, -(x - C[0]) * uz + (z - C[1]) * ux];
  const halls = spots.map(s => city.plot(...s.at)).filter(Boolean).map(b => { const q = []; for (let i = 0; i < b.p.length; i += 2) q.push(local(b.p[i], b.p[i + 1])); const xs = q.map(p => p[0]), zs = q.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
  if (halls.length < 8) return null;
  const front = halls.filter(h => h.z0 > 0).sort((a, b) => a.x0 - b.x0), back = halls.filter(h => h.z0 <= 0).sort((a, b) => a.x0 - b.x0);
  const root = new THREE.Group(), solid = [], lamp = [], green = [], { t, cells } = atlas(), P = [], N = [], T = [], I = [];
  root.position.set(C[0], 0, C[1]); root.rotation.y = Math.atan2(-uz, ux);
  const put = (x, y, z, parts, turn = 0) => { const m = at(x, y, z, 0, turn, 0); for (const [g, k, c] of parts) solid.push([g, m.clone().multiply(k || new THREE.Matrix4()), c]); };
  /** Sides of a pavilion seen from outside: start, direction to the right, outward normal, length. */
  const side = (h, k) => [[h.x0, h.z1, 1, 0, 0, 1, h.x1 - h.x0, 0], [h.x1, h.z1, 0, -1, 1, 0, h.z1 - h.z0, Math.PI / 2], [h.x1, h.z0, -1, 0, 0, -1, h.x1 - h.x0, Math.PI], [h.x0, h.z0, 0, 1, -1, 0, h.z1 - h.z0, -Math.PI / 2]][k];
  const on = (s, u, y, o) => [s[0] + s[2] * u + s[4] * o, y, s[1] + s[3] * u + s[5] * o];
  const quad = (key, pts, n) => { const c = cells[key], b = P.length / 3; for (const p of pts) { P.push(...p); N.push(n[0], 0, n[1]); } T.push(c.u0, c.v0, c.u1, c.v0, c.u1, c.v1, c.u0, c.v1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  /** Flat sign: centre `u` along the wall, centre height, height; a dark case behind it. */
  const sign = (s, key, u, y, high, o = 0.3) => { const w = high * cells[key].ratio / 2, h = high / 2; quad(key, [on(s, u - w, y - h, o), on(s, u + w, y - h, o), on(s, u + w, y + h, o), on(s, u - w, y + h, o)], [s[4], s[5]]); const p = on(s, u, y, o / 2 - 0.01); put(...p, [[box(w * 2 + 0.06, high + 0.06, o - 0.04), null, IRON]], s[7]); };
  /** Sign that stands out of the wall, seen from both ways along it. */
  const blade = (s, key, u, y, high) => { const w = high * cells[key].ratio, h = high / 2; for (const k of [-1, 1]) quad(key, k > 0 ? [on(s, u + 0.08, y - h, 0.25 + w), on(s, u + 0.08, y - h, 0.25), on(s, u + 0.08, y + h, 0.25), on(s, u + 0.08, y + h, 0.25 + w)] : [on(s, u - 0.08, y - h, 0.25), on(s, u - 0.08, y - h, 0.25 + w), on(s, u - 0.08, y + h, 0.25 + w), on(s, u - 0.08, y + h, 0.25)], [s[2] * k, s[3] * k]); put(...on(s, u, y, 0.25 + w / 2), [[box(0.14, high + 0.05, w + 0.05), null, IRON], [box(0.05, 0.05, 0.4), at(0, 0, -w / 2 - 0.1), IRON]], s[7]); };
  const thuja = (x, z, i) => { const k = 0.85 + 0.3 * hash(i); green.push([tree(i), at(x, 0.5 + 1.75 * k, z, 0, i, 0).scale(new THREE.Vector3(k, k, k)), i % 3 ? '#3d5a30' : '#33502b']); put(x, 0, z, [[box(0.8, 0.55, 0.8), at(0, 0.27, 0), IRON]]); };
  const row = (s, from, to, n, o = 1.2) => { for (let i = 0; i < n; i++) { const p = on(s, from + (to - from) * i / (n - 1), 0, o); thuja(p[0], p[2], P.length + i * 5.3); } };

  // The corner of the photo: ROSTIC'S and «Чио Чио» beside the yellow gate, at the end of the long lane.
  const corner = front[0], end = side(corner, 3);
  sign(end, 'chioline', 5.6, 4.5, 0.95); sign(end, 'chio', 2.5, 4.6, 1.5, 0.42); sign(end, 'rostics', 10.2, 9.1, 2.3, 0.4); sign(end, 'rostics', 18.6, 4.5, 1.2);
  [['dot1', 1.3], ['dot2', 3.4], ['dot1', 5.5]].forEach(([k, u]) => sign(end, k, u, 2.95, 0.6, 0.16));
  [['poster1', 8.2], ['poster2', 11.6], ['poster1', 13.1], ['poster2', 16.4]].forEach(([k, u]) => sign(end, k, u, 1.45, 2.3, 0.14));
  for (const u of [9.9, 14.8, 20.2]) { const p = on(end, u, 0, 1.3); thuja(p[0], p[2], u); }
  const inner = side(corner, 2); blade(inner, 'dot1', inner[6] - 1, 4.3, 1.1); blade(inner, 'dot2', inner[6] - 9, 4, 0.9);

  // Other tenants: a board over each door, round signs and blades between them.
  const names = ['market', 'grizzly', 'hanguk', 'meat', 'sweet', 'coffee', 'bread', 'flowers', 'pizza', 'fish', 'cheese', 'court'];
  let n = 0;
  const shops = (h, k, skip) => { const s = side(h, k); for (let i = 0; i < 3; i++) { const u = s[6] * (i + 0.5) / 3; if (skip?.(u)) continue; const key = names[(n * 5 + 2) % 12]; n++; sign(s, key, u, i % 2 ? 4.6 : 3.7, i % 2 ? 0.95 : 0.8); if (n % 2) sign(s, 'dot' + (n % 4 + 1), u + 2.6, 2.2, 0.7, 0.14); if (n % 3 === 0) blade(s, 'dot' + (n % 4 + 1), u - 3, 3.6, 0.9); } };
  for (const h of front) { shops(h, 0); shops(h, 2); row(side(h, 0), 2.4, side(h, 0)[6] - 2.4, 5); }
  for (const h of back) { shops(h, 0); shops(h, 2); }
  shops(back[0], 3); shops(front[3], 1); shops(back[3], 1);

  // Gates: copper «ГОРОД ЕДЫ» towards the main road (2021), yellow «РЫНОК ЕДЫ» at the end of the long lane (the later photo).
  const gate = (text, look, x, z, span, turn) => {
    const wide = span - 0.5, { group, tall, egg } = letters(text, wide, look), bars = [], X = span / 2 + 0.5, Y = H + 1.95;
    for (const y of [tall * 0.28, -tall * 0.28]) bars.push([box(X * 2, 0.12, 0.12), at(0, y, -0.08), IRON]);
    for (const k of [-1, 1]) bars.push([box(0.14, 3, 0.14), at(X * k, -0.65, -0.08), IRON], [box(0.12, 2.3, 0.12), at(X * k, -0.95, -1.3), IRON], [box(0.1, 0.1, 1.3), at(X * k, 0.15, -0.7), IRON], [box(0.1, 0.1, 1.3), at(X * k, -0.9, -0.7), IRON]);
    if (look.egg) { const k = wide / 8.6, d = new THREE.Shape(); d.moveTo(0, -0.86); d.bezierCurveTo(0.24, -0.66, 0.66, -0.3, 0.6, 0.08); d.bezierCurveTo(0.54, 0.66, -0.54, 0.66, -0.6, 0.08); d.bezierCurveTo(-0.66, -0.3, -0.24, -0.66, 0, -0.86); bars.push([new THREE.ExtrudeGeometry(d, { depth: 0.3, bevelEnabled: false, curveSegments: 12 }), at(egg, 0.06, 0.03).scale(new THREE.Vector3(k, k, 1)), '#f4f3ee'], [cyl(0.3 * k, 0.12, 24), at(egg, 0.14, 0.36, Math.PI / 2), '#f2b705']); }
    const m = new THREE.Mesh(merge(bars), mats.furniture); m.castShadow = true; group.add(m); group.position.set(x, Y, z); group.rotation.y = turn; root.add(group);
  };
  const a = front[1].x1, b = front[2].x0; gate('ГОРОД ЕДЫ', { face: '#b06a44', hole: '#7c4328', bulb: '#ffe9c2', side: '#16130f', egg: true }, (a + b) / 2, Math.min(front[1].z1, front[2].z1) - 0.1, b - a, 0);
  const lane0 = Math.max(...back.map(h => h.z1)), lane1 = Math.min(...front.map(h => h.z0)), mid = (lane0 + lane1) / 2, xl = Math.max(front[0].x0, back[0].x0), xr = Math.min(front[3].x1, back[3].x1);
  gate('РЫНОК ЕДЫ', { face: '#f5bd0c', hole: '#b98a06', bulb: '#fff2cf', side: '#8a6505' }, xl + 0.1, (back[0].z1 + front[0].z0) / 2, front[0].z0 - back[0].z1, -Math.PI / 2);

  // Long lane: strings of bulbs from roof to roof, yellow tables along the glass, flags at the entrance.
  for (let x = xl + 3; x < xr - 2; x += 5) { const w = lane1 - lane0, y = s => 8.7 - 4 * 1.1 * s * (1 - s); for (let i = 0; i < 22; i++) { const s = (i + 0.5) / 22; lamp.push([new THREE.OctahedronGeometry(0.075), at(x, y(s) - 0.1, lane0 + w * s)]); if (i < 21) { const q = s + 1 / 44; solid.push([box(0.02, 0.02, w / 22 + 0.01), at(x, y(q), lane0 + w * q, -Math.atan2(y(s + 1 / 22) - y(s), w / 22)), IRON]); } } }
  const gap = x => x > a - 1 && x < b + 1;
  for (let x = xl + 3, i = 0; x < xr - 3; x += 3.1, i++) for (const z of [lane0 + 2, lane1 - 2]) if (!gap(x)) put(x, 0, z, [[cyl(0.42, 0.05, 16), at(0, 0.98, 0), YELLOW], [cyl(0.05, 0.97, 8), at(0, 0.49, 0), IRON], [cyl(0.28, 0.03, 14), at(0, 0.02, 0), IRON], ...[0, 1, 2].map(k => [cyl(0.2, 0.68, 12, 0.17), at(Math.cos(k * 2.09 + i) * 0.85, 0.34, Math.sin(k * 2.09 + i) * 0.85), YELLOW])]);
  for (const [x, z] of [[xl - 1.6, lane0 + 0.6], [xl - 1.6, lane1 - 0.8], [a - 0.6, front[1].z1 + 1.6], [b + 0.6, front[1].z1 + 1.6]]) { put(x, 0, z, [[cyl(0.03, 3.4, 8), at(0, 1.7, 0), IRON], [cyl(0.35, 0.08, 14), at(0, 0.04, 0), IRON]]); for (const k of [1, -1]) quad('flag', k > 0 ? [[x, 0.7, z], [x + 0.85, 0.7, z], [x + 0.85, 3.3, z], [x, 3.3, z]] : [[x + 0.85, 0.7, z - 0.01], [x, 0.7, z - 0.01], [x, 3.3, z - 0.01], [x + 0.85, 3.3, z - 0.01]], [0, k]); }
  for (const h of halls) for (let i = 0; i < 3; i++) put(h.x0 + 5 + i * 4.5, H, (h.z0 + h.z1) / 2 + (i % 2 ? 3 : -2), [[box(1.5, 1.1, 0.9), at(0, 0.65, 0), '#c9cdcf'], [cyl(0.38, 0.04, 18), at(0, 0.68, 0.46, Math.PI / 2), '#3a3f43']]); // air conditioners

  // Ground cleared of snow: slabs in the lanes, asphalt with white bays towards the road, yellow and white crossings.
  const sheet = (x0, x1, z0, z1, order, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), mat); m.receiveShadow = true; m.renderOrder = order; root.add(m); };
  const f = Math.max(...front.map(h => h.z1)), rear = Math.min(...back.map(h => h.z0)), X0 = xl - 4, X1 = xr + 4, far = 61.5, west = X0 - 11;
  sheet(west, X1, rear - 8, far, -7.5, mats.road); sheet(X0, X1, rear - 3, f + 3.4, -7, mats.promenade);
  const mine = (x, z) => { const [u, v] = local(x, z); return u > west - 2 && u < X1 + 2 && v > rear - 10 && v < far + 2; };
  city.lot = mine; // no heaps of snow and no street parking here, see yards.js
  /** Cars in the bays; the game gives them bodies together with the other parked cars. */
  const bays = city.bays = [], car = (x, z, turn) => { const k = hash(x * 1.7 + z * 3.1); if (k < 0.62) { const o = (hash(x + z * 9) - 0.5) * 0.3; bays.push({ x: C[0] + ux * (x + o) - uz * z, z: C[1] + uz * (x + o) + ux * z, yaw: root.rotation.y + turn + (hash(x * 5) - 0.5) * 0.05, c: Math.floor(k * 97) % 7 }); } };
  const paint = (x, z, w, d, k = '#dcdcd6') => solid.push([box(w, 0.016, d), at(x, 0.022, z), k]);
  for (let x = X0 + 3; x < X1 - 2; x += 2.6) if (!(x > (a + b) / 2 - 4 && x < (a + b) / 2 + 4)) { paint(x, f + 15.3, 0.12, 5); paint(x, f + 20.5, 0.12, 5); paint(x, far - 2.9, 0.12, 5); if (x + 2.6 < X1 - 2) { car(x + 1.3, f + 15.3, 0); car(x + 1.3, f + 20.5, Math.PI); car(x + 1.3, far - 2.9, 0); } }
  paint((X0 + X1) / 2, f + 17.9, X1 - X0 - 8, 0.12);
  const zebra = (x, z, along, across, count) => { for (let i = 0; i < count; i++) { const o = (i - (count - 1) / 2) * 0.95; along ? paint(x + o, z, 0.5, across, i % 2 ? '#e9e9e4' : YELLOW) : paint(x, z + o, across, 0.5, i % 2 ? '#e9e9e4' : YELLOW); } };
  zebra((a + b) / 2, f + 8, true, 7, 9); zebra(X0 - 5.5, mid, false, 7, 11);
  for (let x = X0 + 1; x < X1; x += 1.6) if (!gap(x)) put(x, 0, f + 3.3, [[cyl(0.06, 0.8, 8), at(0, 0.4, 0), IRON]]);

  const body = new THREE.Mesh(merge(solid), mats.furniture), bulbs = new THREE.Mesh(merge(lamp), mats.bulb), leaves = new THREE.Mesh(merge(green), mats.furniture), g = new THREE.BufferGeometry();
  body.castShadow = body.receiveShadow = leaves.castShadow = leaves.receiveShadow = true;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const boards = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', roughness: 0.45 })); boards.onBeforeRender = () => { boards.material.emissiveIntensity = 0.06 + shared.night.value * 0.9; };
  root.add(body, bulbs, leaves, boards); scene.add(root);
  return root;
}
