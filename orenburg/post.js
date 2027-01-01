// Final picture: soft contact shadows, glow of bright things, sunlit haze and film tone.
import * as THREE from 'three';

const QUAD = 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = `
uniform highp sampler2D depth; uniform vec2 clip; uniform vec2 lens;
float far(vec2 p){ float z = texture2D(depth, p).r * 2. - 1.; return 2. * clip.x * clip.y / (clip.y + clip.x - z * (clip.y - clip.x)); }
vec3 spot(vec2 p){ float d = far(p); return vec3((p * 2. - 1.) * lens * d, -d); }`;

export class Picture {
  constructor(renderer) {
    this.r = renderer; this.ok = !!renderer.extensions.get('EXT_color_buffer_float') || !!renderer.extensions.get('EXT_color_buffer_half_float');
    this.scene = new THREE.Scene(); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: 'varying vec2 uv0;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const v = value => ({ value }), view = { depth: v(null), clip: v(new THREE.Vector2()), lens: v(new THREE.Vector2()) };
    this.view = view;
    this.shade = mat(`${DEPTH} uniform vec2 px;
      void main(){ float d = far(uv0); if (d > 160.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
        vec3 c = spot(uv0), l = spot(uv0 - vec2(px.x, 0.)), r = spot(uv0 + vec2(px.x, 0.)), b = spot(uv0 - vec2(0., px.y)), t = spot(uv0 + vec2(0., px.y));
        vec3 dx = abs(l.z - c.z) < abs(r.z - c.z) ? c - l : r - c, dy = abs(b.z - c.z) < abs(t.z - c.z) ? c - b : t - c, n = normalize(cross(dx, dy));
        float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, size = clamp(d * .035, .45, 2.2), sum = 0.;
        vec2 reach = size / (d * lens) * .5;
        for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., a = turn + float(i) * 2.39996; vec3 q = spot(uv0 + vec2(cos(a), sin(a)) * reach * sqrt(k)) - c;
          float s = dot(q, q); sum += max(dot(q, n) - .012 * d * .25 - .01, 0.) / (s + .02) * smoothstep(size * size * 2.5, 0., s) * size; }
        gl_FragColor = vec4(mix(clamp(1. - sum * .17, .25, 1.), 1., smoothstep(90., 160., d)), d, 0., 1.); }`, { ...view, px: v(new THREE.Vector2()) });
    this.soften = mat(`uniform sampler2D src; uniform vec2 px;
      void main(){ float d = texture2D(src, uv0).g, sum = 0., w = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 q = texture2D(src, uv0 + (vec2(x, y) + .5) * px).rg; float k = exp(-abs(q.g - d) / (.04 * d + .05)) + .001; sum += q.r * k; w += k; } gl_FragColor = vec4(sum / w, d, 0., 1.); }`, { src: v(null), px: v(new THREE.Vector2()) });
    this.down = mat(`uniform sampler2D src; uniform vec2 px; uniform float cut;
      vec3 s(vec2 o){ vec3 c = min(texture2D(src, uv0 + o * px).rgb, vec3(24.)); if (cut > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.2, l) / (1. + l * .08); } return c; }
      void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625; gl_FragColor = vec4(c, 1.); }`, { src: v(null), px: v(new THREE.Vector2()), cut: v(0) });
    this.up = mat(`uniform sampler2D src; uniform vec2 px; uniform float gain;
      void main(){ vec3 c = texture2D(src, uv0).rgb * .25; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)); c += texture2D(src, uv0 + o * px).rgb * .125 + texture2D(src, uv0 + (o + o.yx * vec2(-1., 1.)) * px).rgb * .0625; } gl_FragColor = vec4(c * gain, 1.); }`, { src: v(null), px: v(new THREE.Vector2()), gain: v(1) });
    Object.assign(this.up, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // Reflections of the street on wet or icy flat ground, found by walking along the mirrored ray in the finished picture.
    this.mirror = mat(`${DEPTH} uniform sampler2D src; uniform mat3 turn; uniform mat4 flat2; uniform vec3 eye; uniform float wet, lawn;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ gl_FragColor = vec4(0.); vec3 c = spot(uv0), up = normalize(turn * cross(dFdx(c), dFdy(c))), w = eye + turn * c; if (-c.z > 120. || w.y > .4 || w.y > .05 && abs(up.y) < .96) return;
        vec3 own = texture2D(src, uv0).rgb; float dry = 1. - lawn * smoothstep(1.2, 1.5, own.g / max(own.b, .001)); if (dry < .02) return; // grass and bare earth have little blue and do not shine
        float pool = smoothstep(.42, .62, n(w.xz * .35) * .65 + n(w.xz * 1.3) * .35); vec2 rough = (vec2(n(w.xz * 9.), n(w.xz * 9. + 40.)) - .5) * mix(.09, .012, pool);
        vec3 v = normalize(w - eye), r = normalize(reflect(v, normalize(vec3(rough.x, 1., rough.y)))); float facing = pow(1. - max(-v.y, 0.), 4.), t = .25 * (1. + .6 * h(gl_FragCoord.xy));
        for (int i = 0; i < 26; i++) { vec3 q = w + r * t; vec4 s = flat2 * vec4(q, 1.); vec2 at = s.xy / s.w * .5 + .5; if (s.w < 0. || at.x < 0. || at.x > 1.) break; if (at.y > 1.) { gl_FragColor = vec4(min(texture2D(src, vec2(at.x, .985)).rgb, vec3(3.)), 1.) * smoothstep(0., .1, at.x) * smoothstep(1., .9, at.x) * mix(.04, .8, facing) * mix(.35, .9, pool) * wet * dry; return; } float gap = s.w - far(at);
          if (gap > 0. && gap < t * .35 + .3) { float lo = t / 1.24, hi = t; for (int k = 0; k < 5; k++) { float m = (lo + hi) * .5; vec4 s2 = flat2 * vec4(w + r * m, 1.); vec2 a2 = s2.xy / s2.w * .5 + .5; if (s2.w > far(a2)) { hi = m; at = a2; } else lo = m; } float e = smoothstep(0., .1, at.x) * smoothstep(1., .9, at.x) * smoothstep(1., .88, at.y); gl_FragColor = vec4(min(texture2D(src, at).rgb, vec3(8.)), 1.) * e * mix(.05, 1., facing) * mix(.45, 1., pool) * wet * dry; return; } t *= 1.24; } }`, { ...view, src: v(null), turn: v(new THREE.Matrix3()), flat2: v(new THREE.Matrix4()), eye: v(new THREE.Vector3()), wet: v(0), lawn: v(1) });
    // Rays of a low sun through trees and between houses.
    this.rays = mat(`${DEPTH} uniform sampler2D src; uniform vec2 sun2; uniform float power;
      void main(){ vec2 d = (sun2 - uv0) / 36.; vec2 at = uv0 + d * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec3 sum = vec3(0.); float k = 1.;
        for (int i = 0; i < 36; i++) { vec2 q = clamp(at, 0., 1.); sum += min(texture2D(src, q).rgb, vec3(2.5)) * step(clip.y * .2, far(q)) * k * smoothstep(.45, .0, length(q - sun2)); k *= .97; at += d; } gl_FragColor = vec4(sum / 36. * power, 1.); }`, { ...view, src: v(null), sun2: v(new THREE.Vector2()), power: v(0) });
    this.film = mat(`${DEPTH} uniform sampler2D mirror, rays; uniform float shine, beam; uniform sampler2D src, glow, shade; uniform vec2 px; uniform float ao, night, seed; uniform vec3 sun, warm; uniform mat3 turn;
      vec3 rrt(vec3 v){ return (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); }
      vec3 tone(vec3 c){ c *= 1. / .6; c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * c; c = rrt(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
      void main(){ vec3 c = texture2D(src, uv0).rgb; float d = far(uv0);
        vec3 near = (texture2D(src, uv0 + vec2(px.x, 0.)).rgb + texture2D(src, uv0 - vec2(px.x, 0.)).rgb + texture2D(src, uv0 + vec2(0., px.y)).rgb + texture2D(src, uv0 - vec2(0., px.y)).rgb) * .25;
        c = max(c + clamp(c - near, -.12, .12) * .45, 0.);
        if (ao > 0.) { float s = mix(1., texture2D(shade, uv0).r, ao); c *= mix(vec3(s), vec3(1.), clamp(dot(c, vec3(.3)) - .55, 0., .6)); }
        if (shine > 0.) { vec4 m = texture2D(mirror, uv0); c = mix(c * (1. - .35 * shine * step(.001, m.a)), m.rgb / max(m.a, .001), m.a * .8); }
        if (beam > 0.) { vec3 b = vec3(0.); vec2 o = 1. / vec2(textureSize(rays, 0)); for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) b += texture2D(rays, uv0 + (vec2(x, y) - 1.5) * o * 1.5).rgb; c += b / 16. * warm * .6; }
        vec3 v = normalize(turn * vec3((uv0 * 2. - 1.) * lens, -1.)); float s = max(dot(v, sun), 0.);
        c += warm * (pow(s, 6.) * .08 + pow(s, 40.) * .16) * (1. - exp(-min(d, 1500.) / 500.)) * step(d, clip.y * .95);
        c += texture2D(glow, uv0).rgb * mix(.05, .11, night); c *= mix(vec3(1.16, 1.12, 1.06), vec3(1.75, 1.65, 1.5), night);
        c = tone(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c = mix(c, c * c * (3. - 2. * c), mix(.16, .05, night)); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.07);
        vec2 e = uv0 - .5; c *= 1. - dot(e, e) * .34;
        c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
        gl_FragColor = vec4(c, 1.); }`, { ...view, mirror: v(null), rays: v(null), shine: v(0), beam: v(0), src: v(null), glow: v(null), shade: v(null), px: v(new THREE.Vector2()), ao: v(1), night: v(0), seed: v(0), sun: v(new THREE.Vector3(0, 1, 0)), warm: v(new THREE.Color()), turn: v(new THREE.Matrix3()) });
  }

  size(w, h, rich) {
    for (const t of this.all || []) { t.depthTexture?.dispose(); t.dispose(); }
    this.all = []; this.m = this.s = null; this.rich = rich; this.w = w; this.h = h;
    if (!this.ok) return;
    const make = (x, y, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, x), Math.max(1, y), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.all.push(t); return t; };
    this.main = make(w, h, { depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    if (rich) { this.a = make(w >> 1, h >> 1); this.b = make(w >> 1, h >> 1); this.m = make(w >> 1, h >> 1); this.s = make(w >> 2, h >> 2); }
    this.chain = []; for (let i = 1, x = w >> 1, y = h >> 1; i <= (rich ? 6 : 5) && Math.min(x, y) > 6; i++, x >>= 1, y >>= 1) this.chain.push(make(x, y));
  }

  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.eye); }

  /** `look`: night 0…1, sun direction, warm colour of the haze. */
  render(scene, camera, look) {
    const r = this.r;
    if (!this.ok || !this.main) { r.render(scene, camera); return; }
    const auto = r.autoClear, keep = r.info.autoReset; r.info.autoReset = false; r.info.reset();
    r.setRenderTarget(this.main); r.render(scene, camera);
    r.autoClear = false;
    const u = this.view, px = (m, t, k = 1) => m.uniforms.px.value.set(k / t.width, k / t.height), ty = Math.tan(camera.fov * Math.PI / 360);
    u.depth.value = this.main.depthTexture; u.clip.value.set(camera.near, camera.far); u.lens.value.set(ty * camera.aspect, ty);
    if (this.rich) { px(this.shade, this.a); this.pass(this.shade, this.a); this.soften.uniforms.src.value = this.a.texture; px(this.soften, this.a); this.pass(this.soften, this.b); }
    let from = this.main;
    for (const [i, t] of this.chain.entries()) { this.down.uniforms.src.value = from.texture; this.down.uniforms.cut.value = i ? 0 : 0.95; px(this.down, from); this.pass(this.down, t); from = t; }
    for (let i = this.chain.length - 1; i > 0; i--) { this.up.uniforms.src.value = this.chain[i].texture; px(this.up, this.chain[i]); this.pass(this.up, this.chain[i - 1]); }
    const f = this.film.uniforms; f.shine.value = f.beam.value = 0;
    if (this.rich && look.wet > 0.05) {
      const m = this.mirror.uniforms; m.src.value = this.main.texture; m.turn.value.setFromMatrix4(camera.matrixWorld); m.flat2.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); m.eye.value.copy(camera.position); m.wet.value = look.wet; m.lawn.value = 1 - look.night * 0.7;
      this.pass(this.mirror, this.m); f.shine.value = look.wet;
    }
    const q = this.q ||= new THREE.Vector3(); q.copy(look.sun).multiplyScalar(500).add(camera.position); const ahead = q.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) > 0; q.project(camera);
    if (this.rich && ahead && look.sun.y > -0.02 && Math.abs(q.x) < 1.5 && Math.abs(q.y) < 1.5) {
      const m = this.rays.uniforms; m.src.value = this.chain[0].texture; m.src.value = this.main.texture; m.sun2.value.set(q.x / 2 + 0.5, q.y / 2 + 0.5); m.power.value = 1 - look.cloud; this.pass(this.rays, this.s); f.beam.value = 1;
    }
    f.mirror.value = (this.m || this.chain[0]).texture; f.rays.value = (this.s || this.chain[0]).texture; f.src.value = this.main.texture; f.glow.value = this.chain[0].texture; f.ao.value = this.rich ? 1 : 0; f.shade.value = this.rich ? this.b.texture : this.chain[0].texture;
    px(this.film, this.main); f.night.value = look.night; f.seed.value = (f.seed.value + 7.13) % 97; f.sun.value.copy(look.sun); f.warm.value.copy(look.warm); f.turn.value.setFromMatrix4(camera.matrixWorld);
    this.pass(this.film, null); r.autoClear = auto; r.info.autoReset = keep;
  }
}
