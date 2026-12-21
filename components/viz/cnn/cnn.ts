/**
 * The chapter's CNN in plain TypeScript, matching the project's NumPy code exactly:
 * 8 × 8 input (pixels 0–16 scaled to 0–1) → F filters of 3 × 3 (valid) → ReLU → 2 × 2 max pool
 * → dense (9F → 10) → softmax. Arrays are flat and channels-last, like the NumPy (n, 6, 6, F) layout,
 * so exported weights drop straight in.
 */

import { gaussian, rng } from "@/lib/data";

export type CnnWeights = {
  F: number;
  /** F × 3 × 3, flattened: K[f * 9 + i * 3 + j] */
  K: number[] | Float64Array;
  bK: number[] | Float64Array;
  /** 9F × 10, flattened: W[h * 10 + k] where h = (row * 3 + col) * F + f */
  W: number[] | Float64Array;
  b: number[] | Float64Array;
};

export type Params = { F: number; K: Float64Array; bK: Float64Array; W: Float64Array; b: Float64Array };

const SYM = "0123456789abcdefg";

/** "05d9…" (64 characters per digit) → pixel values 0–16. */
export function decodeDigits(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = SYM.indexOf(s[i]);
  return out;
}

/** Digit i of a decoded set, as 64 values 0–16. */
export const digitAt = (all: Uint8Array, i: number) => Array.from(all.subarray(i * 64, i * 64 + 64));

/** Pixels 0–16 → 0–1, the network's input. */
export const scale = (px: ArrayLike<number>) => Array.from(px, (v) => v / 16);

/** Move an 8 × 8 image by whole pixels; what falls off the edge is lost, what comes in is 0. */
export function shift(px: ArrayLike<number>, dr: number, dc: number) {
  const out = new Array(64).fill(0);
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const sr = r - dr;
      const sc = c - dc;
      if (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) out[r * 8 + c] = px[sr * 8 + sc];
    }
  return out;
}

export function softmax(s: ArrayLike<number>) {
  let m = -Infinity;
  for (let i = 0; i < s.length; i++) m = Math.max(m, s[i]);
  const e = Array.from(s, (v) => Math.exp(v - m));
  const t = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / t);
}

export type Pass = {
  /** conv output before ReLU, 36F, index (r * 6 + c) * F + f */
  Z: Float64Array;
  /** after ReLU */
  A: Float64Array;
  /** after 2 × 2 max pool, 9F, index (r * 3 + c) * F + f */
  M: Float64Array;
  /** which of the 4 cells in each block won (0–3), for the backward pass */
  arg: Uint8Array;
  /** 10 class scores */
  S: number[];
  /** 10 probabilities */
  P: number[];
};

/** Forward pass for one image (64 values, 0–1). Keeps every intermediate. */
export function forward(w: CnnWeights, x: ArrayLike<number>): Pass {
  const F = w.F;
  const Z = new Float64Array(36 * F);
  const A = new Float64Array(36 * F);
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 6; c++)
      for (let f = 0; f < F; f++) {
        let z = w.bK[f];
        const k = f * 9;
        for (let i = 0; i < 3; i++) {
          const row = (r + i) * 8 + c;
          z += w.K[k + i * 3] * x[row] + w.K[k + i * 3 + 1] * x[row + 1] + w.K[k + i * 3 + 2] * x[row + 2];
        }
        const o = (r * 6 + c) * F + f;
        Z[o] = z;
        A[o] = z > 0 ? z : 0;
      }
  const M = new Float64Array(9 * F);
  const arg = new Uint8Array(9 * F);
  for (let pr = 0; pr < 3; pr++)
    for (let pc = 0; pc < 3; pc++)
      for (let f = 0; f < F; f++) {
        let best = -Infinity;
        let bi = 0;
        for (let q = 0; q < 4; q++) {
          const v = A[((2 * pr + (q >> 1)) * 6 + 2 * pc + (q & 1)) * F + f];
          if (v > best) {
            best = v;
            bi = q;
          }
        }
        M[(pr * 3 + pc) * F + f] = best;
        arg[(pr * 3 + pc) * F + f] = bi;
      }
  const S = new Array(10);
  for (let k = 0; k < 10; k++) {
    let s = w.b[k];
    for (let h = 0; h < 9 * F; h++) s += M[h] * w.W[h * 10 + k];
    S[k] = s;
  }
  return { Z, A, M, arg, S, P: softmax(S) };
}

export const predict = (w: CnnWeights, x: ArrayLike<number>) => forward(w, x).P;
export const argmax = (p: ArrayLike<number>) => {
  let bi = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[bi]) bi = i;
  return bi;
};

/** He-initialised filters, small dense weights, zero biases (the project's init_params). */
export function initParams(F = 8, seed = 0): Params {
  const r = rng(seed);
  const K = Float64Array.from({ length: F * 9 }, () => gaussian(r) * Math.sqrt(2 / 9));
  const W = Float64Array.from({ length: 9 * F * 10 }, () => gaussian(r) * Math.sqrt(1 / (9 * F)));
  return { F, K, bK: new Float64Array(F), W, b: new Float64Array(10) };
}

/**
 * One step of mini-batch gradient descent on softmax cross-entropy.
 * X holds images back to back (64 values 0–1 each). Returns the batch's mean loss.
 */
export function trainStep(p: Params, X: Float64Array, y: ArrayLike<number>, batch: ArrayLike<number>, lr: number) {
  const F = p.F;
  const gK = new Float64Array(p.K.length);
  const gbK = new Float64Array(F);
  const gW = new Float64Array(p.W.length);
  const gb = new Float64Array(10);
  const dM = new Float64Array(9 * F);
  let loss = 0;
  const n = batch.length;
  for (let t = 0; t < n; t++) {
    const idx = batch[t];
    const x = X.subarray(idx * 64, idx * 64 + 64);
    const f = forward(p, x);
    const label = y[idx];
    loss -= Math.log(f.P[label] + 1e-12);
    // softmax + cross-entropy: dS = P - onehot
    dM.fill(0);
    for (let k = 0; k < 10; k++) {
      const d = (f.P[k] - (k === label ? 1 : 0)) / n;
      gb[k] += d;
      for (let h = 0; h < 9 * F; h++) {
        gW[h * 10 + k] += f.M[h] * d;
        dM[h] += p.W[h * 10 + k] * d;
      }
    }
    // back through the pool (to the winner) and the ReLU, then into the filter weights
    for (let pr = 0; pr < 3; pr++)
      for (let pc = 0; pc < 3; pc++)
        for (let ff = 0; ff < F; ff++) {
          const h = (pr * 3 + pc) * F + ff;
          const g = dM[h];
          if (g === 0) continue;
          const q = f.arg[h];
          const r = 2 * pr + (q >> 1);
          const c = 2 * pc + (q & 1);
          if (f.Z[(r * 6 + c) * F + ff] <= 0) continue;
          gbK[ff] += g;
          for (let i = 0; i < 3; i++)
            for (let j = 0; j < 3; j++) gK[ff * 9 + i * 3 + j] += g * x[(r + i) * 8 + c + j];
        }
  }
  for (let i = 0; i < gK.length; i++) p.K[i] -= lr * gK[i];
  for (let i = 0; i < F; i++) p.bK[i] -= lr * gbK[i];
  for (let i = 0; i < gW.length; i++) p.W[i] -= lr * gW[i];
  for (let i = 0; i < 10; i++) p.b[i] -= lr * gb[i];
  return loss / n;
}

/** Fisher–Yates shuffle of 0..n-1 with a seeded generator. */
export function permutation(n: number, rand: () => number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ───────────── drawing → 8 × 8, the way the dataset was made ───────────── */

export type Stroke = { x: number; y: number }[];

/** Pixels the dataset's 32 × 32 bitmaps have switched on, on average (it varies little by digit). */
const TARGET_INK = 310;

/**
 * Turn pen strokes into a dataset-style digit. The UCI digits were made by scaling each handwritten
 * digit to fill a 32 × 32 box (in the data, every digit spans the full height, shape kept), then
 * counting the on-pixels in each 4 × 4 block. Dataset digits have roughly the same amount of ink
 * whatever the digit (about 310 of 1,024 pixels). So: fit the strokes' bounding box to the box, pick
 * the pen width that switches on about that many pixels, then count.
 * Browser only (uses a canvas). Returns 64 values 0–16, or null for an empty drawing.
 */
export function strokesToDigit(strokes: Stroke[]): number[] | null {
  const pts = strokes.flat();
  if (!pts.length || typeof document === "undefined") return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  const bw = Math.max(x1 - x0, 1e-3);
  const bh = Math.max(y1 - y0, 1e-3);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;

  const cv = document.createElement("canvas");
  cv.width = 32;
  cv.height = 32;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const render = (pen: number) => {
    // fit the centre lines into 32 − pen so the full stroke just fills the box
    const s = Math.min((32 - pen) / bh, (32 - pen) / bw);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 32, 32);
    ctx.setTransform(s, 0, 0, s, 16 - cx * s, 16 - cy * s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = pen / s;
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#000";
    for (const st of strokes) {
      if (!st.length) continue;
      if (st.length === 1) {
        ctx.beginPath();
        ctx.arc(st[0].x, st[0].y, pen / s / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(st[0].x, st[0].y);
      for (let i = 1; i < st.length; i++) ctx.lineTo(st[i].x, st[i].y);
      ctx.stroke();
    }
    const data = ctx.getImageData(0, 0, 32, 32).data;
    const on = new Uint8Array(1024);
    let count = 0;
    for (let i = 0; i < 1024; i++) if (data[i * 4 + 3] >= 128) (on[i] = 1), count++;
    return { on, count };
  };

  // the pen width whose ink count is closest to a typical dataset digit
  let lo = 1;
  let hi = 14;
  for (let it = 0; it < 10; it++) {
    const mid = (lo + hi) / 2;
    if (render(mid).count < TARGET_INK) lo = mid;
    else hi = mid;
  }
  const { on } = render((lo + hi) / 2);
  const out = new Array(64).fill(0);
  for (let r = 0; r < 32; r++) for (let c = 0; c < 32; c++) out[(r >> 2) * 8 + (c >> 2)] += on[r * 32 + c];
  return out;
}
