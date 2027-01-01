// Brabus widebody on the G 63 shell: matt angular arches, carbon bonnet with twin intakes, red grille bars, raised roof blades.
import * as THREE from 'three';
import { move, wheel } from '../bodies.js';
import * as g63 from './g63.js';

export const spec = { ...g63.spec, name: 'Brabus G', top: 67, power: 13, W: 2.11, track: [0.893, 0.893], black: '#050506' };
export const build = (s, level) => g63.build(s, level, true);

/** 24-inch black wheel: ten spokes, each split by a groove down its middle, on a low tyre. */
export const wheels = (s, level) => wheel({ r: s.r, rim: 0.322, w: 0.315, kind: 'matt', lip: 'gloss', plain: true, disc: 0.245, caliper: '#c8141c', cap: 0.045, spokes({ add, spoke, R, h, level }) {
  const n = level > 1 ? 10 : 6; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n;
    if (level < 2) { spoke('dark', [[0.04, a, 0.018, h * 0.56, 0.05], [R - 0.008, a, 0.03, h * 0.9, 0.05]]); continue; }
    for (const k of [1, -1]) spoke('gloss', [[0.045, a + k * 0.2, 0.0085, h * 0.6, 0.05], [0.12, a + k * 0.085, 0.009, h * 0.64, 0.05], [R * 0.7, a + k * 0.054, 0.0095, h * 0.78, 0.05], [R - 0.008, a + k * 0.066, 0.012, h * 0.9, 0.055]]);
    spoke('matt', [[0.05, a, 0.012, h * 0.56, 0.03], [R * 0.7, a, 0.012, h * 0.73, 0.03], [R - 0.01, a, 0.016, h * 0.86, 0.03]]); }
  if (level > 1) add('chrome', g63.letterB(0.042), move(h * 0.69, 0, 0, 0, Math.PI / 2));
} }, level);
