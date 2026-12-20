/**
 * Deterministic toy datasets for visuals. Same seed → same dots for everyone,
 * so lesson text can refer to "the point in the top-left" and be right.
 */

export type Pt = { x: number; y: number; label: number };

/** mulberry32: tiny, fast, seeded PRNG in [0, 1). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal via Box–Muller. */
export function gaussian(rand: () => number) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Two (or more) Gaussian clusters. Coordinates roughly in [-1, 1]. */
export function blobs(n = 60, seed = 3, spread = 0.28, centers: [number, number][] = [[-0.45, -0.35], [0.45, 0.4]]): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const label = i % centers.length;
    const [cx, cy] = centers[label];
    pts.push({ x: cx + gaussian(r) * spread, y: cy + gaussian(r) * spread, label });
  }
  return pts;
}

/** A ring around a disc. Not separable by a straight line. */
export function circles(n = 120, seed = 5, noise = 0.08): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const label = i % 2;
    const radius = label === 0 ? r() * 0.38 : 0.6 + r() * 0.3;
    const t = r() * Math.PI * 2;
    pts.push({ x: Math.cos(t) * radius + gaussian(r) * noise, y: Math.sin(t) * radius + gaussian(r) * noise, label });
  }
  return pts;
}

/** Four quadrants, diagonal pairs share a label. The classic "XOR". */
export function xor(n = 120, seed = 7, noise = 0.06): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const x = r() * 2 - 1;
    const y = r() * 2 - 1;
    const label = x * y > 0 ? 0 : 1;
    pts.push({ x: x + gaussian(r) * noise, y: y + gaussian(r) * noise, label });
  }
  return pts;
}

/** Two interleaved spirals. Hard mode. */
export function spiral(n = 160, seed = 11, noise = 0.04, turns = 1.6): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const label = i % 2;
    const t = (Math.floor(i / 2) / (n / 2)) * turns * Math.PI * 2;
    const radius = 0.08 + (t / (turns * Math.PI * 2)) * 0.85;
    const angle = t + label * Math.PI;
    pts.push({ x: Math.cos(angle) * radius + gaussian(r) * noise, y: Math.sin(angle) * radius + gaussian(r) * noise, label });
  }
  return pts;
}

/** Two crescent moons. */
export function moons(n = 120, seed = 13, noise = 0.07): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const label = i % 2;
    const t = r() * Math.PI;
    const x = label === 0 ? Math.cos(t) : 1 - Math.cos(t);
    const y = label === 0 ? Math.sin(t) : 0.5 - Math.sin(t);
    pts.push({ x: (x - 0.5) * 0.9 + gaussian(r) * noise, y: (y - 0.25) * 0.9 + gaussian(r) * noise, label });
  }
  return pts;
}

/** y = slope·x + intercept + noise, x in [x0, x1]. label is unused (0). */
export function linear(n = 24, seed = 17, slope = 0.8, intercept = 0.1, noise = 0.12, x0 = -1, x1 = 1): Pt[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const x = x0 + r() * (x1 - x0);
    return { x, y: slope * x + intercept + gaussian(r) * noise, label: 0 };
  });
}

export function shuffle<T>(arr: T[], seed = 1): T[] {
  const r = rng(seed);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
