// Mini map and full-screen map.
const ROAD = ['#e3e6eb', '#e3e6eb', '#b4b9c3', '#a6acb7', '#8a909c', '#757b87', '#666c77', '#525761'];
const AREA = { g: '#222b24', f: '#203024', p: '#24382a', b: '#33302a', s: '#20232a', w: '#1f4560' }, LAND = '#15171b';
const ORDER = 'gfpbsw';

export class MapView {
  constructor(city, places) {
    this.city = city; this.places = places;
    this.areas = [...city.areas].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(a => {
      const path = new Path2D();
      for (const p of [a.p, ...a.holes]) { path.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]); path.closePath(); }
      return { path, color: AREA[a.kind], box: a.box };
    });
    this.roads = Array.from({ length: 8 }, () => new Path2D());
    const longest = new Map();
    for (const e of city.edges) {
      const r = this.roads[e.cls], p = e.p;
      r.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) r.lineTo(p[i], p[i + 1]);
      if (e.name >= 0 && e.cls < 6 && e.len > (longest.get(e.name)?.len || 60)) longest.set(e.name, e);
    }
    this.labels = [...longest.values()].map(e => {
      const q = city.at(e, e.len / 2);
      let a = Math.atan2(q.dz, q.dx);
      if (Math.abs(a) > Math.PI / 2) a += Math.PI;
      return { text: city.names[e.name], x: q.x, z: q.z, a, cls: e.cls };
    });
    this.cx = 0; this.cz = 0; this.k = 0.1;
  }

  small(canvas, p, route, target) {
    const g = canvas.getContext('2d'), S = canvas.width, k = S / 420, c = this.city;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = LAND; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S * 0.6); g.rotate(p.yaw); g.scale(k, k); g.translate(-p.x, -p.z);
    for (const a of this.areas) if (a.box[0] < p.x + 330 && a.box[2] > p.x - 330 && a.box[1] < p.z + 330 && a.box[3] > p.z - 330) { g.fillStyle = a.color; g.fill(a.path, 'evenodd'); }
    g.lineCap = g.lineJoin = 'round';
    const seen = new Set(), ci = Math.floor(p.x / 60), cj = Math.floor(p.z / 60);
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) for (const e of c.cells.get(ci + i + ',' + (cj + j)) || []) seen.add(e);
    for (const e of [...seen].sort((a, b) => b.cls - a.cls)) {
      g.beginPath(); g.moveTo(e.p[0], e.p[1]);
      for (let i = 2; i < e.p.length; i += 2) g.lineTo(e.p[i], e.p[i + 1]);
      g.strokeStyle = ROAD[e.cls]; g.lineWidth = e.w; g.stroke();
    }
    this.#route(g, route, 9);
    if (target) this.#pin(g, target.x, target.z, 1 / k * 2, p.yaw);
    g.setTransform(1, 0, 0, 1, S / 2, S * 0.6);
    this.#arrow(g, 15);
  }

  #route(g, route, w) {
    if (!route) return;
    g.beginPath();
    for (let i = route.i || 0; i < route.pts.length; i += 2) g.lineTo(route.pts[i][0], route.pts[i][2]);
    const e = route.pts.at(-1); g.lineTo(e[0], e[2]);
    g.strokeStyle = '#1f5fa8'; g.lineWidth = w; g.lineJoin = 'round'; g.stroke();
  }
  #arrow(g, s) {
    g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.75, s * 0.8); g.lineTo(0, s * 0.4); g.lineTo(-s * 0.75, s * 0.8); g.closePath();
    g.fillStyle = '#c22f2f'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fill();
  }
  #pin(g, x, z, s, yaw = 0) {
    g.save(); g.translate(x, z); g.rotate(-yaw); g.scale(s, s);
    g.beginPath(); g.arc(0, -14, 7, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(0, 0); g.closePath(); g.fillStyle = '#c22f2f'; g.fill();
    g.beginPath(); g.arc(0, -14.5, 2.8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore();
  }

  full(canvas, p, route, target, others = []) {
    const d = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight, g = canvas.getContext('2d'), k = this.k;
    if (canvas.width !== Math.round(W * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); }
    if (canvas.height !== Math.round(H * d)) canvas.height = Math.round(H * d);
    const base = () => g.setTransform(d, 0, 0, d, d * W / 2, d * H / 2);
    base(); g.fillStyle = LAND; g.fillRect(-W, -H, W * 2, H * 2);
    g.scale(k, k); g.translate(-this.cx, -this.cz); g.lineCap = g.lineJoin = 'round';
    for (const a of this.areas) { g.fillStyle = a.color; g.fill(a.path, 'evenodd'); }
    const width = [15, 14, 11, 9, 7.5, 6.5, 6, 4.5];
    for (let c = 7; c >= 0; c--) {
      if (c === 7 && k < 0.25 || c === 5 && k < 0.05) continue;
      const w = Math.max(width[c] * 1.25, (c < 2 ? 3 : c < 4 ? 2 : 1) / k);
      g.strokeStyle = '#0c0d10'; g.lineWidth = w + 1.6 / k; g.stroke(this.roads[c]);
      g.strokeStyle = ROAD[c]; g.lineWidth = w; g.stroke(this.roads[c]);
    }
    this.#route(g, route, Math.max(12, 5 / k));
    base();
    const X = x => (x - this.cx) * k, Z = z => (z - this.cz) * k, used = [];
    const fits = (x, y, w, h = 20) => {
      if (Math.abs(x) > W / 2 + 40 || Math.abs(y) > H / 2 + 20 || used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < (u[3] + h) / 2)) return false;
      used.push([x, y, w, h]); return true;
    };
    g.textAlign = 'center'; g.font = '600 13px "Golos Text", sans-serif'; g.lineWidth = 4; g.strokeStyle = '#0c0d10';
    for (const q of this.places) {
      const x = X(q.x), y = Z(q.z), w = g.measureText(q.name).width;
      g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill();
      g.fillStyle = '#fff'; if (fits(x, y - 12, w)) { g.strokeText(q.name, x, y - 10); g.fillText(q.name, x, y - 10); }
    }
    g.font = '500 12px "Golos Text", sans-serif'; g.fillStyle = '#c9cdd4';
    for (const l of this.labels) {
      if (k < (l.cls < 2 ? 0.12 : l.cls < 4 ? 0.22 : 0.45)) continue;
      const x = X(l.x), y = Z(l.z);
      const w = g.measureText(l.text).width, c = Math.abs(Math.cos(l.a)), s = Math.abs(Math.sin(l.a));
      if (!fits(x, y, w * c + 16 * s, w * s + 16 * c)) continue;
      g.save(); g.translate(x, y); g.rotate(l.a); g.strokeText(l.text, 0, 4); g.fillText(l.text, 0, 4); g.restore();
    }
    for (const o of others) { g.fillStyle = '#1f5fa8'; g.beginPath(); g.arc(X(o.x), Z(o.z), 6, 0, 7); g.fill(); }
    if (target) this.#pin(g, X(target.x), Z(target.z), 1.7);
    g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(-p.yaw); this.#arrow(g, 11); g.restore();
  }

  /** Wires dragging, pinching and tapping. */
  control(canvas, redraw, tap) {
    const pts = new Map();
    let moved = 0;
    const zoom = (f, x, y) => {
      const k = Math.min(Math.max(this.k * f, 0.04), 1.6), px = x - canvas.clientWidth / 2, py = y - canvas.clientHeight / 2;
      this.cx += px / this.k - px / k; this.cz += py / this.k - py / k; this.k = k; redraw();
    };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; });
    canvas.addEventListener('pointermove', e => {
      const o = pts.get(e.pointerId);
      if (!o) return;
      const n = [e.clientX, e.clientY], other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
      moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
      if (other) zoom(Math.hypot(n[0] - other[0], n[1] - other[1]) / (Math.hypot(o[0] - other[0], o[1] - other[1]) || 1), (n[0] + other[0]) / 2, (n[1] + other[1]) / 2);
      this.cx -= (n[0] - o[0]) / this.k / pts.size; this.cz -= (n[1] - o[1]) / this.k / pts.size;
      pts.set(e.pointerId, n); redraw();
    });
    const up = e => {
      if (pts.delete(e.pointerId) && e.type === 'pointerup' && !pts.size && moved < 8)
        tap(this.cx + (e.clientX - canvas.clientWidth / 2) / this.k, this.cz + (e.clientY - canvas.clientHeight / 2) / this.k);
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  }
}
