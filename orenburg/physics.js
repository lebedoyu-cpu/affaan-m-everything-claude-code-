// Car dynamics: two-axle tyre model with load transfer, gearbox, springs and impacts.
const G = 9.81, clamp = (v, a, b) => Math.min(Math.max(v, a), b), mixed = (a, b, t) => a + (b - a) * t;

/** mass kg, power W, drive = share of torque at the front axle, cg = height of the mass centre, front = weight share, stiff = spring rate, calm = stability aid. */
const SETUP = {
  sedan: { mass: 1380, power: 92e3, drive: 1, cg: 0.54, front: 0.58, stiff: 9.5, calm: 1, tyre: 1 },
  hatch: { mass: 1160, power: 80e3, drive: 1, cg: 0.53, front: 0.6, stiff: 10, calm: 1, tyre: 0.98 },
  suv: { mass: 2150, power: 183e3, drive: 0.42, cg: 0.68, front: 0.52, stiff: 8, calm: 1, tyre: 1 },
  g63: { mass: 2640, power: 430e3, drive: 0.4, cg: 0.8, front: 0.53, stiff: 7.6, calm: 0.8, tyre: 1.02 },
  sport: { mass: 1520, power: 368e3, drive: 0, cg: 0.46, front: 0.42, stiff: 13, calm: 0.55, tyre: 1.12 },
  van: { mass: 2900, power: 110e3, drive: 0, cg: 0.95, front: 0.5, stiff: 7, calm: 1, tyre: 0.92 },
};
const GEARS = 6;

/** Ready numbers of one car type. */
const made = {};
export function setup(type, s) {
  if (made[type]) return made[type];
  const q = SETUP[type] || SETUP.sedan, L = s.ax[1] - s.ax[0], b = L * q.front, a = L - b; // a: centre → front axle
  const first = Math.max(s.top * 0.2, 9), gears = Array.from({ length: GEARS }, (_, i) => first * (s.top * 1.06 / first) ** (i / (GEARS - 1)));
  const rolling = q.mass * G * 0.013, drag = (q.power * 0.92 / s.top - rolling) / s.top ** 2;
  return made[type] = { ...q, L, a, b, gears, rolling, drag, inertia: q.mass * (s.L ** 2 + s.W ** 2) / 12 * 0.95, half: s.L / 2 };
}

export const rest = { v: 0, lat: 0, yr: 0, slip: 0, steer: 0, delta: 0, pitch: 0, roll: 0, gear: 0, shift: 0, rpm: 0.15, ax: 0, ay: 0, slide: 0, spin: 0, lean: 0, leanV: 0, dive: 0, diveV: 0, heave: 0, heaveV: 0, vy: 0 };

/** Tyre curve: grows, peaks near 7° and falls a little when sliding. */
const tyre = (a, soft) => Math.sin(1.45 * Math.atan(a * (soft ? 7.5 : 11)));
/** Torque over engine speed, 1 = red line. */
const torque = x => x > 1.03 ? 0 : 1.05 + x - 0.9 * x * x;

/** One small step. `input`: gas −1…1, steer −1…1, hand, auto. `env`: grip of the surface, drag of deep snow or mud, snow 0…1. */
export function step(p, c, input, env, dt) {
  const { mass, a, b, L } = c, mu = env.grip * c.tyre, speed = Math.abs(p.v), dir = p.v < 0 ? -1 : 1;

  // Steering: as much as the front tyres can use at this speed, plus the driver's natural counter-steer.
  const rate = (input.steer * p.steer < 0 || !input.steer ? 5.5 : 3.4) / (1 + speed * 0.025);
  p.steer += clamp(input.steer - p.steer, -dt * rate, dt * rate);
  const useful = Math.atan(L * mu * G / Math.max(speed * speed, 1)) + (env.snow > 0.5 ? 0.13 : 0.095);
  const lock = Math.min(0.6, useful, input.auto ? 0.58 / (1 + speed * 0.075) : 1), beta = speed > 3 ? Math.atan2(p.lat, speed) : 0;
  const delta = p.delta = clamp(p.steer * lock + (p.v > 4 ? beta * 0.7 * (input.hand ? 0.5 : 1) : 0), -0.62, 0.62);

  // Weight moves to the rear under power and to the nose under braking.
  const move = clamp(mass * p.ax * c.cg / L, -mass * G * 0.3, mass * G * 0.3), Nf = mass * G * b / L - move, Nr = mass * G * a / L + move;

  // Engine and brakes.
  let drive = 0, brake = 0;
  const reverse = input.gas < 0 && p.v < 0.4, want = Math.abs(input.gas);
  if (input.gas > 0 && p.v > -0.4 || reverse) {
    const top = reverse ? 7.5 : c.gears[p.gear], x = speed / top;
    p.rpm += (clamp(Math.max(x, 0.16 + want * 0.14 * (speed < 4)), 0, 1.03) - p.rpm) * Math.min(1, dt * 12);
    drive = (reverse ? -1 : 1) * want * c.power / (reverse ? c.gears[0] : top) * torque(x) * (p.shift > 0 ? 0.15 : 1);
  } else {
    p.rpm += (clamp(speed / c.gears[p.gear], 0.14, 1) - p.rpm) * Math.min(1, dt * 8);
    if (input.gas) brake = want * mass * 10.5; else brake = Math.min(speed, 1) * mass * (0.25 + 0.5 * p.rpm);
  }
  p.shift -= dt;
  if (p.shift <= 0 && !reverse) {
    const x = speed / c.gears[p.gear], up = input.gas > 0.7 ? 0.97 : 0.62;
    if (x > up && p.gear < GEARS - 1) { p.gear++; p.shift = 0.16; } else if (p.gear && speed < c.gears[p.gear - 1] * (input.gas > 0.7 ? 0.8 : 0.42)) { p.gear--; p.shift = 0.1; }
  }

  // Forces along each axle; electronics hold them just under the limit, the handbrake locks the rear wheels.
  const capF = mu * Nf, capR = mu * Nr, slack = mixed(1.25, 0.93, c.calm);
  let Xf = drive * c.drive, Xr = drive * (1 - c.drive);
  p.spin = Math.max(Math.abs(Xf) / capF, Math.abs(Xr) / capR) > 1.05 ? 1 : 0;
  Xf = clamp(Xf, -capF * 0.9, capF * 0.9); Xr = clamp(Xr, -capR * slack, capR * slack);
  Xf -= dir * Math.min(brake * 0.64, capF * 0.92); Xr -= dir * Math.min(brake * 0.36, capR * 0.85);
  if (input.hand) Xr = -dir * capR * 0.75 * Math.min(speed, 1);

  // Side forces from slip angles, limited by what the axle already carries.
  const flow = Math.max(speed, 1.2), af = Math.atan2(p.lat + a * p.yr, flow) - delta * dir, ar = Math.atan2(p.lat - b * p.yr, flow);
  const left = (cap, X) => Math.sqrt(Math.max(cap * cap - X * X, cap * cap * 0.12)), soft = env.snow > 0.5;
  const Yf = -left(capF, Xf) * tyre(af, soft), Yr = -left(capR, Xr) * tyre(ar, soft) * (input.hand ? 0.55 : 1);

  const cos = Math.cos(delta), sin = Math.sin(delta), resist = dir * (c.drag * speed * speed + (c.rolling + env.drag * mass * (1 + speed * 0.12)) * Math.min(speed * 2, 1));
  const ax = (Xf * cos - Yf * sin + Xr - resist) / mass, ay = (Yf * cos + Xf * sin + Yr) / mass;
  let turn = (a * (Yf * cos + Xf * sin) - b * Yr) / c.inertia;
  if (!input.hand && speed > 5) { // stability aid damps rotation the tyres cannot follow
    const fair = clamp(p.v * Math.tan(p.steer * lock) / L, -mu * G / speed, mu * G / speed), over = p.yr - fair;
    if (over * p.yr > 0) turn -= over * 3.4 * c.calm;
  }
  const v0 = p.v;
  p.v += (ax + p.yr * p.lat) * dt; p.lat += (ay - p.yr * p.v) * dt; p.yr += turn * dt;
  if (v0 * p.v < 0 && (!drive || input.hand)) p.v = 0;
  // Crawling: wheels simply roll where they point.
  const k = clamp((speed - 1) / 3, 0, 1), roll = p.v * Math.tan(delta) / L;
  if (k < 1) { const e = Math.min(1, dt * 14 * (1 - k)); p.yr += (roll - p.yr) * e; p.lat += (roll * b - p.lat) * e; }
  p.ax += (ax - p.ax) * Math.min(1, dt * 14); p.ay += (ay - p.ay) * Math.min(1, dt * 14);
  p.slide = speed > 2 ? Math.max(Math.abs(ar), Math.abs(af) * 0.8) : 0; p.slip = speed > 1 ? -Math.atan2(p.lat, speed) : 0;

  p.x += (-Math.sin(p.yaw) * p.v - Math.cos(p.yaw) * p.lat) * dt;
  p.z += (-Math.cos(p.yaw) * p.v + Math.sin(p.yaw) * p.lat) * dt;
  p.yaw += p.yr * dt;
}

/** Body on springs. `wheels` holds the ground height under each wheel: front right, front left, rear right, rear left. */
export function springs(p, c, wheels, dt) {
  const [fr, fl, rr, rl] = wheels, w = c.stiff, z = 0.42;
  const dive = clamp(p.ax * 0.05 / w, -0.06, 0.06) + (fr + fl - rr - rl) / 2 / c.L, lean = clamp(-p.ay * c.cg * 0.085 / w, -0.085, 0.085) + (fr + rr - fl - rl) / 2 / 1.6, heave = (fr + fl + rr + rl) / 4;
  const go = (x, v, to) => { p[v] += ((to - p[x]) * w * w - 2 * z * w * p[v]) * dt; p[x] += p[v] * dt; };
  go('dive', 'diveV', dive); go('lean', 'leanV', lean); go('heave', 'heaveV', heave);
  p.heave = clamp(p.heave, -0.1, 0.12);
}

/** Impact at point (rx, rz) from the centre against a surface with normal (nx, nz). Returns the speed of the hit. */
export function impact(p, c, nx, nz, rx, rz, { bounce = 0.18, rub = 0.35, other = 0, ox = 0, oz = 0 } = {}) {
  const s = Math.sin(p.yaw), k = Math.cos(p.yaw);
  let vx = -s * p.v - k * p.lat, vz = -k * p.v + s * p.lat;
  const ux = vx + p.yr * rz - ox, uz = vz - p.yr * rx - oz, vn = ux * nx + uz * nz;
  if (vn >= 0) return 0;
  const arm = (x, z) => 1 / c.mass + other + (rz * x - rx * z) ** 2 / c.inertia, J = -(1 + bounce * Math.min(1, -vn / 4)) * vn / arm(nx, nz);
  const tx = -nz, tz = nx, T = clamp(-(ux * tx + uz * tz) / arm(tx, tz), -rub * J, rub * J), fx = nx * J + tx * T, fz = nz * J + tz * T;
  vx += fx / c.mass; vz += fz / c.mass; p.yr = clamp(p.yr + (rz * fx - rx * fz) / c.inertia, -4, 4);
  p.v = -s * vx - k * vz; p.lat = -k * vx + s * vz;
  p.hit = [fx, fz]; p.leanV += clamp((k * fx - s * fz) / c.mass * 0.06, -0.8, 0.8); p.diveV -= clamp(Math.abs(s * fx + k * fz) / c.mass * 0.05, 0, 0.8);
  return -vn;
}
