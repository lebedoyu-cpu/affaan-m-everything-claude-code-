// Prostornaya and Teatralnaya: yard and drive of «Фамильные кварталы», signboards and yard of the workshops at Teatralnaya 37. Walls are in facade.js.
import * as THREE from 'three';
import { merge } from './models.js';
import { shared } from './look.js';
import { board } from './avenue.js';

const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function prostor(city, scene, mats) {
  const root = new THREE.Group(), solid = [], signs = [], bays = city.bays ||= [], masts = city.masts ||= [];
  /** Local frame on a wall: u along it, v away from it. */
  const frame = (x, z, nx, nz) => {
    const turn = Math.atan2(nx, nz), on = (u, v) => [x + nz * u + nx * v, z - nx * u + nz * v];
    return { on, put: (u, y, v, g, k) => { const p = on(u, v); solid.push([g, at(p[0], y, p[1], turn), k]); },
      sign: (text, back, ink, u, y, v, high, w, h) => { const { m, ratio } = board(text, back, ink, w, h), q = new THREE.Mesh(new THREE.PlaneGeometry(high * ratio, high), m), p = on(u, v); q.position.set(p[0], y, p[1]); q.rotation.y = turn; root.add(q); signs.push(m); },
      /** Paved rectangle; cars and snow heaps know about it. */
      lot: (u0, u1, v0, v1, order, mat) => {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), mat), p = on((u0 + u1) / 2, (v0 + v1) / 2), old = city.lot; q.rotation.order = 'YXZ'; q.rotation.set(-Math.PI / 2, turn, 0); q.position.set(p[0], 0, p[1]); q.renderOrder = order; q.receiveShadow = true; root.add(q);
        city.lot = (a, b) => old?.(a, b) || (() => { const dx = a - x, dz = b - z, u = dx * nz - dz * nx, v = dx * nx + dz * nz; return u > u0 && u < u1 && v > v0 && v < v1; })();
      },
      park: (u0, u1, v, full) => { for (let u = u0; u <= u1; u += 2.6) { const p = on(u + 1.3, v), k = Math.abs(Math.sin(u * 12.9 + x) * 43758.5) % 1; solid.push([box(0.12, 0.016, 5), at(...(([a, b]) => [a, 0.022, b])(on(u, v)), turn), '#dcdcd6']); if (u < u1 - 1 && k < full) bays.push({ x: p[0], z: p[1], yaw: turn, c: Math.floor(k * 97) % 7 }); } } };
  };
  // the house stands with its long wall to Zagorodnoye highway; u runs against the wall's own direction
  const a = frame(2682, -9069, 0.671, -0.741), DARK = '#2f3338';
  a.lot(-142, 50, 8, 24, -7.5, mats.road); a.lot(-50, 50, 0, 8, -7, mats.promenade); a.park(-46, 46, 20.8, 0.55);
  for (const u of [-38, -19, 0, 19, 38]) { a.put(u, 3.1, 1.3, box(4.6, 0.3, 2.6), DARK); a.put(u, 1.5, 0.12, box(2.6, 3, 0.12), DARK); for (const s of [-2, 2]) { a.put(u + s, 1.5, 2.3, box(0.14, 3, 0.14), DARK); const p = a.on(u + s, 2.3); masts.push([p[0], p[1], 0.2]); } }
  a.sign('ФАМИЛЬНЫЕ КВАРТАЛЫ', '#2f3338', '#ffffff', 0, 5, 0.3, 1.3);
  for (let u = -44; u <= 44; u += 11) { a.put(u, 0.35, 6.6, box(5, 0.7, 1), '#8b8f92'); a.put(u, 0.78, 6.6, box(4.7, 0.25, 0.75), '#e9edf0'); const p = a.on(u, 6.6); masts.push([p[0], p[1], 0.9]); }

  for (const [x, z, nx, nz, half, names] of [[1748, -7896.6, 0.746, 0.667, 52, ['ВЛАД.АВТО', 'АВТОСЕРВИС', 'АВТОЭЛЕКТРИК', 'ФАСОН', 'ТОНИРОВКА']], [1755.5, -7965.5, 0.667, -0.746, 38, ['АВТОСЕРВИС', 'ШИНОМОНТАЖ', 'ПОЛИРОВКА']]]) {
    const b = frame(x, z, nx, nz), step = half * 2 / names.length; b.lot(-half, half, 0, 14, -7.5, mats.road);
    b.put(0, 6.55, 0.2, box(half * 2, 1.5, 0.16), '#c8202f'); names.forEach((t, i) => b.sign(t, i % 2 ? '#c8202f' : '#f4f4f0', i % 2 ? '#ffffff' : '#20262b', (i + 0.5) * step - half, 6.55, 0.32, 1.15, 1024, 130));
  }
  const f = frame(4197.4, -7326.1, -0.684, 0.729); f.put(0, 3.45, 0.2, box(9.6, 1.05, 0.2), '#5a2a86'); f.sign('ФЛОРА СТИЛЬ', '#5a2a86', '#ffffff', 0, 3.45, 0.32, 0.95, 1024, 130); // Prostornaya 23/1, after a photo
  const body = new THREE.Mesh(merge(solid), mats.furniture); body.castShadow = body.receiveShadow = true; body.onBeforeRender = () => { const n = shared.night.value; for (const m of signs) m.emissiveIntensity = 0.03 + n * 0.85; };
  root.add(body); scene.add(root); return root;
}
