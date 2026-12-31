// Materials, sky, time of day and weather.
import * as THREE from 'three';

export const shared = { snow: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, time: { value: 0 }, sky: { value: new THREE.Color() } };

const NOISE = `
uniform float snow, night, wet, time; uniform vec3 sky;
varying vec3 vW; varying float vUp;
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;

/** Adds world-space noise, snow cover and optional extra code to a Lambert or Standard material. */
function patch(mat, { snow = 1, rough = 0.12, scale = 0.6, body = '', glow = '', info = false, card = false } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying float vUp;${info ? 'attribute vec4 info; varying vec4 vI;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vW = (modelMatrix * p).xyz; vUp = normalize(mat3(modelMatrix) * n).y; ${info ? 'vI = info;' : ''} }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE}${info ? 'varying vec4 vI;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = vn(vW.xz * ${scale.toFixed(2)}) * .6 + vn(vW.xz * ${(scale * 0.13).toFixed(3)}) * .4;
        diffuseColor.rgb *= 1. + (nz - .5) * ${(rough * 2).toFixed(2)};
        vec3 glowing = vec3(0.);
        ${body}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .89, .94) * (.94 + nz * .1), snow * ${snow.toFixed(2)} * smoothstep(.35, .7, vUp) * smoothstep(-.1, .55, nz + snow * .3));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowing;${glow}`);
    if (card) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => [snow, rough, scale, body, glow, info, card].join('|');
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
    float inRow = step((c.y + 1.) * 3., top + .5);
    float pane = smoothstep(r.x - w.x, r.x + w.x, f.x) * smoothstep(r.y + w.x, r.y - w.x, f.x) * smoothstep(r.z - w.y, r.z + w.y, f.y) * smoothstep(r.w + w.y, r.w - w.y, f.y);
    pane = mix(pane, (r.y - r.x) * (r.w - r.z), far) * inRow;
    float frame = smoothstep(r.x - .05, r.x - .05 + w.x, f.x) * smoothstep(r.y + .05, r.y + .05 - w.x, f.x) * smoothstep(r.z - .05, r.z - .05 + w.y, f.y) * smoothstep(r.w + .05, r.w + .05 - w.y, f.y) * inRow * (1. - far);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86), frame * .75);
    float mull = (1. - smoothstep(.0, .03 + w.x, abs(f.x - .5))) * (1. - far);
    vec3 glass = mix(vec3(.10, .14, .18), sky * .55, .25 + .35 * room);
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
  const slush = 'float fine = vn(vW.xz * 2.3) * .5 + vn(vW.xz * 7.) * .5; diffuseColor.rgb *= .92 + fine * .16; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6,.62,.66), snow * .3 * smoothstep(.3, .95, fine * .6 + nz * .4));';
  const river = `
    vec3 eye = normalize(cameraPosition - vW);
    float wave = vn(vW.xz * .35 + time * .25) * .5 + vn(vW.xz * 1.1 - time * .4) * .5;
    diffuseColor.rgb = mix(diffuseColor.rgb, sky * .9, clamp(pow(1. - max(eye.y, 0.), 3.) * .85 + (wave - .5) * .3, 0., 1.));`;
  return {
    ground: flat('#8f8a62', { rough: 0.3, scale: 0.12, body: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27,.33,.15), smoothstep(.4,.7,vn(vW.xz*.021)));' }),
    grass: flat('#61783b', { rough: 0.3, scale: 0.3 }),
    forest: flat('#4d5f33', { rough: 0.4, scale: 0.2 }),
    pitch: flat('#4f8a45', { rough: 0.12 }),
    sand: flat('#cdb98a', { rough: 0.15 }),
    paving: flat('#a39a8c', { snow: 0.7, rough: 0.1 }),
    water: flat('#3d5a5c', { snow: 0.38, rough: 0.05, body: river }),
    walk: flat('#9d968a', { snow: 0.75 }),
    rail: flat('#6d655b', { snow: 0.6, rough: 0.3 }),
    side: flat('#98938a', { snow: 0.8, rough: 0.12 }),
    road: flat('#4b4c4e', { snow: 0.1, rough: 0.08, scale: 0.5, body: asphalt + slush }),
    mark: flat('#dcdcd4', { snow: 0.3, rough: 0.3, scale: 2 }),
    deck: solid('#4b4c4e', { snow: 0.1, rough: 0.08, scale: 0.5, body: asphalt + slush }, { side: THREE.DoubleSide }),
    deckMark: solid('#dcdcd4', { snow: 0.3 }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    wall: solid('#a9a59c', { snow: 0, rough: 0.2 }, { side: THREE.DoubleSide }),
    building: patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { info: true, rough: 0.05, body: WINDOWS }),
    crown: patch(new THREE.MeshLambertMaterial({ alphaTest: 0.35, side: THREE.DoubleSide }), { snow: 0, rough: 0.35, scale: 0.08, card: true }),
    seasons: { summer: treeTexture(false), winter: treeTexture(true) },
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
