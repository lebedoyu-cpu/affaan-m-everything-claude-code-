// Materials, sky, time of day and weather.
import * as THREE from 'three';

export const shared = { snow: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, time: { value: 0 }, sky: { value: new THREE.Color() } };

const SIZES = { brick: 1.4, plaster: 2, stone: 2, wood: 1.57, road: 4, slush: 2, snow: 2.6, paving: 1.8, pavers: 2 };
export const tex = {};
/** Photo textures, colour and relief, evened out so that they can be tinted. */
export async function loadTextures(onEach) {
  const loader = new THREE.TextureLoader();
  await Promise.all(Object.keys(SIZES).flatMap(k => ['', '_n'].map(async suffix => {
    const t = await loader.loadAsync(`./textures/${k}${suffix}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (!suffix) t.colorSpace = THREE.SRGBColorSpace;
    tex[k + suffix] = t; onEach();
  })));
  shared.snowMap = { value: tex.snow }; shared.snowNor = { value: tex.snow_n };
}

const NOISE = `
uniform sampler2D snowMap, snowNor;
uniform float snow, night, wet, time; uniform vec3 sky;
varying vec3 vW; varying float vUp;
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;

/** Photo ground seen from above; two turned layers hide the repetition. */
const GROUND = `
uniform sampler2D uMap, uNor; uniform float uSize;
vec2 turned(vec2 p){ return vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8) * .73 + .37; }
vec3 lay(sampler2D m, vec2 p, float k){ return mix(texture2D(m, p).rgb, texture2D(m, turned(p)).rgb, k); }`;

/** Adds world-space noise, snow cover and optional extra code to a Lambert or Standard material. */
function patch(mat, { snow = 1, rough = 0.12, scale = 0.6, body = '', glow = '', info = false, card = false, ground = null } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    if (ground) Object.assign(s.uniforms, { uMap: { value: tex[ground] }, uNor: { value: tex[ground + '_n'] }, uSize: { value: SIZES[ground] } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying float vUp;${info ? 'attribute vec4 info; varying vec4 vI; varying vec3 vNw;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vW = (modelMatrix * p).xyz; vUp = normalize(mat3(modelMatrix) * n).y; ${info ? 'vI = info; vNw = normalize(mat3(modelMatrix) * n);' : ''} }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE}${ground ? GROUND : ''}${info ? 'varying vec4 vI; varying vec3 vNw;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = vn(vW.xz * ${scale.toFixed(2)}) * .6 + vn(vW.xz * ${(scale * 0.13).toFixed(3)}) * .4;
        diffuseColor.rgb *= 1. + (nz - .5) * ${(rough * 2).toFixed(2)};
        vec3 glowing = vec3(0.);
        float cover = snow * ${snow.toFixed(2)} * smoothstep(.35, .7, vUp) * smoothstep(-.1, .55, nz + snow * .3);
        ${ground ? 'vec2 gp = vW.xz / uSize; float gk = smoothstep(.35, .65, vn(vW.xz * .11)); diffuseColor.rgb *= lay(uMap, gp, gk) * 1.95;' : ''}
        ${body}
        vec3 white = vec3(.8, .84, .9) * (.9 + nz * .16)${ground ? ' * mix(vec3(1.), lay(snowMap, vW.xz / 2.6, gk) * 1.95, .55)' : ''};
        diffuseColor.rgb = mix(diffuseColor.rgb, white, clamp(cover, 0., 1.));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowing;${glow}`);
    if (ground) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
        vec3 rel = lay(uNor, gp, gk) * 2. - 1., relS = lay(snowNor, vW.xz / 2.6, gk) * 2. - 1.;
        vec2 slope = mix(rel.xy * .9, relS.xy * 1.5 + (vec2(vn(vW.xz * .9 + 7.), vn(vW.xz * .9 - 3.)) - .5) * .3, clamp(cover, 0., 1.));
        if (vUp > .9) normal = normalize((viewMatrix * vec4(slope.x, 1., -slope.y, 0.)).xyz);`);
    if (card) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => [snow, rough, scale, body, glow, info, card, ground].join('|');
  return mat;
}

const WINDOWS = `
if (vI.z > -.5) {
  float seed = (floor(fract(vI.w) * 64.) + .5) / 64., top = floor(vI.w) / 10., style = floor(vI.z + .5);
  vec2 q = vec2(vI.x / 3., vI.y / 3.), c = floor(q), f = fract(q), w = fwidth(q) + .002;
  float far = clamp(max(w.x, w.y) * 1.6, 0., 1.);
  diffuseColor.rgb *= vI.y < .7 ? .62 : 1.;
  if (style > .5) {
    vec4 r = style < 1.5 ? vec4(.3, .7, .32, .74) : style < 2.5 ? vec4(.2, .8, .3, .8) : vec4(.1, .9, .24, .84);
    float room = h21(c + seed * 91.);
    float pale = mix(step(.55, h21(c * 2.3 + seed * 41.)), .5, far); // drawn curtains
    float inRow = step((c.y + 1.) * 3., top + .5);
    float pane = smoothstep(r.x - w.x, r.x + w.x, f.x) * smoothstep(r.y + w.x, r.y - w.x, f.x) * smoothstep(r.z - w.y, r.z + w.y, f.y) * smoothstep(r.w + w.y, r.w - w.y, f.y);
    pane = mix(pane, (r.y - r.x) * (r.w - r.z), far) * inRow;
    float frame = smoothstep(r.x - .05, r.x - .05 + w.x, f.x) * smoothstep(r.y + .05, r.y + .05 - w.x, f.x) * smoothstep(r.z - .05, r.z - .05 + w.y, f.y) * smoothstep(r.w + .05, r.w + .05 - w.y, f.y) * inRow * (1. - far);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86), frame * .75);
    float mull = (1. - smoothstep(.0, .03 + w.x, abs(f.x - .5))) * (1. - far);
    vec3 glass = mix(mix(vec3(.10, .14, .18), sky * .55, .25 + .35 * room), vec3(.5, .49, .46), pale * .75);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(glass, vec3(.8), mull * .8), pane);
    if (style > 1.5 && style < 2.5) {
      float seam = max(1. - smoothstep(0., .02 + w.x, min(f.x, 1. - f.x)), 1. - smoothstep(0., .02 + w.y, min(f.y, 1. - f.y)));
      diffuseColor.rgb *= 1. - .22 * seam * (1. - far);
      float loggia = step(h21(vec2(c.x, seed * 57.)), .3) * step(.5, c.y) * inRow;
      float slab = smoothstep(.42 + w.y, .42 - w.y, f.y) * smoothstep(.02, .02 + w.y, f.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.62, .66, .68), vec3(.7, .55, .42), step(.6, seed)), loggia * slab * .8);
      pane *= 1. - loggia * slab;
    }
    float lit = step(h21(c * 1.7 + seed * 13.), style > 2.5 ? .3 : .46);
    glowing += mix(vec3(1., .66, .3), vec3(.8, .88, 1.), step(.82, room)) * pane * lit * night * (.35 + .6 * room);
  }
}`;

/** Draws one branching tree: bare and frosted for winter, leafy for summer. */
function treeTexture(winter) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), tips = [];
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.lineCap = 'round';
  const grow = (x, y, a, len, w) => {
    const nx = x + Math.cos(a) * len, ny = y - Math.sin(a) * len;
    g.strokeStyle = winter && w < 5 ? (rnd() < 0.7 ? '#eef2f5' : '#a39b95') : winter ? '#7d6f63' : '#5e5043'; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + nx) / 2 + (rnd() - 0.5) * len * 0.2, (y + ny) / 2, nx, ny); g.stroke();
    if (w < 7) tips.push([nx, ny]);
    if (w < 1.7) return;
    const n = w > 9 ? 4 : 3;
    for (let i = 0; i < n; i++) grow(nx, ny, a + (i / (n - 1) - 0.5) * 1.35 + (rnd() - 0.5) * 0.4 + (Math.PI / 2 - a) * 0.12, len * (0.62 + rnd() * 0.2), w * 0.6);
  };
  grow(256, 511, Math.PI / 2, 150, 15);
  if (!winter) for (const [x, y] of tips) for (let i = 0; i < 5; i++) {
    const l = 24 + rnd() * 20 + (1 - y / 512) * 10;
    g.fillStyle = `hsl(${78 + rnd() * 24} ${32 + rnd() * 14}% ${l}%)`;
    g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 30, 5 + rnd() * 6, 3 + rnd() * 4, rnd() * 3, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function makeMaterials() {
  // Ground layers are coplanar: they are painted in renderOrder without touching depth.
  const flat = (color, opts) => patch(new THREE.MeshLambertMaterial({ color, depthWrite: false, depthTest: false }), opts);
  const solid = (color, opts, extra) => patch(new THREE.MeshLambertMaterial({ color, ...extra }), opts);
  const asphalt = `diffuseColor.rgb *= mix(1., .55, wet * (1. - snow));`;
  const slush = 'float fine = vn(vW.xz * 2.3) * .5 + vn(vW.xz * 7.) * .5; diffuseColor.rgb = mix(diffuseColor.rgb, lay(snowMap, vW.xz / 2.1, gk) * vec3(.95, .99, 1.06), snow * .6 * smoothstep(.34, .8, fine * .5 + nz * .5));';
  const river = `
    vec3 eye = normalize(cameraPosition - vW);
    float wave = vn(vW.xz * .35 + time * .25) * .5 + vn(vW.xz * 1.1 - time * .4) * .5;
    diffuseColor.rgb = mix(diffuseColor.rgb, sky * .9, clamp(pow(1. - max(eye.y, 0.), 3.) * .85 + (wave - .5) * .3, 0., 1.));`;
  return {
    ground: flat('#8f8a62', { ground: 'slush', rough: 0.3, scale: 0.12, body: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27,.33,.15), smoothstep(.4,.7,vn(vW.xz*.021)));' }),
    grass: flat('#61783b', { ground: 'slush', rough: 0.3, scale: 0.3 }),
    forest: flat('#4d5f33', { ground: 'slush', rough: 0.4, scale: 0.2 }),
    pitch: flat('#4f8a45', { rough: 0.12 }),
    sand: flat('#cdb98a', { ground: 'plaster', rough: 0.15 }),
    paving: flat('#a39a8c', { ground: 'paving', snow: 0.6, rough: 0.1 }),
    water: flat('#3d5a5c', { snow: 0.38, rough: 0.05, body: river }),
    walk: flat('#9d968a', { ground: 'paving', snow: 0.75 }),
    rail: flat('#6d655b', { snow: 0.6, rough: 0.3 }),
    side: flat('#98938a', { ground: 'paving', snow: 0.72, rough: 0.12 }),
    promenade: flat('#a5978a', { ground: 'pavers', snow: 0.55, rough: 0.1, body: asphalt }),
    road: flat('#58595c', { ground: 'road', snow: 0.16, rough: 0.08, scale: 0.5, body: asphalt + slush }),
    mark: flat('#dcdcd4', { snow: 0.3, rough: 0.3, scale: 2 }),
    deck: solid('#58595c', { ground: 'road', snow: 0.1, rough: 0.08, scale: 0.5, body: asphalt + slush }, { side: THREE.DoubleSide }),
    deckMark: solid('#dcdcd4', { snow: 0.3 }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    wall: solid('#a9a59c', { snow: 0, rough: 0.2 }, { side: THREE.DoubleSide }),
    building: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { info: true, rough: 0.05, ground: 'plaster', body: 'if (vI.z > -.5) diffuseColor.rgb *= texture2D(uMap, vI.xy / 2.).rgb / max(lay(uMap, gp, gk), vec3(.05));' + WINDOWS }),
    crown: patch(new THREE.MeshLambertMaterial({ alphaTest: 0.35, side: THREE.DoubleSide }), { snow: 0, rough: 0.35, scale: 0.08, card: true }),
    seasons: { summer: treeTexture(false), winter: treeTexture(true) },
    bank: solid('#cfd6de', { ground: 'snow', snow: 1, rough: 0.1, scale: 1.2 }),
    bark: solid('#5d5046', { snow: 0.9, rough: 0.3, scale: 3 }),
    furniture: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }), { snow: 0.95, rough: 0.05 }),
    pole: solid('#4c5257', { snow: 0 }),
    bulb: patch(new THREE.MeshLambertMaterial({ color: '#d8d8cf' }), { snow: 0, body: 'glowing = vec3(1.,.74,.42) * night * 2.;' }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    plain: patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { snow: 0.9, rough: 0.05 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9a637', metalness: 0.75, roughness: 0.28 }),
    people: patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { snow: 0, rough: 0 }),
  };
}

/** Sky dome. */
export function makeSky() {
  const u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, stars: { value: 0 }, cloud: { value: 0 }, time: shared.time };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, low, sun, glow; uniform float stars, cloud, time; varying vec3 d;
      float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float h2(vec2 p){ p = fract(p * vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v = normalize(d); float up = max(v.y, 0.), s = max(dot(v, sun), 0.);
        vec3 c = mix(low, top, pow(up, .55));
        c += glow * (pow(s, 8.) * .35 + pow(s, 900.) * 6. * (1. - cloud));
        if (v.y > .02) { vec2 q = v.xz / (v.y + .12) * 1.4 + time * .004;
          float m = n(q)*.5 + n(q*2.1)*.27 + n(q*4.3)*.15 + n(q*9.)*.08;
          c = mix(c, mix(low * 1.05, vec3(dot(low, vec3(.33))) * 1.25, .4) + glow * .08, smoothstep(.62 - cloud * .5, .95 - cloud * .4, m) * smoothstep(.02, .25, v.y) * .85);
        }
        c += stars * (1. - cloud) * step(.9985, h(floor(v * 190.))) * smoothstep(.05, .3, v.y);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -30;
  mesh.frustumCulled = false;
  return { mesh, u };
}

const C = c => new THREE.Color(c);
// Sun height → palette.
const KEYS = [
  { at: -0.3, top: C('#05070f'), low: C('#141a2b'), glow: C('#000000'), sun: C('#8fa6d8'), power: 0.35, sky: C('#4a5a80'), ground: C('#2a2a33'), amb: 1.5, night: 1 },
  { at: -0.06, top: C('#16254a'), low: C('#8a5f63'), glow: C('#b2542a'), sun: C('#ff9a62'), power: 0.25, sky: C('#5c6690'), ground: C('#322c30'), amb: 1.1, night: 0.9 },
  { at: 0.1, top: C('#3e6aa5'), low: C('#eab98c'), glow: C('#ff9a4a'), sun: C('#ffb673'), power: 2.2, sky: C('#9db0d0'), ground: C('#5c5048'), amb: 1.25, night: 0.25 },
  { at: 0.32, top: C('#3b78c2'), low: C('#c3d6e4'), glow: C('#ffe2b0'), sun: C('#ffeccd'), power: 3, sky: C('#bcd2ea'), ground: C('#7b7464'), amb: 1.35, night: 0 },
  { at: 1.1, top: C('#2f70c4'), low: C('#bfd8ea'), glow: C('#fff0d0'), sun: C('#fff5e2'), power: 3.3, sky: C('#c4dcf2'), ground: C('#857d6c'), amb: 1.4, night: 0 },
];
const GREY = C('#aab2ba'), tmp = C('#000');

/** Applies hour (0–24) and weather to the scene lights. */
export function applyTime({ hour, weather, sky, sun, hemi, scene, mats, range }) {
  const winter = shared.snow.value > 0.5, a = (hour - 6) / 12 * Math.PI, h = Math.sin(a) * (winter ? 0.55 : 0.9);
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].at < h) i++;
  const p = KEYS[i], q = KEYS[i + 1], t = Math.min(Math.max((h - p.at) / (q.at - p.at), 0), 1);
  const mix = k => tmp.copy(p[k]).lerp(q[k], t), num = k => p[k] + (q[k] - p[k]) * t;
  const cloud = { clear: 0.15, snow: 0.9, rain: 0.95, fog: 1 }[weather], night = num('night'), bright = 1 - night * 0.86;
  sky.u.top.value.copy(mix('top')); sky.u.low.value.copy(mix('low'));
  if (cloud > 0.5) {
    const g = GREY.clone().multiplyScalar(bright);
    sky.u.top.value.lerp(g, 0.8); sky.u.low.value.lerp(g, 0.65);
  }
  sky.u.glow.value.copy(mix('glow')).multiplyScalar(1 - cloud * 0.8);
  sky.u.stars.value = night; sky.u.cloud.value = cloud;
  const dir = new THREE.Vector3(-Math.cos(a) * -1, Math.max(h, -1), 0.55).normalize();
  sky.u.sun.value.copy(dir);
  if (h < 0) dir.set(-0.5, 0.75, 0.4).normalize(); // moonlight
  dir.y = Math.max(dir.y, 0.16);
  sun.userData.dir = dir.normalize();
  sun.color.copy(mix('sun')); sun.intensity = num('power') * (1 - cloud * 0.65);
  hemi.color.copy(mix('sky')); hemi.groundColor.copy(mix('ground')); hemi.intensity = num('amb') * (1 + cloud * 0.25);
  shared.night.value = Math.max(night, weather === 'fog' ? 0.25 : 0);
  shared.sky.value.copy(sky.u.low.value).lerp(sky.u.top.value, 0.3);
  scene.fog.color.copy(sky.u.low.value);
  scene.fog.near = weather === 'fog' ? 15 : weather === 'clear' ? range * 0.35 : range * 0.12;
  scene.fog.far = weather === 'fog' ? 260 : weather === 'clear' ? range : range * 0.8;
  mats.glow.color.setRGB(1, 0.68, 0.36).multiplyScalar(night * 0.5);
  mats.glow.visible = night > 0.05;
}

// ---------------------------------------------------------------- detailed facades

const rough = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(11);
/** Tiling drawings used for colour and relief; `m` is the size of the tile in metres. */
function drawn(kind) {
  const S = 512, c = document.createElement('canvas'), b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = S;
  const g = c.getContext('2d'), h = b.getContext('2d');
  const grain = (n, a, size) => { for (let i = 0; i < n; i++) { const v = rough() > 0.5 ? 255 : 0, x = rough() * S, y = rough() * S, s = size * (0.3 + rough()); g.fillStyle = `rgba(${v},${v},${v},${a * rough()})`; g.fillRect(x, y, s, s); h.fillStyle = `rgba(${v},${v},${v},${a * 2.5 * rough()})`; h.fillRect(x, y, s, s); } };
  const fill = (a, z) => { g.fillStyle = a; g.fillRect(0, 0, S, S); h.fillStyle = z; h.fillRect(0, 0, S, S); };
  let m = 2;
  if (kind === 'brick') {
    fill('#cfc8bd', '#555'); m = 1.04;
    const rows = 14, rh = S / rows, cols = 4, cw = S / cols;
    for (let r = 0; r < rows; r++) for (let k = -1; k < cols; k++) {
      const x = k * cw + (r % 2) * cw / 2, v = 205 + rough() * 50, d = rough() < 0.1 ? 0.78 : 1, t = [v * d, v * d * (0.94 + rough() * 0.06), v * d * (0.9 + rough() * 0.1)];
      for (const o of [0, S]) { g.fillStyle = `rgb(${t})`; g.fillRect(x + 3 + o, r * rh + 3, cw - 6, rh - 6); h.fillStyle = `rgb(${[0, 0, 0].map(() => 175 + 55 * (v - 205) / 50)})`; h.fillRect(x + 3 + o, r * rh + 3, cw - 6, rh - 6); }
    }
    grain(9000, 0.12, 4);
  } else if (kind === 'plaster') {
    fill('#f4f2ee', '#999'); m = 3; grain(26000, 0.07, 4);
    for (let i = 0; i < 26; i++) { const x = rough() * S, y = rough() * S, r = 30 + rough() * 90; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(90,80,70,${0.05 + rough() * 0.05})`); q.addColorStop(1, 'rgba(90,80,70,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); } }
  } else if (kind === 'metal') { // standing seams every 0.5 m
    fill('#f2f2f2', '#808080'); m = 2; grain(5000, 0.06, 7);
    for (let i = 0; i < 4; i++) { const x = i * S / 4 + 2; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 6, 0, 5, S); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, 0, 6, S); h.fillStyle = '#fff'; h.fillRect(x, 0, 7, S); }
  } else { // boards
    fill('#eee', '#aaa'); m = 1.5;
    for (let i = 0; i < 10; i++) { const y = i * S / 10, v = 205 + rough() * 45; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, S, S / 10); for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(40,25,10,${rough() * 0.14})`; g.fillRect(0, y + rough() * S / 10, S, 1 + rough() * 2); } g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y, S, 3); h.fillStyle = '#222'; h.fillRect(0, y, S, 5); }
  }
  const tex = (k, srgb) => { const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / m); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(c, true), bumpMap: tex(b, false) };
}

const ROOM = `
  vec3 N = normalize(vNw), T = normalize(cross(vec3(0.,1.,0.), N)), V = normalize(vW - cameraPosition);
  float hall = step(2.5, vI.w), shop = max(hall, step(.5, vI.w) * step(vI.w, 1.5)), seed = vI.z;
  vec3 size = mix(vec3(3.2, 2.7, 3.6), vec3(7., 3., 6.), shop), at = vec3((vI.x - .5) * mix(1.3, 2.4, shop) + size.x * (.3 + .4 * seed), vI.y * mix(1.9, 2.5, shop) + mix(.75, .1, shop), 0.);
  vec3 ray = vec3(dot(V, T), V.y, max(-dot(V, N), .02)), far = (step(0., ray) * size - at) / ray;
  float t = min(min(far.x, far.y), far.z); vec3 hit = at + ray * t;
  vec3 wallpaper = mix(mix(vec3(.55,.47,.36), vec3(.42,.5,.5), step(.5, fract(seed * 7.))), vec3(.72,.7,.64), shop);
  vec3 room = far.z <= t + 1e-4 ? wallpaper * (.8 + .3 * step(.5, fract(hit.x * .9 + seed * 3.)) * step(hit.y, 1.9)) : far.y <= t + 1e-4 ? (ray.y > 0. ? vec3(.8) : vec3(.3,.2,.13)) : wallpaper * .8;
  if (hall > .5) { // airy hall: counters, wooden slats, rows of lamps
    hit = at + ray * t * .985;
    room = mix(vec3(.82,.76,.66), vec3(.55,.37,.22), step(fract(hit.x * 1.4 + hit.z), .55) * step(1.2, hit.y)) * (far.y <= t + 1e-4 && ray.y < 0. ? .55 : 1.);
    if (hit.y < 1.1 && far.y > t) room = mix(vec3(.3,.24,.2), vec3(.75,.35,.2), step(.5, h21(floor(hit.xz * 1.3) + seed)) * .6);
    if (far.y <= t + 1e-4 && ray.y > 0.) room += 1.6 * step(length(fract(hit.xz * .8) - .5), .17);
  } else if (shop > .5 && fract(seed * 37.) > .45 && ray.y * (t - far.y) != 0. && hit.y < 2.1) { // shelves with goods
    vec2 g = vec2((hit.x + hit.z) * 4.5, hit.y * 2.6), id = floor(g) + floor(seed * 91.), q = fract(g); float n = h21(id), stand = step(q.y, .5 + .4 * n) * step(.08, q.x) * step(.06, q.y);
    room = mix(vec3(.34,.3,.25), mix(vec3(.75,.68,.55), .35 + .5 * vec3(h21(id + 3.), h21(id + 7.), h21(id + 11.)), .7), stand * step(.15, n)) * (.75 + .25 * q.y);
  }
  float deep = exp(-hit.z * .45), lit = step(fract(seed * 17.3), mix(.5, .9, shop));
  float edge = abs(vI.x - .5) * 2., open = .25 + .6 * fract(seed * 5.7), fold = .82 + .18 * sin(vI.x * 46. + seed * 9.);
  float cloth = (1. - shop) * step(fract(seed * 3.1), .72) * smoothstep(open - .04, open + .04, edge + .05 * sin(vI.y * 5.));
  float tulle = (1. - shop) * step(.35, fract(seed * 11.)) * .5;
  vec3 drape = mix(vec3(.75,.7,.62), mix(vec3(.5,.3,.22), vec3(.45,.5,.42), fract(seed * 23.)), step(.5, fract(seed * 13.))) * fold;
  vec3 day = mix(mix(room * deep * mix(.22, .5, hall), vec3(.5) * fold, tulle * .55), drape * .42, cloth);
  diffuseColor.rgb = day;
  vec3 lampc = mix(vec3(1.,.68,.36), vec3(.95,.92,.85), max(shop, step(.8, fract(seed * 29.))));
  glowing = lampc * (mix(mix(room, vec3(.8) * fold, tulle * .6), drape * .6, cloth)) * lit * max(night * mix(1.1, .6, hall), shop * .22 + hall * .2);`;

/** Board with shop words, two columns by sixteen rows. */
function signTexture(words) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const g = c.getContext('2d'), tone = [['#1f3b34', '#f2e6c8'], ['#5b1f22', '#f6ead0'], ['#f1ead9', '#33302c'], ['#22324a', '#f0f0ea'], ['#2c2926', '#e9c77c'], ['#e9e4d6', '#7a2a24']];
  words.forEach((w, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128, big = w === 'ЛЕНТА', [a, b] = big ? ['#1f4f9c', '#ffd21a'] : tone[i % tone.length];
    g.fillStyle = a; g.fillRect(x, y, 512, 128); g.strokeStyle = b; g.globalAlpha = big ? 0 : 0.5; g.lineWidth = 3; g.strokeRect(x + 9, y + 9, 494, 110); g.globalAlpha = 1;
    g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = big ? 104 : 66; do g.font = `600 ${s}px "Unbounded", sans-serif`; while (g.measureText(w).width > 450 && (s -= 3) > 20);
    g.fillText(w, x + 256, y + 67);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function facadeMaterials(words) {
  const photo = kind => { const at = t => { const c = t.clone(); c.repeat.setScalar(1 / SIZES[kind]); c.needsUpdate = true; return c; }; return { color: new THREE.Color().setScalar(1.95), map: at(tex[kind]), normalMap: at(tex[kind + '_n']) }; };
  const std = (kind, o, p) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...(tex[kind] ? photo(kind) : { ...drawn(kind), bumpScale: 1.5 }), ...o }), { snow: 0.95, rough: 0.06, scale: 0.35, ...p });
  // Dirt near the ground and under cornices.
  const grime = 'diffuseColor.rgb *= mix(.74, 1., smoothstep(0., 1.7, vW.y + nz * .8)); diffuseColor.rgb *= 1. - .1 * smoothstep(.55, .9, vn(vec2((vW.x + vW.z) * 1.6, vW.y * .12)));';
  const sign = signTexture(words);
  return {
    plaster: std('plaster', {}, { body: grime }), brick: std('brick', {}, { body: grime }), trim: std('plaster', { roughness: 0.8 }, { body: grime }), stone: std('stone', {}, { body: grime }),
    wood: std('plaster', { roughness: 0.6 }), boards: std('wood', { roughness: 0.8 }, { body: grime }), metal: std('metal', { roughness: 0.5, metalness: 0.35 }),
    glass: patch(new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.12 }), { snow: 0, rough: 0, info: true, body: ROOM }),
    curtain: patch(new THREE.MeshStandardMaterial({ roughness: 0.03, metalness: 0.7 }), { snow: 0, rough: 0, info: true, body: ROOM + '\n diffuseColor.rgb = day * .12 + vec3(.13,.16,.18) * (1. - night * .6); glowing *= mix(vec3(.16), vec3(1.25,.82,.6), night);' }),
    sign: patch(new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 }), { snow: 0, rough: 0, body: 'glowing = diffuseColor.rgb * night * .7;' }),
  };
}
