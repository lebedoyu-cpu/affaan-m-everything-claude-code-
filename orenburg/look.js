// Materials, sky, time of day and weather.
import * as THREE from 'three';

export const shared = { snow: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, time: { value: 0 }, sky: { value: new THREE.Color() } };

const SIZES = { brick: 1.4, plaster: 2, stone: 2, wood: 1.57 };
// Photographed ground, packed by tools/textures.py: colour with a mean of one half, and slope x, slope y, height. 2048 px for road, snow and grass.
Object.assign(SIZES, { road: 4, snow: 2.6, grass: 2, slush: 2, cracks: 3, trod: 2.4, earth: 3, bark: 1.1, panel: 2.4, paving: 1.8, pavers: 1.92 });
const PACKED = ['road', 'snow', 'grass', 'slush', 'cracks', 'trod', 'earth', 'bark', 'panel', 'paving', 'pavers'];
export const tex = {};
/** Photographs of real skies and where the sun stands in them, as a share of the full circle. */
const SKIES = ['day', 'low', 'dusk', 'over'], SUN_AT = [0.595, 0.546, 0.632, 0.473];
/** Phones get pictures of half the size. */
const simple = () => { try { const q = localStorage.getItem('orb.quality'); return q === '0' || q === null && matchMedia('(pointer: coarse)').matches; } catch { return false; } };
function halved(image) { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(image, 0, 0, 1024, 1024); return c; }
/** Photo textures, colour and relief, evened out so that they can be tinted. */
export async function loadTextures(onEach) {
  const loader = new THREE.TextureLoader(), small = simple(); let loaded = 0, told = 0; const total = Object.keys(SIZES).length * 2 + 5, tell = onEach;
  onEach = () => { for (loaded++; told < Math.floor(loaded / total * 18); told++) tell(); }; // the start screen counts to 18
  await Promise.all(Object.keys(SIZES).flatMap(k => ['', '_n'].map(async suffix => {
    const packed = PACKED.includes(k), t = await loader.loadAsync(`./textures/${k}${suffix}.${packed ? 'webp' : 'jpg'}`);
    if (packed && small && t.image.width > 1024) t.image = halved(t.image);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (!suffix) t.colorSpace = THREE.SRGBColorSpace;
    tex[k + suffix] = t; onEach();
  })));
  await Promise.all(SKIES.map(async k => { const t = await loader.loadAsync(`./textures/sky_${k}.jpg`); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; tex['sky_' + k] = t; onEach(); }));
  tex.twigs = await loader.loadAsync('./textures/twigs.webp'); tex.twigs.colorSpace = THREE.SRGBColorSpace; tex.twigs.anisotropy = 4; onEach();
  shared.snowMap = { value: tex.snow }; shared.snowNor = { value: tex.snow_n };
}

const NOISE = `
uniform sampler2D snowMap, snowNor;
uniform float snow, night, wet, time; uniform vec3 sky;
varying vec3 vW; varying float vUp;
float h20(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float h21(vec2 p){ return h20(fract(p / 1024.) * 1024.); } // stays exact far from the centre
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float v0(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h20(i), h20(i+vec2(1,0)), f.x), mix(h20(i+vec2(0,1)), h20(i+vec2(1,1)), f.x), f.y); }
float pools(vec2 p){ return smoothstep(.42, .62, v0(p * .35) * .65 + v0(p * 1.3) * .35); } // the same puddles as in the mirror pass of post.js
float line(float d, float half_, float w){ return 1. - smoothstep(half_, half_ + w, abs(d)); }
float rect(vec2 p, vec4 r, vec2 w){ vec2 a = smoothstep(r.xz - w * .5, r.xz + w * .5, p) * smoothstep(r.yw + w * .5, r.yw - w * .5, p); return a.x * a.y; }`;

/** Photo ground seen from above; two turned layers hide the repetition. */
const GROUND = `
uniform sampler2D uMap, uNor; uniform float uSize;
vec2 turned(vec2 p){ return vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8) * .73 + .37; }
vec3 lay(sampler2D m, vec2 p, float k){ return mix(texture2D(m, p).rgb, texture2D(m, turned(p)).rgb, k); }
float dune(vec2 p){ p = vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6); return vn(p * vec2(.22, .7) + vn(p * .31) * 1.6) * .7 + vn(p * vec2(.9, 2.4)) * .2; }
float dark_(vec3 c){ return dot(c, vec3(.3, .55, .15)); }
float over(float a, float b, float k){ return smoothstep(.5 - .14, .5 + .14, k + (b - a) * .32); }`; // layer b settles in the hollows of a

/** What is left to do once the light is known: blue shade and glitter of snow, shine of wet ground and ice. */
const FINISH = `
  { vec3 eyeRay = normalize(cameraPosition - vW); float seen = length(cameraPosition - vW);
    float snowy = clamp(cover, 0., 1.) * step(.3, vUp);
    if (snowy > .05) {
      outgoingLight += reflectedLight.indirectDiffuse * snowy * vec3(-.1, -.015, .1) * (1. - night * 1.8);
      float size = exp2(ceil(log2(max(fwidth(vW.x) + fwidth(vW.z), .006) * .7))); vec2 id = floor(vW.xz / size); float h = h21(id);
      float spark = step(.993, fract(h * 97. + dot(eyeRay, vec3(3.1, 2.3, 4.7)) * 1.5)) * smoothstep(90., 20., seen);
      outgoingLight += reflectedLight.directDiffuse * snowy * spark * (1. + 5. * h);
      #if NUM_DIR_LIGHTS > 0
        outgoingLight += reflectedLight.directDiffuse * snowy * .35 * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 5.);
      #endif
    }
    outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.25, .55, .2)) * vec3(.96, .98, 1.08), night * .55 * snowy);
    if (lake > 0.) { // open water mirrors the sky at low angles
      vec3 up = normalize(vec3(ripple.x * .5, 1., ripple.y * .5)); float face = pow(1. - clamp(dot(eyeRay, up), 0., 1.), 4.); vec3 r = reflect(-eyeRay, up);
      outgoingLight = mix(outgoingLight, sky * mix(vec3(1.), vec3(.6, .74, .95), clamp(r.y * 1.6, 0., 1.)), lake * (.08 + .8 * face));
    }
    #ifndef USE_ENVMAP
    if (shine > .01) {
      float face = pow(1. - max(eyeRay.y, 0.), 4.); vec3 up = mix(normalize(vec3(ripple.x, 1., ripple.y)), vec3(0., 1., 0.), .4), r = reflect(-eyeRay, up);
      outgoingLight = mix(outgoingLight, sky * (1. - .35 * clamp(r.y * 2., 0., 1.)), shine * (.04 + .8 * face));
    }
    #endif
  }`;

/** Adds world-space noise, snow cover and optional extra code to a Lambert or Standard material. */
function patch(mat, { snow = 1, rough = 0.12, scale = 0.6, body = '', glow = '', info = false, card = false, ground = null, more = [], pattern = false, dull = 0.9, relief = '', wall = false, twigs = false, soft = 0, finish = false } = {}) {
  finish ||= !!ground;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    if (ground) Object.assign(s.uniforms, { uMap: { value: tex[ground] }, uNor: { value: tex[ground + '_n'] }, uSize: { value: SIZES[ground] } });
    for (const k of more) Object.assign(s.uniforms, { [k + 'Map']: { value: tex[k] }, [k + 'Nor']: { value: tex[k + '_n'] } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying float vUp;${info ? 'attribute vec4 info; varying vec4 vI; varying vec3 vNw;' : ''}${card ? 'varying float vKind; varying vec3 vNw;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
        ${card ? 'vKind = 0.;' : ''}
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n; ${card ? 'vKind = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 437.585);' : ''}
        #endif
        ${card ? 'vNw = mat3(modelMatrix) * n;' : ''}
        vW = (modelMatrix * p).xyz; vUp = normalize(mat3(modelMatrix) * n).y; ${info ? 'vI = info; vNw = normalize(mat3(modelMatrix) * n);' : ''} }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE}${ground ? GROUND : ''}${more.map(k => `uniform sampler2D ${k}Map, ${k}Nor;`).join('')}${info ? 'varying vec4 vI; varying vec3 vNw;' : ''}${card ? 'varying float vKind; varying vec3 vNw;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = vn(vW.xz * ${scale.toFixed(2)}) * .6 + vn(vW.xz * ${(scale * 0.13).toFixed(3)}) * .4, gloss = 0., shine = 0., lake = 0.; vec2 ripple = vec2(0.);
        diffuseColor.rgb *= 1. + (nz - .5) * ${(rough * 2).toFixed(2)};
        vec3 glowing = vec3(0.);
        float cover = snow * ${snow.toFixed(2)} * smoothstep(.35, .7, vUp) * smoothstep(-.1, .55, nz + snow * .3);
        float pixel = fwidth(vW.x) + fwidth(vW.z), close = 1. - smoothstep(.03, .14, pixel);
        ${ground ? `vec2 gp = vW.xz / uSize; float gk = ${pattern ? '0.' : 'smoothstep(.35, .65, vn(vW.xz * .11))'}; vec3 photo = lay(uMap, gp, gk) * 1.95, packed_ = lay(uNor, gp, gk), snowN = lay(snowNor, vW.xz / 2.6, gk); vec2 bumps = packed_.xy * 2. - 1.; float dull = ${dull.toFixed(2)} - .12 * packed_.z, tread = 0.; photo *= mix(1., .62 + .76 * texture2D(uMap, gp * .137).g, .8); diffuseColor.rgb *= photo;` : ''}
        vec3 dirt = vec3(1.);
        ${body}
        ${ground ? 'float hill = dune(vW.xz); vec3 flakes = lay(snowMap, vW.xz / 2.6, gk) * 1.95; vec2 bumpsS = snowN.xy * 2. - 1.;' : ''}
        ${more.includes('trod') ? 'if (snow > .5) { vec2 tp = vW.xz / 2.4; vec3 tn = texture2D(trodNor, tp).xyz; float k = over(.5, 1. - tn.z, tread); flakes = mix(flakes, texture2D(trodMap, tp).rgb * 1.95, k) * mix(1., .55 + .6 * tn.z, k); bumpsS = mix(bumpsS, (tn.xy * 2. - 1.) * 1.3, k); hill = mix(hill, .55, k); }' : ''}
        vec3 white = vec3(.8, .84, .9) * (.9 + nz * .16)${ground ? ' * flakes * (.86 + .26 * hill)' : ''} * dirt;
        diffuseColor.rgb = mix(diffuseColor.rgb, white, clamp(cover, 0., 1.));
        ${soft ? `if (vI.y > 0.) { float rag = vn(vW.xz * 1.3) * .5 + vn(vW.xz * 4.7) * .35 + vn(vW.xz * 15.) * .15, reach = mix(${(soft * 0.18).toFixed(3)}, ${soft.toFixed(2)}, snow);
          diffuseColor.a *= smoothstep(0., reach * .3 + pixel + .02, vI.y - abs(vI.x) - rag * reach); }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowing;${glow}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .08, gloss);${ground ? ' if (vUp > .9) roughnessFactor = clamp(mix(mix(dull, .78, clamp(cover, 0., 1.)), .07, shine), .05, 1.);' : ''}`);
    if (ground) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
        if (vUp > .9) {
          float far2 = smoothstep(.02, .6, pixel);
          vec2 wave = vec2(dune(vW.xz + vec2(.35, 0.)) - hill, dune(vW.xz + vec2(0., .35)) - hill) * -2.6 * (1. - tread);
          vec2 slope = mix(bumps, bumpsS * .9 + wave * (1. - far2 * .6), clamp(cover, 0., 1.)) * (1. - .85 * shine);
          ${relief}
          normal = normalize((viewMatrix * vec4(slope.x, 1., -slope.y, 0.)).xyz);
        }${wall ? ' else if (vI.z > -.5) { vec3 N0 = normalize(vNw); normal = normalize((viewMatrix * vec4(N0 + (vec3(N0.z, 0., -N0.x) * wallN.x + vec3(0., 1., 0.) * wallN.y) * solid_, 0.)).xyz); }' : ''}`);
    else if (relief) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', relief);
    if (finish) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', FINISH + '\n#include <opaque_fragment>');
    if (twigs) { s.uniforms.twigMap = { value: tex.twigs }; s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
        { vec2 near_ = vec2((clamp(vMapUv.x - 2., .004, .996) + snow) * .5, vMapUv.y); vec4 a = texture2D(map, vMapUv), b = texture2D(twigMap, near_); float blurred = log2(max(length(fwidth(vMapUv)) * 800., 1.));
          if (snow < .5) { b.rgb *= 1.45; a.rgb *= vec3(.72, .78, .62); } diffuseColor *= vMapUv.x > 1.5 ? b : a; diffuseColor.a *= 1. + .13 * blurred; }`).replace('#include <common>', 'uniform sampler2D twigMap;\n#include <common>'); }
    if (twigs) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * (.05 + .07 * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.)); // sun shining through leaves and rime
        #endif
        #include <opaque_fragment>`);
    if (card) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a * 1.15 - .33) / max(fwidth(diffuseColor.a), .05) + .5, 0., 1.); if (diffuseColor.a < .06) discard;');
  };
  mat.customProgramCacheKey = () => [snow, rough, scale, body, glow, info, card, ground, more, pattern, dull, wall, relief, soft, finish].join('|');
  return mat;
}

/**
 * Asphalt. `info`: metres from the axis, half width, metres along, lanes + 0.9 × distance from junctions (0…1).
 * Without `info` (yards, squares) the road is plain.
 */
const ASPHALT = `
  float half_ = floor(vI.y * 50. + .5) / 50., edge = half_ > 0. ? half_ - abs(vI.x) : 3., lanes = floor(vI.w), open_ = half_ > 0. ? clamp(fract(vI.w) / .9, 0., 1.) : 0.;
  float wide = half_ > 0. ? 2. * half_ / max(lanes, 1.) : 4., lp = vI.x / wide + lanes * .5, mid = (fract(lp) - .5) * wide + (vn(vec2(vI.z * .035, floor(lp) * 9. + half_)) - .5) * .8 + (vn(vec2(vI.z * .21, floor(lp) * 5.)) - .5) * .22;
  float worn = (1. - smoothstep(.1, .5 + .25 * vn(vec2(vI.z * .11, lp * 3.)), abs(abs(mid) - .8))) * open_ * (.62 + .38 * smoothstep(.3, .6, vn(vW.xz * .09 + 70.))), busy = half_ > 0. ? smoothstep(2., 6.5, half_) : .2;
  float fine = vn(vW.xz * 2.3) * .5 + vn(vW.xz * 7.) * .5;
  float block = vn(vW.xz * .045 + 9.); diffuseColor.rgb *= .84 + .34 * block; // stretches of different age
  { vec2 cp = half_ > 0. ? vec2(vI.x + half_ * .6, vI.z) / 3. : vW.xz / 3.; vec3 cn = texture2D(cracksNor, cp).xyz; float k = smoothstep(.42, .58, vn(vW.xz * .06 + 50.) + (fine - .5) * .25) * (half_ > 0. ? 1. : .5); // old cracked stretches
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * (.86 + .2 * block) * texture2D(cracksMap, cp).rgb * 1.95, k); bumps = mix(bumps, cn.xy * 2. - 1., k); packed_.z = mix(packed_.z, cn.z, k); dull -= .08 * k; }
  diffuseColor.rgb *= 1. - worn * .2 - open_ * .12 * exp(-mid * mid * 5.) * (.5 + .5 * fine);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.27, 1.14), smoothstep(.9, 0., edge) * .7 * (.4 + fine)); // dust by the kerb
  if (close > 0. && half_ > 0.) {
    vec2 at = vec2(vI.x, vI.z), cell = floor(at / vec2(2.9, 9.)), q = fract(at / vec2(2.9, 9.)) * vec2(2.9, 9.); float h = h21(cell + half_ * 7.);
    if (h < .17) { vec4 r = vec4(.15 + h * 2., 1.7 + h * 5., .6, 2. + h * 38.); float inside_ = rect(q, r, vec2(.05)), rim = rect(q, r + vec4(-.05, .05, -.05, .05), vec2(.04)) - rect(q, r + vec4(.05, -.05, .05, -.05), vec2(.04));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045), vec3(.12), step(.09, h)) * photo.g, inside_ * .6 * close); diffuseColor.rgb *= 1. - .6 * clamp(rim, 0., 1.) * close; }
    float seam = line(fract(lp + .5) - .5 + (vn(vec2(vI.z * .4, half_)) - .5) * .03, .006, (pixel + .012) / wide) * step(1.5, lanes) * step(.35, vn(vec2(vI.z * .05, 3.)));
    float cross_ = line(fract(vI.z / 31. + half_) * 31. - 4. - (vn(vec2(vI.x * 1.2, vI.z)) - .5) * .4, .025, pixel + .02);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018), max(seam, cross_) * .75 * close); dull -= .35 * max(seam, cross_) * close;
    vec2 lid = vec2(mid - .1, fract(vI.z / 47. + half_ * .37) * 47. - 20.); float rd = length(lid);
    if (rd < .42 && h21(vec2(floor(vI.z / 47. + half_ * .37), floor(lp))) < .5) diffuseColor.rgb = mix(vec3(.07, .065, .06), vec3(.02), max(line(rd - .33, .015, pixel + .01), .7 * step(.5, fract(lid.x * 9.)) * step(.5, fract(lid.y * 9.)) * step(rd, .3)));
  }
  float pool = wet > 0. ? pools(vW.xz) : 0.;
  diffuseColor.rgb *= mix(1., mix(.5, .34, pool), wet * (1. - snow));
  shine = wet * (1. - snow) * mix(.4, 1., pool);
  ripple = (vec2(vn(vW.xz * 9. + time * 2.), vn(vW.xz * 9. + 40. - time * 2.)) - .5) * mix(.16, .05, pool);
  if (snow > .5) { // packed snow between the ruts and by the kerb, brown slush in them
    float heap_ = smoothstep(1.7, .1, edge) * step(.001, half_), rest = half_ > 0. ? mix(.34, 1. - worn, open_) : .55;
    float want = (nz * .35 + fine * .65) * .5 + (vn(vW.xz * .12 + 33.) - .5) * .16 + rest * mix(.44, .3, busy) + heap_ * .34 - (half_ > 0. ? .1 * busy : .06);
    vec3 sn = lay(slushNor, vW.xz / 2., gk), ice_ = lay(slushMap, vW.xz / 2., gk) * 1.95; float grit = over(packed_.z, sn.z, want + .2); // first grey slush between the stones, then packed snow
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(.85, .6, worn), vec3(.33, .335, .35) * ice_, grit); bumps = mix(bumps, sn.xy * 2. - 1., grit);
    float pack = over(mix(packed_.z, sn.z, grit), snowN.z, want); cover = clamp(pack * mix(.95, .85, busy), 0., .97);
    dirt = mix(mix(vec3(.72, .73, .75), vec3(.55, .535, .52), busy * (1. - heap_ * .6)), vec3(1.), smoothstep(.55, .95, want) * .5); tread = .45 * (1. - heap_); dull = mix(dull, .62, grit);
    shine = (1. - cover) * worn * .35 * (1. - packed_.z * .5);
  }`;

const PAVED = `
  if (wet > 0. && snow < .5) { float pool = pools(vW.xz) * smoothstep(.9, .4, packed_.z); diffuseColor.rgb *= mix(.66, .45, pool * .7); shine = wet * mix(.3, .9, pool); ripple = (vec2(vn(vW.xz * 9. + time * 2.), vn(vW.xz * 9. + 40.)) - .5) * .09; }
  if (snow > .5) { diffuseColor.rgb *= vec3(.6, .62, .66); dull -= .25; } // damp under the snow
  diffuseColor.rgb *= .82 + .3 * vn(vW.xz * .23 + 3.) - .22 * smoothstep(.62, .8, vn(vW.xz * .9)) * vn(vW.xz * 3.);
  if (snow > .5) { float tread_ = vn(vW.xz * .5) * .6 + vn(vW.xz * 3.1) * .4, middle = vI.y > 0. ? smoothstep(0., 1.4, vI.y - abs(vI.x)) : .6; float trodden = smoothstep(.3, .6, tread_) * middle; cover = mix(1., over(packed_.z, snowN.z, .5 - .25 * smoothstep(.5, .75, tread_)), trodden); dirt = mix(vec3(1.), vec3(.82, .81, .8), trodden); tread = .2 + .75 * trodden; }`;

/** Lane paint, rubbed off by wheels and half hidden by snow; lanes = 9 draws a crossing. */
const PAINT = `
  float age = vn(vW.xz * 1.7) * .4 + vn(vW.xz * 6.) * .35 + vn(vW.xz * 21.) * .25;
  if (vI.w > 8.5) diffuseColor.a *= line(fract(vI.x) - .5, .22, pixel * .7 + .01);
  diffuseColor.a *= mix(.92, .25, smoothstep(.5, .72, age)) * mix(1., .2 + .5 * smoothstep(.62, .4, vn(vW.xz * .7 + 4.)), snow);
  diffuseColor.rgb *= mix(1., .7, wet); cover = 0.;`;

const WINDOWS = `
vec2 wallN = vec2(0.); float solid_ = 1.;
if (vI.z > -.5) {
  float seed = (floor(fract(vI.w) * 64.) + .5) / 64., top = floor(vI.w) / 10., style = floor(vI.z + .5);
  vec2 m = vI.xy, q = m / 3., c = floor(q), f = fract(q), w = fwidth(q) + .002;
  float far = clamp(max(w.x, w.y) * 1.6, 0., 1.), near = 1. - far;
  vec3 N = normalize(vNw), T = vec3(N.z, 0., -N.x), V = normalize(vW - cameraPosition), R = reflect(V, N), paint = diffuseColor.rgb, mirror;
  float facing = max(-dot(V, N), .1); vec2 tilt = vec2(dot(V, T), V.y) / facing / 3.; // shift in cells per metre of depth
  float skyline = .06 + .3 * vn(vec2(atan(R.x, R.z) * 5., seed * 40.)), fres = .1 + .7 * pow(1. - facing, 4.);
  mirror = mix(mix(sky * .3, mix(sky * .55, vec3(.55) * (1. - night * .93), snow * .5), smoothstep(-.02, -.2, R.y)), sky * mix(vec3(1.05), vec3(.55, .72, 1.), clamp(R.y * 1.4, 0., 1.)), smoothstep(skyline - .02, skyline + .02, R.y));
  // Wall: bricks, boards or panels, damp foot, streaks.
  float kind = fract(seed * 7.3);
  if (style > .5 && style < 3.5) {
    float bricks = style < 2.5 ? step(.5, kind) : step(.75, kind), fine = clamp(1.3 - fwidth(m.y) * 20., 0., 1.) * clamp(1.3 - fwidth(m.x) * 9., 0., 1.);
    vec2 gx = dFdx(m), gy = dFdy(m); vec3 rel;
    if (bricks > .5) { vec2 b = m / 1.4; paint *= textureGrad(brickMap, b, gx / 1.4, gy / 1.4).rgb * 1.95; rel = textureGrad(brickNor, b, gx / 1.4, gy / 1.4).xyz; }
    else if (style > 1.5 && style < 2.5) { vec2 b = m / 2.4; paint *= textureGrad(panelMap, b, gx / 2.4, gy / 2.4).rgb * 1.95; rel = textureGrad(panelNor, b, gx / 2.4, gy / 2.4).xyz; }
    else { vec2 b = m / 2.; paint *= textureGrad(uMap, b, gx / 2., gy / 2.).rgb * 1.95; rel = textureGrad(uNor, b, gx / 2., gy / 2.).xyz; }
    wallN = (rel.xy * 2. - 1.) * (1. - far);
    if (bricks < .5 && style < 1.5) { float b = fract(m.y / .16); paint *= mix(1., (.9 + .2 * h21(vec2(floor(m.y / .16), seed * 9.))) * mix(.6, 1., smoothstep(0., .18, b)), clamp(1.3 - fwidth(m.y) * 9., 0., 1.)); }
    else if (bricks < .5 && style < 2.5) { float seam = max(line(min(f.x, 1. - f.x), .004, w.x * .7 + .004), line(min(f.y, 1. - f.y), .004, w.y * .7 + .004)); paint *= 1. - .35 * seam * near; paint *= .93 + .14 * h21(c + seed * 31.); }
  }
  paint *= 1. - .22 * smoothstep(.5, .85, vn(vec2(m.x * 1.1 + seed * 90., m.y * .11))) - .25 * exp(-m.y * .9) * nz * 2. * step(style, 3.5);
  if (style < 3.5) { paint *= m.y < .7 ? .62 : 1.; paint *= 1. - .5 * line(m.y - .68, .015, .03) * near; paint *= mix(.72, 1., smoothstep(0., .35, top - m.y)); }
  if (style > .5 && style < 3.5) {
    float id = h21(c + seed * 91.), id2 = h21(c * 2.3 + seed * 41.), column = h21(vec2(c.x, seed * 77.)), shop = step(2.5, style) * step(c.y, .5) * step(.3, kind);
    vec4 r = style < 1.5 ? vec4(.3, .7, .32, .74) : style < 2.5 ? (column < .24 ? vec4(.34, .66, .3, .78) : vec4(.2, .8, .3, .78)) : shop > .5 ? vec4(.07, .93, .1, .9) : vec4(.14, .86, .26, .84);
    float inRow = step((c.y + 1.) * 3., top + .5), hole = rect(f, r, w) * inRow;
    vec2 g = f + tilt * .2 * near; // the glass stands 20 cm inside the wall
    float pane = rect(g, r, w) * hole, edgeW = shop > .5 ? .012 : .028;
    float sash = pane * (1. - rect(g, r + vec4(edgeW, -edgeW, edgeW, -edgeW), w));
    float split = style > 2.5 ? .5 : id2 < .5 ? .5 : .36, bar = line((g.x - r.x) / (r.y - r.x) - split, .02, w.x * 1.6); if (shop > .5) bar = line(fract(g.x * 2. + .5) - .5, .015, w.x * 2.);
    if (style < 1.5 || column < .24) bar = max(bar, line((g.y - r.z) / (r.w - r.z) - .68, .02, w.y * 2.)); 
    sash = max(sash, bar * pane);
    // Surround, sill, shadow under it.
    float trim = rect(f, r + vec4(-.06, .06, -.05, .08), w) * inRow * (1. - hole);
    if (style < 1.5) paint = mix(paint, mix(vec3(.82), kind < .4 ? vec3(.2, .36, .5) : vec3(.24, .4, .3), step(.55, fract(seed * 3.7))), trim * mix(1., .5, far)); else if (style > 2.5) paint = mix(paint, paint * 1.25, trim);
    float ledge = rect(f, vec4(r.x - .025, r.y + .025, r.z - .03, r.z), w) * inRow, under = rect(f, vec4(r.x - .01, r.y + .01, r.z - .16, r.z - .03), w + .03) * inRow;
    paint *= 1. - .3 * under * smoothstep(r.z - .16, r.z - .03, f.y); paint = mix(paint, vec3(.5, .52, .54), ledge * near); cover = max(cover, ledge * snow * .9 * near);
    // Sides of the opening.
    vec3 jamb = paint * (g.y > r.w ? .38 : g.y < r.z ? .95 : .66); if (g.y < r.z) cover = max(cover, (hole - pane) * snow * .8);
    // Room behind the glass: curtains close to it, a back wall further away.
    vec2 cloth = (g + tilt * .12 * near - r.xz) / (r.yw - r.xz), deep = (g + tilt * 1.6 * near - r.xz) / (r.yw - r.xz);
    float drawn = step(.62, id2), gap = .2 + .5 * fract(id * 7.), fold = .84 + .16 * sin(cloth.x * 44. + id * 9.) * near, drape = max(drawn, smoothstep(gap - .03, gap + .03, abs(cloth.x - .5) * 2.)) * (1. - shop), net = step(.4, fract(id * 13.)) * .45 * (1. - shop);
    vec3 cloth_ = mix(vec3(.62, .58, .52), mix(vec3(.5, .34, .26), vec3(.38, .45, .4), fract(id * 5.)), step(.6, fract(id * 23.))) * fold;
    vec3 back = mix(mix(vec3(.5, .42, .32), vec3(.38, .44, .44), step(.5, fract(id * 17.))), vec3(.52, .52, .5), shop) * (.65 + .5 * smoothstep(-.3, 1.3, deep.y));
    if (shop > .5) back = mix(back, mix(vec3(.46, .36, .3), vec3(.34, .4, .44), h21(floor(deep * vec2(14., 7.)) + seed * 7.)) * (.6 + .8 * h21(floor(deep * vec2(41., 7.)))), step(deep.y, .6) * .4 * near);
    float shade = mix(1., .55 + .45 * smoothstep(1., .72, (g.y - r.z) / (r.w - r.z)), near);
    vec3 day = mix(mix(back * .13, vec3(.34) * fold, net), cloth_ * .5, drape) * shade;
    vec3 glass = mix(day, mirror, clamp(fres + .2, 0., 1.)), frameC = mix(vec3(.84), vec3(.42, .27, .17), step(.78, fract(id * 31.)) * (1. - shop)) * mix(.75, 1., shade); if (shop > .5) frameC = vec3(.1);
    float lit = max(step(h21(c * 1.7 + seed * 13.), style > 2.5 ? .26 : .46), shop * .9);
    vec3 lampc = mix(vec3(1., .62, .27), vec3(1., .86, .66), step(.6, id)) * mix(1., .9, shop); if (id > .93) lampc = vec3(.5, .62, 1.);
    float bulb_ = exp(-dot(deep - vec2(.5, .95), deep - vec2(.5, .95)) * 14.) * 1.3 * near;
    vec3 lamp_ = lampc * mix(mix(back * (1.1 + bulb_), vec3(.75) * fold, net * .8), cloth_ * (.75 + .3 * smoothstep(0., 1., cloth.y)), drape) * (.55 + .9 * fract(id * 3.3));
    float clear_ = pane * (1. - sash * .97);
    diffuseColor.rgb = mix(mix(paint, jamb, hole * (1. - pane)), mix(glass, frameC, sash), pane);
    glowing += lamp_ * lit * clear_ * (night * 1.25 + shop * .12); gloss = clear_ * near; solid_ = 1. - pane;
    glowing += jamb * lampc * hole * (1. - pane) * lit * night * .35;
  } else if (style > 3.5 && style < 4.5) { // balconies one above another
    float col = floor(m.x / 10.), id = h21(vec2(col * 3.7 + seed * 61., c.y)), id2 = h21(vec2(col, seed * 23.)); float x = m.x - col * 10.;
    float glazed = step(.38, id), slab = 1. - smoothstep(.055, .055 + w.y, f.y), panel = (1. - smoothstep(.4, .4 + w.y, f.y)) * (1. - slab), rail = line(f.y - .41, .014, w.y);
    vec3 sheet = mix(mix(vec3(.66, .68, .68), vec3(.36, .47, .56), step(.45, id2)), mix(vec3(.55, .33, .24), vec3(.62, .58, .42), fract(id * 9.)), step(.72, fract(id2 * 5. + id * .6)));
    sheet *= (.86 + .2 * step(.5, fract(x * 4.)) * near) * (.9 + .15 * vn(vec2(x * 3., m.y)));
    vec2 in_ = vec2(x, f.y) + tilt * vec2(3., 1.) * .85 * near; float sash = max(line(fract(x / .675 + .02) - .5, .035, w.x * 5.), line(f.y - .95, .03, w.y)); sash = max(sash, line(f.y - .78, .008, w.y) * .8);
    vec3 dim = mix(paint * .34, vec3(.06), rect(vec2(fract(in_.x / 2.7), in_.y), vec4(.3, .62, .1, .8), w)) ;
    float lit = step(h21(vec2(col * 1.9, c.y * 3.1) + seed * 17.), .36);
    vec3 up_ = mix(dim, mix(mix(dim * .8, vec3(.4, .38, .34) * (.85 + .15 * sin(x * 30.)), step(.6, fract(id * 11.)) * step(in_.y, .86)), mirror, fres + .2), glazed); up_ = mix(up_, vec3(.84), sash * glazed * mix(1., .4, far));
    diffuseColor.rgb = mix(mix(mix(up_, sheet, panel), vec3(.5), rail * .8), vec3(.56, .55, .52) * mix(.55, 1., smoothstep(0., .05, f.y)), slab);
    float clear_ = (1. - panel) * (1. - slab) * (1. - sash * glazed); gloss = clear_ * glazed * near * .9;
    glowing += vec3(1., .66, .32) * lit * clear_ * night * mix(.12 + .7 * rect(vec2(fract(in_.x / 2.7), in_.y), vec4(.3, .62, .1, .8), w), .5, glazed * .7);
  } else if (style > 4.5 && style < 5.5) { // front door
    float x = m.x, leaf = rect(vec2(x, m.y), vec4(.12, 1.72, .05, 2.2), fwidth(m) + .01);
    vec3 steel = mix(vec3(.2, .15, .12), mix(vec3(.16, .22, .2), vec3(.25, .26, .28), step(.6, fract(seed * 11.))), step(.35, fract(seed * 17.)));
    diffuseColor.rgb = mix(paint * .7, steel * (.9 + .2 * nz), leaf); diffuseColor.rgb *= 1. - .6 * leaf * line(x - 1.18, .012, fwidth(x));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6), line(x - 1.05, .02, .01) * line(m.y - 1.1, .12, .02)); float eye = rect(m, vec4(.45, .8, 1.35, 1.95), fwidth(m) + .01); diffuseColor.rgb = mix(diffuseColor.rgb, mirror * .5, eye);
    glowing += vec3(1., .7, .38) * night * (eye * .8 + .3 * exp(-length(vec2(x - .92, m.y - 2.5)) * 1.4) * diffuseColor.rgb * 6.);
  } else if (style > 5.5) { // garage gates
    float id = h21(c + seed * 91.), gate = rect(f, vec4(.07, .93, 0., .78), w); vec3 iron_ = mix(mix(vec3(.3, .36, .33), vec3(.36, .2, .15), step(.4, id)), vec3(.34, .38, .44), step(.72, id));
    iron_ *= .8 + .3 * vn(vec2(m.x * 2., m.y * .6)); iron_ = mix(iron_, vec3(.28, .13, .07), smoothstep(.5, .95, vn(m * vec2(5., 1.3)) * .6 + vn(m * 11.) * .25 + .35 * (1. - f.y)) * .75); iron_ *= 1. - .6 * line(f.x - .5, .006, w.x) * near; iron_ *= 1. - .25 * step(.5, fract(m.x * 3.)) * near;
    diffuseColor.rgb = mix(paint, iron_, gate); cover = 0.;
  } else diffuseColor.rgb = paint;
} else if (vUp > .3 && vUp < .985) { // sheets of iron on a sloping roof
  vec3 n1 = normalize(vNw); float across = abs(n1.x) > abs(n1.z) ? vW.z : vW.x, w1 = fwidth(across) + .003, s1 = abs(fract(across / .55) - .5) * .55, fade1 = clamp(1.4 - w1 * 7., 0., 1.);
  diffuseColor.rgb *= mix(1., (1. - .45 * line(s1 - .035, .01, w1)) * (1. + .35 * line(s1, .012, w1)), fade1) * (.8 + .4 * vn(vec2(across * 1.9, vW.y * .8))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .11, .07), .55 * smoothstep(.62, .85, vn(vW.xz * 1.7) * .6 + vn(vW.xz * .4) * .4)); gloss = .35 * (1. - snow);
} else if (vUp > .985 && snow < .5) diffuseColor.rgb *= .55 + .5 * vn(vW.xz * .3) + .2 * vn(vW.xz * 3.);`;

/** Draws one branching tree: bare and frosted for winter, leafy for summer. */
function treeTexture(winter) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), tips = [], twigs = [];
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.lineCap = 'round';
  const stroke = (x, y, mx, my, nx, ny, colour, w) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, nx, ny); g.stroke(); };
  const grow = (x, y, a, len, w) => {
    const nx = x + Math.cos(a) * len, ny = y - Math.sin(a) * len, mx = (x + nx) / 2 + (rnd() - 0.5) * len * 0.2, my = (y + ny) / 2;
    stroke(x, y, mx, my, nx, ny, winter ? '#6f635a' : '#5e5043', w);
    if (winter) twigs.push([x, y, mx, my, nx, ny, w]);
    if (w < 7) tips.push([nx, ny]);
    if (w < 1.4) return;
    const n = w > 9 ? 4 : 3;
    for (let i = 0; i < n; i++) grow(nx, ny, a + (i / (n - 1) - 0.5) * 1.35 + (rnd() - 0.5) * 0.4 + (Math.PI / 2 - a) * 0.12, len * (0.62 + rnd() * 0.2), w * 0.6);
  };
  grow(256, 511, Math.PI / 2, 150, 15);
  if (winter) for (const [x, y, mx, my, nx, ny, w] of twigs) { // hoarfrost lies on the upper side and grows needles on thin twigs
    const up = Math.min(w * 0.3, 2.4), v = 214 + rnd() * 41;
    stroke(x, y - up, mx, my - up, nx, ny - up, `rgba(${v - 8 | 0},${v - 2 | 0},${v + 2 | 0},${w > 6 ? 0.55 : 0.95})`, Math.max(w * 0.5, 1.3));
    if (w < 5) for (let i = 0, k = 2 + Math.hypot(nx - x, ny - y) * 0.16; i < k; i++) { const t = rnd(), px = x + (nx - x) * t, py = y + (ny - y) * t, a = rnd() * 6.28, l = 1.5 + rnd() * 3.5; stroke(px, py, px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, `rgba(238,243,248,${0.5 + rnd() * 0.5})`, 0.9); }
  } else for (const [x, y] of tips) for (let i = 0; i < 4; i++) {
    const l = 20 + rnd() * 22 + (1 - y / 512) * 10;
    g.fillStyle = `hsl(${74 + rnd() * 26} ${28 + rnd() * 14}% ${l}%)`;
    g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 36, y + (rnd() - 0.5) * 32, 3.5 + rnd() * 5, 2 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; // near twigs use u = 2…3
  return t;
}

export function makeMaterials() {
  // Ground layers are coplanar: they are painted in renderOrder over each other, always passing the depth test but leaving their depth for the picture stage.
  const flat = (color, opts) => patch(new THREE.MeshStandardMaterial({ color, depthFunc: THREE.AlwaysDepth, ...(opts.soft || opts.paint ? { blending: THREE.CustomBlending } : {}) }), { info: true, ...opts });
  const solid = (color, opts, extra) => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra }), opts);
  const walked = 'tread = smoothstep(.56, .74, vn(vW.xz * .13 + 20.)) * .9;';
  const lawn = `float dry = smoothstep(.42, .72, vn(vW.xz * .09 + 4.) * .7 + vn(vW.xz * .7) * .3); diffuseColor.rgb *= mix(vec3(1.), vec3(1.5, 1.15, .8), dry * .55); diffuseColor.rgb *= .5 + .6 * packed_.z; diffuseColor.rgb = mix(vec3(dark_(diffuseColor.rgb)), diffuseColor.rgb, .82);
    { vec3 en = texture2D(earthNor, vW.xz / 3.).xyz; float bare = over(packed_.z, en.z, smoothstep(.66, .82, vn(vW.xz * .17 + 60.) * .75 + vn(vW.xz * 1.4) * .25)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .15, .1) * texture2D(earthMap, vW.xz / 3.).rgb * 1.95, bare); bumps = mix(bumps, en.xy * 2. - 1., bare); }
    diffuseColor.rgb *= 1. - .3 * wet; dull -= .25 * wet;` + walked;
  const river = `
    float wave = vn(vW.xz * .35 + time * .25) * .5 + vn(vW.xz * 1.1 - time * .4) * .5, ice = snow;
    ripple = (vec2(vn(vW.xz * .8 + time * .5) + vn(vW.xz * 2.7 - time * .9) * .5, vn(vW.xz * .8 + 50. - time * .4) + vn(vW.xz * 2.7 + 20. + time * .8) * .5) - .75) * .34 * (1. - ice * .93) * mix(1., .25, smoothstep(.1, 1.5, pixel));
    diffuseColor.rgb *= .8 + .4 * wave; shine = mix(1., .55, ice); lake = 1. - ice;
    if (ice > .5) { // wind-swept ice: bare dark windows, cracks, long drifts
      vec2 p = vec2(vW.x * .8 + vW.z * .6, vW.z * .8 - vW.x * .6); float drift = vn(p * vec2(.02, .07)) * .5 + vn(p * vec2(.09, .33) + 7.) * .32 + vn(p * vec2(.4, 1.4)) * .18;
      vec2 warp = vW.xz + vec2(vn(vW.xz * 1.1), vn(vW.xz * 1.1 + 17.)) * 1.5 + vec2(vn(vW.xz * 4.3), vn(vW.xz * 4.3 + 9.)) * .5; float crack = max(line(abs(vn(warp * .16) - .5) / .16, .012, pixel + .03), .6 * line(abs(vn(warp * .55 + 9.) - .5) / .55, .01, pixel + .03));
      diffuseColor.rgb = mix(vec3(.16, .27, .31), vec3(.34, .45, .49), vn(vW.xz * .2)) + crack * .22; cover = smoothstep(.43, .6, drift); shine *= 1. - cover;
    }`;
  const bark = `vec2 barkN;
    vec3 n0 = normalize(vNw); float front = smoothstep(.3, .7, n0.z * n0.z / max(n0.x * n0.x + n0.z * n0.z, .01)), birch = step(.72, vKind);
    vec2 pa = vec2(vW.z, vW.y) / 1.1, pb = vec2(vW.x, vW.y) / 1.1; vec3 rind = mix(texture2D(barkMap, pa).rgb, texture2D(barkMap, pb).rgb, front) * 1.95, rindN = mix(texture2D(barkNor, pa).xyz, texture2D(barkNor, pb).xyz, front);
    diffuseColor.rgb *= rind * (.55 + .75 * rindN.z) * (1. + .25 * (vKind - .4)); barkN = rindN.xy * 2. - 1.;
    if (birch > .5) { float mark_ = vn(vec2((vW.x + vW.z) * 4., vW.y * 11.)) * .6 + rindN.z * .4; diffuseColor.rgb = mix(vec3(.66, .64, .6) * (.75 + .3 * rind.g), vec3(.06), clamp(smoothstep(.56, .68, mark_) + .8 * exp(-max(vW.y, 0.) * 2.), 0., .92)); }
    float rime = snow * (.16 + .5 * smoothstep(.45, .75, vn(vW.xz * 5. + vW.y * 3.)) * (.35 + .65 * smoothstep(1.5, 5., vW.y))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .82, .87), rime);
    diffuseColor.rgb += .03 * night;`;
  return {
    ground: flat('#6c6c48', { ground: 'grass', more: ['earth', 'trod'], rough: 0.3, scale: 0.12, body: lawn }),
    grass: flat('#5a6638', { ground: 'grass', more: ['earth', 'trod'], rough: 0.3, scale: 0.3, body: lawn }),
    forest: flat('#5a5a3c', { ground: 'earth', more: ['trod'], rough: 0.4, scale: 0.2, body: walked }),
    pitch: flat('#4f8a45', { ground: 'grass', rough: 0.12 }),
    sand: flat('#cdb98a', { ground: 'plaster', rough: 0.15 }),
    paving: flat('#918c85', { ground: 'paving', pattern: true, more: ['trod'], snow: 0.6, rough: 0.1, body: PAVED }),
    water: flat('#2f4c50', { ground: 'snow', snow: 0.38, rough: 0.05, body: 'diffuseColor.rgb = diffuse;' + river, relief: 'slope = mix(ripple * 1.4, slope, clamp(cover, 0., 1.));' }),
    walk: flat('#8f8c86', { ground: 'paving', pattern: true, more: ['trod'], snow: 0.75, soft: 0.5, body: PAVED }),
    rail: flat('#6d655b', { ground: 'slush', snow: 0.6, rough: 0.3 }),
    side: flat('#8d8b87', { ground: 'paving', pattern: true, more: ['trod'], snow: 0.72, rough: 0.12, soft: 0.7, body: PAVED }),
    promenade: flat('#948d86', { ground: 'pavers', pattern: true, more: ['trod'], snow: 0.55, rough: 0.1, soft: 0.6, body: PAVED }),
    road: flat('#58595c', { ground: 'road', more: ['cracks', 'slush', 'trod'], snow: 0.16, rough: 0.08, scale: 0.5, soft: 1, body: ASPHALT }),
    mark: flat('#dcdcd4', { snow: 0.3, rough: 0.1, scale: 2, paint: true, body: PAINT }),
    deck: solid('#58595c', { info: true, ground: 'road', more: ['cracks', 'slush', 'trod'], snow: 0.1, rough: 0.08, scale: 0.5, body: ASPHALT }, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
    deckMark: solid('#dcdcd4', { info: true, snow: 0.3, body: PAINT }, { blending: THREE.CustomBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    kerb: solid('#b3afa6', { info: true, ground: 'panel', snow: 0.55, rough: 0.1, body: `
      float joint = line(fract(vI.z) - .5, .008, pixel + .006), stone_ = step(vI.x, .2); diffuseColor.rgb = diffuse * texture2D(uMap, vec2(vI.z, vI.x + vW.y) / 1.3).rgb * 1.95; diffuseColor.rgb *= mix(1., .5, joint * close * stone_) * (.72 + .5 * vn(vec2(vI.z * 1.1, vI.x * 9.))); diffuseColor.rgb *= mix(.68, 1., smoothstep(0., .1, vW.y));
      if (stone_ < .5) diffuseColor.rgb = vec3(.34, .31, .27) * texture2D(uMap, gp).rgb * 1.6; diffuseColor.rgb *= mix(1., .6, wet); cover = max(cover, snow * smoothstep(.5, .9, vUp) * .85);` }, { side: THREE.DoubleSide }),
    wall: solid('#a9a59c', { snow: 0, rough: 0.2 }, { side: THREE.DoubleSide }),
    building: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { info: true, rough: 0.05, ground: 'plaster', more: ['brick', 'panel'], pattern: true, body: 'if (vI.z > -.5) diffuseColor.rgb /= max(photo, vec3(.05));' + WINDOWS, wall: true }),
    crown: patch(new THREE.MeshStandardMaterial({ roughness: 1, alphaTest: 0.3, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, alphaToCoverage: true }), { snow: 0, rough: 0.35, scale: 0.08, card: true, twigs: true,
      body: 'diffuseColor.rgb *= mix(mix(vec3(.84, 1., .84), vec3(1.06, 1., .8), vKind), mix(vec3(.86, .87, .9), vec3(1.02), vKind), snow) * (.8 + .4 * vn(vW.xz * 1.3 + vW.y)); diffuseColor.rgb *= mix(1., smoothstep(1., 7., vW.y) * .35 + .72, 1. - snow);' }),
    seasons: { summer: treeTexture(false), winter: treeTexture(true) },
    bank: solid('#cfd6de', { ground: 'snow', snow: 1, rough: 0.1, scale: 1.2, body: 'cover = 1.; dirt = mix(vec3(.66, .64, .62), vec3(1.), smoothstep(.0, .3, vW.y + (vn(vW.xz * 2.7) - .5) * .25)) * (.8 + .3 * vn(vW.xz * 4.1));', relief: 'slope += bumpsS * .5;' }),
    bark: solid('#77695d', { snow: 0.9, rough: 0.3, scale: 3, card: true, more: ['bark'], body: bark, relief: 'normal = normalize(normal + (viewMatrix * vec4(vec3(n0.z, 0., -n0.x) * barkN.x + vec3(0., barkN.y, 0.), 0.)).xyz * 1.1);' }),
    furniture: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }), { snow: 0.95, rough: 0.05 }),
    pole: solid('#4c5257', { snow: 0 }),
    bulb: patch(new THREE.MeshLambertMaterial({ color: '#d8d8cf' }), { snow: 0, body: 'glowing = vec3(1.,.72,.38) * night * 7.;' }),
    glow: lampPool(),
    plain: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { snow: 0.9, rough: 0.05 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9a637', metalness: 0.75, roughness: 0.28 }),
    people: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { snow: 0, rough: 0 }),
  };
}

/** Light of a lantern on the ground: brightens what is already painted there, so that snow and asphalt keep their grain. */
function lampPool() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= 2.4 * vColor.r * (.35 + .65 * vColor.r);'); };
  m.customProgramCacheKey = () => 'pool';
  return m;
}

/** Sky dome. */
export function makeSky() {
  const u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, stars: { value: 0 }, cloud: { value: 0 }, time: shared.time, pics: { value: SKIES.map(k => tex['sky_' + k]) }, share: { value: new THREE.Vector4() }, sunAt: { value: SUN_AT }, ground: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, low, sun, glow, ground; uniform float stars, cloud, time; uniform sampler2D pics[4]; uniform vec4 share; uniform float sunAt[4]; varying vec3 d;
      vec3 photo(sampler2D m, float at, float turn, float y){ vec3 c = texture2D(m, vec2(turn + at, y)).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); return c * (.92 + 1.5 * l * l * l); }
      float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float h2(vec2 p){ p = fract(p * vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      const mat2 R = mat2(.8, .6, -.6, .8);
      float puff(vec2 q){ q += n(q * .7 + 3.) * .9; float m = n(q) * .5; q = R * q * 2.03; m += n(q) * .26; q = R * q * 2.1; m += n(q) * .14; q = R * q * 2.2; m += n(q) * .07; return m + n(R * q * 2.3) * .03; }
      void main(){ vec3 v = normalize(d); float up = max(v.y, 0.), s = max(dot(v, sun), 0.), day = 1. - stars;
        vec3 c = mix(low, top, pow(up, .5)); c = mix(c, top * .82, smoothstep(.45, 1., up) * .6);
        c += glow * (pow(s, 5.) * .22 + pow(s, 40.) * .3 + pow(s, 400.) * .9) * (1. - cloud * .7);
        c += glow * smoothstep(.99982, .99993, s) * 26. * (1. - smoothstep(.6, .95, cloud)) * step(-.02, sun.y);
        c += stars * vec3(.075, .047, .03) * exp(-max(v.y, 0.) * 7.); // lights of the city in the haze
        float cover = 0.;
        if (v.y > .012) { vec2 q = v.xz / (v.y + .14) * 1.15 + time * vec2(.004, .0025), to = sun.xz / max(length(sun.xz), .1) * .16;
          float m = puff(q), m2 = puff(q + to), from = .56 - cloud * .42, k = smoothstep(from, from + .24, m); cover = k * smoothstep(.012, .2, v.y);
          float light = clamp(.55 + (m - m2) * 3.2, 0., 1.), thick = smoothstep(from + .05, from + .5, m);
          vec3 base = mix(low * vec3(.62, .66, .74), low * vec3(.9, .93, .97), .5), lit = low * 1.08 + glow * (.34 + .5 * pow(s, 6.)) * day;
          if (cloud > .5) { base = low * .8; lit = low * 1.12; }
          c = mix(c, mix(base, lit, light * (1. - thick * .45)) + glow * pow(s, 24.) * (1. - thick) * .6, cover * mix(.88, .95, cloud));
        }
        float clear_ = stars * (1. - cover) * (1. - smoothstep(.5, .9, cloud));
        vec3 cell = floor(v * 430.); float star = h(cell); c += clear_ * step(.9991, star) * smoothstep(.06, .35, v.y) * (.25 + 1.3 * fract(star * 7919.)) * mix(vec3(1., .85, .7), vec3(.75, .87, 1.), fract(star * 313.));
        vec3 moon = normalize(vec3(-.5, .75, .4)); float mo = dot(v, moon); c += clear_ * (smoothstep(.99988, .99992, mo) * vec3(1.7, 1.75, 1.9) * (.7 + .3 * n(v.xz * 160.)) + vec3(.1, .13, .2) * pow(max(mo, 0.), 200.));
        if (stars < .99) { float turn = (atan(v.z, v.x) - atan(sun.z, sun.x)) / 6.283185, y = asin(up) / 1.570796; vec3 q = vec3(0.);
          if (share.x > 0.) q += photo(pics[0], sunAt[0], turn, y) * share.x; if (share.y > 0.) q += photo(pics[1], sunAt[1], turn, y) * share.y;
          if (share.z > 0.) { vec3 e = photo(pics[2], sunAt[2], turn, y); q += mix(vec3(dot(e, vec3(.3, .6, .1))) * vec3(.9, .96, 1.12), e, .62) * share.z; } if (share.w > 0.) q += photo(pics[3], sunAt[3], turn, y) * share.w;
          q += glow * (smoothstep(.99982, .99993, s) * 26. + pow(s, 300.) * .8) * (1. - smoothstep(.3, .9, cloud)) * step(-.02, sun.y);
          c = mix(c, mix(low, q, smoothstep(-.005, .11, v.y)), (1. - stars) * (1. - .8 * smoothstep(.97, 1., cloud))); }
        c = mix(c, ground, smoothstep(-.01, -.2, v.y));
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
// Sun height → palette. At night the ground light is warm: snow throws the light of lanterns back on walls and trees.
const KEYS = [
  { at: -0.3, top: C('#070b18'), low: C('#1b2136'), glow: C('#000000'), sun: C('#93a9dc'), power: 0.42, sky: C('#4c5c86'), ground: C('#6b5140'), amb: 1.7, night: 1 },
  { at: -0.06, top: C('#16254a'), low: C('#6f6070'), glow: C('#b2542a'), sun: C('#ff9a62'), power: 0.25, sky: C('#5c6690'), ground: C('#5e4438'), amb: 1.25, night: 0.9 },
  { at: 0.1, top: C('#3e6aa5'), low: C('#eab98c'), glow: C('#ff9a4a'), sun: C('#ffb673'), power: 2.3, sky: C('#93a9d2'), ground: C('#5c5048'), amb: 1.2, night: 0.25 },
  { at: 0.32, top: C('#2f6cb8'), low: C('#bdd3e4'), glow: C('#ffe2b0'), sun: C('#ffe9c6'), power: 3.3, sky: C('#a9c6ea'), ground: C('#7b7464'), amb: 1.25, night: 0 },
  { at: 1.1, top: C('#2a68bc'), low: C('#b8d4e8'), glow: C('#fff0d0'), sun: C('#fff3de'), power: 3.6, sky: C('#b2d0f0'), ground: C('#857d6c'), amb: 1.3, night: 0 },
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
  { const ramp = (x, e0, e1) => { const k = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return k * k * (3 - 2 * k); }, high = ramp(h, 0.5, 0.72), up = ramp(h, 0.06, 0.24), grey = ramp(cloud, 0.3, 0.8);
    sky.u.share.value.set(high, up * (1 - high), (1 - up) * (1 - high), 0).multiplyScalar(1 - grey); sky.u.share.value.w = grey; }
  const dir = new THREE.Vector3(-Math.cos(a) * -1, Math.max(h, -1), 0.55).normalize();
  sky.u.sun.value.copy(dir);
  if (h < 0) dir.set(-0.5, 0.75, 0.4).normalize(); // moonlight
  dir.y = Math.max(dir.y, 0.16);
  sun.userData.dir = dir.normalize();
  sun.color.copy(mix('sun')); sun.intensity = num('power') * (1 - cloud * 0.65);
  hemi.color.copy(mix('sky')); hemi.groundColor.copy(mix('ground')); hemi.intensity = num('amb') * (1 + cloud * 0.25);
  shared.night.value = Math.max(night, weather === 'fog' ? 0.25 : 0);
  shared.sky.value.copy(sky.u.low.value).lerp(sky.u.top.value, 0.3);
  sky.u.ground.value.copy(sky.u.low.value).multiplyScalar(winter ? 0.75 : 0.28);
  hemi.intensity *= 0.62; // the rest of the ambient light comes from the picture of the sky
  scene.fog.color.copy(sky.u.low.value);
  scene.fog.near = weather === 'fog' ? 15 : weather === 'clear' ? range * 0.35 : range * 0.12;
  scene.fog.far = weather === 'fog' ? 260 : weather === 'clear' ? range : range * 0.8;
  mats.glow.color.setRGB(1, 0.62, 0.27).multiplyScalar(night * 9);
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
    curtain: patch(new THREE.MeshStandardMaterial({ roughness: 0.03, metalness: 0.7 }), { snow: 0, rough: 0, info: true, body: ROOM + '\n diffuseColor.rgb = day * .1 + vec3(.34,.37,.4) * mix(.3, 1., smoothstep(1.5, 7., vW.y)) * (1. - night * .6); glowing *= mix(vec3(.16), vec3(.62,.34,.2) * (.35 + .9 * fract(seed * 13.7)), night);' }),
    sign: patch(new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 }), { snow: 0, rough: 0, body: 'glowing = diffuseColor.rgb * night * .7;' }),
  };
}
