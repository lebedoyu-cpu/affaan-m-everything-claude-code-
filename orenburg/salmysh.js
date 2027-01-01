// Salmyshskaya street: «Фермер Базар» (no. 51) and the glass row with the restaurants (no. 49). Walls of both are in facade.js.
// After the opening picture of the market and two photos of June 2018; places of the smaller tenants are a guess.
import * as THREE from 'three';
import { merge } from './models.js';
import { shared } from './look.js';

const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n);
const IRON = '#1b1e21', hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const SLAB = '"Rockwell", "American Typewriter", "Roboto Slab", "DejaVu Serif", Georgia, serif', SANS = '"Unbounded", sans-serif';

function atlas() {
  const c = document.createElement('canvas'), S = 2048, cells = {}; c.width = c.height = S;
  const g = c.getContext('2d'); let x = 0, y = 0, row = 0;
  const cell = (key, w, h, draw) => {
    if (x + w > S) { x = 0; y += row; row = 0; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore();
    cells[key] = { u0: (x + 2) / S, u1: (x + w - 2) / S, v0: 1 - (y + h - 2) / S, v1: 1 - (y + 2) / S, ratio: w / h }; x += w; row = Math.max(row, h);
  };
  const fill = (k, w, h, a = 0, b = 0) => { g.fillStyle = k; g.fillRect(a, b, w, h); };
  const word = (t, cx, cy, wide, size, k, font = SANS, weight = 800) => { g.fillStyle = k; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = `${weight} ${size}px ${font}`; while (g.measureText(t).width > wide && (size -= 2) > 10); g.fillText(t, cx, cy); };
  /** The heart of the market: small bright fruit and leaves on a honeycomb inside a heart. */
  const heart = (cx, cy, r) => {
    const tone = ['#d8282f', '#2f9e44', '#f0a51d', '#8cbf3f', '#7a2c66', '#e96a25', '#2aa7a0', '#e8c69a', '#1f7a3a', '#f3cf2e'];
    for (let j = -7, i = 0; j <= 7; j++) for (let k = -7; k <= 7; k++, i++) {
      const X = (k + (j & 1) / 2) / 6, Y = -j / 6.2, q = X * X + Y * Y - 0.62; if (q * q * q - X * X * Y * Y * Y > 0) continue;
      g.save(); g.translate(cx + X * r, cy - Y * r); g.rotate(hash(i) * 6.3); g.fillStyle = tone[Math.floor(hash(i * 3.7) * 10)]; const s = r * 0.078; g.beginPath();
      if (i % 3 === 0) g.ellipse(0, 0, s, s * 0.55, 0, 0, 7); else if (i % 3 === 1) g.arc(0, 0, s * 0.8, 0, 7); else { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 1.3, s, 0); g.quadraticCurveTo(0, s * 0.7, -s, 0); }
      g.fill(); g.restore();
    }
  };
  const logo = (w, h, back, ink, k) => { fill(back, w, h); heart(w / 2, h * 0.3, k); word('ФЕРМЕР', w / 2, h * 0.64, w * 0.8, h * 0.15, ink, SLAB, 900); word('БАЗАР', w / 2, h * 0.79, w * 0.64, h * 0.15, ink, SLAB, 900); word('• ФЕРМЕРСКИЙ РЫНОК •', w / 2, h * 0.91, w * 0.6, h * 0.05, '#c9ad7f', SANS, 600); };
  cell('board', 560, 560, (w, h) => logo(w, h, '#101214', '#ffffff', 140));
  cell('face', 560, 560, (w, h) => logo(w, h, '#4d5358', '#ffffff', 140));
  cell('long', 900, 200, (w, h) => { fill('#4d5358', w, h); heart(100, 100, 78); word('ФЕРМЕР БАЗАР', 530, 84, 660, 96, '#fff', SLAB, 900); word('• ФЕРМЕРСКИЙ РЫНОК •', 530, 160, 420, 32, '#d8bf94', SANS, 600); });
  cell('poster', 560, 300, (w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6f9fb3'); s.addColorStop(0.5, '#5f8f4a'); s.addColorStop(1, '#3f6b34'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = ['#d8282f', '#f0a51d', '#7a2c66', '#8cbf3f'][i % 4]; g.beginPath(); g.arc(hash(i) * w, h * 0.62 + hash(i * 7) * h * 0.38, 16 + hash(i * 3) * 14, 0, 7); g.fill(); } word('СВЕЖЕЕ КАЖДЫЙ ДЕНЬ', w / 2, 70, 500, 54, '#fff', SLAB, 900); });
  const bun = (cx, cy, r) => { g.fillStyle = '#2b6cb5'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - r * 0.06, cy, r * 0.88, 0, 7); g.fill(); g.fillStyle = '#f2a01e'; g.beginPath(); g.ellipse(cx, cy - r * 0.42, r * 0.62, r * 0.28, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy + r * 0.46, r * 0.6, r * 0.22, 0, 0, 7); g.fill(); word('БУРГЕР', cx, cy - r * 0.08, r * 1.5, r * 0.4, '#d62a2a'); word('КИНГ', cx, cy + r * 0.24, r, r * 0.36, '#d62a2a'); };
  cell('bk', 1000, 170, (w, h) => { fill('#22262a', w, h); word('БУРГЕР КИНГ', 420, 90, 780, 120, '#fff'); bun(900, 85, 78); });
  cell('bun', 220, 220, () => { fill('#b3212a', 220, 220); bun(110, 110, 96); });
  cell('pylon', 150, 620, (w, h) => { fill('#c9242c', w, h); bun(75, 80, 68); 'БУРГЕР'.split('').forEach((l, i) => word(l, 75, 200 + i * 66, 100, 58, '#fff')); });
  cell('barrel', 420, 300, (w, h) => { fill('#c33a30', w, h); word('БОЧКА', w / 2, 110, 380, 110, '#fff', SLAB, 900); word('ЦЕНТР РАЗЛИВНЫХ', w / 2, 210, 360, 36, '#fff', SANS, 600); word('НАПИТКОВ', w / 2, 254, 260, 36, '#fff', SANS, 600); });
  cell('dodo', 800, 150, (w, h) => { fill('#35302d', w, h); fill('#ff6900', 150, h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(70, 80, 42, 34, 0, 0, 7); g.arc(96, 50, 22, 0, 7); g.fill(); g.transform(1, 0, -0.14, 1, 10, 0); word('додо пицца', 475, 76, 580, 110, '#ff8126'); });
  cell('forks', 800, 300, (w, h) => { fill('#191a1b', w, h); for (let i = 0; i < 12; i++) fill('#2b2a28', w, 3, 0, i * 26); word('ВилкиНет', w / 2, 110, 640, 140, '#fff', SLAB, 900); word('РОЛЛЫ • ВОК • ПИЦЦА', w / 2, 235, 640, 52, '#e8e4da'); });
  for (const [key, t, back, ink] of [['coffee', 'COFFEE LIKE', '#f6d21f', '#111'], ['cloth', 'ТКАНИ', '#2f9e8f', '#fff'], ['drink', 'НАПИТКИ', '#c8202f', '#fff'], ['orange', 'МИР ОБУВИ', '#f0731c', '#fff'], ['green', 'ОВОЩИ ФРУКТЫ', '#57a639', '#fff'], ['pink', 'ЦВЕТЫ', '#e05c93', '#fff'], ['yellow', 'ЗООМАРКЕТ', '#f7c61c', '#21316b'], ['meat', 'МЯСО', '#8c1b1e', '#fff'], ['fix', 'FIX PRICE', '#1b66b3', '#fff'], ['mega', 'МЕГАФОН', '#14a15c', '#fff'], ['milk', 'МОЛОКО СЫР', '#eef4fb', '#1f5fa8'], ['bread', 'ПЕКАРНЯ', '#f3e3c3', '#7a4416']]) cell(key, 500, 110, (w, h) => { fill(back, w, h); word(t, w / 2, h / 2 + 3, w - 40, 72, ink); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, cells };
}

export function salmyshskaya(city, scene, mats) {
  const { t, cells } = atlas(), root = new THREE.Group(), solid = [], P = [], N = [], T = [], I = [];
  /** Wall from one corner to the next, left to right as seen from outside. */
  const wall = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), x = (bx - ax) / l, z = (bz - az) / l; return { l, turn: Math.atan2(-z, x), on: (u, y, o) => [ax + x * u - z * o, y, az + z * u + x * o], n: [-z, 0, x], x, z }; };
  const put = (w, u, y, o, g, k, turn = 0) => { const p = w.on(u, y, o); solid.push([g, at(...p, w.turn + turn), k]); };
  const quad = (key, pts, n) => { const c = cells[key], b = P.length / 3; for (const p of pts) { P.push(...p); N.push(...n); } T.push(c.u0, c.v0, c.u1, c.v0, c.u1, c.v1, c.u0, c.v1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  /** Flat sign with a case: centre along the wall, centre height, height, distance from the wall. */
  const sign = (w, key, u, y, high, o = 0.3) => { const a = high * cells[key].ratio / 2, h = high / 2; quad(key, [w.on(u - a, y - h, o), w.on(u + a, y - h, o), w.on(u + a, y + h, o), w.on(u - a, y + h, o)], w.n); put(w, u, y, o - 0.11, box(a * 2 + 0.1, high + 0.1, 0.2), IRON); };

  const A = [5083.4, -5312.5], B = [5035, -5279.4], C = [5064.6, -5236.2], D = [5113, -5269.3], front = wall(...B, ...C), south = wall(...C, ...D), north = wall(...A, ...B);
  // «Фермер Базар»: canopy on thin columns over the doors, the sign to the right of it, tenants along the side walls.
  const door = front.l * 0.36;
  put(front, door, 4.1, 2.2, box(15, 0.32, 4.4), '#eef0ef'); for (const k of [-7, -3.5, 0, 3.5, 7]) put(front, door + k, 2, 4, cyl(0.09, 4, 10), '#eef0ef');
  for (const k of [-2.3, 0, 2.3]) { put(front, door + k, 1.45, 0.12, box(2, 2.6, 0.12), '#22262a'); for (const q of [-0.5, 0.5]) put(front, door + k + q, 1.45, 0.2, box(0.86, 2.3, 0.04), '#5f7c88'); }
  put(front, door, 0.07, 2.2, box(15, 0.14, 4.4), '#8d9091');
  sign(front, 'face', front.l * 0.6, 4, 5.2, 0.2); sign(front, 'long', front.l * 0.12 + 3, 6.3, 1.5, 0.2); sign(front, 'fix', front.l * 0.85, 6.1, 1.2, 0.22); sign(front, 'mega', front.l * 0.85, 4.3, 0.9, 0.22);
  sign(south, 'long', 13, 5.9, 1.9, 0.25); ['meat', 'milk', 'green', 'bread'].forEach((k, i) => sign(south, k, 27 + i * 7.4, 5.2, 1.1, 0.22)); sign(north, 'long', north.l - 13, 5.9, 1.9, 0.25);

  // Billboard on a mast: the logo on black and a picture, two sides.
  const m = [13, 31]; put(front, m[0] + 30, 4.3, m[1], cyl(0.42, 8.6, 18), '#2a2e33'); put(front, m[0] + 30, 8.7, m[1], box(13.5, 0.25, 1.9), '#8d9499'); put(front, m[0] + 30, 11.5, m[1], box(13.2, 5.2, 0.5), IRON);
  const far = front.on(m[0] + 30, 0, m[1]);
  for (const k of [1, -1]) { const w = wall(far[0] - front.x * k * 6.5, far[2] - front.z * k * 6.5, far[0] + front.x * k * 6.5, far[2] + front.z * k * 6.5), y0 = 9, y1 = 14, q = (key, a, e) => quad(key, [w.on(a, y0, 0.28), w.on(e, y0, 0.28), w.on(e, y1, 0.28), w.on(a, y1, 0.28)], w.n); q('poster', 0.1, 8.1); q('board', 8.1, 12.9); }

  // No. 49: restaurants behind glass, large words on the frame above the roof, a light canopy between the storeys.
  const glass = wall(4965, -5352.2, 4990.8, -5313.6), round = wall(4967.5, -5364.9, 4964.3, -5354.3), L = glass.l;
  sign(round, 'bk', 5.5, 10.15, 1.5, 0.35); sign(glass, 'bk', 7, 10.15, 1.7, 0.3); sign(glass, 'bun', 4.4, 3.4, 2, 0.3); sign(glass, 'barrel', 13.2, 6.2, 3.4, 0.35); sign(glass, 'dodo', 22.4, 10.2, 1.7, 0.3); sign(glass, 'dodo', 21.4, 4.6, 1, 0.3);
  sign(glass, 'forks', 33.4, 10.8, 2.6, 0.3); sign(glass, 'forks', 33.4, 5.1, 2.4, 0.35); sign(glass, 'coffee', 42.6, 4.7, 0.9, 0.3);
  put(glass, L / 2, 9.25, 1.1, box(L, 0.16, 2.2), '#3b4045'); for (let u = 2; u < L; u += 6.2) put(glass, u, 4.6, 2.1, cyl(0.1, 9.2, 10), '#3b4045');
  // The coloured row beside it.
  const shops = wall(5003.3, -5298.4, 5015.3, -5280.6), side = wall(5015.3, -5280.6, 5035.9, -5294.5);
  [['drink', 'yellow', 'pink'], ['cloth', 'orange', 'green']].forEach((r, j) => r.forEach((k, i) => { sign(shops, k, 3.7 + i * 7.1, 6.1 - j * 1.5, 1.35, 0.35); sign(side, r[(i + 1) % 3], 4.5 + i * 7.6, 6.1 - j * 1.5, 1.35, 0.35); }));
  const post = glass.on(4, 0, 22), pole = wall(post[0], post[2], post[0] + 0.77, post[2] + 0.64);
  for (const k of [1, -1]) quad('pylon', [[-1, 1], [1, 1], [1, 9.2], [-1, 9.2]].map(([u, y]) => pole.on(u * k, y, 0.26 * k)), pole.n.map(v => v * k)); put(pole, 0, 4.7, 0, box(2.1, 9.4, 0.5), '#8f171d');

  // Car park in front of the market, cleared of snow.
  const sheet = (w, u0, u1, v0, v1, order, mat) => { const g = new THREE.BufferGeometry(), q = [w.on(u0, 0, v0), w.on(u1, 0, v0), w.on(u1, 0, v1), w.on(u0, 0, v1)]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 2, 1, 0, 3, 2]); const s = new THREE.Mesh(g, mat); s.receiveShadow = true; s.renderOrder = order; root.add(s); };
  sheet(front, -4, front.l + 4, 0, 32, -7.5, mats.road); sheet(front, -4, front.l + 4, 0, 4.6, -7, mats.promenade); sheet(glass, -2, L, 0, 22, -7.5, mats.road); sheet(glass, -2, L, 0, 4, -7, mats.promenade);
  const bays = city.bays ||= [], line = (w, u, v, a, b) => put(w, u, 0.022, v, box(a, 0.016, b), '#dcdcd6');
  const rows = (w, from, to, list) => { for (let u = from; u <= to; u += 2.6) for (const [v, turn] of list) { line(w, u, v, 0.12, 5); const k = hash(u * 1.7 + v * 3.1 + w.l); if (u + 2.6 <= to && k < 0.66) { const p = w.on(u + 1.3 + (hash(u + v) - 0.5) * 0.3, 0, v); bays.push({ x: p[0], z: p[2], yaw: w.turn + turn + (hash(u * 5) - 0.5) * 0.05, c: Math.floor(k * 97) % 7 }); } } };
  rows(front, 0, door - 4, [[7.5, 0]]); rows(front, door + 4, front.l, [[7.5, 0]]); rows(front, 0, door - 4, [[18.3, 0], [23.5, Math.PI]]); rows(front, door + 4, front.l - 2, [[18.3, 0], [23.5, Math.PI]]); rows(glass, 1, L - 2, [[7, 0]]);
  for (let i = 0; i < 9; i++) line(front, door - 3.6 + i * 0.9, 13, 0.5, 5);
  const old = city.lot, near = (w, x, z, deep) => { const o = w.on(0, 0, 0), dx = x - o[0], dz = z - o[2], u = dx * w.x + dz * w.z, v = -dx * w.z + dz * w.x; return u > -5 && u < w.l + 5 && v > -1 && v < deep; };
  city.lot = (x, z) => old?.(x, z) || near(front, x, z, 33) || near(glass, x, z, 23);

  city.masts = [[far[0], far[2], 0.45], [post[0], post[2], 0.9]];
  const g = new THREE.BufferGeometry(), body = new THREE.Mesh(merge(solid), mats.furniture); body.castShadow = body.receiveShadow = true;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const signs = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', roughness: 0.45 })); signs.onBeforeRender = () => { signs.material.emissiveIntensity = 0.06 + shared.night.value * 0.9; };
  root.add(body, signs); scene.add(root); return root;
}
