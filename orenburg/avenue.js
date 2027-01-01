// Dzerzhinskogo avenue: «Север» — two entrances with golden lanterns on the roof. After photos of 2018 and 2024. Walls are in facade.js.
import * as THREE from 'three';
import { merge } from './models.js';
import { shared } from './look.js';

const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function board(text, back, ink, w = 1024, h = 200) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * 0.72; do g.font = `800 ${s}px "Unbounded", sans-serif`; while (g.measureText(text).width > w * 0.92 && (s -= 3) > 12); g.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', roughness: 0.5 }); return { m, ratio: w / h };
}

export function avenue(city, scene, mats) {
  const root = new THREE.Group(), solid = [], H = 16, turn = Math.atan2(-0.74, -0.67), nx = Math.sin(turn), nz = Math.cos(turn), rx = nz, rz = -nx;
  const put = (o, u, y, v, g, k, t = 0) => solid.push([g, at(o[0] + rx * u + nx * v, y, o[1] + rz * u + nz * v, turn + t), k]), glow = new THREE.MeshStandardMaterial({ color: '#b08a45', metalness: 0.75, roughness: 0.28, emissive: '#ffb648', emissiveIntensity: 0, flatShading: true });
  const signs = [], sign = (o, text, back, ink, u, y, v, high) => { const { m, ratio } = board(text, back, ink), q = new THREE.Mesh(new THREE.PlaneGeometry(high * ratio, high), m); q.position.set(o[0] + rx * u + nx * v, y, o[1] + rz * u + nz * v); q.rotation.y = turn; signs.push(m); root.add(q); };
  for (const [i, o] of [[1998, -7107], [1948.5, -7052.5]].entries()) {
    put(o, 0, H / 2 + 2, 0.5, box(15, H - 4, 12), '#c3c8cb'); // entrance block in front of the wall
    for (let y = 5.2; y < H; y += 1.2) put(o, 0, y, 6.5, box(15.04, 0.04, 0.03), '#878d92'); for (let u = -6; u <= 6; u += 1.5) put(o, u, H / 2 + 2, 6.5, box(0.04, H - 4, 0.03), '#878d92');
    put(o, 0, 9.8, 6.52, box(5, 2.6, 0.06), '#31424d'); put(o, 0, 5.9, 6.52, box(5, 2.6, 0.06), '#31424d'); put(o, 0, 1.7, 0.4, box(14, 3.4, 11), '#3a4a54'); put(o, 0, 3.7, 7, box(16, 0.7, 5), '#6f6a33');
    for (const u of [-7, -2.4, 2.4, 7]) put(o, u, 1.7, 9.2, box(0.25, 3.4, 0.25), '#7d8388'); for (const u of [-1.3, 1.3]) put(o, u, 1.4, 6.3, box(2.3, 2.7, 0.1), '#43606c');
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 4.2, 8), glow); drum.position.set(o[0], H + 2.1, o[1]); drum.rotation.y = turn + Math.PI / 8; drum.castShadow = true; root.add(drum);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 5.6, 0.9, 8), mats.furniture); lid.geometry = merge([[new THREE.CylinderGeometry(3.6, 5.6, 0.9, 8), at(0, 0, 0), '#57492c']]); lid.position.set(drum.position.x, H + 4.6, drum.position.z); lid.rotation.y = drum.rotation.y; root.add(lid);
    sign(o, 'ВХОД', '#6f6a33', '#ffffff', 0, 3.7, 9.52, 0.55); sign(o, i ? 'СЕВЕР' : 'СИНЕМА 5', i ? '#1d4f8c' : '#4b2378', '#ffffff', 0, 13.6, 6.6, 2);
  }
  // car park between the wall and the avenue
  const base = [1950, -7052], spot = (u, v) => [base[0] + rx * u + nx * v, base[1] + rz * u + nz * v], sheet = (u0, u1, v0, v1, order, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), mat), p = spot((u0 + u1) / 2, (v0 + v1) / 2); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, turn, 0); m.position.set(p[0], 0, p[1]); m.receiveShadow = true; m.renderOrder = order; root.add(m); };
  sheet(-88, 84, 0, 35, -7.5, mats.road); sheet(-88, 84, 0, 10.5, -7, mats.promenade);
  const bays = city.bays ||= [];
  for (let u = -84; u <= 80; u += 2.6) for (const [v, back] of [[14.5, 0], [19.6, Math.PI]]) {
    const p = spot(u, v), k = Math.abs(Math.sin(u * 12.9 + v * 78.2) * 43758.5) % 1; solid.push([box(0.12, 0.016, 4.9), at(p[0], 0.022, p[1], turn), '#dcdcd6']);
    if (u < 78 && k < 0.55) { const q = spot(u + 1.3, v); bays.push({ x: q[0], z: q[1], yaw: turn + back, c: Math.floor(k * 97) % 7 }); }
  }
  const old = city.lot; city.lot = (x, z) => old?.(x, z) || (() => { const dx = x - base[0], dz = z - base[1], u = dx * rx + dz * rz, v = dx * nx + dz * nz; return u > -89 && u < 85 && v > -1 && v < 36; })();
  city.masts ||= []; for (const o of [[1998, -7107], [1948.5, -7052.5]]) for (const [u, v, r] of [[-7, 9.2, 0.3], [-2.4, 9.2, 0.3], [2.4, 9.2, 0.3], [7, 9.2, 0.3], [-6, 5, 1.5], [0, 5, 1.5], [6, 5, 1.5]]) city.masts.push([o[0] + rx * u + nx * v, o[1] + rz * u + nz * v, r]);
  const mid = [1973, -7079]; sign(mid, 'МАГНИТ ЭКСТРА', '#c8202f', '#ffffff', 0, 10.9, 1.1, 1.8);
  const body = new THREE.Mesh(merge(solid), mats.furniture); body.castShadow = body.receiveShadow = true; body.onBeforeRender = () => { const n = shared.night.value; glow.emissiveIntensity = n * 0.8; for (const m of signs) m.emissiveIntensity = 0.05 + n * 0.9; };
  root.add(body); scene.add(root); return root;
}
