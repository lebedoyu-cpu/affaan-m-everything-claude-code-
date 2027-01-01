// Volgogradskaya: the porch and car park of «Villa de Idalgo» (№3) and the entrance of «3 AUTO» (№9). After photos. Walls are in facade.js.
import * as THREE from 'three';
import { merge } from './models.js';
import { shared } from './look.js';
import { board } from './avenue.js';

const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function volga(city, scene, mats) {
  const root = new THREE.Group(), solid = [], signs = [], bays = city.bays ||= [], masts = city.masts ||= [];
  /** Local frame on a wall: u along it, v away from it. */
  const frame = (x, z, nx, nz) => {
    const turn = Math.atan2(nx, nz), on = (u, v) => [x + nz * u + nx * v, z - nx * u + nz * v];
    return { on, turn, put: (u, y, v, g, k) => { const p = on(u, v); solid.push([g, at(p[0], y, p[1], turn), k]); },
      sign: (text, back, ink, u, y, v, high, w, h) => { const { m, ratio } = board(text, back, ink, w, h), q = new THREE.Mesh(new THREE.PlaneGeometry(high * ratio, high), m), p = on(u, v); q.position.set(p[0], y, p[1]); q.rotation.y = turn; signs.push(m); root.add(q); },
      sheet: (u0, u1, v0, v1, order, mat) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), mat), p = on((u0 + u1) / 2, (v0 + v1) / 2); q.rotation.order = 'YXZ'; q.rotation.set(-Math.PI / 2, turn, 0); q.position.set(p[0], 0, p[1]); q.receiveShadow = true; q.renderOrder = order; root.add(q); } };
  };
  const SAND = '#cfc4ab', PALE = '#ded6c3', GROOVE = '#a3946f', DARK = '#3b3a38';
  const a = frame(2176, -8297.5, 0.747, 0.664);
  for (const [u, w] of [[-7.6, 1.5], [-2.7, 1.1], [2.7, 1.1], [7.6, 1.5]]) { a.put(u, 2.3, 5.2, box(w, 4.6, 1.2), SAND); for (let y = 0.7; y < 4.4; y += 0.6) a.put(u, y, 5.2, box(w + 0.02, 0.05, 1.22), GROOVE); a.put(u, 4.5, 5.2, box(w + 0.35, 0.25, 1.5), PALE); const p = a.on(u, 5.2); masts.push([p[0], p[1], 0.9]); }
  a.put(0, 5.15, 3, box(17.4, 1.1, 6.2), SAND); a.put(0, 5.8, 3, box(18.4, 0.3, 7), PALE); // roof of the porch
  a.put(0, 6.75, 5.4, box(8.6, 1.7, 0.6), SAND); a.put(0, 7.7, 5.4, box(9.2, 0.25, 0.9), PALE); a.put(0, 2, 0.4, box(13, 4, 0.1), '#2c3238'); a.put(0, 1.6, 0.5, box(3, 3.1, 0.3), '#b98b45');
  for (let i = 0; i < 4; i++) a.put(0, 0.3 - i * 0.07, 3.6 + i * 0.55, box(11 + i * 0.6, 0.14, 7), '#a98d7c');
  a.sign('VILLA de IDALGO', '#8d7c5e', '#ffffff', 0, 6.8, 5.72, 1.3); a.sign('RESTAURANT', SAND, '#4f6472', -5.4, 5.1, 6.13, 0.6, 1024, 180); a.sign('BUTIK HOTEL', SAND, '#4f6472', 0, 5.1, 6.13, 0.6, 1024, 180); a.sign('PARK', SAND, '#4f6472', 5.4, 5.1, 6.13, 0.6, 1024, 180);
  for (const [from, to] of [[-28, -10.5], [10.5, 42]]) { // low stone fence with iron bars
    for (let u = from; u <= to + 0.1; u += 3.5) { a.put(u, 0.8, 6.5, box(0.6, 1.6, 0.6), SAND); a.put(u, 1.66, 6.5, box(0.8, 0.14, 0.8), PALE); const p = a.on(u, 6.5); masts.push([p[0], p[1], 0.5]); if (u + 3.5 <= to + 0.1) { for (const y of [0.35, 1.3]) a.put(u + 1.75, y, 6.5, box(2.9, 0.05, 0.05), DARK); for (let k = 0.5; k < 3.2; k += 0.3) a.put(u + k, 0.82, 6.5, box(0.03, 0.95, 0.03), DARK); } }
  }
  a.sheet(-28, 42, 9.5, 26, -7.5, mats.road); a.sheet(-28, 42, 6.9, 9.5, -7, mats.promenade);
  for (let u = -26; u <= 40; u += 2.6) { a.put(u, 0.022, 20.5, box(0.12, 0.016, 5), '#dcdcd6'); const k = Math.abs(Math.sin(u * 12.9) * 43758.5) % 1; if (u < 38 && k < 0.5) { const p = a.on(u + 1.3, 20.5); bays.push({ x: p[0], z: p[1], yaw: a.turn, c: Math.floor(k * 97) % 7 }); } }
  const old = city.lot, o = a.on(0, 0); city.lot = (x, z) => old?.(x, z) || (() => { const dx = x - o[0], dz = z - o[1], u = dx * 0.664 - dz * 0.747, v = dx * 0.747 + dz * 0.664; return u > -29 && u < 43 && v > 0 && v < 27; })();

  for (const [x, z, s] of [[2700.4, -8759.2, 1], [2724, -8787.8, -1]]) { // «3 AUTO», both ends
    const b = frame(x, z, -0.643 * s, 0.766 * s);
    b.put(0, 2.1, 2.2, box(7.4, 4.2, 2.2), '#1c7fc4'); b.put(0, 1.5, 3.32, box(3.4, 3, 0.08), '#27343d'); b.put(0, 0.12, 4, box(8.4, 0.24, 3.4), '#9b9a95');
    b.sign('3 AUTO', '#1c7fc4', '#ffffff', 0, 3.6, 3.36, 0.95, 1024, 200); b.sign('ЗАПЧАСТИ', '#3b2f86', '#ffffff', 0, 5, 1.3, 0.9);
  }
  for (const [x, z, nx, nz, name, back] of [[2251.4, -8407.15, 0.75, 0.661, 'LADA', '#1f6fb2'], [2278.45, -8441.0, 0.738, 0.675, 'АВТОСЕРВИС', '#3a4650'], [2314.65, -8480.55, 0.738, 0.675, 'KIA', '#20262b'], [2356.95, -8534.2, 0.735, 0.678, 'АВТОЦЕНТР', '#3a4650']]) frame(x, z, nx, nz).sign(name, back, '#ffffff', 0, name === 'АВТОСЕРВИС' ? 6.3 : 8, 0.5, 1.9, 1024, 230);
  const body = new THREE.Mesh(merge(solid), mats.furniture); body.castShadow = body.receiveShadow = true; body.onBeforeRender = () => { const n = shared.night.value; for (const m of signs) m.emissiveIntensity = 0.03 + n * 0.85; };
  root.add(body); scene.add(root); return root;
}
