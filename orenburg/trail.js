// Traces of the wheels: marks on the ground, snow dust, spray and tyre smoke.
import * as THREE from 'three';

const MARKS = 900, PUFFS = 260;
export class Trail {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(MARKS * 12); this.c = new Float32Array(MARKS * 12).fill(1); this.n = 0; this.last = [];
    const ix = []; for (let i = 0; i < MARKS; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
    const q = this.q = new THREE.BufferGeometry(); this.at = new Float32Array(PUFFS * 3); this.info = new Float32Array(PUFFS * 3); this.v = new Float32Array(PUFFS * 3); this.life = new Float32Array(PUFFS); this.k = 0; this.owed = 0;
    q.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage)); q.setAttribute('info', new THREE.BufferAttribute(this.info, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color() }, px: { value: 500 } },
      vertexShader: 'attribute vec3 info; uniform float px; varying float a; varying float s; void main(){ a = info.y; s = info.z; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(px * info.x / max(-m.z, .5), 320.) * step(.001, a); a *= smoothstep(.6, 2.5, -m.z); }',
      fragmentShader: 'uniform vec3 tint; varying float a; varying float s; void main(){ vec2 c = gl_PointCoord - .5; float r = length(c), n = .75 + .25 * sin(c.x * 17. + s * 30.) * sin(c.y * 15. + s * 70.); gl_FragColor = vec4(tint, smoothstep(.5, .05, r) * n * a); }' });
    const pts = new THREE.Points(q, this.mat); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
  }

  mark(w, a, b, half, shade, alpha) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = -dz / l * half, sz = dx / l * half, i = this.n++ % MARKS;
    this.p.set([a[0] + sx, a[1], a[2] + sz, a[0] - sx, a[1], a[2] - sz, b[0] + sx, b[1], b[2] + sz, b[0] - sx, b[1], b[2] - sz], i * 12);
    for (let k = 0; k < 4; k++) { const e = k < 2 ? this.last[w]?.alpha ?? alpha : alpha; this.c.set(shade.map(v => 1 - e * (1 - v)), i * 12 + k * 3); } // multiplies the ground below
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }

  /** `s`: snow, night, road (bool), wet; wheels are world points under the tyres. */
  update(dt, p, wheels, s, bright, px) {
    const speed = Math.hypot(p.v, p.lat), slide = Math.max(0, p.slide - 0.11) * 4 * Math.min(speed / 6, 1) + p.spin * 0.5 + (p.braking && speed > 9 ? 0.25 : 0);
    const snow = s.snow > 0.5, alpha = !s.ground ? 0 : snow ? (s.road ? Math.min(0.5, 0.12 + slide * 0.5) : 0.55) : s.road ? Math.min(slide * 0.7, 0.75) : 0.35;
    const shade = snow ? (s.road ? [0.35, 0.37, 0.4] : [0.5, 0.56, 0.66]) : s.road ? [0.15, 0.15, 0.16] : [0.45, 0.4, 0.33];
    wheels.forEach((q, w) => {
      const o = this.last[w], now = [q[0], q[1] + 0.022, q[2]];
      if (!o || Math.hypot(now[0] - o.at[0], now[2] - o.at[2]) > 4) { this.last[w] = { at: now, alpha: 0 }; return; }
      if (Math.hypot(now[0] - o.at[0], now[2] - o.at[2]) < 0.35) return;
      const c = alpha; if (c > 0.03 || o.alpha > 0.03) this.mark(w, o.at, now, 0.11, shade, c);
      this.last[w] = { at: now, alpha: c };
    });
    // Puffs.
    const rate = !s.ground ? 0 : snow ? Math.min(speed * (s.road ? 1.3 : 4.5), 90) + slide * 50 : s.wet ? speed * 2.5 : slide > 0.25 && s.road ? slide * 45 : s.road ? 0 : speed * 2;
    this.owed = Math.min(this.owed + rate * dt, 12);
    while (this.owed >= 1) {
      this.owed--; const i = this.k++ % PUFFS, q = wheels[2 + Math.floor(Math.random() * 2)], side = (Math.random() - 0.5) * (1 + speed * 0.05), sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      this.at.set([q[0] + side * 0.3, q[1] + 0.12, q[2]], i * 3); const back = 0.25 * p.v;
      this.v.set([-sin * back + cos * side, 0.5 + Math.random() * (0.7 + speed * 0.03), -cos * back - sin * side], i * 3);
      this.life[i] = 1; this.info.set([0.3, 0, Math.random()], i * 3);
    }
    const top = snow ? (s.road ? 0.2 : 0.42) : s.wet ? 0.16 : s.road ? 0.3 : 0.22;
    for (let i = 0; i < PUFFS; i++) {
      if (this.life[i] <= 0) { this.info[i * 3 + 1] = 0; continue; }
      const l = this.life[i] = this.life[i] - dt / (snow || s.wet ? 1.1 : 1.8), e = Math.exp(-dt * 1.6);
      for (let k = 0; k < 3; k++) { this.at[i * 3 + k] += this.v[i * 3 + k] * dt; this.v[i * 3 + k] *= e; }
      this.v[i * 3 + 1] -= dt * (snow ? 0.7 : -0.1); this.info[i * 3] = 0.35 + (1 - l) * (snow ? 1.7 : 2.3); this.info[i * 3 + 1] = Math.max(0, Math.min(l, (1 - l) * 9)) * top;
    }
    this.mat.uniforms.tint.value.setScalar((snow ? 0.85 : s.wet ? 0.6 : s.road ? 0.55 : 0.3) * bright); this.mat.uniforms.px.value = px;
    this.q.attributes.position.needsUpdate = this.q.attributes.info.needsUpdate = true;
  }
  cut() { this.last = []; }
}
