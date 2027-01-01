import * as THREE from 'three';
import { City, loadData, TILE } from './city.js';
import { facadeMaterials, loadTextures, makeMaterials, makeSky, applyTime, shared } from './look.js';
import { foodHall } from './foodhall.js';
import { salmyshskaya } from './salmysh.js';
import { avenue } from './avenue.js';
import { volga } from './volga.js';
import { prostor } from './prostor.js';
import { buildLandmarks, carMats, embankment, furnitureGeometry, treeGeometry, makeVehicle, parkedGeometry, PLACES, streetGeometry, VEHICLES } from './models.js';
import { buildFacade, Detail, SIGNS } from './facade.js';
import { buildCentre } from './centre.js';
import { buildYards } from './yards.js';
import { MapView } from './map.js';
import { Traffic, turn } from './traffic.js';
import { body, glide, overlap, post, rest, setup, springs, step, strike, take, figures } from './physics.js';
import { Picture } from './post.js';
import { Trail } from './trail.js';
import * as sound from './audio.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('orb.' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('orb.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const touch = matchMedia('(pointer: coarse)').matches;
const COLORS = ['#f0f0ec', '#1b1e22', '#a3202a', '#1f4f8f', '#2f6a4a', '#e0a22e'];
const PLATE = /^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}\d{2,3}$/;

// ---------------------------------------------------------------- loading

/** The loading bar is a strip of down-shawl lace that gets knitted. */
const lace = (() => {
  const cols = 28;
  let dots = '';
  for (let i = 0; i < cols; i++) {
    let d = '';
    for (let y = 0; y < 5; y++) if (y === 2 || (i + y) % 4 === 0 || (i - y + 40) % 4 === 0) d += `<circle cx="${i * 10 + 5}" cy="${y * 9 + 4}" r="${(i + y) % 4 === 0 && (i - y + 40) % 4 === 0 ? 3.4 : 2.1}"/>`;
    dots += `<g opacity=".16">${d}</g>`;
  }
  $('#lace').innerHTML = `<svg viewBox="0 0 ${cols * 10} 44" preserveAspectRatio="xMinYMid meet" fill="#f3efe8">${dots}</svg>`;
  const g = $$('#lace g');
  return f => { g.forEach((e, i) => e.setAttribute('opacity', i < f * cols ? 1 : 0.16)); $('#lace').setAttribute('aria-valuenow', Math.round(f * 100)); };
})();
const TIPS = ['На карте можно выбрать место, и машина доедет туда сама.', 'Время суток и погода меняются в настройках.', 'Держите «Дрифт» и рулите: машина поедет боком.', 'Нажмите «Такси», чтобы возить пассажиров и зарабатывать.', 'Вертолёт взлетает прямо с дороги.', 'Урал здесь разделяет Европу и Азию.'];
let tipNo = 0;
const tips = setInterval(() => { $('#tip').textContent = TIPS[++tipNo % TIPS.length]; }, 4000);
const frame = () => new Promise(r => setTimeout(r, 30));
const mode = (...m) => { document.body.className = [...m, touch ? 'touch' : ''].join(' ').trim(); };
const setMode = m => { mode(m); if (G.car?.spec.fly) document.body.classList.add('flying'); if (G.auto) document.body.classList.add('auto'); G.mode = m; };

const G = globalThis.game = {
  mode: 'loading', keys: {}, cam: 0, money: store.get('money', 0), hour: 15.2, weather: 'clear', winter: [10, 11, 0, 1, 2].includes(new Date().getMonth()),
  type: store.get('type', 'suv'), color: store.get('color', COLORS[0]), plate: store.get('plate', 'О056РЕ56'), quality: store.get('quality', touch ? 0 : 1),
  pos: { x: -225, y: 0, z: 390, yaw: 0, ...rest }, look: { yaw: 0, pitch: 0, t: 0 }, route: null, target: null, auto: false, job: null, peers: [], street: 'Оренбург',
};
if (!VEHICLES[G.type]) G.type = 'suv';

let woods, street, skins, renderer, scene, camera, sky, sun, hemi, mats, geo, city, traffic, map, land, lamp, parked, pmrem, envScene, weatherFx, picture, trail, fireworks, routeMesh, ring;
const range = () => G.quality ? 1500 : 900;

async function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
  } catch {
    $('#stage').textContent = 'Этот браузер не показывает 3D. Откройте игру в свежем Chrome, Safari или Firefox.';
    return;
  }
  const data = await loadData(f => { lace(f * 0.8); $('#stage').textContent = `Загружаем карту города, ${Math.round(f * 100)} %`; });
  $('#stage').textContent = 'Прокладываем улицы'; await frame();
  city = new City(data); lace(0.86); await frame();

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog('#ccc', 100, 1000);
  camera = new THREE.PerspectiveCamera(62, 1, 0.3, 3000);
  let n = 0; await loadTextures(() => { n++; $('#stage').textContent = `Загружаем фактуры, ${Math.round(Math.min(n / 40, 1) * 100)} %`; });
  mats = makeMaterials(); sky = makeSky(); scene.add(sky.mesh);
  hemi = new THREE.HemisphereLight(); sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 420; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  lamp = new THREE.SpotLight('#ffe9c4', 0, 75, 0.62, 0.7, 1.1); scene.add(lamp, lamp.target);
  city.buildGround(scene, mats); lace(0.93); $('#stage').textContent = 'Ставим дома'; await frame();
  geo = streetGeometry(); woods = [3, 17, 91].map(treeGeometry); street = furnitureGeometry(); street.pool = geo.glow.clone().translate(1.7, 0.01, 0).scale(0.7, 1, 0.7); parked = parkedGeometry();
  land = buildLandmarks(city, scene, mats); city.prepareStreets(); skins = facadeMaterials(SIGNS); foodHall(city, scene, mats); salmyshskaya(city, scene, mats); avenue(city, scene, mats); volga(city, scene, mats); prostor(city, scene, mats); embankment(city, scene, mats); buildCentre(city, scene, { ...mats, ...skins }); G.yards = buildYards(city, scene, mats); for (const l of lights) scene.add(l);
  traffic = new Traffic(city, scene, mats, touch ? 22 : 34, touch ? 24 : 44);
  map = new MapView(city, PLACES);
  pmrem = new THREE.PMREMGenerator(renderer); envScene = new THREE.Scene();
  picture = new Picture(renderer); trail = new Trail(scene);
  weatherFx = makeWeather(); fireworks = makeFireworks();
  ring = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 3, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#f0b94a', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  ring.visible = false; scene.add(ring);

  const home = store.get('spawn', null); G.spawn = Number.isFinite(home?.x) && Number.isFinite(home?.z) ? home : { x: -225, z: 390, name: 'Дом Советов' };
  place(G.spawn.x, G.spawn.z);
  setVehicle(); applyQuality(); refreshLook(); buildUi();
  addEventListener('resize', resize); resize();
  for (let i = 0; i < 60 && loadTiles(320); i++) if (i % 4 === 3) await frame();
  lace(1); clearInterval(tips);
  showStart(); setMode('start');
  let last = performance.now();
  renderer.setAnimationLoop(t => { const dt = Math.min((t - last) / 1000, 0.1); last = t; tick(dt); });
  joinRoom();
}

// ---------------------------------------------------------------- world

const live = new Map();
/** Builds one missing tile near the view; returns false when nothing is missing. */
function loadTiles(limit = range()) {
  const p = G.mode === 'start' ? camera.position : G.pos, R = Math.min(limit, G.quality ? 1250 : 800);
  let best = null, bd = R + TILE * 0.7;
  const ci = Math.floor(p.x / TILE), cj = Math.floor(p.z / TILE);
  for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) {
    const key = i + ',' + j;
    if (live.has(key) || !city.tiles.has(key)) continue;
    const d = Math.hypot((i + 0.5) * TILE - p.x, (j + 0.5) * TILE - p.z);
    if (d < bd) { bd = d; best = key; }
  }
  for (const [key, g] of live) {
    const [i, j] = key.split(',').map(Number);
    if (Math.hypot((i + 0.5) * TILE - p.x, (j + 0.5) * TILE - p.z) < (G.quality ? 1250 : 800) + 700) continue;
    scene.remove(g); live.delete(key);
    g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); });
  }
  if (!best) return false;
  const g = city.buildTile(best, mats, geo);
  addParked(g, ...best.split(',').map(Number));
  live.set(best, g); scene.add(g);
  for (const [key, c] of close) { const [i, j] = key.split(',').map(Number); if (Math.floor(i / 4) + ',' + Math.floor(j / 4) === best) showFar(key, c, false); }
  return true;
}

/** Swaps simple houses and flat trees for detailed ones near the viewer, one 100 m cell per frame. */
const close = new Map(), none = new THREE.Matrix4().makeScale(0, 0, 0), spot = new THREE.Object3D();
/** Shows or hides the simple version of a cell. */
function showFar(key, cell, on) {
  const [i, j] = key.split(',').map(Number), g = live.get(Math.floor(i / 4) + ',' + Math.floor(j / 4));
  for (const t of live.values()) for (const m of t.children) if (m.userData.cell === key) m.visible = on;
  const crowns = g?.userData.crowns;
  if (!crowns || !cell.userData.trees.length) return;
  for (const k of cell.userData.trees) { if (on) city.treePlace(spot, cell.userData.tile, k); crowns.setMatrixAt(k, on ? spot.matrix : none); }
  crowns.instanceMatrix.needsUpdate = true;
}
/** Four real lights travel with the viewer and stand in the nearest lanterns. */
const lights = [0, 1, 2, 3].map(() => new THREE.PointLight('#ffc27a', 0, 26, 1.6));
function moveLights(night) {
  const p = G.mode === 'start' ? camera.position : G.pos, all = [];
  for (const g of close.values()) for (const q of g.userData.lanterns || []) { const d = (q[0] - p.x) ** 2 + (q[1] - p.z) ** 2; if (d < 3600) all.push([d, q]); }
  all.sort((a, b) => a[0] - b[0]);
  lights.forEach((l, i) => { const q = all[i]?.[1]; l.intensity = q ? night * 13 : 0; if (q) l.position.set(q[0], 3.7, q[1]); });
}
function loadDetail() {
  const p = G.mode === 'start' ? camera.position : G.pos, R = G.quality ? 260 : 150;
  const dist = key => { const [i, j] = key.split(',').map(Number); return Math.hypot((i + 0.5) * 100 - p.x, (j + 0.5) * 100 - p.z); };
  for (const [key, g] of close) if (dist(key) > R + 60) { scene.remove(g); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else m.geometry?.dispose(); }); close.delete(key); showFar(key, g, true); }
  let best = null, bd = R;
  const ci = Math.floor(p.x / 100), cj = Math.floor(p.z / 100), n = Math.ceil(R / 100);
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
    const key = i + ',' + j;
    if (close.has(key) || !live.has(Math.floor(i / 4) + ',' + Math.floor(j / 4))) continue;
    const d = dist(key); if (d < bd) { bd = d; best = key; }
  }
  if (!best) return false;
  const d = new Detail();
  for (const b of city.heroes.get(best) || []) buildFacade(d, b, b.hero, Math.abs(Math.round(b.hero.at[0] * 7 + b.hero.at[1] * 13)), (x, z) => !!city.plot(x, z, b), (x, z) => city.streetPoint(x, z));
  const g = d.group(skins), s = city.dressing(best);
  Object.assign(g.userData, { triangles: d.triangles, trees: s.trees, tile: s.tile });
  const put = (geometry, mat, list, place, shadow = true) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geometry, mat, list.length);
    list.forEach((v, i) => { place(v); m.setMatrixAt(i, spot.matrix); });
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m);
  };
  woods.forEach((w, kind) => {
    const list = s.trees.filter(k => city.treePlace(spot, s.tile, k) === kind), at = k => city.treePlace(spot, s.tile, k);
    put(w.limbs, mats.bark, list, at); put(w.twigs, mats.crown, list, at);
  });
  const stand = ([x, z, yaw]) => { spot.position.set(x, 0, z); spot.rotation.set(0, yaw, 0); spot.scale.setScalar(1); spot.updateMatrix(); };
  put(street.lantern, mats.furniture, s.lanterns, stand); put(street.lamp, mats.bulb, s.lanterns, stand, false); g.userData.lanterns = s.lanterns;
  put(street.pool, mats.glow, s.lanterns, stand, false); put(street.bench, mats.furniture, s.benches, stand);
  if (!s.bank.empty) { const m = new THREE.Mesh(s.bank.geometry(), mats.bank); m.receiveShadow = true; m.userData.bank = true; m.visible = G.winter; g.add(m); }
  close.set(best, g); scene.add(g); showFar(best, g, false);
  return true;
}

const CAR_TINTS = ['#e8e8e6', '#9ea3a7', '#34383d', '#7c2226', '#2b4c74', '#cbc4b2', '#4c6350'].map(c => new THREE.Color(c));
const parkedMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.4 });
/** Rows of parked cars along quiet streets. */
function addParked(group, ti, tj) {
  const list = [], seen = new Set();
  for (let x = ti * TILE; x < (ti + 1) * TILE; x += 60) for (let z = tj * TILE; z < (tj + 1) * TILE; z += 60)
    for (const e of city.cells.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)) || []) {
      if (seen.has(e) || e.cls !== 5 && e.cls !== 7 || e.len < 26 || e.ha + e.hb > 0) continue;
      seen.add(e);
      const m = city.at(e, e.len / 2);
      if (Math.floor(m.x / TILE) !== ti || Math.floor(m.z / TILE) !== tj) continue;
      for (let s = 10; s < e.len - 10 && list.length < 70; s += 7) {
        const r = Math.abs(Math.sin(e.id * 12.9 + s * 78.2) * 43758.5) % 1;
        if (r > 0.2) continue;
        const q = city.at(e, s), off = e.w / 2 + 1.25, px = q.x - q.dz * off, pz = q.z + q.dx * off;
        const road = city.road(px, pz, 0);
        if (road && road.over < 0.9 || city.collide(px, pz, 1.4) || city.yard?.(px, pz)) continue;
        list.push({ x: px, z: pz, yaw: Math.atan2(-q.dx, -q.dz), c: Math.floor(r * 35) % 7 });
      }
    }
  for (const c of city.bays || []) if (Math.floor(c.x / TILE) === ti && Math.floor(c.z / TILE) === tj) list.push({ ...c });
  group.userData.parked = list;
  if (!list.length) return;
  const mesh = new THREE.InstancedMesh(parked, parkedMat, list.length), o = new THREE.Object3D(), size = setup('sedan', VEHICLES.sedan);
  group.userData.parkedMesh = mesh; list.forEach((c, i) => Object.assign(c, { i, group, hl: size.hl, hw: size.hw, mass: size.mass, inertia: size.inertia, vx: 0, vz: 0, w: 0, still: true })); // bodies for collisions
  list.forEach((c, i) => { o.position.set(c.x, 0, c.z); o.rotation.y = c.yaw; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, CAR_TINTS[c.c]); });
  mesh.castShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
}

function refreshLook() {
  shared.snow.value = G.winter ? 1 : 0;
  for (const g of close.values()) for (const m of g.children) if (m.userData.bank) m.visible = G.winter;
  shared.wet.value = G.weather === 'rain' ? 1 : 0;
  applyTime({ hour: G.hour, weather: G.weather, sky, sun, hemi, scene, mats, range: range() });
  const tree = G.winter ? mats.seasons.winter : mats.seasons.summer;
  if (mats.crown.map !== tree) { mats.crown.needsUpdate = !mats.crown.map; mats.crown.map = tree; }
  const n = shared.night.value;
  carMats.head.emissiveIntensity = 0.15 + n * 2.5; carMats.tail.emissiveIntensity = 0.12 + n * 1.2;
  // Reflections for car paint.
  envScene.add(sky.mesh);
  const old = G.env; G.env = pmrem.fromScene(envScene, 0, 1, 2000); scene.add(sky.mesh); old?.dispose(); scene.environment = G.env.texture;
  for (const m of [...Object.values(carMats), parkedMat, mats.gold, ...Object.values(skins), traffic.fleet.paint]) { m.envMap = G.env.texture; m.envMapIntensity = 0.8; }
  dressCar(); G.lookHour = G.hour;
}
function dressCar() {
  G.car.group.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = G.env?.texture; o.material.envMapIntensity = 0.9; } });
  if (G.car.plateMat) G.car.plateMat.color.setScalar(0.25 + 0.6 * (1 - shared.night.value * 0.6));
}
function applyQuality() {
  G.ratio = Math.min(devicePixelRatio || 1, G.quality ? 2 : 1.4);
  renderer.shadowMap.enabled = true; sun.castShadow = true;
  const s = G.quality ? Math.min(4096, renderer.capabilities.maxTextureSize) : 1024, w = G.quality ? 95 : 60;
  sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(s, s);
  Object.assign(sun.shadow.camera, { left: -w, right: w, top: w, bottom: -w }); sun.shadow.camera.updateProjectionMatrix();
  resize();
}
function resize() {
  renderer.setPixelRatio(G.ratio); renderer.setSize(innerWidth, innerHeight, false); fit();
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 72 : 60; camera.updateProjectionMatrix();
  if (G.mode === 'map') drawMap();
}

function makeWeather() {
  const n = 5000, p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: shared.time, eye: { value: new THREE.Vector3() }, rain: { value: 0 }, bright: { value: 1 }, px: { value: 1 } },
    vertexShader: `uniform float time, rain, px; uniform vec3 eye; varying float a;
      void main(){ vec3 b = vec3(50., 26., 50.), q = position * b;
        q.y -= time * mix(2.2, 22., rain) * (.8 + position.x * .4);
        q.xz += mix(1., 0., rain) * vec2(sin(time * .8 + position.y * 40.), cos(time * .6 + position.x * 40.)) * .7;
        q = mod(q - eye + b * .5, b) - b * .5 + eye;
        vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m;
        gl_PointSize = px * mix(70., 110., rain) / max(-m.z, 1.) * (.5 + position.z * .6); a = smoothstep(25., 14., length(q - eye)) * smoothstep(.6, 2., -m.z); }`,
    fragmentShader: `uniform float rain, bright; varying float a; void main(){ vec2 c = gl_PointCoord - .5;
      float s = mix(smoothstep(.5, .1, length(c)), smoothstep(.05, .0, abs(c.x)) * .35, rain);
      gl_FragColor = vec4(vec3(mix(.95, .75, rain)) * bright, s * a * .9); }`,
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m);
  return m;
}

function spark() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#bbb'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function makeFireworks() {
  const N = 1600, p = new Float32Array(N * 3).fill(-999), c = new Float32Array(N * 3), v = new Float32Array(N * 3), life = new Float32Array(N), base = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.4, map: spark(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.frustumCulled = false; scene.add(m);
  let next = 0, head = 0;
  return dt => {
    const [sx, sz] = land.square, near = Math.hypot(G.pos.x - sx, G.pos.z - sz);
    m.visible = land.festive && shared.night.value > 0.6 && near < 1800;
    if (!m.visible) return;
    next -= dt;
    if (next < 0) {
      next = 0.5 + Math.random() * 1.1;
      const x = sx + Math.random() * 120 - 60, y = 70 + Math.random() * 45, z = sz + Math.random() * 120 - 60, col = new THREE.Color().setHSL(Math.random(), 0.9, 0.62), s = 15 + Math.random() * 9;
      for (let i = 0; i < 160; i++) {
        const k = head++ % N, a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
        p.set([x, y, z], k * 3); v.set([Math.cos(a) * r * s, u * s, Math.sin(a) * r * s], k * 3); base.set([col.r, col.g, col.b], k * 3); life[k] = 1;
      }
      if (near < 700) sound.boom();
    }
    for (let k = 0; k < N; k++) {
      if (life[k] <= 0) { c[k * 3] = c[k * 3 + 1] = c[k * 3 + 2] = 0; continue; }
      life[k] -= dt * 0.5;
      const d = 1 - dt * 1.1;
      for (let j = 0; j < 3; j++) { v[k * 3 + j] *= d; p[k * 3 + j] += v[k * 3 + j] * dt; c[k * 3 + j] = base[k * 3 + j] * Math.max(life[k], 0) * 1.6; }
      v[k * 3 + 1] -= 6 * dt;
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- driving

function setVehicle() {
  if (G.car) scene.remove(G.car.group);
  G.car = makeVehicle(G.type, G.color, G.plate);
  scene.add(G.car.group); dressCar();
  Object.assign(G.pos, rest);
  if (!G.car.spec.fly && G.pos.y > 7) place(G.pos.x, G.pos.z);
}

/** Puts the car on the nearest street, in the right lane. */
function place(x, z) {
  let r = city.road(x, z, 0, 60);
  if (!r || r.e.cls > 6) { const n = city.nodes[city.nearestNode(x, z, true)]; r = city.road(n.x, n.z, n.h, 30); }
  const q = city.at(r.e, clamp(r.s, 3, Math.max(3, r.e.len - 3))), k = r.e.way === 2 ? -1 : 1, off = r.e.way ? 0 : r.e.w / 4;
  Object.assign(G.pos, { x: q.x - q.dz * off * k, z: q.z + q.dx * off * k, y: q.y, yaw: Math.atan2(-q.dx * k, -q.dz * k), ...rest }); trail?.cut();
}

const loose = new Set(), posts = new Map(); // pushed parked cars; trunks and lamp posts by 20 m cell
function drive(dt) {
  const p = G.pos, s = G.car.spec, k = G.keys;
  let gas = (k.up ? 1 : 0) - (k.down ? 1 : 0), steer = (k.left ? 1 : 0) - (k.right ? 1 : 0), brake = !!k.hand, slide = !!(k.drift || k.sink) && !s.fly;
  if (G.auto) {
    if (k.up || k.down || k.left || k.right || slide) { G.auto = false; document.body.classList.remove('auto'); toast('Вы за рулём'); }
    else ({ gas, steer, brake } = autopilot(dt));
  }
  p.type = G.type; p.hand = brake && !s.fly;
  if (s.fly) return fly(dt, gas, steer);
  const ground = city.road(p.x, p.z, p.y), onRoad = G.onRoad = !!ground && ground.over < 0.6, c = setup(G.type, s), wet = shared.wet.value, snow = shared.snow.value;
  // Incline along and across the car on bridges and ramps.
  let slope = 0, tilt = 0;
  if (ground && onRoad && ground.e.ha + ground.e.hb > 0.05) {
    const e = ground.e, q = city.at(e, ground.s), a = Math.max(ground.s - 1.5, 0), b = Math.min(ground.s + 1.5, e.len), g = b > a ? (city.heightOn(e, b) - city.heightOn(e, a)) / (b - a) : 0, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    slope = clamp(-g * (sin * q.dx + cos * q.dz), -0.12, 0.12); tilt = clamp(g * (cos * q.dx - sin * q.dz), -0.12, 0.12);
  }
  // Winter tyres on packed snow hold about half as well as on dry asphalt.
  const env = { grip: (1 - 0.25 * wet) * (1 - 0.45 * snow) * (onRoad ? 1 : 0.78), drag: onRoad ? 0 : (snow ? 0.9 : 0.55) * (c.drive > 0 && c.drive < 1 ? 0.55 : 1), snow, slope }, input = { gas, steer, hand: brake && !slide, drift: slide, auto: G.auto }, ox = p.x, oz = p.z;
  const n = Math.ceil(dt / 0.006); for (let i = 0; i < n; i++) step(p, c, input, env, dt / n);
  p.gas = Math.max(p.pedal, 0); p.braking = gas < 0 && p.v > 0.3 || brake; p.surface = { road: onRoad, snow, wet }; traffic.grip = env.grip;

  // Height: roads carry the car over bridges; railings keep it on them.
  if (p.y > 0.6) rails(p, c, ox, oz);
  const next = city.road(p.x, p.z, p.y), y = next && next.over < 0.8 ? next.y : p.y > 0.6 && !next ? p.y : 0;
  p.y += clamp(y - p.y, -6 * dt - 0.02, 6 * dt + 0.02);
  p.pitch += (Math.atan(slope) - p.pitch) * Math.min(1, dt * 7); p.roll += (Math.atan(tilt) - p.roll) * Math.min(1, dt * 7);
  // Ground under each wheel: smooth asphalt, lumpy snow or grass, a kerb in between.
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), lumps = onRoad ? 0.006 : 0.045, far = p.y > 0.6;
  p.wheels = s.ax.flatMap(z => [1, -1].map(k => { const x = p.x - fx * z - fz * k * s.W * 0.42, w = p.z - fz * z + fx * k * s.W * 0.42, e = far ? null : city.road(x, w, p.y); return (Math.sin(x * 1.9 + w * 0.7) * Math.sin(w * 2.3 - x * 0.5) + Math.sin(x * 0.61) * Math.sin(w * 0.53)) * lumps * 0.5 + (far || e && e.over < 0 ? 0 : 0.07); }));
  springs(p, c, p.wheels, dt);

  if (p.y < 1) { hitPosts(); hitWalls(c.hw + 0.05, c.hl - c.hw - 0.05); }
  hitCars(dt);
  if (p.y < 0.5 && (!next || next.over > 1) && !shared.snow.value && city.inWater(p.x, p.z)) { place(p.x, p.z); toast('Это река. Вернули вас на дорогу'); }
  edge();
}

/** Railings of a raised road hold the middle and both ends of the car. */
function rails(p, c, ox, oz) {
  const mid = city.road(p.x, p.z, p.y);
  if (!mid) { p.x = ox; p.z = oz; p.v = p.lat = p.yr = 0; return; }
  const q = body(p, c), sin = Math.sin(p.yaw), cos = Math.cos(p.yaw); let hit = 0;
  for (const k of [1, -1, 0]) {
    const x = q.x - sin * k * (c.hl - 0.5), z = q.z - cos * k * (c.hl - 0.5), r = city.road(x, z, p.y), deep = r ? r.over + c.hw : 0;
    if (deep <= 0 || r.y < 0.6 || r.d < 0.01) continue;
    const nx = (r.x - x) / r.d, nz = (r.z - z) / r.d;
    hit = Math.max(hit, strike(q, null, { nx, nz, depth: k ? Math.min(deep, 0.3) : Math.min(deep, r.d), px: x - nx * c.hw, pz: z - nz * c.hw }, 0.1, 0.25));
  }
  take(p, q); crash(hit);
}

function crash(v) { if (v < 2.2) return; sound.thud(v); G.shake = Math.min(Math.max(G.shake || 0, v * 0.014), 0.3); }
function hitWalls(r, reach) {
  const p = G.pos, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), fly = G.car.spec.fly, q = fly ? null : body(p, setup(G.type, G.car.spec)); let hard = 0, any = false;
  for (const k of fly ? [1, -1] : [1, -1, 0]) {
    const o = q || p, x = o.x + fx * reach * k, z = o.z + fz * reach * k, hit = city.collide(x, z, r, Math.max(p.y, 0.1)), l = hit && Math.hypot(hit.x, hit.z);
    if (!l) continue;
    const nx = hit.x / l, nz = hit.z / l;
    if (fly) { p.x += hit.x; p.z += hit.z; p.v *= (fx * nx + fz * nz) * p.v < 0 ? -0.2 : 1; continue; }
    any = true; hard = Math.max(hard, strike(q, null, { nx, nz, depth: l, px: x - nx * r, pz: z - nz * r }));
  }
  if (any) { take(p, q); crash(hard); }
}
/** Trunks, lamp posts and traffic lights near a point, kept by 20 m cell. Those that stand on a carriageway do not count. */
function nearPosts(x, z) {
  const key = Math.floor(x / 20) + ',' + Math.floor(z / 20), old = posts.get(key); if (old) return old;
  const out = [], x0 = Math.floor(x / 20) * 20, z0 = Math.floor(z / 20) * 20, t = city.tiles.get(Math.floor((x0 + 10) / TILE) + ',' + Math.floor((z0 + 10) / TILE));
  const add = (a, b, r) => { if (a < x0 || a >= x0 + 20 || b < z0 || b >= z0 + 20) return; const e = city.road(a, b, 0, 12); if (!e || e.over > 0.2) out.push([a, b, r]); };
  if (t) { for (let k = 0; k < t.trees.length; k += 2) add(t.trees[k], t.trees[k + 1], 0.2); for (let k = 0; k < t.lamps.length; k += 3) add(t.lamps[k], t.lamps[k + 1], 0.1); }
  for (const l of traffic.lights) add(l.x, l.z, 0.1);
  for (const m of city.masts || []) add(...m);
  if (posts.size > 4000) posts.clear();
  posts.set(key, out); return out;
}
function hitPosts() {
  const p = G.pos, q = body(p, setup(G.type, G.car.spec)); let hard = 0, any = false;
  const test = hit => { if (hit) { any = true; hard = Math.max(hard, strike(q, null, hit, 0.1, 0.3)); } };
  for (const i of [0, 20]) for (const j of [0, 20]) for (const [x, z, r] of nearPosts(p.x - 10 + i, p.z - 10 + j)) test(post(q, x, z, r));
  // Lanterns and benches of the walking streets come with the detailed cells.
  const ci = Math.floor((p.x - 50) / 100), cj = Math.floor((p.z - 50) / 100);
  for (const i of [0, 1]) for (const j of [0, 1]) {
    const g = close.get((ci + i) + ',' + (cj + j)); if (!g) continue;
    for (const [x, z] of g.userData.lanterns || []) if (Math.abs(x - p.x) < 5 && Math.abs(z - p.z) < 5) test(post(q, x, z, 0.12));
    const seats = g.userData.seats ||= g.children.filter(m => m.isInstancedMesh && m.geometry === street.bench).flatMap(m => Array.from({ length: m.count }, (_, k) => { const a = m.instanceMatrix.array, o = k * 16; return { x: a[o + 12], z: a[o + 14], yaw: Math.atan2(a[o + 8], a[o]), hl: 0.25, hw: 0.9, vx: 0, vz: 0 }; }));
    for (const b of seats) if (Math.abs(b.x - p.x) < 5 && Math.abs(b.z - p.z) < 5) test(overlap(q, b));
  }
  if (any) { take(p, q); crash(hard); }
}
/** Moving and parked cars are oriented boxes with their own mass: they get pushed, turned and slide to a stop. */
function hitCars(dt) {
  const p = G.pos, c = setup(G.type, G.car.spec), near = (o, y = 0) => Math.abs(o.x - p.x) < 7 && Math.abs(o.z - p.z) < 7 && Math.abs(y - p.y) < 2.5;
  for (const t of traffic.cars) {
    if (t.dead || !near(t, t.y)) continue;
    const q = body(p, c), o = traffic.solid(t), hit = overlap(q, o); if (!hit) continue;
    const v = strike(q, o, hit); take(p, q); traffic.struck(t, o, v); crash(v);
  }
  if (p.y > 1) { rollLoose(dt); return; }
  const seen = new Set();
  for (const i of [-7, 7]) for (const j of [-7, 7]) {
    const g = live.get(Math.floor((p.x + i) / TILE) + ',' + Math.floor((p.z + j) / TILE)); if (!g || seen.has(g)) continue; seen.add(g);
    for (const o of g.userData.parked || []) {
      if (!near(o)) continue;
      const q = body(p, c), hit = overlap(q, o); if (!hit) continue;
      const v = strike(q, o, hit); take(p, q); crash(v); loose.add(o); traffic.loose.add(o); o.moves = true;
    }
  }
  rollLoose(dt);
}
/** Parked cars that were pushed: they slide, hit houses and each other, and stay where they stop. */
function rollLoose(dt) {
  for (const o of loose) {
    if (!o.moves) continue;
    const g = o.group; o.moves = glide(o, traffic.grip * 0.85, dt);
    const h = city.collide(o.x, o.z, o.hw + 0.3, 0.1), l = h && Math.hypot(h.x, h.z); if (l) { const nx = h.x / l, nz = h.z / l; strike(o, null, { nx, nz, depth: l, px: o.x - nx * o.hw, pz: o.z - nz * o.hw }); }
    for (const b of g.userData.parked) { if (b === o || Math.abs(b.x - o.x) > 6 || Math.abs(b.z - o.z) > 6) continue; const hit = overlap(o, b); if (hit) { strike(o, b, hit); loose.add(b); traffic.loose.add(b); b.moves = true; } }
    spot.position.set(o.x, 0, o.z); spot.rotation.set(0, o.yaw, 0); spot.scale.setScalar(1); spot.updateMatrix(); g.userData.parkedMesh.setMatrixAt(o.i, spot.matrix); g.userData.parkedMesh.instanceMatrix.needsUpdate = true;
  }
  for (const o of loose) if (Math.hypot(o.x - G.pos.x, o.z - G.pos.z) > 400 && !o.group.parent) { loose.delete(o); traffic.loose.delete(o); }
}
function edge() {
  const p = G.pos;
  if (p.x < -4700 || p.x > 7250 || p.z < -9900 || p.z > 3450) { G.car.spec.fly ? (p.x = clamp(p.x, -4700, 7250), p.z = clamp(p.z, -9900, 3450)) : place(p.x * 0.97, p.z * 0.97); toast('Дальше карта заканчивается'); }
}

function fly(dt, gas, steer) {
  const p = G.pos, k = G.keys, air = p.y > 0.3, lift = (k.rise || k.hand ? 1 : 0) - (k.sink ? 1 : 0);
  p.vy += (lift * 11 - p.vy) * Math.min(1, dt * 1.6);
  if (!air && lift <= 0) p.vy = 0;
  p.v += ((air ? gas * 48 : 0) - p.v) * Math.min(1, dt * (air ? 0.5 : 3));
  p.steer += (steer - p.steer) * Math.min(1, dt * 4);
  if (air) p.yaw += p.steer * dt * 1.1;
  p.x -= Math.sin(p.yaw) * p.v * dt; p.z -= Math.cos(p.yaw) * p.v * dt; p.y = clamp(p.y + p.vy * dt, 0, 320);
  p.pitch += (-p.v * 0.006 - p.pitch) * Math.min(1, dt * 2); p.roll += (p.steer * p.v * 0.006 - p.roll) * Math.min(1, dt * 2);
  p.gas = 0.6; p.slip = 0; p.lat = p.yr = 0;
  hitWalls(3.2, 0); edge();
}

function autopilot(dt = 1 / 60) {
  const p = G.pos, r = G.route;
  if (!r) { G.auto = false; return { gas: 0, steer: 0, brake: true }; }
  const n = r.pts.length, ahead = d => { let i = r.i, s = 0; while (i < n - 1 && s < d) { s += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][2] - r.pts[i][2]); i++; } return i; };
  const v = Math.abs(p.v), near = r.pts[ahead(5 + v * 0.55)], hold = 2.9 - 1.1 * shared.snow.value - 0.5 * shared.wet.value;
  // Around a car that will not move: aim beside the route.
  const block = traffic.lead(p, null), fixed = block.c && (block.c.free || block.c.i !== undefined) && block.gap < 16;
  G.around = fixed ? 2.5 : Math.max(0, (G.around || 0) - dt); G.aside = (G.aside || 0) + clamp((G.around > 0 ? 3.2 : 0) - (G.aside || 0), -dt * 2, dt * 2);
  const l = Math.hypot(near[0] - p.x, near[2] - p.z) || 1, tx = near[0] + (near[2] - p.z) / l * G.aside, tz = near[2] - (near[0] - p.x) / l * G.aside, da = turn(p.yaw, Math.atan2(p.x - tx, p.z - tz));
  let want = Math.min(near[3] * 1.25, 21) * (1 - 0.15 * shared.snow.value);
  // Bends ahead: how fast can each be taken, and how early must the car slow down?
  for (let i = Math.max(r.i, 1), d = Math.hypot(r.pts[r.i][0] - p.x, r.pts[r.i][2] - p.z); i < n - 1 && d < 75; i++) {
    const [a, b, c] = [r.pts[i - 1], r.pts[i], r.pts[i + 1]], m = Math.hypot(b[0] - a[0], b[2] - a[2]), k = Math.hypot(c[0] - b[0], c[2] - b[2]);
    if (m > 0.5 && k > 0.5) { const bend = Math.abs(turn(Math.atan2(b[0] - a[0], b[2] - a[2]), Math.atan2(c[0] - b[0], c[2] - b[2]))), R = Math.max((m + k) / 2, 5) / Math.max(bend, 0.01), t = Math.max(3.4, Math.sqrt(hold * R)); want = Math.min(want, Math.sqrt(t * t + 2 * hold * 0.7 * Math.max(d - 4, 0))); }
    d += k;
  }
  want = Math.min(want, Math.max(3.2, 24 * (1 - Math.abs(da) * 1.3)));
  if (block.c && !(G.aside > 1.5 && fixed)) want = Math.min(want, fixed ? Math.max(block.gap > 1.5 ? 2 : 0, (block.gap - 2) * 0.6) : Math.sqrt(block.v ** 2 * 0.95 + 2 * hold * 0.6 * Math.max(block.gap - 3 - block.v * 0.5, 0))); else if (G.around > 0) want = Math.min(want, 4);
  // Red light ahead?
  const road = city.road(p.x, p.z, p.y);
  if (road) {
    const q = city.at(road.e, road.s), dir = -Math.sin(p.yaw) * q.dx - Math.cos(p.yaw) * q.dz > 0 ? 1 : -1, left = (dir > 0 ? road.e.len - road.s : road.s) - 9;
    if (left > -3 && left < 45 && v * v < 9 * Math.max(left, 0.3) && !traffic.green(dir > 0 ? road.e.b : road.e.a, q.dx * dir, q.dz * dir)) want = Math.min(want, Math.sqrt(2 * hold * 0.6 * Math.max(left, 0)));
  }
  if (r.left < 45) want = Math.min(want, Math.max(0, (r.left - 4) * 0.4));
  // Blocked by something the route does not know about: step over it.
  G.stuck = v < 0.4 && (want > 1.5 || fixed || block.gap < 3) ? (G.stuck || 0) + dt * (want > 1.5 || fixed ? 1 : 0.2) : 0;
  if (G.stuck > 5) { const t = r.pts[Math.min(r.i + 3, n - 1)]; Object.assign(p, { x: t[0], y: t[1], z: t[2] }); G.stuck = 0; }
  const e = want - p.v;
  return { gas: want < 0.3 && v < 0.5 ? 0 : clamp(e * 0.5, -1, 1) * (Math.abs(e) < 0.2 ? 0 : 1), steer: clamp(da * (2.2 + v * 0.12), -1, 1), brake: want < 0.3 && v < 2 };
}

// ---------------------------------------------------------------- routes and taxi

function setRoute(x, z) {
  const p = G.pos, road = city.road(p.x, p.z, p.y > 7 ? 0 : p.y, 60) || city.road(p.x, p.z, null, 60), to = city.nearestNode(x, z, true);
  let from = -1, lead = [];
  if (road) {
    const q = city.at(road.e, road.s), facing = -Math.sin(p.yaw) * q.dx - Math.cos(p.yaw) * q.dz > 0 ? 1 : -1;
    const dir = road.e.way ? (road.e.way === 1 ? 1 : -1) : facing;
    const end = dir > 0 ? road.e.len : 0, off = road.e.way ? 0 : road.e.w / 4 * dir, m = Math.max(1, Math.round(Math.abs(end - road.s) / 7));
    from = dir > 0 ? road.e.b : road.e.a;
    for (let i = 0; i < m; i++) { const t = city.at(road.e, road.s + (end - road.s) * i / m); lead.push([t.x - t.dz * off, t.y, t.z + t.dx * off, 10]); }
  } else from = city.nearestNode(p.x, p.z);
  let r = city.route(from, to);
  if (!r && road) { from = from === road.e.b ? road.e.a : road.e.b; lead = []; r = city.route(from, to); }
  if (!r) return null;
  const pts = [...lead, ...r.pts];
  if (!pts.length) pts.push([p.x, p.y, p.z, 8]);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  return { pts, i: 0, length: len, left: len, end: city.nodes[to] };
}

function follow(route) {
  G.route = route; G.off = 0;
  if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; }
  if (!route || route.pts.length < 2) return;
  const v = [], idx = [], P = route.pts;
  P.forEach((b, i) => {
    const a = P[Math.max(i - 1, 0)], c = P[Math.min(i + 1, P.length - 1)], l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1, nx = (c[2] - a[2]) / l * 0.55, nz = -(c[0] - a[0]) / l * 0.55;
    v.push(b[0] + nx, b[1] + 0.09, b[2] + nz, b[0] - nx, b[1] + 0.09, b[2] - nz);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  routeMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#f0b94a', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  scene.add(routeMesh);
}

function trackRoute(dt) {
  const r = G.route, p = G.pos;
  if (!r) return;
  let best = 1e9, bi = r.i;
  for (let i = r.i; i < Math.min(r.i + 30, r.pts.length); i++) { const d = Math.hypot(r.pts[i][0] - p.x, r.pts[i][2] - p.z); if (d < best) { best = d; bi = i; } }
  for (let i = r.i; i < bi; i++) r.left -= Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][2] - r.pts[i][2]);
  r.i = bi;
  G.off = best > 40 ? G.off + dt : 0;
  if (G.off > 1.5 && !G.car.spec.fly) { G.off = 0; const n = setRoute(G.target.x, G.target.z); if (n) follow(n); }
  const e = r.pts.at(-1);
  if (Math.hypot(e[0] - p.x, e[2] - p.z) < 14 && Math.abs(p.v) < 2 && p.y < e[1] + 3) arrive();
}

function goTo(target, auto) {
  const r = setRoute(target.x, target.z);
  if (!r) { toast('Туда нет проезда на машине'); return false; }
  G.target = { ...target, x: r.end.x, z: r.end.z }; follow(r); setAuto(auto && !G.car.spec.fly);
  return true;
}
function setAuto(on) { G.auto = on; document.body.classList.toggle('auto', on); }

const km = m => m < 950 ? `${Math.round(m / 10) * 10} м` : `${(m / 1000).toFixed(1).replace('.', ',')} км`;
const rub = n => `${n.toLocaleString('ru-RU')} ₽`;

function taxi() {
  if (G.job) return;
  const p = G.pos, near = PLACES.map(q => ({ ...q, d: Math.hypot(q.x - p.x, q.z - p.z) })).filter(q => q.d > 150).sort((a, b) => a.d - b.d).slice(0, 6);
  const from = near[Math.floor(Math.random() * near.length)], rest = PLACES.filter(q => q.name !== from.name && Math.hypot(q.x - from.x, q.z - from.z) > 900);
  const to = rest[Math.floor(Math.random() * rest.length)];
  if (!goTo(from, false)) return;
  G.job = { stage: 'pick', from, to, t: 0 };
  const e = G.route.pts.at(-1), b = G.route.pts.at(-2) || e, l = Math.hypot(e[0] - b[0], e[2] - b[2]) || 1;
  traffic.guest = { x: e[0] - (e[2] - b[2]) / l * 5, z: e[2] + (e[0] - b[0]) / l * 5, yaw: 0 };
  toast('Новый заказ'); sound.chime(); showJob();
}
function arrive() {
  const job = G.job;
  if (job?.stage === 'pick') {
    traffic.guest = null; job.stage = 'ride'; job.t = 0;
    if (!goTo(job.to, false)) { cancelJob(); return; }
    job.length = G.route.length; job.pay = Math.round((150 + job.length * 0.045) / 10) * 10; job.par = job.length / 9 + 25;
    toast('Пассажир в машине'); sound.chime(); showJob(); return;
  }
  const name = G.target?.name;
  G.target = null; setAuto(false); follow(null);
  if (job) {
    const bonus = job.t < job.par ? Math.round(job.pay * 0.3 / 10) * 10 : 0;
    G.money += job.pay + bonus; store.set('money', G.money); G.job = null;
    toast(bonus ? `Оплата ${rub(job.pay)} и ${rub(bonus)} чаевых за скорость` : `Оплата ${rub(job.pay)}`);
  } else toast(name ? `Приехали: ${name}` : 'Приехали');
  sound.chime(); showJob();
}
function cancelJob() { G.job = null; traffic.guest = null; G.target = null; setAuto(false); follow(null); showJob(); }
function showJob() {
  const j = G.job, t = G.target;
  $('#job').classList.toggle('show', !!t); $('#money').textContent = rub(G.money);
  if (!t) return;
  $('#job b').textContent = j ? (j.stage === 'pick' ? `Забрать: ${j.from.name}` : `Отвезти: ${j.to.name}`) : t.name || 'Точка на карте';
  const left = km(Math.max(G.route?.left || 0, 0));
  $('#job span').textContent = j?.stage === 'ride' ? `${left} · ${rub(j.pay)}${j.t < j.par ? ` · чаевые ещё ${Math.ceil(j.par - j.t)} с` : ''}` : G.auto ? `${left} · едем сами` : left;
}

// ---------------------------------------------------------------- friends on the same page

async function joinRoom() {
  let room = null;
  try { room = await globalThis.claude?.use?.('room'); } catch { /* not available here */ }
  if (!room) return;
  G.room = room;
  room.onPeers(({ peers, joined }) => {
    G.peers = peers.filter(p => !p.sameTab && p.kind === 'viewer' && Number.isFinite(p.presence.x) && Number.isFinite(p.presence.z));
    if (G.mode === 'drive' && joined.some(p => !p.sameTab)) toast('Кто-то ещё выехал в город');
  }, () => { G.peers = []; });
}
function syncRoom(dt) {
  const p = G.pos;
  if (G.room && (G.sent = (G.sent || 0) + dt) > 0.08) {
    G.sent = 0;
    const r = n => Math.round(n * 100) / 100;
    G.room.presence({ x: r(p.x), y: r(p.y), z: r(p.z), yaw: r(p.yaw), type: G.type, color: G.color }).catch(() => {});
  }
  const k = Math.min(1, dt * 8), old = G.remote || new Map(), now = new Map();
  for (const q of G.peers) {
    const s = q.presence, o = old.get(q.peer) || { x: s.x, y: 0, z: s.z, yaw: 0 };
    o.x += (s.x - o.x) * k; o.z += (s.z - o.z) * k; o.y += ((Number(s.y) || 0) - o.y) * k; o.yaw += turn(o.yaw, Number(s.yaw) || 0) * k;
    o.type = Object.hasOwn(traffic.fleet.sets, s.type) ? s.type : 'sedan';
    o.color = new THREE.Color(/^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#ffffff');
    now.set(q.peer, o);
  }
  G.remote = now; traffic.remote = [...now.values()];
}

// ---------------------------------------------------------------- frame

const tmp = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
let slow = 0, clock = 0, uiTimer = 0;
function simulate(dt) { drive(dt); trackRoute(dt); if (G.job) G.job.t += dt; }
G.debug = { simulate, tick: (dt, blind) => tick(dt, blind), traffic: dt => traffic.update(dt, G.pos), goTo, taxi, place, renderer: () => renderer, picture: () => picture, close, still: (ratio, from, to) => { renderer.setAnimationLoop(null); if (from) { camera.position.set(...from); camera.lookAt(...to); } renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); fit(); paint(); }, get city() { return city; } };
function paint() { picture.render(scene, camera, { night: shared.night.value, sun: sky.u.sun.value, warm: sky.u.glow.value, cloud: sky.u.cloud.value, wet: shared.wet.value }); }
const px = new THREE.Vector2(), fit = () => { renderer.getDrawingBufferSize(px); picture.size(px.x, px.y, !!G.quality); };
function tick(dt, blind) {
  clock += dt; shared.time.value = clock;
  const p = G.pos, c = G.car, moving = G.mode === 'drive';
  G.hour = (G.hour + dt / 240) % 24;
  if (Math.abs(G.hour - G.lookHour) > 0.06) refreshLook();
  if (moving) { const steps = Math.ceil(dt / 0.025); for (let i = 0; i < steps; i++) simulate(dt / steps); }
  if (G.mode !== 'map' && G.mode !== 'settings') { syncRoom(dt); traffic.update(dt, p); }
  loadTiles(); loadDetail(); if (G.quality) moveLights(shared.night.value);

  c.group.position.set(p.x, p.y, p.z); c.group.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
  if (!c.spec.fly) { c.body.rotation.set(p.dive, 0, p.lean); c.body.position.y = p.heave; }
  c.wheels.forEach((w, i) => { if (!(p.hand && !w.front)) w.w.rotation.x -= (p.v / c.spec.r + p.spin * 14) * dt; if (w.front) w.pivot.rotation.y = p.delta; w.pivot.position.y = c.spec.r + (p.wheels?.[i] || 0); });
  if (c.rotor) { c.rotor.blade.rotation.y += dt * 28; c.rotor.tail.rotation.x += dt * 40; }
  const night = shared.night.value;
  c.lights.head.emissiveIntensity = 0.2 + night * 4; c.lights.tail.emissiveIntensity = p.braking ? 4 : 0.15 + night * 1.6;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  lamp.intensity = night > 0.2 ? night * 130 : 0; lamp.position.set(p.x + fx * 1.6, p.y + 1.1, p.z + fz * 1.6); lamp.target.position.set(p.x + fx * 22, p.y - (c.spec.fly ? 12 : 0.4), p.z + fz * 22);

  if (!c.spec.fly && moving) {
    const spots = c.spec.ax.flatMap(z => [1, -1].map(k => [p.x - fx * z - fz * k * c.spec.W * 0.43, p.y, p.z - fz * z + fx * k * c.spec.W * 0.43]));
    trail.update(dt, p, spots, { snow: shared.snow.value, road: G.onRoad, wet: shared.wet.value > 0.5, ground: true }, 1 - night * 0.8, innerHeight * G.ratio * 0.9);
  }
  moveCamera(dt);
  sky.mesh.position.copy(camera.position);
  const focus = G.mode === 'start' ? tmp.set(camera.position.x, 0, camera.position.z).addScaledVector(aim.clone().sub(camera.position).setY(0).normalize(), 90) : tmp.set(p.x + fx * 25, p.y, p.z + fz * 25);
  const snap = 0.5; focus.x = Math.round(focus.x / snap) * snap; focus.z = Math.round(focus.z / snap) * snap;
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sun.userData.dir, 200);
  weatherFx.visible = (G.weather === 'snow' || G.weather === 'rain') && G.mode !== 'garage';
  weatherFx.material.uniforms.eye.value.copy(camera.position); weatherFx.material.uniforms.rain.value = G.weather === 'rain' ? 1 : 0;
  weatherFx.material.uniforms.bright.value = 1 - night * 0.55; weatherFx.material.uniforms.px.value = G.ratio;
  land.cabins.forEach((m, i) => { m.position.z = Math.sin(clock * 0.06 + i * Math.PI) * land.half; });
  fireworks(dt);
  ring.visible = moving && !!G.target;
  if (ring.visible) { const e = G.route.pts.at(-1); ring.position.set(e[0], e[1] + 1.4, e[2]); ring.material.opacity = 0.32 + Math.sin(clock * 3) * 0.1; }

  if (G.mode !== 'map' && !blind) paint();
  if ((uiTimer += dt) > 0.1) { uiTimer = 0; if (moving) hud(); }
  sound.engineSound(moving ? Math.abs(p.v) : 0, moving ? p.gas || 0 : 0, c.spec.fly, p);

  // Lower the resolution when frames take too long.
  slow = slow * 0.97 + (dt > 0.03 ? 0.03 : 0);
  if (slow > 0.6 && G.ratio > 0.8 && moving && !document.hidden) { G.ratio = Math.max(0.8, G.ratio * 0.85); slow = 0; resize(); }
}

function moveCamera(dt) {
  const p = G.pos, L = G.look, fly = G.car.spec.fly;
  if (G.mode === 'start' || G.mode === 'loading') {
    const a = clock * 0.025 + 2.4, narrow = camera.aspect < 1;
    const d = narrow ? 190 : 150, side = narrow ? 0 : 52;
    camera.position.set(-483 + Math.sin(a) * d, 52, -143 + Math.cos(a) * d);
    aim.set(-483 - Math.cos(a) * side, narrow ? 2 : 14, -143 + Math.sin(a) * side); camera.lookAt(aim); return;
  }
  if (G.mode === 'garage') {
    const a = p.yaw + Math.PI + 0.62 + Math.sin(clock * 0.3) * 0.25 + L.yaw, narrow = camera.aspect < 1, d = (fly ? 13 : 6.4) * (narrow ? 1.35 : 1);
    camera.position.set(p.x + Math.sin(a) * d, p.y + 1.7, p.z + Math.cos(a) * d);
    camera.lookAt(p.x, p.y + (narrow ? 0.1 : 0.35), p.z); L.t = 0; return;
  }
  if ((L.t += dt) > 2.5 && !L.held) { L.yaw *= Math.exp(-dt * 2.5); L.pitch *= Math.exp(-dt * 2.5); }
  const v = Math.abs(p.v);
  G.camYaw = G.camYaw === undefined ? p.yaw : G.camYaw + turn(G.camYaw, p.yaw - p.slip * 0.5) * (1 - Math.exp(-dt * (3.6 + Math.min(v, 30) * 0.06)));
  const ease = (key, to, rate) => { const o = G[key]; return G[key] = o === undefined || Math.abs(to - o) > 4 ? to : o + (to - o) * (1 - Math.exp(-dt * rate)); }; // height, squat and distance follow softly, the springs do not reach the camera
  const s = (G.shake = (G.shake || 0) * Math.exp(-dt * 7)) * (Math.sin(clock * 37) + Math.sin(clock * 23) * 0.6);
  if (G.cam === 1 && !fly) { // bonnet
    const a = p.yaw + L.yaw, c = G.car.spec.cabin || { top: 1.95, zf0: -0.98 }, y = p.y + c.top - 0.12, f = c.zf0 - 0.15;
    camera.position.set(p.x + Math.sin(p.yaw) * f, y + s * 0.3, p.z + Math.cos(p.yaw) * f);
    camera.lookAt(camera.position.x - Math.sin(a) * 20, y - 1.2 + p.pitch * 20 + L.pitch * 10, camera.position.z - Math.cos(a) * 20); return;
  }
  const high = G.cam === 2, d = high ? 24 : (fly ? 17 : G.type === 'van' ? 8.6 : 6.9) + v * 0.05, pull = fly ? 0 : ease('camPull', clamp(p.ax, -8, 8) * 0.09, 3), base = fly ? p.y : ease('camBase', p.y, 9), h = high ? 30 : (fly ? 5.5 : G.type === 'van' ? 3.6 : 2.75) + L.pitch * 6;
  const a = G.camYaw + L.yaw;
  eye.set(p.x + Math.sin(a) * (d + pull), base + Math.max(h, 0.6), p.z + Math.cos(a) * (d + pull));
  aim.set(p.x - Math.sin(a) * 4, base + (high ? 0 : 1.15), p.z - Math.cos(a) * 4);
  // Do not look from inside a house.
  if (!high) {
    const x = eye.x, y = eye.y, z = eye.z; let near = 1; while (near > 0.25 && city.collide(p.x + (x - p.x) * near, p.z + (z - p.z) * near, 0.5, y + (1 - near) * 1.5)) near -= 0.13;
    near = ease('camNear', near, near < (G.camNear ?? 1) ? 14 : 2); eye.set(p.x + (x - p.x) * near, y + (1 - near) * 1.5, p.z + (z - p.z) * near);
  }
  const wide = (camera.aspect < 1 ? 72 : 60) + (fly ? 0 : clamp(v - 8, 0, 45) * 0.36);
  if (Math.abs(camera.fov - wide) > 0.05) { camera.fov += (wide - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
  camera.position.copy(eye); camera.position.y += s; camera.lookAt(aim);
}

function hud() {
  const p = G.pos;
  const fly = G.car.spec.fly, angle = fly ? 0 : Math.round(Math.abs(p.slip) * 57.3), sliding = angle > 7 && Math.abs(p.v) > 4;
  $('#speed b').textContent = Math.round(Math.hypot(p.v, fly ? 0 : p.lat) * 3.6);
  $('#speed span').textContent = fly ? 'км/ч' : p.v < -0.3 ? 'км/ч, задняя' : `км/ч, ${p.gear + 1}-я`;
  $('#speed em').textContent = sliding ? `дрифт ${Math.min(angle, 90)}°` : '';
  $('#speed .rpm').style.strokeDasharray = `${fly ? 0 : clamp(p.rpm * 84, 0, 100)} 200`;
  const r = city.road(p.x, p.z, p.y > 7 ? 0 : p.y, 25), name = r && r.e.name >= 0 ? city.names[r.e.name] : null;
  if (name) G.street = name;
  if (G.shown !== G.street) { G.shown = G.street; $('#street b').textContent = G.street; }
  const side = p.z > 1890 && p.x > -900 ? 'Азия' : '';
  $('#street span').textContent = G.car.spec.fly && p.y > 1 ? `Высота ${Math.round(p.y)} м` : side;
  map.small($('#mini canvas'), p, G.route, G.target); showJob();
}
let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 2600); }

// ---------------------------------------------------------------- interface

function drawMap() { map.full($('#mapview'), G.pos, G.pick?.route || G.route, G.pick || G.target, [...(G.remote?.values() || [])]); }
function choose(x, z, name) {
  if (G.choosing) {
    const near = city.road(x, z, null, 80), street = near && near.e.name >= 0 ? city.names[near.e.name] : 'Точка на карте';
    G.pick = { x, z, name: name || street }; $$('#places button').forEach(b => b.classList.toggle('on', b.textContent === name));
    $('#go b').textContent = G.pick.name; $('#go span').textContent = name && near && near.e.name >= 0 && street.toLowerCase() !== name.toLowerCase() ? street : ''; $('#go').classList.add('show'); return;
  }
  const route = setRoute(x, z);
  G.pick = route ? { x, z, name, route } : null;
  $$('#places button').forEach(b => b.classList.toggle('on', b.textContent === name));
  $('#go').classList.toggle('show', !!route);
  if (!route) { toast('Туда нет проезда на машине'); return; }
  const near = city.road(x, z, null, 80);
  $('#go b').textContent = name || (near && near.e.name >= 0 ? city.names[near.e.name] : 'Точка на карте');
  $('#go span').textContent = `${km(route.length)}, примерно ${Math.max(1, Math.round(route.length / 10 / 60))} мин`;
  G.pick.name = $('#go b').textContent;
  $('#go .main').style.display = G.car.spec.fly ? 'none' : '';
}

const actions = {
  garage() { G.fromStart = G.mode === 'start' || G.fromStart && G.mode === 'settings'; $('#garage-go').textContent = G.fromStart ? 'Готово' : 'Поехать'; showCar(); sound.startAudio(); G.pos.v = 0; if (G.car.spec.fly) G.pos.y = Math.min(G.pos.y, 0); setMode('garage'); },
  quick() { G.fromStart = false; sound.startAudio(); setMode('drive'); hint(); },
  drive() {
    const t = $('#plate').value.toUpperCase().replace(/\s/g, '');
    if (!PLATE.test(t)) { $('#plate-note').textContent = 'Номер пишется так: О056РЕ56. Подходят буквы А, В, Е, К, М, Н, О, Р, С, Т, У, Х.'; return; }
    $('#plate-note').textContent = ''; G.plate = t; G.car.setPlate(t); store.set('plate', t); $('#plate').blur();
    if (G.fromStart) { setMode('start'); showStart(); return; }
    setMode('drive'); hint();
  },
  /** Where the car appears: a place from the list or a point on the map. */
  spawn() { G.pick = null; startPick(); map.cx = G.pos.x; map.cz = G.pos.z; map.k = 0.12; setMode('map'); drawMap(); },
  here() {
    const t = G.pick; if (!t) return;
    G.spawn = { x: t.x, z: t.z, name: t.name }; store.set('spawn', G.spawn); G.route = G.target = null; G.auto = false; document.body.classList.remove('auto');
    place(t.x, t.z); G.camYaw = undefined; G.pick = null; endPick(); sound.startAudio(); setMode('drive'); hint();
  },
  map() { G.pick = null; endPick(); $('#go').classList.remove('show'); $$('#places button').forEach(b => b.classList.remove('on')); map.cx = G.pos.x; map.cz = G.pos.z; map.k = 0.16; setMode('map'); drawMap(); },
  settings() { G.fromStart = G.mode === 'start'; document.body.dataset.from = G.fromStart ? 'start' : ''; setMode('settings'); showSettings(); },
  close() { const back = G.choosing || G.mode === 'settings' && G.fromStart; endPick(); setMode(back ? 'start' : 'drive'); },
  auto() { const t = G.pick; if (G.job) cancelJob(); setMode('drive'); if (goTo(t, true)) toast('Едем сами. Нажмите газ, чтобы взять руль'); },
  self() { const t = G.pick; if (G.job) cancelJob(); setMode('drive'); goTo(t, false); },
  taxi() { if (G.car.spec.fly) return toast('На вертолёте пассажиров не возим'); if (G.target && !G.job) cancelJob(); taxi(); },
  cancel: () => cancelJob(),
  camera() { G.cam = (G.cam + 1) % 3; if (G.cam === 1 && G.car.spec.fly) G.cam = 2; },
  rescue() { place(G.pos.x, G.pos.z); setMode('drive'); },
};
function startPick() { G.choosing = true; document.body.dataset.pick = 'spawn'; $('#map h2').textContent = 'Где появиться?'; $('#go').classList.remove('show'); $$('#places button').forEach(b => b.classList.toggle('on', b.textContent === G.spawn.name)); }
function endPick() { G.choosing = false; document.body.dataset.pick = ''; $('#map h2').textContent = 'Куда едем?'; }
function showStart() { $('#pick-car').textContent = VEHICLES[G.type].name; $('#pick-place').textContent = G.spawn.name; }
function showCar() { const f = figures(G.type); $('#car-name').textContent = VEHICLES[G.type].name; $('#car-spec').innerHTML = f && !VEHICLES[G.type].fly ? `<div><dt>${f.hp}</dt><dd>л. с.</dd></div><div><dt>${f.top}</dt><dd>км/ч</dd></div>` : ''; }
function hint() { $('#keys').style.opacity = 1; setTimeout(() => { $('#keys').style.opacity = 0; }, 12000); }
function showSettings() {
  const m = Math.floor(G.hour * 60); $('#hour').value = G.hour; $('#clock').textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  for (const [id, k, v] of [['weather', 'w', G.weather], ['season', 's', G.winter ? '1' : '0'], ['quality', 'q', String(G.quality)], ['sound', 'a', G.mute ? '0' : '1']]) $$(`#${id} button`).forEach(b => { const on = b.dataset[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}

function buildUi() {
  const pickOne = (box, list, make, chosen, set) => list.forEach(v => {
    const b = document.createElement('button'); b.setAttribute('role', 'radio'); make(b, v);
    const mark = () => [...box.children].forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); });
    b.onclick = () => { mark(); set(v); };
    box.append(b); if (v === chosen) mark();
  });
  pickOne($('#vehicles'), Object.keys(VEHICLES), (b, v) => { b.textContent = VEHICLES[v].name; }, G.type, v => { G.type = v; store.set('type', v); if (G.job && VEHICLES[v].fly) cancelJob(); if (VEHICLES[v].black) $('#colors').children[1].click(); setVehicle(); showCar(); });
  const names = ['Белый', 'Чёрный', 'Красный', 'Синий', 'Зелёный', 'Жёлтый'];
  pickOne($('#colors'), COLORS, (b, v) => { b.style.backgroundColor = v; b.setAttribute('aria-label', names[COLORS.indexOf(v)]); }, G.color, v => { G.color = v; store.set('color', v); G.car.setColor(v); });
  $('#plate').value = G.plate;
  $('#plate').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[ABEKMHOPCTYX]/g, c => 'АВЕКМНОРСТУХ'['ABEKMHOPCTYX'.indexOf(c)]); };
  $('#plate').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') actions.drive(); };
  for (const q of PLACES) { const b = document.createElement('button'); b.textContent = q.name; b.onclick = () => { choose(q.x, q.z, q.name); map.cx = (q.x + G.pos.x) / 2; map.cz = (q.z + G.pos.z) / 2; map.k = clamp(Math.min(innerWidth / (Math.abs(q.x - G.pos.x) + 300), innerHeight / (Math.abs(q.z - G.pos.z) + 300)) * 0.62, 0.04, 0.5); drawMap(); }; $('#places').append(b); }
  map.control($('#mapview'), drawMap, (x, z) => { choose(x, z); drawMap(); });

  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { actions[b.dataset.do](); if (!touch) b.blur(); } });
  $('#hour').oninput = e => { G.hour = +e.target.value % 24; refreshLook(); showSettings(); };
  $('#weather').onclick = e => { if (e.target.dataset.w) { G.weather = e.target.dataset.w; if (G.weather === 'snow') G.winter = true; if (G.weather === 'rain') G.winter = false; refreshLook(); showSettings(); } };
  $('#season').onclick = e => { if (e.target.dataset.s) { G.winter = e.target.dataset.s === '1'; if (G.winter && G.weather === 'rain' || !G.winter && G.weather === 'snow') G.weather = 'clear'; refreshLook(); showSettings(); } };
  $('#quality').onclick = e => { if (e.target.dataset.q) { G.quality = +e.target.dataset.q; store.set('quality', G.quality); applyQuality(); refreshLook(); showSettings(); } };
  $('#sound').onclick = e => { if (e.target.dataset.a) { G.mute = e.target.dataset.a === '0'; sound.setSound(!G.mute); showSettings(); } };

  const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', ShiftLeft: 'sink', KeyQ: 'rise', KeyE: 'sink', ShiftRight: 'drift', KeyX: 'drift' };
  addEventListener('keydown', e => {
    if (KEYS[e.code]) { if (G.mode === 'drive') { G.keys[KEYS[e.code]] = true; e.preventDefault(); } return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && ['map', 'settings'].includes(G.mode)) actions.close();
    else if (e.code === 'KeyM' && ['map', 'drive'].includes(G.mode)) G.mode === 'map' ? actions.close() : actions.map();
    else if (G.mode === 'drive') ({ KeyT: actions.taxi, KeyC: actions.camera, KeyH: sound.horn, KeyR: actions.rescue })[e.code]?.();
  });
  addEventListener('keyup', e => { if (KEYS[e.code]) G.keys[KEYS[e.code]] = false; });
  addEventListener('blur', () => { G.keys = {}; });
  document.addEventListener('visibilitychange', () => { G.keys = {}; });
  for (const b of $$('#pads button')) {
    const set = v => e => { e.preventDefault(); G.keys[b.dataset.key] = v; b.classList.toggle('held', v); if (v) try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } };
    b.addEventListener('pointerdown', set(true)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const view = $('#view'), L = G.look;
  let from = null;
  view.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; L.held = true; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => { if (!from) return; L.yaw -= (e.clientX - from[0]) * 0.006; L.pitch = clamp(L.pitch + (e.clientY - from[1]) * 0.004, -0.3, 1.6); L.t = 0; from = [e.clientX, e.clientY]; });
  for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, () => { from = null; L.held = false; });
}

boot().catch(e => {
  console.error(e);
  $('#stage').textContent = 'Город не загрузился. Проверьте интернет и обновите страницу.';
});
