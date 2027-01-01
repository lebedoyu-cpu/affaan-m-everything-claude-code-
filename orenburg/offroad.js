// Square off-roader built from flat panels: upright screen, separate wings, round lamps, upright slats, side exhausts, spare wheel.
import * as THREE from 'three';

const move = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;

export function offroadShell(s, level = 2) {
  const fine = level > 1, b = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] }, seg = fine ? 3 : 1, round = fine ? 36 : 16;
  /** Box with rounded edges. */
  const slab = (w, h, d, r = 0.03) => {
    const x = w / 2 - r, y = h / 2 - r, q = new THREE.Shape([[-x, -y], [x, -y], [x, y], [-x, y]].map(p => new THREE.Vector2(...p)));
    return new THREE.ExtrudeGeometry(q, { depth: Math.max(0.001, d - r * 2), bevelThickness: r, bevelSize: r, bevelSegments: seg }).translate(0, 0, r - d / 2);
  };
  const put = (kind, g, ...m) => b[kind].push([g, move(...m)]), both = f => { f(1); f(-1); };
  const tube = (r, l, n = round, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n);
  const H = 0.93, R = s.r + 0.085, [F, B] = s.ax;

  // Side outline with the wheel openings, extruded across the car.
  const side = new THREE.Shape();
  side.moveTo(-2.24, 0.62); side.lineTo(-2.27, 1.09); side.lineTo(-1.02, 1.12); side.lineTo(-1.02, 1.21); side.lineTo(2.25, 1.23); side.lineTo(2.25, 0.56);
  const y0 = 0.5, dy = y0 - s.r, reach = Math.sqrt(R * R - dy * dy), a0 = Math.asin(dy / R);
  for (const z of [B, F]) { side.lineTo(z + reach, y0); side.absarc(z, s.r, R, a0, Math.PI - a0, false); }
  const e = 0.025, body = new THREE.ExtrudeGeometry(side, { depth: (H - e) * 2, bevelThickness: e, bevelSize: e * 0.6, bevelSegments: seg, curveSegments: fine ? 28 : 10 }).translate(0, 0, e - H).rotateY(-Math.PI / 2);
  b.paint.push([body]);
  // Bonnet: flat centre, falling edge towards the wings, cut line around it.
  { const w = [[-0.79, 1.1], [-0.76, 1.17], [-0.66, 1.195], [-0.5, 1.2], [-0.4, 1.225], [0, 1.235], [0.4, 1.225], [0.5, 1.2], [0.66, 1.195], [0.76, 1.17], [0.79, 1.1]], q = new THREE.Shape(w.map(([x, y]) => new THREE.Vector2(x, y)));
    b.paint.push([new THREE.ExtrudeGeometry(q, { depth: 1.2, bevelThickness: 0.03, bevelSize: 0.012, bevelSegments: seg }), new THREE.Matrix4().makeTranslation(0, 0, -2.215)]);
    both(k => put('dark', new THREE.BoxGeometry(0.012, 0.012, 1.24), k * 0.805, 1.108, -1.62)); put('dark', slab(1.5, 0.03, 0.1, 0.01), 0, 1.2, -0.98); }
  // Wide arches over the wheels, black wells.
  for (const z of s.ax) both(k => {
    const arch = (q, n) => Array.from({ length: fine ? 33 : 13 }, (_, i, l) => { const t = 0.04 + (Math.PI - 0.08) * i / ((fine ? 33 : 13) - 1), c = Math.cos(t), m = Math.sin(t); return new THREE.Vector2(Math.sign(c) * Math.abs(c) ** (2 / n) * q, m ** (2 / n) * q * 0.985); });
    const arc = new THREE.Shape([...arch(R + 0.07, 2.7), ...arch(R - 0.004, 2).reverse()]);
    b.paint.push([new THREE.ExtrudeGeometry(arc, { depth: 0.07, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: seg }).rotateY(-Math.PI / 2), move(k * 0.935 + 0.035, s.r, z)]);
    const well = new THREE.CylinderGeometry(R - 0.004, R - 0.004, 0.45, round, 1, true, 0, Math.PI).rotateZ(Math.PI / 2);
    b.dark.push([well, move(k * 0.7, s.r, z, 0, 0, 0)], [new THREE.BoxGeometry(0.03, 0.6, 1), move(k * 0.5, 0.72, z)]);
  });
  put('dark', slab(1.5, 0.16, 4.1, 0.03), 0, 0.47, 0);

  // Glasshouse: four flat walls with panes.
  const wall = (p, panes) => { // p: bottom left, bottom right, top right, top left, seen from outside
    const P = (u, v, n = 0) => [0, 1, 2].map(i => mix(mix(p[0][i], p[1][i], u), mix(p[3][i], p[2][i], u), v) + N[i] * n);
    const A = new THREE.Vector3(...p[0]), nrm = new THREE.Vector3(...p[1]).sub(A).cross(new THREE.Vector3(...p[3]).sub(A)).normalize(), N = nrm.toArray();
    const cell = (kind, u0, u1, v0, v1, n) => { const q = [P(u0, v0, n), P(u1, v0, n), P(u1, v1, n), P(u0, v1, n)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => q[i]), 3)); g.computeVertexNormals(); b[kind].push([g]); };
    const us = [...new Set([0, 1, ...panes.flatMap(q => [q[0], q[1]])])].sort((m, n) => m - n), vs = [...new Set([0, 1, ...panes.flatMap(q => [q[2], q[3]])])].sort((m, n) => m - n);
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) { const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2; if (!panes.some(q => u > q[0] && u < q[1] && v > q[2] && v < q[3])) cell('paint', us[i], us[i + 1], vs[j], vs[j + 1], 0); }
    for (const [u0, u1, v0, v1] of panes) {
      cell('glass', u0, u1, v0, v1, -0.012);
      const l = Math.hypot(...[0, 1, 2].map(i => p[1][i] - p[0][i])), du = 0.022 / l, dv = 0.035;
      cell('dark', u0, u1, v0, v0 + dv, 0.004); cell('dark', u0, u1, v1 - dv, v1, 0.004); cell('dark', u0, u0 + du, v0, v1, 0.004); cell('dark', u1 - du, u1, v0, v1, 0.004);
    }
  };
  const y1 = 1.2, y2 = 1.89, w1 = 0.885, w2 = 0.8, f1 = -0.98, f2 = -0.7, r1 = 2.215, r2 = 2.16;
  wall([[w1, y1, f1], [-w1, y1, f1], [-w2, y2, f2], [w2, y2, f2]], [[0.045, 0.955, 0.09, 0.93]]);
  wall([[-w1, y1, r1], [w1, y1, r1], [w2, y2, r2], [-w2, y2, r2]], [[0.13, 0.87, 0.2, 0.86]]);
  const cuts = [[0.045, 0.352], [0.38, 0.675], [0.705, 0.955]];
  wall([[w1, y1, r1], [w1, y1, f1], [w2, y2, f2], [w2, y2, r2]], cuts.map(([p, q]) => [1 - q, 1 - p, 0.1, 0.92]));
  wall([[-w1, y1, f1], [-w1, y1, r1], [-w2, y2, r2], [-w2, y2, f2]], cuts.map(([p, q]) => [p, q, 0.1, 0.92]));
  put('paint', slab(1.63, 0.1, 2.89, 0.045), 0, 1.905, 0.735); put('paint', slab(1.4, 0.02, 2.6, 0.01), 0, 1.958, 0.765);
  both(k => put('paint', slab(0.03, 0.025, 2.8, 0.01), k * 0.813, 1.868, 0.74)); // gutter
  both(k => put('dark', slab(0.018, 0.012, 2.6, 0.004), k * 0.745, 1.956, 0.765));

  // Door gaps, outside hinges, handles and the long rubbing strip.
  both(k => {
    const x = k * (H + 0.002);
    for (const [z, lo] of [[-0.93, 0.56], [0.17, 0.56], [1.13, 0.93]]) put('dark', new THREE.BoxGeometry(0.008, 1.2 - lo, 0.012), x, (1.2 + lo) / 2, z);
    put('dark', slab(0.03, 0.075, 1.7, 0.01), k * (H + 0.01), 0.86, -0.02); put('chrome', new THREE.BoxGeometry(0.008, 0.022, 1.66), k * (H + 0.028), 0.86, -0.02);
    for (const z of [0.06, 1.0]) { put('paint', slab(0.05, 0.035, 0.2, 0.012), k * (H + 0.03), 1.1, z); put('chrome', tube(0.02, 0.02, 12), k * (H + 0.055), 1.1, z + 0.07, 0, 0, Math.PI / 2); }
    for (const z of [-0.9, 0.2]) for (const y of [0.7, 1.08]) put('paint', tube(0.016, 0.1, 8), k * (H + 0.012), y, z);
    // Running board and twin side exhausts in front of the rear wheel.
    put('dark', slab(0.2, 0.06, 1.72, 0.02), k * 0.9, 0.42, -0.05);
    for (const z of [0.62, 0.76]) put('chrome', tube(0.048, 0.2, 14), k * 0.9, 0.35, z, 0, 0, Math.PI / 2);
    // Mirrors.
    put('paint', slab(0.2, 0.16, 0.1, 0.045), k * 1.06, 1.345, -0.66); put('dark', slab(0.19, 0.03, 0.09, 0.01), k * 1.05, 1.262, -0.66); put('dark', slab(0.12, 0.04, 0.05, 0.012), k * 0.94, 1.28, -0.66);
    put('chrome', new THREE.PlaneGeometry(0.16, 0.12), k * 1.06, 1.345, -0.607);
    // Indicators on top of the wings.
    put('dark', slab(0.13, 0.03, 0.22, 0.012), k * 0.86, 1.115, -2.03); put('head', slab(0.115, 0.045, 0.19, 0.02), k * 0.86, 1.145, -2.03);
    // Round lamps: black bowl, broken light ring, two lenses.
    put('chrome', new THREE.TorusGeometry(0.142, 0.012, 6, round), k * 0.715, 0.925, -2.285); put('dark', tube(0.14, 0.05), k * 0.715, 0.925, -2.27, Math.PI / 2);
    for (const t of [0.25, 0.25 + Math.PI]) put('head', new THREE.TorusGeometry(0.112, 0.013, fine ? 8 : 5, round, Math.PI - 0.5), k * 0.715, 0.925, -2.3, 0, 0, t);
    for (const y of [0.04, -0.04]) put('head', slab(0.13, 0.05, 0.02, 0.009), k * 0.715, 0.925 + y, -2.298);
    if (fine) put('glass', new THREE.SphereGeometry(0.138, 20, 6, 0, 7, 0, 0.7).scale(1.5, 0.5, 1.5), k * 0.715, 0.925, -2.235, -Math.PI / 2);
    // Rear lamps low in the bumper corners.
    put('dark', slab(0.13, 0.25, 0.05, 0.012), k * 0.84, 0.785, 2.27); put('tail', slab(0.105, 0.14, 0.05, 0.01), k * 0.84, 0.83, 2.285); put('head', slab(0.105, 0.05, 0.05, 0.01), k * 0.84, 0.72, 2.285);
    // Bumper corner: tall black intake with two bright fins.
    put('dark', slab(0.5, 0.25, 0.06, 0.035), k * 0.645, 0.565, -2.4); for (const y of [0.525, 0.605]) put('chrome', slab(0.44, 0.022, 0.05, 0.008), k * 0.645, y, -2.42, 0, 0, k * 0.06);
  });
  // Grille: upright slats, round emblem with three rays, bumper.
  const frame = new THREE.Shape([[-0.5, 0.79], [0.5, 0.79], [0.535, 0.86], [0.535, 1.03], [0.5, 1.085], [-0.5, 1.085], [-0.535, 1.03], [-0.535, 0.86]].map(p => new THREE.Vector2(...p)));
  b.dark.push([new THREE.ExtrudeGeometry(frame, { depth: 0.03, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 }), move(0, 0, -2.3)]);
  for (const [x, y, w, h, t] of [[0, 1.088, 1.02, 0.024, 0], [0, 0.788, 1.02, 0.024, 0], [0.535, 0.945, 0.02, 0.18, 0], [-0.535, 0.945, 0.02, 0.18, 0], [0.518, 0.823, 0.02, 0.085, -0.46], [-0.518, 0.823, 0.02, 0.085, 0.46], [0.518, 1.058, 0.02, 0.07, 0.55], [-0.518, 1.058, 0.02, 0.07, -0.55]]) put('chrome', slab(w, h, 0.05, 0.008), x, y, -2.305, 0, 0, t);
  const n = fine ? 15 : 9; for (let i = 0; i < n; i++) put('chrome', slab(0.02, 0.27, 0.045, 0.006), -0.455 + 0.91 * i / (n - 1), 0.938, -2.318);
  put('dark', tube(0.112, 0.03), 0, 0.938, -2.345, Math.PI / 2); put('chrome', new THREE.TorusGeometry(0.112, 0.011, 8, round), 0, 0.938, -2.362);
  for (let i = 0; i < 3; i++) { const t = i * Math.PI * 2 / 3; put('chrome', new THREE.ConeGeometry(0.02, 0.112, 4), -Math.sin(t) * 0.055, 0.938 + Math.cos(t) * 0.055, -2.362, 0, 0, t); }
  put('paint', slab(1.9, 0.4, 0.28, 0.06), 0, 0.575, -2.27); put('dark', slab(0.68, 0.17, 0.05, 0.03), 0, 0.5, -2.4); put('chrome', slab(1.5, 0.045, 0.14, 0.015), 0, 0.37, -2.33);
  put('paint', slab(1.9, 0.24, 0.17, 0.05), 0, 0.54, 2.27); put('dark', slab(1.2, 0.1, 0.16, 0.02), 0, 0.42, 2.27);
  // Spare wheel under a cover, rear door gap and brake light.
  put('dark', tube(0.375, 0.15), 0.06, 1.02, 2.33, Math.PI / 2); put('paint', tube(0.3, 0.03, round, 0.32), 0.06, 1.02, 2.415, Math.PI / 2); put('chrome', new THREE.TorusGeometry(0.35, 0.03, 8, round), 0.06, 1.02, 2.4);
  both(k => put('dark', new THREE.BoxGeometry(0.01, 0.58, 0.008), k * 0.74, 0.93, 2.268)); put('tail', slab(0.34, 0.025, 0.03, 0.008), 0, 1.9, 2.18);
  // Wipers, seats, dashboard, wheel.
  both(k => put('dark', slab(0.5, 0.014, 0.02, 0.005), k * 0.34 - 0.1, 1.262, -0.985, 0, 0, 0.08));
  if (fine) {
    for (const z of [0.05, 1.0]) for (const x of [0.4, -0.4]) { put('dark', slab(0.5, 0.62, 0.14, 0.05), x, 1.26, z, -0.12); put('dark', slab(0.26, 0.16, 0.09, 0.04), x, 1.64, z + 0.05, -0.12); }
    put('dark', slab(1.6, 0.16, 0.4, 0.04), 0, 1.24, -0.68); put('dark', slab(0.62, 0.13, 0.03, 0.01), -0.25, 1.38, -0.56, -0.15); put('dark', new THREE.TorusGeometry(0.18, 0.018, 8, 24), -0.4, 1.3, -0.4, -0.35);
  }
  return { parts: b, plates: [[0, 0.5, -2.43], [-0.5, 0.56, 2.36]] };
}

/** Big dark wheel with thin twin spokes, a bright lip and a red caliper. */
export function offroadWheel(r, level = 2) {
  const n = [12, 20, 40][level], R = r * 0.74, turn = new THREE.Matrix4().makeRotationZ(Math.PI / 2), P = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const tyre = new THREE.LatheGeometry(P([[R, -0.125], [R + 0.03, -0.138], [r - 0.025, -0.13], [r, -0.1], [r, 0.1], [r - 0.025, 0.13], [R + 0.03, 0.138], [R, 0.125]]), n);
  const barrel = new THREE.LatheGeometry(P([[R - 0.03, -0.11], [R - 0.06, 0], [R - 0.03, 0.11]]), n), dark = [[tyre, turn], [barrel, turn], [new THREE.CylinderGeometry(R * 0.6, R * 0.6, 0.06, n), turn]], chrome = [];
  for (const k of [1, -1]) {
    chrome.push([new THREE.TorusGeometry(R - 0.006, 0.01, 6, n).rotateY(Math.PI / 2), move(k * 0.128)]);
    dark.push([new THREE.CylinderGeometry(r * 0.14, r * 0.17, 0.05, 18), new THREE.Matrix4().makeRotationZ(-k * Math.PI / 2).setPosition(k * 0.1, 0, 0)]);
    for (let i = 0; i < (level ? 14 : 7); i++) { // spokes lean in pairs, their faces are polished
      const t = Math.floor(i / 2) * Math.PI * 2 / (level ? 7 : 4) + (i % 2 ? 0.16 : -0.16), y = Math.cos(t) * R * 0.53, z = Math.sin(t) * R * 0.53;
      dark.push([new THREE.BoxGeometry(0.05, R * 0.88, r * 0.085), move(k * 0.088, y, z, t)]); chrome.push([new THREE.BoxGeometry(0.008, R * 0.86, r * 0.04), move(k * 0.116, y, z, t)]);
    }
  }
  return { dark, chrome };
}
