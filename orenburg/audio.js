// Sound made by calculation, without recordings. Every car has its own exhaust: pulses in firing order go through pipes and silencers.
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), TAU = Math.PI * 2, RATE = 32000;

/**
 * red, idle: rev range. cyl: bank of each cylinder in firing order (one even step per firing). bank: loudness of both exhaust exits, lag: ms between them.
 * pipe: metres to the first reflection, back: its strength. tau: ms of a pulse, rasp: gas noise in it, uneven: differences between cylinders.
 * tone: [Hz, dB, Q] of the body, dull: low-pass Hz at idle and at full load, grit: overdrive. loud, turbo (whistle), pops, crack (upshift), lope (uneven idle), air (intake noise).
 */
const V8 = [0, 1, 0, 0, 1, 0, 1, 1]; // 1-5-4-2-6-3-7-8 on a cross-plane crank: each bank fires unevenly, which makes the burble
const CARS = {
  g63: { red: 7000, idle: 650, cyl: V8, bank: [1, 0.72], lag: 0.45, pipe: 1.3, back: 0.5, tau: 1.9, rasp: 0.34, uneven: 0.16, tone: [[78, 8, 1.1], [165, 5, 1.2], [420, 3, 1]], dull: [900, 3600], grit: 2.2, loud: 1, turbo: 0.3, pops: 1, crack: 0.5, lope: 1, air: 0.5 },
  brabus: { red: 7000, idle: 620, cyl: V8, bank: [1, 0.66], lag: 0.45, pipe: 1.5, back: 0.55, tau: 1.9, rasp: 0.38, uneven: 0.18, tone: [[66, 10, 1.1], [145, 6, 1.2], [420, 4, 1]], dull: [860, 3900], grit: 2.5, loud: 1.15, turbo: 0.36, pops: 1.3, crack: 0.8, lope: 1.1, air: 0.5 },
  maybach: { red: 6500, idle: 600, cyl: V8, bank: [1, 0.88], lag: 0.2, pipe: 2.6, back: 0.25, tau: 2.3, rasp: 0.1, uneven: 0.07, tone: [[70, 5, 1], [140, 2, 1]], dull: [340, 1250], grit: 0.9, loud: 0.42, turbo: 0.14, pops: 0, crack: 0, lope: 0.4, air: 0.2 },
  priora: { red: 6200, idle: 850, cyl: [0, 0, 0, 0], bank: [1, 0], lag: 0, pipe: 1.9, back: 0.62, tau: 1.15, rasp: 0.62, uneven: 0.2, tone: [[125, 5, 3], [310, 4, 2], [1150, 7, 1.6], [2300, 4, 2]], dull: [2100, 4800], grit: 2.6, loud: 0.72, turbo: 0, pops: 0.12, crack: 0, lope: 0.55, air: 0.9 },
  gle: { red: 6250, idle: 620, cyl: [0, 0, 0, 0, 0, 0], bank: [1, 0], lag: 0, pipe: 2.2, back: 0.3, tau: 2.1, rasp: 0.13, uneven: 0.05, tone: [[110, 3, 1], [260, 3, 1.2]], dull: [480, 1700], grit: 1, loud: 0.5, turbo: 0.3, pops: 0, crack: 0.08, lope: 0.15, air: 0.35 },
  m5: { red: 7200, idle: 680, cyl: [0, 1, 0, 1, 0, 1, 0, 1], bank: [1, 0.8], lag: 0.5, pipe: 0.85, back: 0.55, tau: 1.05, rasp: 0.4, uneven: 0.09, tone: [[150, 3, 1], [380, 6, 1.3], [900, 5, 1.2], [2100, 3, 1.5]], dull: [1200, 5600], grit: 3, loud: 0.95, turbo: 0.42, pops: 0.8, crack: 1, lope: 0.5, air: 0.6, hum: 0.35 }, // manifold joins the banks: even pulses
  sedan: { red: 6400, idle: 780, cyl: [0, 0, 0, 0], bank: [1, 0], lag: 0, pipe: 2.3, back: 0.35, tau: 1.9, rasp: 0.2, uneven: 0.08, tone: [[120, 3, 1.5], [420, 3, 1.5]], dull: [650, 2100], grit: 1.2, loud: 0.5, turbo: 0, pops: 0, crack: 0, lope: 0.25, air: 0.5 },
  hatch: { red: 6600, idle: 820, cyl: [0, 0, 0, 0], bank: [1, 0], lag: 0, pipe: 1.6, back: 0.45, tau: 1.5, rasp: 0.3, uneven: 0.1, tone: [[190, 4, 2], [700, 4, 1.6]], dull: [900, 2900], grit: 1.6, loud: 0.52, turbo: 0, pops: 0, crack: 0, lope: 0.3, air: 0.7 },
  suv: { red: 6300, idle: 660, cyl: [0, 1, 0, 1, 0, 1], bank: [1, 0.8], lag: 0.5, pipe: 1.8, back: 0.4, tau: 2, rasp: 0.2, uneven: 0.09, tone: [[95, 5, 1.2], [240, 4, 1.3]], dull: [620, 2200], grit: 1.4, loud: 0.58, turbo: 0, pops: 0, crack: 0, lope: 0.35, air: 0.5 },
  sport: { red: 8400, idle: 900, cyl: [0, 1, 0, 1, 0, 1], bank: [1, 0.9], lag: 0.25, pipe: 0.7, back: 0.6, tau: 0.8, rasp: 0.36, uneven: 0.08, tone: [[260, 4, 1.4], [620, 6, 1.4], [1700, 6, 1.5]], dull: [1500, 7000], grit: 2.6, loud: 0.9, turbo: 0, pops: 0.6, crack: 0.5, lope: 0.4, air: 1 },
  van: { red: 4300, idle: 800, cyl: [0, 0, 0, 0], bank: [1, 0], lag: 0, pipe: 2.4, back: 0.3, tau: 1.5, rasp: 0.5, uneven: 0.17, tone: [[90, 4, 1.3], [1400, 8, 1.1], [2900, 5, 1.4]], dull: [2600, 3000], grit: 1.3, loud: 0.62, turbo: 0.32, pops: 0, crack: 0, lope: 0.4, air: 0.3 }, // diesel: the knock stays at idle
};
const profile = type => Object.hasOwn(CARS, type) ? CARS[type] : CARS.sedan;
export const voices = Object.keys(CARS);

// ---------------------------------------------------------------- building sound

const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Second-order filter over a loop: runs round twice so that the end meets the start. */
function filter(x, kind, f, db = 0, Q = 0.7, loop = true) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, c = Math.cos(w), al = Math.sin(w) / 2 / Q, A = 10 ** (db / 40); let b0, b1, b2, a0, a1, a2;
  if (kind === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (kind === 'high') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (kind === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let p = 0, q = 0;
  for (let r = loop ? 0 : 1; r < 2; r++) for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + p; p = b1 * v - a1 * y + q; q = b2 * v - a2 * y; if (r) x[i] = y; }
  return x;
}
const level = (x, rms) => { let e = 0, m = 0; for (const v of x) e += v * v; const k = rms / (Math.sqrt(e / x.length) || 1); for (const v of x) m = Math.max(m, Math.abs(v)); const g = Math.min(k, 0.95 / (m || 1)); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };

/** A loop of the exhaust at one engine speed: whole cycles of two turns, `load` 0 (foot off) or 1. */
export function exhaust(c, rpm, load, seed = 1) {
  const R = dice(seed * 977 + Math.round(rpm) + load * 31), cycle = 120 / rpm, laps = Math.max(3, Math.round(0.95 / cycle)), N = Math.round(laps * cycle * RATE), n = c.cyl.length, out = new Float32Array(N), slow = clamp(1 - (rpm - c.idle) / 1800, 0, 1);
  const own = c.cyl.map(() => 1 + (R() * 2 - 1) * c.uneven), late = c.cyl.map(() => R() * c.uneven * 0.0012), tau = c.tau / 1000 * (load ? 1 : 1.35) * RATE * (1 - 0.35 * clamp(rpm / c.red, 0, 1));
  for (const bank of [0, 1]) {
    if (!c.bank[bank]) continue;
    const x = new Float32Array(N), reach = Math.ceil(tau * 9);
    for (let k = 0; k < laps; k++) for (let i = 0; i < n; i++) {
      if (c.cyl[i] !== bank) continue;
      const shake = (R() * 2 - 1) * (0.004 + 0.012 * slow * c.lope) / n, at = ((k + i / n + shake) * cycle + late[i] + bank * c.lag / 1000) * RATE, amp = own[i] * (1 + (R() * 2 - 1) * (0.08 + 0.3 * slow * c.lope + (load ? 0 : 0.18))), from = Math.ceil(at);
      for (let j = 0; j < reach; j++) { const t = (from + j - at) / tau, e = t * Math.exp(1 - t); x[((from + j) % N + N) % N] += amp * (e - 0.32 * (t / 2.6) * Math.exp(1 - t / 2.6) + (R() * 2 - 1) * c.rasp * e); }
    }
    // The open end of the pipe sends the pulse back upside down, a little duller each time.
    const d = Math.round(2 * c.pipe / 460 * RATE), y = new Float32Array(N); let s = 0;
    for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { s += (y[(i - d % N + N) % N] - s) * 0.45; y[i] = x[i] - c.back * s; }
    for (let i = 0; i < N; i++) out[i] += y[i] * c.bank[bank];
  }
  filter(out, 'high', 28);
  for (const [f, db, Q] of c.tone) filter(out, 'peak', f, db, Q);
  level(out, 0.3); const g = c.grit * (load ? 1 : 0.6); for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] * g * 1.6) / g;
  const dull = c.dull[0] + (c.dull[1] - c.dull[0]) * (load ? 0.45 + 0.55 * rpm / c.red : 0.35 * rpm / c.red); filter(out, 'low', dull); filter(out, 'low', dull * 1.5); filter(out, 'high', 30);
  return level(out, 0.2);
}

/** One pop in the exhaust. */
function pop(c, R, hard) {
  const x = new Float32Array(Math.round(RATE * 0.22)); for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] = (R() * 2 - 1) * Math.exp(-t * (hard ? 75 : 50)) + 0.4 * Math.sin(TAU * (c.tone[0][0] * 1.4) * t) * Math.exp(-t * 32); }
  for (const [f, db, Q] of c.tone) filter(x, 'peak', f, db * 0.4, Q, false); filter(x, 'low', hard ? 7500 : 4200, 0, 0.7, false); level(x, 0.3); for (let i = 0; i < 200; i++) x[x.length - 1 - i] *= i / 200; return x;
}
function starter(R) { // whir of the starter motor, pulled down at every compression
  const x = new Float32Array(Math.round(RATE * 0.7)); let a = 0;
  for (let i = 0; i < x.length; i++) { const t = i / RATE, w = 0.5 + 0.5 * Math.cos(TAU * 8.5 * t); a += TAU * (265 - 75 * w) / RATE; x[i] = (Math.sin(a) + 0.5 * Math.sin(a * 2.02) + 0.3 * Math.sin(a * 7) + (R() - 0.5) * 0.7) * (0.6 + 0.4 * w) * Math.min(1, t * 40, (0.7 - t) * 12); }
  return level(filter(x, 'band', 900, 0, 0.5, false), 0.16);
}
const hiss = (R, s) => { const x = new Float32Array(RATE * s); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; return x; };
function crunch(R) { // grains of snow breaking under the tread
  const N = RATE * 2, x = new Float32Array(N); for (let k = 0; k < 620; k++) { const a = Math.floor(R() * N), l = 40 + R() * 260, g = R() ** 3; for (let i = 0; i < l * 5; i++) x[(a + i) % N] += (R() * 2 - 1) * g * Math.exp(-i / l); }
  return level(filter(filter(x, 'high', 350), 'low', 4200), 0.2);
}
function squeal(R) { // stick-slip of the tread: wandering tones
  const N = RATE * 2, x = new Float32Array(N); for (const [f, g] of [[820, 1], [1090, 0.7], [1660, 0.35], [2450, 0.2]]) { const w = [1, 2, 3, 5, 7, 11].map(k => [k, R() * TAU, (R() * 9 + 3) / k]), a = Math.round(f * 2) / 2; for (let i = 0; i < N; i++) { const t = i / RATE; let p = TAU * a * t; for (const [k, o, d] of w) p += d * Math.sin(TAU * k / 2 * t + o); x[i] += g * Math.sin(p); } }
  return level(x, 0.2);
}
function blades(R) { // two-blade rotor and a turbine
  const N = RATE, x = new Float32Array(N), y = hiss(R, 1); filter(y, 'low', 900); filter(y, 'high', 60);
  for (let i = 0; i < N; i++) { const t = i / RATE, h = (t * 13) % 1, slap = Math.exp(-h * 9); x[i] = y[i] * (0.35 + 1.9 * slap) + 0.9 * Math.sin(TAU * 78 * t) * slap + 0.05 * Math.sin(TAU * 2240 * t) + 0.035 * Math.sin(TAU * 3360 * t + Math.sin(TAU * 13 * t)); }
  return level(x, 0.2);
}

// ---------------------------------------------------------------- playing

const STEPS = [0, 0.1, 0.22, 0.38, 0.56, 0.77, 1]; // engine speeds of the loops, as a share of the range
/** All sounds of driving on one audio context; also used for rendering to a file. */
export class Engine {
  constructor(ctx, out) {
    const R = this.R = dice(5); this.ctx = ctx; this.out = ctx.createGain(); this.out.connect(out); this.made = {}; this.jobs = []; this.spool = 0; this.load = 0; this.rpm = 0; this.gear = 0; this.last = 0; this.start = -9;
    this.noise = this.#buffer(hiss(R, 2));
    const src = b => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }, chain = (s, ...f) => { const g = ctx.createGain(); g.gain.value = 0; let a = s; for (const [type, hz, q] of f) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; if (q) n.Q.value = q; a.connect(n); a = n; g.tone ||= n; } a.connect(g); g.connect(this.out); return g; }, hum = type => { const o = ctx.createOscillator(); o.type = type; o.start(); return o; };
    const n = src(this.noise);
    this.wind = chain(n, ['lowpass', 500]); this.roll = chain(n, ['bandpass', 190, 0.6]); this.wet = chain(n, ['highpass', 2600]); this.intake = chain(n, ['bandpass', 700, 1.1]); this.blow = chain(n, ['bandpass', 2400, 0.9]);
    this.snowSrc = src(this.#buffer(crunch(R))); this.snow = chain(this.snowSrc); this.squealSrc = src(this.#buffer(squeal(R))); this.squeal = chain(this.squealSrc);
    this.whistle = chain(this.turboOsc = hum('sine'), ['highpass', 1500]); this.electric = chain(this.motor = hum('triangle'), ['lowpass', 2400]);
    this.rotorSrc = src(this.#buffer(blades(R))); this.rotor = chain(this.rotorSrc); this.crank = this.#buffer(starter(R));
  }
  #buffer(x) { const b = this.ctx.createBuffer(1, x.length, RATE); b.getChannelData(0).set(x); return b; }

  /** Loops of one car. Built one by one so that the picture does not stop; the first two are enough to idle. */
  #build(type, all) {
    if (this.made[type]) return this.made[type];
    const c = profile(type), rpms = STEPS.map(s => c.idle + (c.red - c.idle) * s), set = this.made[type] = { c, rpms, on: [], off: [], pops: [0, 1, 2, 3].map(i => this.#buffer(pop(c, this.R, i > 1))), ready: 0 };
    const one = (i, on) => { set[on ? 'on' : 'off'][i] = this.#buffer(exhaust(c, rpms[i], on)); if (on) set.ready = i + 1; };
    for (let i = 0; i < rpms.length; i++) for (const on of [0, 1]) if (all || !i) one(i, on); else this.jobs.push(() => one(i, on));
    const keep = Object.keys(this.made); if (keep.length > 3) delete this.made[keep.find(k => k !== type && k !== this.type)];
    return set;
  }
  #take(type, all) {
    const { ctx } = this, t = ctx.currentTime;
    for (const l of this.layers || []) { l.gain.gain.setTargetAtTime(0, t, 0.05); l.src.stop(t + 0.4); }
    this.type = type; this.layers = []; this.set = this.#build(type, all); this.start = t; this.rpm = 0; this.shot(this.crank, 0.5);
  }
  #layer(i, on) {
    const { ctx } = this, src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = this.set[on ? 'on' : 'off'][i]; src.loop = true; gain.gain.value = 0; src.connect(gain); gain.connect(this.out); src.start();
    const l = { i, on, src, gain, level: 0 }; this.layers.push(l); return l;
  }
  shot(buffer, vol, delay = 0, rate = 1) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.out); s.start(this.ctx.currentTime + delay); }

  /** `s`: type, v m/s, rpm 0…1 of the gearbox model, load 0…1, gear, shift (s left of a gear change), slide, spin, road, snow, wet, fly, mute. */
  set state(s) {
    const { ctx } = this, t = ctx.currentTime, dt = clamp(t - this.last, 0.001, 0.1), to = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k); this.last = t;
    if (this.jobs.length) this.jobs.shift()();
    const quiet = s.mute ? 0 : 1, v = s.v, road = s.road !== false;
    to(this.out.gain, quiet, 0.12); to(this.rotor.gain, s.fly ? 0.75 : 0, 0.3); to(this.rotorSrc.playbackRate, 0.94 + 0.16 * s.load, 0.4);
    // Air, tyres and ground.
    to(this.wind.gain, clamp((v / 62) ** 2, 0, 1) * 0.4, 0.15); to(this.wind.tone.frequency, 320 + v * 15, 0.15);
    const g = s.fly ? 0 : clamp(v / 32, 0, 1); to(this.roll.gain, g ** 1.3 * (road ? 0.34 : 0.5) * (s.snow > 0.5 ? 0.6 : 1), 0.1); to(this.roll.tone.frequency, (road ? 170 : 110) + v * 5, 0.1);
    to(this.wet.gain, g * s.wet * 0.1, 0.1); to(this.snow.gain, s.fly || s.snow < 0.5 && road ? 0 : (s.snow > 0.5 ? 1 : 0.5) * clamp(v / 7, 0, 1) * (1 - 0.6 * clamp(v / 45, 0, 1)) * (road ? 0.34 : 0.6), 0.08); to(this.snowSrc.playbackRate, clamp(0.6 + v * 0.03, 0.6, 1.6), 0.1);
    const slip = s.fly ? 0 : clamp((s.slide - 0.13) * 3, 0, 1) * clamp(v / 6, 0, 1) + s.spin * 0.5, dry = road && s.snow < 0.5 ? 1 - 0.75 * s.wet : 0; to(this.squeal.gain, clamp(slip, 0, 1) * dry * 0.34, 0.05); to(this.squealSrc.playbackRate, 0.86 + 0.2 * clamp(slip, 0, 1) + v * 0.002, 0.08);
    if (s.fly) { for (const l of this.layers || []) to(l.gain.gain, 0); for (const n of [this.intake, this.whistle, this.blow, this.electric]) to(n.gain, 0); this.type = null; return; }

    if (this.type !== s.type) this.#take(s.type, s.all);
    const { c, rpms, ready } = this.set, age = t - this.start, dip = s.shift > 0, load = dip ? 0.05 : s.load;
    // Start-up: the engine catches after the starter and flares once.
    const catching = clamp((age - 0.5) / 0.12, 0, 1), flare = age < 2.4 ? 0.22 * Math.sin(Math.PI * clamp((age - 0.5) / 1.3, 0, 1)) : 0;
    this.hot = Math.max((this.hot || 0) - dt * 1.5, this.load); this.load += (load - this.load) * Math.min(1, dt * 16);
    const turn = clamp((s.rpm - 0.14) / 0.86, 0, 1.03), idle = clamp(1 - turn * 9, 0, 1); let x = Math.max(turn, flare);
    x += idle * c.lope * 0.006 * (Math.sin(t * 9.1) + Math.sin(t * 14.7)); this.rpm = c.idle + (c.red - c.idle) * x;
    const cut = turn >= 0.995 && s.load > 0.5 && Math.floor(t * 15) % 2; // rev limiter
    // Two neighbouring loops, each with a pulling and a trailing version.
    let i = 0; while (i < ready - 2 && rpms[i + 1] < this.rpm) i++;
    const span = ready > 1 ? clamp((this.rpm - rpms[i]) / (rpms[i + 1] - rpms[i]), 0, 1) : 0, f = clamp((span - 0.3) / 0.4, 0, 1), loud = c.loud * catching * (cut ? 0.25 : 1) * (0.3 + 0.16 * x + this.load * (0.46 + 0.44 * x)) * 1.15, pull = clamp(this.load * 1.4, 0, 1);
    for (const l of this.layers) l.want = 0;
    for (const [k, share] of ready > 1 ? [[i, Math.cos(f * Math.PI / 2)], [i + 1, Math.sin(f * Math.PI / 2)]] : [[0, 1]]) for (const on of [1, 0]) { const w = share * Math.sqrt(on ? pull : 1 - pull) * loud; if (w < 0.004) continue; const l = this.layers.find(q => q.i === k && q.on === on) || this.#layer(k, on); l.want = w; }
    for (const l of this.layers) { if (l.want || l.level) to(l.gain.gain, l.want, 0.025); to(l.src.playbackRate, this.rpm / rpms[l.i], 0.02); l.level = l.want; }
    // Turbine, intake, electric motor.
    this.spool += (c.turbo ? clamp(this.load * (0.25 + x), 0, 1) - this.spool : 0) * Math.min(1, dt * (this.load > 0.3 ? 2.6 : 1.5));
    to(this.turboOsc.frequency, 2600 + 6400 * this.spool, 0.05); to(this.whistle.gain, c.turbo * this.spool ** 2 * 0.075, 0.05);
    to(this.intake.gain, c.air * this.load * (0.15 + x) * 0.13, 0.05); to(this.intake.tone.frequency, 380 + 900 * x, 0.05);
    to(this.motor.frequency, 180 + v * 24, 0.05); to(this.electric.gain, (c.hum || 0) * clamp(v / 3, 0, 1) * clamp(1.4 - v / 25, 0, 1) * 0.05, 0.08);
    // Foot off: the turbo sighs and unburnt fuel pops in the hot pipe. Upshift under load: a crack.
    if (this.hot > 0.6 && s.load < 0.1 && !dip && !this.lifted) {
      this.lifted = true; if (c.turbo && this.spool > 0.4) { this.blow.gain.cancelScheduledValues(t); this.blow.gain.setValueAtTime(0.11 * c.turbo * this.spool / 0.3, t); this.blow.gain.setTargetAtTime(0, t + 0.05, 0.09); }
      if (x > 0.35) for (let k = 0, n = Math.round(c.pops * (4 + this.R() * 7) * x), d = 0.07; k < n; k++) { this.shot(this.set.pops[Math.floor(this.R() * 4)], c.pops * (0.6 + this.R() * 0.9), d, 0.85 + this.R() * 0.4); d += 0.05 + this.R() * 0.17; }
    } else if (load > 0.3) this.lifted = false;
    if (s.gear > this.gear && s.load > 0.6 && c.crack) this.shot(this.set.pops[2 + Math.floor(this.R() * 2)], c.crack * 1.1, s.shift * 0.5, 1.15);
    this.gear = s.gear;
  }
}

// ---------------------------------------------------------------- game

let ctx, engine, master, on = true, last = 0;
export function startAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume?.(); return; }
  const A = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!A) return;
  ctx = new A(); master = ctx.createGain(); master.gain.value = on ? 0.6 : 0;
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.15;
  master.connect(limit); limit.connect(ctx.destination); engine = new Engine(ctx, master);
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.6 : 0; }
/** `car` is the state of the driven car. On the map and in settings its speed is withheld: then the sound rests. */
export function engineSound(v, throttle, fly, car = {}) {
  if (!ctx || ctx.state !== 'running' || ctx.currentTime - last < 0.028) return;
  last = ctx.currentTime;
  const ground = car.surface || {}, back = car.pedal < 0 && car.v < 0.4 && !(car.hold > 0);
  engine.state = { type: globalThis.game?.type || car.type || 'sedan', v, rpm: car.rpm || 0.14, load: clamp(back && v ? -car.pedal : throttle, 0, 1), gear: car.gear || 0, shift: car.shift || 0, slide: car.slide || 0, spin: car.spin || 0, road: ground.road, snow: ground.snow || 0, wet: ground.wet || 0, fly, mute: !v && Math.abs(car.v || 0) > 0.5 };
}
function tone(f, len, type = 'square', vol = 0.12, delay = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + len);
}
/** Burst of noise: crumpled metal, glass, a firework. */
function burst(f, len, vol) {
  if (!engine) return;
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = engine.noise; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(120, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + len);
}
export const horn = () => { tone(420, 0.5); tone(330, 0.5); };
export const chime = () => { tone(660, 0.4, 'sine', 0.3); tone(880, 0.6, 'sine', 0.3, 0.14); };
export const thud = v => { const k = clamp(v * 0.05, 0.05, 0.6); tone(70, 0.25, 'triangle', k); burst(700 + v * 320, 0.12 + v * 0.02, k * 0.9); };
export const boom = () => { tone(55 + Math.random() * 25, 0.7, 'triangle', 0.25); burst(900, 0.8, 0.12); };
