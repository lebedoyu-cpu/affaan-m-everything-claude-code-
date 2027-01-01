// Engine, horn and chimes, synthesised.
let ctx, engine, low, gain, noise, master, on = true;
export function startAudio() {
  if (ctx) { ctx.resume?.(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ctx = new A();
  master = ctx.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ctx.destination);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  gain = ctx.createGain(); gain.gain.value = 0; gain.connect(f); f.connect(master);
  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.connect(gain); engine.start();
  low = ctx.createOscillator(); low.type = 'triangle'; low.connect(gain); low.start();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 700;
  noise = ctx.createGain(); noise.gain.value = 0; src.connect(nf); nf.connect(noise); noise.connect(master); src.start();
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.5 : 0; }
export function engineSound(v, throttle, fly, car) {
  if (!ctx) return;
  const t = ctx.currentTime, f = fly ? 34 : 30 + (car?.rpm || 0.15) * 92, squeal = fly ? 0 : Math.max(0, (car?.slide || 0) - 0.14) * 1.2;
  engine.frequency.setTargetAtTime(f, t, 0.06); low.frequency.setTargetAtTime(f / 2, t, 0.06);
  gain.gain.setTargetAtTime(0.1 + throttle * 0.12, t, 0.08);
  noise.gain.setTargetAtTime(Math.min(v / 40, 1) * 0.09 + Math.min(squeal, 0.25) + (fly ? 0.06 : 0), t, 0.1);
}
function tone(f, len, type = 'square', vol = 0.12, delay = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + len);
}
export const horn = () => { tone(420, 0.5); tone(330, 0.5); };
export const chime = () => { tone(660, 0.4, 'sine', 0.3); tone(880, 0.6, 'sine', 0.3, 0.14); };
export const thud = v => tone(70, 0.25, 'triangle', Math.min(0.6, v * 0.05));
export const boom = () => tone(55 + Math.random() * 25, 0.7, 'triangle', 0.25);
