/**
 * k-means, as the chapter teaches it: assign every point to its nearest centre,
 * move every centre to the mean of its points, repeat until nothing changes.
 *
 * Two flavours:
 *  - small, readable helpers on {x, y} points for the lesson visuals;
 *  - `paletteKMeans` on flat RGB pixels, a step-for-step mirror of the project's
 *    start_centres / assign / update / kmeans / palette functions, so the
 *    showcase gives the same palette as the learner's Python.
 */

import { rng } from "@/lib/data";

export type P2 = { x: number; y: number };

/* ───────────── 2D helpers for the visuals ───────────── */

export const d2 = (a: P2, b: P2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Index of the nearest centre for each point (first one wins a tie). */
export function assign2(points: P2[], centres: P2[]): number[] {
  return points.map((p) => {
    let best = 0;
    let bd = Infinity;
    centres.forEach((c, j) => {
      const d = d2(p, c);
      if (d < bd) {
        bd = d;
        best = j;
      }
    });
    return best;
  });
}

/** Each centre moves to the mean of its points. A centre with no points stays put. */
export function update2(points: P2[], labels: number[], centres: P2[]): P2[] {
  return centres.map((c, j) => {
    let sx = 0;
    let sy = 0;
    let n = 0;
    points.forEach((p, i) => {
      if (labels[i] === j) {
        sx += p.x;
        sy += p.y;
        n++;
      }
    });
    return n ? { x: sx / n, y: sy / n } : { ...c };
  });
}

/** Total squared distance from each point to its centre. */
export function inertia2(points: P2[], labels: number[], centres: P2[]) {
  return points.reduce((s, p, i) => s + d2(p, centres[labels[i]]), 0);
}

/** Run to convergence from given starts. */
export function run2(points: P2[], starts: P2[], maxSteps = 100) {
  let centres = starts.map((c) => ({ ...c }));
  let labels = assign2(points, centres);
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    centres = update2(points, labels, centres);
    const next = assign2(points, centres);
    if (next.every((l, i) => l === labels[i])) break;
    labels = next;
  }
  return { centres, labels, inertia: inertia2(points, labels, centres), steps };
}

/** Best of `tries` runs, each started from k distinct random points (seeded). */
export function bestOf2(points: P2[], k: number, tries = 10, seed = 1) {
  const r = rng(seed);
  let best: ReturnType<typeof run2> | null = null;
  for (let t = 0; t < tries; t++) {
    const idx = new Set<number>();
    while (idx.size < k) idx.add(Math.floor(r() * points.length));
    const res = run2(points, [...idx].map((i) => points[i]));
    if (!best || res.inertia < best.inertia - 1e-12) best = res;
  }
  return best!;
}

/** Mean silhouette: for each point, (b − a) / max(a, b). a = mean distance inside its own cluster, b = to the nearest other cluster. */
export function silhouette2(points: P2[], labels: number[], k: number) {
  if (k < 2) return { mean: 0, each: points.map(() => 0) };
  const each = points.map((p, i) => {
    const sum = new Array(k).fill(0);
    const cnt = new Array(k).fill(0);
    points.forEach((q, j) => {
      if (i === j) return;
      sum[labels[j]] += Math.sqrt(d2(p, q));
      cnt[labels[j]]++;
    });
    const own = labels[i];
    if (cnt[own] === 0) return 0;
    const a = sum[own] / cnt[own];
    let b = Infinity;
    for (let c = 0; c < k; c++) if (c !== own && cnt[c] > 0) b = Math.min(b, sum[c] / cnt[c]);
    return b === Infinity ? 0 : (b - a) / Math.max(a, b);
  });
  return { mean: each.reduce((s, x) => s + x, 0) / each.length, each };
}

/* ───────────── Palette k-means on pixels (mirrors the project) ───────────── */

export interface PaletteResult {
  /** k centres as [r, g, b] floats */
  centres: number[][];
  /** centre index for each pixel */
  labels: Int32Array;
  /** rounded colours with their share of pixels, biggest share first */
  palette: { rgb: [number, number, number]; share: number; index: number }[];
  /** update steps taken */
  steps: number;
}

/** start_centres(): sort pixels from darkest to brightest (stable), take k evenly spaced ones. */
export function startCentres(px: ArrayLike<number>, k: number) {
  const n = px.length / 3;
  const order = Array.from({ length: n }, (_, i) => i);
  const bright = order.map((i) => px[3 * i] + px[3 * i + 1] + px[3 * i + 2]);
  order.sort((a, b) => bright[a] - bright[b]);
  return Array.from({ length: k }, (_, j) => {
    const i = order[Math.floor(((j + 0.5) * n) / k)];
    return [px[3 * i], px[3 * i + 1], px[3 * i + 2]];
  });
}

/** assign(): nearest centre by squared RGB distance. */
export function assignPx(px: ArrayLike<number>, centres: number[][], out?: Int32Array) {
  const n = px.length / 3;
  const labels = out ?? new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[3 * i];
    const g = px[3 * i + 1];
    const b = px[3 * i + 2];
    let best = 0;
    let bd = Infinity;
    for (let j = 0; j < centres.length; j++) {
      const c = centres[j];
      const d = (r - c[0]) * (r - c[0]) + (g - c[1]) * (g - c[1]) + (b - c[2]) * (b - c[2]);
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    labels[i] = best;
  }
  return labels;
}

/** update(): each centre moves to the mean colour of its pixels; an empty one stays put. */
export function updatePx(px: ArrayLike<number>, labels: Int32Array, centres: number[][]) {
  const k = centres.length;
  const sum = Array.from({ length: k }, () => [0, 0, 0]);
  const cnt = new Array(k).fill(0);
  for (let i = 0; i < labels.length; i++) {
    const j = labels[i];
    sum[j][0] += px[3 * i];
    sum[j][1] += px[3 * i + 1];
    sum[j][2] += px[3 * i + 2];
    cnt[j]++;
  }
  return centres.map((c, j) => (cnt[j] ? [sum[j][0] / cnt[j], sum[j][1] / cnt[j], sum[j][2] / cnt[j]] : c.slice()));
}

/** Round half to even, like np.round, so colours match the project's Python exactly. */
const round = (x: number) => {
  const f = Math.floor(x);
  const d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
};

/** kmeans() + palette() from the project. */
export function paletteKMeans(px: ArrayLike<number>, k: number, maxSteps = 50): PaletteResult {
  let centres = startCentres(px, k);
  let labels = assignPx(px, centres);
  let steps = 0;
  for (let s = 0; s < maxSteps; s++) {
    steps = s + 1;
    centres = updatePx(px, labels, centres);
    const next = assignPx(px, centres);
    let same = true;
    for (let i = 0; i < next.length; i++)
      if (next[i] !== labels[i]) {
        same = false;
        break;
      }
    if (same) break;
    labels = next;
  }
  const counts = new Array(k).fill(0);
  for (let i = 0; i < labels.length; i++) counts[labels[i]]++;
  const order = Array.from({ length: k }, (_, j) => j).sort((a, b) => counts[b] - counts[a]);
  const palette = order.map((j) => ({
    rgb: centres[j].map(round) as [number, number, number],
    share: counts[j] / labels.length,
    index: j,
  }));
  return { centres, labels, palette, steps };
}

/** recolour(): every pixel becomes its centre's rounded colour. */
export function recolourPx(labels: Int32Array, centres: number[][]) {
  const out = new Uint8Array(labels.length * 3);
  const rounded = centres.map((c) => c.map(round));
  for (let i = 0; i < labels.length; i++) {
    const c = rounded[labels[i]];
    out[3 * i] = c[0];
    out[3 * i + 1] = c[1];
    out[3 * i + 2] = c[2];
  }
  return out;
}

/** colour_error(): mean absolute difference per channel, on the 0–255 scale. */
export function colourError(a: ArrayLike<number>, b: ArrayLike<number>) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

/** How many different colours an image uses. */
export function distinctColours(px: ArrayLike<number>) {
  const seen = new Set<number>();
  for (let i = 0; i < px.length; i += 3) seen.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  return seen.size;
}
