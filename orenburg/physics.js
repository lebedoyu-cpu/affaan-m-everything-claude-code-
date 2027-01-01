// Car dynamics: two-axle tyre model with load transfer, gearbox, springs and impacts between oriented boxes.
const G = 9.81, clamp = (v, a, b) => Math.min(Math.max(v, a), b), mixed = (a, b, t) => a + (b - a) * t;

/** mass kg, power W, top m/s, drive = share of torque at the front axle, cg = height of the mass centre, front = weight share, stiff = spring rate, reach = share of power that gets to the road, calm = stability aid.
 *  gears, air = drag area m², turbo = flat torque, swap = seconds of a gear change. With `air` the top speed is held by electronics. */
const SETUP = {
  sedan: { mass: 1380, power: 92e3, reach: 0.84, top: 52, drive: 1, cg: 0.54, front: 0.58, stiff: 9.5, calm: 1, tyre: 0.99 },
  hatch: { mass: 1160, power: 80e3, reach: 0.84, top: 50, drive: 1, cg: 0.53, front: 0.6, stiff: 10, calm: 1, tyre: 0.98 },
  suv: { mass: 2050, power: 183e3, reach: 0.8, top: 59, drive: 0.42, cg: 0.68, front: 0.52, stiff: 8, calm: 1, tyre: 0.98 },
  brabus: { mass: 2650, power: 588e3, reach: 0.87, top: 66.7, drive: 0.4, cg: 0.8, front: 0.53, stiff: 7.9, calm: 0.9, tyre: 1.03, gears: 9, air: 1.6, turbo: true, swap: 0.12 },
  g63: { mass: 2640, power: 430e3, reach: 0.87, top: 61, drive: 0.4, cg: 0.8, front: 0.53, stiff: 7.6, calm: 0.9, tyre: 1, gears: 9, air: 1.6, turbo: true, swap: 0.13 },
  maybach: { mass: 2785, power: 410e3, reach: 0.84, top: 69.5, drive: 0.45, cg: 0.72, front: 0.52, stiff: 6.6, calm: 1, tyre: 1, gears: 9, air: 1.02, turbo: true, swap: 0.18 },
  priora: { mass: 1163, power: 72e3, reach: 0.84, top: 50.8, drive: 1, cg: 0.53, front: 0.61, stiff: 9, calm: 0.95, tyre: 0.93, gears: 5, swap: 0.3 },
  gle: { mass: 2220, power: 280e3, reach: 0.78, top: 69.5, drive: 0.42, cg: 0.67, front: 0.52, stiff: 8, calm: 1, tyre: 1, gears: 9, air: 0.86, turbo: true, swap: 0.16 },
  m5: { mass: 2435, power: 535e3, reach: 0.82, top: 69.5, drive: 0.38, cg: 0.52, front: 0.52, stiff: 11.5, calm: 0.75, tyre: 1.1, gears: 8, air: 0.74, turbo: true, swap: 0.1 },
  sport: { mass: 1520, power: 368e3, reach: 0.9, top: 82, drive: 0, cg: 0.46, front: 0.42, stiff: 13, calm: 0.7, tyre: 1.12 },
  van: { mass: 2900, power: 110e3, reach: 0.99, top: 39, drive: 0, cg: 0.95, front: 0.5, stiff: 7, calm: 1, tyre: 0.9 },
};

/** For the garage: horsepower and top speed in km/h. */
export const figures = type => SETUP[type] && { hp: Math.round(SETUP[type].power / 735.5), top: Math.round(SETUP[type].top * 3.6) };

/** Ready numbers of one car type. */
const made = {};
export function setup(type, s) {
  if (made[type]) return made[type];
  const q = SETUP[type] || SETUP.sedan, top = q.top, L = s.ax[1] - s.ax[0], b = L * q.front, a = L - b; // a: centre → front axle
  const first = Math.max(top * 0.2, 9), n = q.gears || 6, tall = top * (q.air ? 1.35 : 1.06), gears = Array.from({ length: n }, (_, i) => first * (tall / first) ** (i / (n - 1))); // red-line speed of each gear
  const rolling = q.mass * G * 0.013, drag = q.air ? 0.6 * q.air : (q.power * q.reach / top - rolling) / top ** 2;
  return made[type] = { ...q, L, a, b, gears, rolling, drag, inertia: q.mass * (s.L ** 2 + s.W ** 2) / 12 * 0.95, hl: s.L / 2, hw: s.W / 2 };
}

export const rest = { v: 0, lat: 0, yr: 0, slip: 0, steer: 0, delta: 0, pitch: 0, roll: 0, gear: 0, shift: 0, rpm: 0.15, pedal: 0, hold: 0, ax: 0, ay: 0, slide: 0, spin: 0, drift: 0, wag: 0, lean: 0, leanV: 0, dive: 0, diveV: 0, heave: 0, heaveV: 0, vy: 0, hand: false };

/** Tyre curve: grows, peaks near 10° and falls a little when sliding. */
const tyre = (a, soft) => Math.sin(1.45 * Math.atan(a * (soft ? 7.5 : 11)));
/** Torque over engine speed, 1 = red line; power peaks just below it. */
const torque = (x, turbo) => x > 1.03 ? 0 : turbo ? Math.min(1.3, 1 / x) * Math.min(0.72 + x, 1) : (1.2 + 0.9 * x - 1.05 * x * x) / 1.05;

/** One small step. `input`: gas −1…1, steer −1…1, hand, auto. `env`: grip of the surface, drag of deep snow or mud, snow 0…1, slope = rise per metre ahead. */
export function step(p, c, input, env, dt) {
  const { mass, a, b, L } = c, mu = env.grip * c.tyre, speed = Math.abs(p.v), dir = p.v < 0 ? -1 : 1, whole = Math.hypot(p.v, p.lat);

  // Buttons are on or off; a foot and a hand take a moment.
  const to = input.gas, quick = to * p.pedal < 0 || Math.abs(to) < Math.abs(p.pedal) ? 10 : to < 0 && p.v > 0 ? 7 : 4.5;
  p.pedal += clamp(to - p.pedal, -dt * quick, dt * quick);
  const gas = input.drift ? Math.max(p.pedal, 0.9) : p.pedal;

  // Steering: as much as the front tyres can use at this speed, plus the driver's natural counter-steer.
  const rate = (input.steer * p.steer < 0 || !input.steer ? 5.5 : 3.4) / (1 + speed * 0.025);
  p.steer += clamp(input.steer - p.steer, -dt * rate, dt * rate);
  const useful = Math.atan(L * mu * G / Math.max(speed * speed, 1)) + (env.snow > 0.5 ? 0.13 : 0.085);
  const lock = Math.min(0.54, useful, input.auto ? 0.58 / (1 + speed * 0.075) : 1), beta = p.v > 2 ? Math.atan2(p.lat, p.v) * Math.min((p.v - 2) / 3, 1) : 0;
  const delta = p.delta = clamp(p.steer * lock + beta * 0.75 * (input.hand ? 0.4 : 1), -0.6, 0.6);

  // Weight moves to the rear under power and to the nose under braking.
  const move = clamp(mass * p.ax * c.cg / L, -mass * G * 0.3, mass * G * 0.3), Nf = mass * G * b / L - move, Nr = mass * G * a / L + move;

  // Engine and brakes. After a stop the car waits a moment before it backs up (or sets off forward).
  let drive = 0, brake = 0;
  const ahead = gas > 0 && p.v > -0.4 && !(p.hold > 0 && p.v < 0.1), back = gas < 0 && p.v < 0.4 && !(p.hold > 0);
  if (gas && p.v * gas < 0 && speed > 0.4) p.hold = 0.3; else p.hold = gas ? p.hold - dt : 0;
  if (ahead || back) {
    const top = back ? Math.min(c.gears[0] * 0.75, 8.5) : c.gears[p.gear], x = speed / top, slip = speed < 4 ? Math.abs(gas) * 0.14 * (1 - speed / 4) : 0;
    p.rpm += (clamp(Math.max(x, 0.15 + slip) + p.spin * 0.12, 0, 1.03) - p.rpm) * Math.min(1, dt * 12);
    drive = gas * c.power * c.reach / top * torque(x, c.turbo) * (p.shift > 0 ? 0.15 : 1) * (c.air ? clamp((c.top - speed) * 1.5, 0, 1) : 1);
  } else {
    p.rpm += (clamp(speed / c.gears[p.gear], 0.14, 1) - p.rpm) * Math.min(1, dt * 8);
    brake = gas ? Math.abs(gas) * mass * 11.8 : Math.min(speed * 2, 1) * mass * (0.25 + 0.5 * p.rpm);
  }
  p.shift -= dt;
  if (p.shift <= 0 && !back) {
    const hard = gas > 0.7, x = speed / c.gears[p.gear];
    if (x > (hard ? 0.97 : 0.62) && p.gear < c.gears.length - 1) { p.gear++; p.shift = c.swap || 0.16; } else if (p.gear && !p.spin && speed < c.gears[p.gear - 1] * (hard ? 0.8 : 0.42)) { p.gear--; p.shift = 0.1; }
  }

  // Forces along each axle. Electronics hold them under the limit, leave more for steering in a bend and ease the throttle in a slide.
  const capF = mu * Nf, capR = mu * Nr, slipR = Math.atan2(p.lat - b * p.yr, Math.max(speed, 1.5)), bend = Math.abs(p.steer);
  const ease = input.hand || speed < 3 ? 1 : clamp(1 - (Math.abs(slipR) - 0.2 + 0.08 * c.calm) * 7, 0.1, 1), abs = 0.97 - 0.15 * bend;
  let Xf = drive * c.drive * ease, Xr = input.hand ? 0 : drive * (1 - c.drive) * ease;
  const over = Math.max(Math.abs(Xf) / capF, Math.abs(Xr) / capR);
  p.spin += (clamp((over - 1) * 2, 0, 1) - p.spin) * Math.min(1, dt * 15); if (p.spin < 0.02) p.spin = 0;
  Xf = clamp(Xf, -capF * (0.95 - 0.15 * bend), capF * (0.95 - 0.15 * bend)); Xr = clamp(Xr, -capR, capR * (0.96 - 0.26 * c.calm * bend - 0.12 * bend));
  const load = Nf / (Nf + Nr);
  Xf -= dir * Math.min(brake * load, capF * abs); Xr -= dir * Math.min(brake * (1 - load), capR * Math.max(abs - 0.06 - 0.3 * bend * c.calm - Math.abs(slipR) * 1.5, 0.25));

  // Side forces from slip angles, limited by what the axle already carries. Wheels locked by the handbrake just scrub against their motion.
  const cos = Math.cos(delta), sin = Math.sin(delta), side = p.lat + a * p.yr, soft = env.snow > 0.5;
  const af = Math.atan2(side * cos - p.v * sin, Math.max(Math.abs(p.v * cos + side * sin), 1.5)); // across and along the turned wheel
  const left = (cap, X) => Math.sqrt(Math.max(cap * cap - X * X, cap * cap * 0.12));
  const Yf = -left(capF, Xf) * tyre(af, soft);
  let Yr = -left(capR, Xr) * tyre(slipR, soft);
  if (input.hand) { const u = p.lat - b * p.yr, k = capR * 0.8 / Math.max(Math.hypot(p.v, u), 0.6); Xr = -k * p.v; Yr = -k * u; }

  const resist = dir * (c.drag * speed * speed + (c.rolling + env.drag * mass * (1 + speed * 0.12 + speed * speed * 0.006)) * Math.min(speed * 2, 1));
  const pull = -G * (env.slope || 0) * (gas || speed > 0.3 ? 1 : 0);
  let ax = (Xf * cos - Yf * sin + Xr - resist) / mass + pull, ay = (Yf * cos + Xf * sin + Yr) / mass;
  let turn = (a * (Yf * cos + Xf * sin) - b * Yr) / c.inertia;
  if (!input.hand && speed > 4) { // stability aid damps rotation the tyres cannot follow
    const most = mu * G / speed, fair = clamp(p.v * Math.tan(p.steer * lock) / L, -most, most), extra = p.yr - fair;
    const off = Math.atan2(p.lat, Math.max(p.v, 2)), loose = Math.max(Math.abs(off) - 0.13 - 0.1 * (1 - c.calm), 0) * Math.sign(off);
    turn += clamp((extra * p.yr > 0 ? -extra * 3.6 * c.calm : 0) + (p.v > 0 ? loose * 14 * c.calm : 0), -4.5 * mu, 4.5 * mu);
  }
  if (input.drift && p.v > -1) [ax, ay, turn] = drift(p, c, input, mu, dt, [ax, ay, turn]); else { p.drift *= Math.exp(-dt * 4); p.wag = 0; }
  const v0 = p.v;
  p.v += (ax + p.yr * p.lat) * dt; p.lat += (ay - p.yr * p.v) * dt; p.yr += turn * dt;
  if (v0 * p.v < 0 && (!drive || input.hand)) p.v = 0;
  // Crawling: wheels simply roll where they point.
  const k = input.drift ? 1 : clamp((whole - 1) / 3, 0, 1);
  if (k < 1) {
    const e = Math.min(1, dt * 14 * (1 - k)), yr = p.v * Math.tan(delta) / L, most = mu * G * dt * 1.5;
    p.yr += clamp((yr - p.yr) * e, -most, most); p.lat += clamp((yr * b - p.lat) * e, -most, most);
  }
  p.ax += (ax - p.ax) * Math.min(1, dt * 14); p.ay += (ay - p.ay) * Math.min(1, dt * 14);
  p.slide = whole > 2 ? Math.max(Math.abs(slipR), Math.abs(af) * 0.8) * (input.hand ? 1.3 : 1) : 0; p.slip = whole > 1 ? -Math.atan2(p.lat, Math.max(speed, 0.5)) : 0;

  p.x += (-Math.sin(p.yaw) * p.v - Math.cos(p.yaw) * p.lat) * dt;
  p.z += (-Math.cos(p.yaw) * p.v + Math.sin(p.yaw) * p.lat) * dt;
  p.yaw += p.yr * dt;
}

/** Held drift: the rear axle is kept spinning and sliding at an angle the steering asks for, the front wheels counter-steer by themselves.
 *  `p.drift` is that angle, positive when the nose points to the left of the way the car moves. Works for every drive layout. */
function drift(p, c, input, mu, dt, [ax, ay, turn]) {
  const fast = Math.hypot(p.v, p.lat), on = clamp((fast - 1.5) / 4, 0, 1), beta = fast > 1 ? Math.atan2(p.lat, Math.max(p.v, 0.3)) : 0, hold = mu * G;
  p.wag += dt;
  const want = input.steer ? input.steer * 0.66 : Math.abs(p.drift) > 0.3 ? p.drift : Math.sin(p.wag * 2.6) * 0.24; // no steering: a slide goes on, otherwise the tail wags
  p.drift += clamp(want - p.drift, -dt * 2.3, dt * 2.3);
  const arc = clamp(Math.abs(p.drift) * 2 - 0.35, 0, 1) * Math.sign(p.drift), side = Math.max(hold, 7) * 0.82 * arc * on, rate = clamp(side / Math.max(fast, 3), -1.7, 1.7);
  const push = input.gas < 0 ? input.gas * hold * 0.7 : Math.min(c.power * 0.62 / c.mass / Math.max(fast, 4), hold * 0.5) * clamp((Math.min(c.top, 24) - fast) / 6, 0, 1);
  const along = push - hold * (0.42 + Math.max(fast - 18, 0) * 0.02) * Math.abs(Math.sin(beta)) - c.drag * fast * fast / c.mass, across = rate * Math.max(fast, 1), cs = Math.cos(beta), sn = Math.sin(beta);
  const spin = clamp(rate + (beta + p.drift * on) * 4.2 - p.yr, -1.4, 1.4) * 9;
  p.delta = clamp(beta * 0.8 + p.steer * 0.12, -0.6, 0.6); p.spin += (1 - p.spin) * Math.min(1, dt * 8);
  const t = on; return [mixed(ax, along * cs - across * sn, t), mixed(ay, along * sn + across * cs, t), mixed(turn, spin, t)];
}

/** Body on springs. `wheels` holds the ground height under each wheel: front right, front left, rear right, rear left. */
export function springs(p, c, wheels, dt) {
  const [fr, fl, rr, rl] = wheels, w = c.stiff, z = 0.42, n = Math.ceil(dt / 0.009), d = dt / n;
  const dive = clamp(p.ax * 0.05 / w, -0.06, 0.06) + (fr + fl - rr - rl) / 2 / c.L, lean = clamp(-p.ay * c.cg * 0.085 / w, -0.085, 0.085) + (fr + rr - fl - rl) / 2 / 1.6, heave = (fr + fl + rr + rl) / 4;
  const go = (x, v, to) => { p[v] += ((to - p[x]) * w * w - 2 * z * w * p[v]) * d; p[x] += p[v] * d; };
  for (let i = 0; i < n; i++) { go('dive', 'diveV', dive); go('lean', 'leanV', lean); go('heave', 'heaveV', heave); }
  p.heave = clamp(p.heave, -0.1, 0.12);
}

// ---------------------------------------------------------------- impacts
// A body: { x, z, yaw, hl, hw: half length and width, vx, vz, w: turn rate, mass, inertia }; mass Infinity stands still.

/** The driven car as a body, and back. */
export const body = (p, c) => { const s = Math.sin(p.yaw), k = Math.cos(p.yaw); return { x: p.x, z: p.z, yaw: p.yaw, hl: c.hl, hw: c.hw, vx: -s * p.v - k * p.lat, vz: -k * p.v + s * p.lat, w: p.yr, mass: c.mass, inertia: c.inertia }; };
export function take(p, q) {
  const s = Math.sin(p.yaw), k = Math.cos(p.yaw), v = -s * q.vx - k * q.vz, lat = -k * q.vx + s * q.vz, dv = v - p.v, dl = lat - p.lat;
  p.leanV -= clamp(dl * 0.06, -0.8, 0.8); p.diveV += clamp(dv * 0.05, -0.8, 0.8); // the body rocks on its springs
  p.x = q.x; p.z = q.z; p.v = v; p.lat = lat; p.yr = q.w;
}

const corners = q => { const s = Math.sin(q.yaw), k = Math.cos(q.yaw); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [q.x - s * i * q.hl + k * j * q.hw, q.z - k * i * q.hl - s * j * q.hw]); };
const within = (q, x, z) => { const s = Math.sin(q.yaw), k = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z; return Math.abs(dx * s + dz * k) <= q.hl + 1e-6 && Math.abs(dx * k - dz * s) <= q.hw + 1e-6; };

/** Overlap of two boxes: normal from B to A, depth and touching point; null when apart. */
export function overlap(A, B) {
  const dx = A.x - B.x, dz = A.z - B.z, far = A.hl + A.hw + B.hl + B.hw;
  if (dx * dx + dz * dz > far * far) return null;
  const c = Math.cos(A.yaw - B.yaw), s = Math.abs(Math.sin(A.yaw - B.yaw)), k = Math.abs(c), rvx = A.vx - B.vx, rvz = A.vz - B.vz;
  let best = null, score = 1e9;
  for (const [q, o] of [[A, B], [B, A]]) for (const along of [1, 0]) {
    const sin = Math.sin(q.yaw), cos = Math.cos(q.yaw); let nx = along ? -sin : cos, nz = along ? -cos : -sin;
    const reach = (along ? q.hl : q.hw) + (along ? k * o.hl + s * o.hw : s * o.hl + k * o.hw), d = dx * nx + dz * nz, depth = reach - Math.abs(d);
    if (depth <= 0) return null;
    if (d < 0) { nx = -nx; nz = -nz; }
    const t = depth / Math.max(-(rvx * nx + rvz * nz), 0.6); // the side that was crossed last is the one that was hit
    if (t < score) { score = t; best = { nx, nz, depth }; }
  }
  const pts = [...corners(A).filter(q => within(B, q[0], q[1])), ...corners(B).filter(q => within(A, q[0], q[1]))];
  best.px = pts.length ? pts.reduce((v, q) => v + q[0], 0) / pts.length : (A.x + B.x) / 2; best.pz = pts.length ? pts.reduce((v, q) => v + q[1], 0) / pts.length : (A.z + B.z) / 2;
  return best;
}

/** Overlap of a box with an upright post of radius r. */
export function post(A, x, z, r) {
  const s = Math.sin(A.yaw), k = Math.cos(A.yaw), dx = x - A.x, dz = z - A.z, f = -dx * s - dz * k, g = dx * k - dz * s; // post ahead (f) and to the right (g)
  if (Math.abs(f) > A.hl + r || Math.abs(g) > A.hw + r) return null;
  const cf = clamp(f, -A.hl, A.hl), cg = clamp(g, -A.hw, A.hw), ef = f - cf, eg = g - cg, d = Math.hypot(ef, eg);
  let nf, ng, depth;
  if (d > 1e-6) { if (d >= r) return null; nf = -ef / d; ng = -eg / d; depth = r - d; } else {
    const v = -A.vx * s - A.vz * k, u = A.vx * k - A.vz * s, sf = Math.sign(f) || 1, sg = Math.sign(g) || 1, a = A.hl + r - Math.abs(f), b = A.hw + r - Math.abs(g);
    if (a / Math.max(v * sf, 0.6) < b / Math.max(u * sg, 0.6)) { nf = -sf; ng = 0; depth = a; } else { nf = 0; ng = -sg; depth = b; }
  }
  return { nx: -nf * s + ng * k, nz: -nf * k - ng * s, depth, px: A.x - cf * s + cg * k, pz: A.z - cf * k - cg * s };
}

/** Separates two touching bodies and exchanges momentum with friction. `B` may be null: a wall. Returns the speed of the hit. */
export function strike(A, B, hit, bounce = 0.15, rub = 0.4) {
  const { nx, nz, depth, px, pz } = hit, ia = 1 / A.mass, ib = B ? 1 / B.mass : 0, ja = 1 / A.inertia, jb = B ? 1 / B.inertia : 0, part = depth / (ia + ib);
  A.x += nx * part * ia; A.z += nz * part * ia; if (B) { B.x -= nx * part * ib; B.z -= nz * part * ib; }
  const ax = px - A.x, az = pz - A.z, bx = B ? px - B.x : 0, bz = B ? pz - B.z : 0;
  const ux = A.vx + A.w * az - (B ? B.vx + B.w * bz : 0), uz = A.vz - A.w * ax - (B ? B.vz - B.w * bx : 0), vn = ux * nx + uz * nz;
  if (vn >= 0) return 0;
  const soft = (x, z) => ia + ib + (az * x - ax * z) ** 2 * ja + (bz * x - bx * z) ** 2 * jb, J = -(1 + bounce * clamp((-vn - 1) / 4, 0, 1)) * vn / soft(nx, nz);
  const T = clamp((ux * nz - uz * nx) / soft(-nz, nx), -rub * J, rub * J), fx = nx * J - nz * T, fz = nz * J + nx * T;
  A.vx += fx * ia; A.vz += fz * ia; A.w += (az * fx - ax * fz) * ja;
  if (B) { B.vx -= fx * ib; B.vz -= fz * ib; B.w -= (bz * fx - bx * fz) * jb; }
  return -vn;
}

/** A pushed car without a driver: slides and turns until its tyres stop it. False once it stands. */
export function glide(q, mu, dt) {
  const n = Math.ceil(dt / 0.01), d = dt / n, arm = q.hl * 0.6;
  for (let i = 0; i < n; i++) {
    const s = Math.sin(q.yaw), k = Math.cos(q.yaw); let fx = 0, fz = 0, m = 0;
    for (const e of [1, -1]) {
      const rx = -s * arm * e, rz = -k * arm * e, ux = q.vx + q.w * rz, uz = q.vz - q.w * rx, f = -ux * s - uz * k, g = ux * k - uz * s, h = -q.mass * G * mu / 2 / Math.max(Math.hypot(f, g), 0.5);
      const X = h * f * 0.5, Y = h * g, gx = -X * s + Y * k, gz = -X * k - Y * s; // wheels roll easier than they scrub
      fx += gx; fz += gz; m += rz * gx - rx * gz;
    }
    q.vx += fx / q.mass * d; q.vz += fz / q.mass * d; q.w += m / q.inertia * d;
    q.x += q.vx * d; q.z += q.vz * d; q.yaw += q.w * d;
  }
  if (Math.hypot(q.vx, q.vz) > 0.08 || Math.abs(q.w) > 0.05) return true;
  q.vx = q.vz = q.w = 0; return false;
}
