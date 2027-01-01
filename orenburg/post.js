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
    this.film = mat(`${DEPTH} uniform sampler2D src, glow, shade; uniform vec2 px; uniform float ao, night, seed; uniform vec3 sun, warm; uniform mat3 turn;
      vec3 rrt(vec3 v){ return (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); }
      vec3 tone(vec3 c){ c *= 1. / .6; c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * c; c = rrt(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
      void main(){ vec3 c = texture2D(src, uv0).rgb; float d = far(uv0);
        vec3 near = (texture2D(src, uv0 + vec2(px.x, 0.)).rgb + texture2D(src, uv0 - vec2(px.x, 0.)).rgb + texture2D(src, uv0 + vec2(0., px.y)).rgb + texture2D(src, uv0 - vec2(0., px.y)).rgb) * .25;
        c = max(c + clamp(c - near, -.12, .12) * .45, 0.);
        if (ao > 0.) { float s = mix(1., texture2D(shade, uv0).r, ao); c *= mix(vec3(s), vec3(1.), clamp(dot(c, vec3(.3)) - .55, 0., .6)); }
        vec3 v = normalize(turn * vec3((uv0 * 2. - 1.) * lens, -1.)); float s = max(dot(v, sun), 0.);
        c += warm * (pow(s, 6.) * .16 + pow(s, 40.) * .2) * (1. - exp(-min(d, 1500.) / 500.)) * step(d, clip.y * .95);
        c += texture2D(glow, uv0).rgb * mix(.05, .11, night); c *= mix(vec3(1.16, 1.12, 1.06), vec3(1.75, 1.65, 1.5), night);
        c = tone(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c = mix(c, c * c * (3. - 2. * c), mix(.16, .05, night)); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.07);
        vec2 e = uv0 - .5; c *= 1. - dot(e, e) * .34;
        c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
        gl_FragColor = vec4(c, 1.); }`, { ...view, src: v(null), glow: v(null), shade: v(null), px: v(new THREE.Vector2()), ao: v(1), night: v(0), seed: v(0), sun: v(new THREE.Vector3(0, 1, 0)), warm: v(new THREE.Color()), turn: v(new THREE.Matrix3()) });
  }

  size(w, h, rich) {
    for (const t of this.all || []) { t.depthTexture?.dispose(); t.dispose(); }
    this.all = []; this.rich = rich; this.w = w; this.h = h;
    if (!this.ok) return;
    const make = (x, y, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, x), Math.max(1, y), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.all.push(t); return t; };
    this.main = make(w, h, { depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    if (rich) { this.a = make(w >> 1, h >> 1); this.b = make(w >> 1, h >> 1); }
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
    const f = this.film.uniforms; f.src.value = this.main.texture; f.glow.value = this.chain[0].texture; f.ao.value = this.rich ? 1 : 0; f.shade.value = this.rich ? this.b.texture : this.chain[0].texture;
    px(this.film, this.main); f.night.value = look.night; f.seed.value = (f.seed.value + 7.13) % 97; f.sun.value.copy(look.sun); f.warm.value.copy(look.warm); f.turn.value.setFromMatrix4(camera.matrixWorld);
    this.pass(this.film, null); r.autoClear = auto; r.info.autoReset = keep;
  }
}
