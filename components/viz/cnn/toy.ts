/**
 * The toy task for "Filters that learn": 8 × 8 images with one short bar, vertical or horizontal,
 * somewhere away from the border, on faint noise. The model is one 3 × 3 filter → ReLU →
 * the strongest response anywhere (global max) → probability "vertical" = σ(2·max + c).
 * Trained by mini-batch gradient descent, so the filter's 9 numbers are learned.
 */

import { gaussian, rng } from "@/lib/data";

export type ToyImage = { x: number[]; vertical: boolean };
export type Bar = { vertical: boolean; r: number; c: number; len: number };
export type ToyModel = { K: number[]; b: number; c: number };

export const SCALE = 2;

/** Pixels of a bar image (values 0–1). r, c is the bar's first cell. */
export function drawBar(bar: Bar, noise?: () => number): number[] {
  const x = Array.from({ length: 64 }, () => (noise ? noise() * 0.2 : 0));
  for (let k = 0; k < bar.len; k++) {
    const r = bar.vertical ? bar.r + k : bar.r;
    const c = bar.vertical ? bar.c : bar.c + k;
    x[r * 8 + c] = noise ? 0.75 + noise() * 0.25 : 1;
  }
  return x;
}

/** A random bar that stays one pixel inside the border. */
export function randomBar(rand: () => number): Bar {
  const vertical = rand() < 0.5;
  const len = 3 + Math.floor(rand() * 3);
  const along = 1 + Math.floor(rand() * (7 - len));
  const across = 2 + Math.floor(rand() * 4);
  return vertical ? { vertical, len, r: along, c: across } : { vertical, len, r: across, c: along };
}

export const toyImage = (rand: () => number): ToyImage => {
  const bar = randomBar(rand);
  return { x: drawBar(bar, rand), vertical: bar.vertical };
};

export function newModel(seed: number): ToyModel {
  const r = rng(seed);
  return { K: Array.from({ length: 9 }, () => gaussian(r) * 0.3), b: 0.5, c: 0 };
}

/** Valid 3 × 3 convolution + ReLU: the 6 × 6 feature map. */
export function featureMap(m: ToyModel, x: number[]) {
  const out = new Array(36);
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 6; c++) {
      let z = m.b;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) z += m.K[i * 3 + j] * x[(r + i) * 8 + c + j];
      out[r * 6 + c] = z;
    }
  return out as number[];
}

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Probability "vertical", the feature map after ReLU, and where the strongest response is. */
export function toyPredict(m: ToyModel, x: number[]) {
  const z = featureMap(m, x);
  let best = 0;
  for (let i = 1; i < 36; i++) if (z[i] > z[best]) best = i;
  const top = Math.max(0, z[best]);
  return { p: sigmoid(SCALE * top + m.c), relu: z.map((v) => Math.max(0, v)), best, top, z };
}

/** One gradient step on a batch. Returns the mean log loss. */
export function toyStep(m: ToyModel, batch: ToyImage[], lr: number) {
  const gK = new Array(9).fill(0);
  let gb = 0;
  let gc = 0;
  let loss = 0;
  for (const { x, vertical } of batch) {
    const y = vertical ? 1 : 0;
    const { p, best, z } = toyPredict(m, x);
    loss -= Math.log(y ? p + 1e-12 : 1 - p + 1e-12);
    const ds = p - y;
    gc += ds;
    // only the winning position passes gradient back, and only if its ReLU was on
    if (z[best] > 0) {
      const dm = ds * SCALE;
      const r = Math.floor(best / 6);
      const c = best % 6;
      gb += dm;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) gK[i * 3 + j] += dm * x[(r + i) * 8 + c + j];
    }
  }
  const n = batch.length;
  for (let k = 0; k < 9; k++) m.K[k] -= (lr * gK[k]) / n;
  m.b -= (lr * gb) / n;
  m.c -= (lr * gc) / n;
  return loss / n;
}

/** A fixed set of held-out images to measure accuracy on. */
export const VALIDATION: ToyImage[] = (() => {
  const r = rng(2024);
  return Array.from({ length: 200 }, () => toyImage(r));
})();

export function toyAccuracy(m: ToyModel) {
  let ok = 0;
  for (const t of VALIDATION) if (toyPredict(m, t.x).p > 0.5 === t.vertical) ok++;
  return ok / VALIDATION.length;
}
