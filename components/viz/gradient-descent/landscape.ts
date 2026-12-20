import { PRICES, SIZES } from "../models-and-loss/apartments";

/**
 * Chapter 3 reuses chapter 2's twelve flats, in friendlier units:
 * size in 100 m² (0.30 … 1.15) and price in £100k (1.56 … 4.02).
 * The best line is still w ≈ 3.00, and b ≈ 0.393 (£39.3k).
 *
 * MSE for a line is a quadratic bowl:
 *   L(w, b) = Lmin + dθᵀ A dθ,   A = [[E[x²], E[x]], [E[x], 1]],   dθ = θ − θ*
 * so contours are exact ellipses and everything here is closed form.
 */

export interface Data {
  xs: number[];
  ys: number[];
}

export const RAW: Data = { xs: SIZES.map((s) => s / 100), ys: PRICES.map((p) => p / 100) };

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** Sizes standardised to mean 0, standard deviation 1. */
export const STANDARD: Data = (() => {
  const m = mean(RAW.xs);
  const sd = Math.sqrt(mean(RAW.xs.map((x) => (x - m) ** 2)));
  return { xs: RAW.xs.map((x) => (x - m) / sd), ys: RAW.ys };
})();

export function loss(w: number, b: number, d: Data = RAW) {
  let s = 0;
  for (let i = 0; i < d.xs.length; i++) s += (w * d.xs[i] + b - d.ys[i]) ** 2;
  return s / d.xs.length;
}

/** [∂L/∂w, ∂L/∂b] */
export function grad(w: number, b: number, d: Data = RAW): [number, number] {
  let gw = 0;
  let gb = 0;
  for (let i = 0; i < d.xs.length; i++) {
    const e = w * d.xs[i] + b - d.ys[i];
    gw += e * d.xs[i];
    gb += e;
  }
  const n = d.xs.length;
  return [(2 * gw) / n, (2 * gb) / n];
}

export interface Bowl {
  /** E[x], E[x²] */
  ex: number;
  ex2: number;
  opt: { w: number; b: number };
  lmin: number;
  /** eigenvalues (ascending) and unit eigenvectors of A */
  eig: { l: number; v: [number, number] }[];
}

export function bowl(d: Data = RAW): Bowl {
  const ex = mean(d.xs);
  const ey = mean(d.ys);
  const ex2 = mean(d.xs.map((x) => x * x));
  const exy = mean(d.xs.map((x, i) => x * d.ys[i]));
  const w = (exy - ex * ey) / (ex2 - ex * ex);
  const b = ey - w * ex;
  // eigen-decomposition of the symmetric 2×2 [[ex2, ex], [ex, 1]]
  const tr = ex2 + 1;
  const det = ex2 - ex * ex;
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
  const ls = [tr / 2 - disc, tr / 2 + disc];
  const eig = ls.map((l) => {
    // (A − lI)v = 0 → v ∝ (ex, l − ex2), or (1, 0) if ex = 0
    let v: [number, number] = Math.abs(ex) < 1e-12 ? (Math.abs(l - ex2) < 1e-12 ? [1, 0] : [0, 1]) : [ex, l - ex2];
    const n = Math.hypot(v[0], v[1]);
    v = [v[0] / n, v[1] / n];
    return { l, v };
  });
  return { ex, ex2, opt: { w, b }, lmin: loss(w, b, d), eig };
}

export const RAW_BOWL = bowl(RAW);
export const STANDARD_BOWL = bowl(STANDARD);

/** Points on the contour L = level (an ellipse around the optimum). */
export function contour(B: Bowl, level: number, steps = 96): { w: number; b: number }[] {
  const c = level - B.lmin;
  if (c <= 0) return [];
  const [e1, e2] = B.eig;
  const r1 = Math.sqrt(c / e1.l);
  const r2 = Math.sqrt(c / e2.l);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * Math.PI * 2;
    const a = Math.cos(t) * r1;
    const bb = Math.sin(t) * r2;
    return { w: B.opt.w + a * e1.v[0] + bb * e2.v[0], b: B.opt.b + a * e1.v[1] + bb * e2.v[1] };
  });
}

/* ── one knob: b frozen at 0.4 (£40k) ── */

export const B_FROZEN = 0.4;
export const loss1 = (w: number) => loss(w, B_FROZEN);
export const slope1 = (w: number) => grad(w, B_FROZEN)[0];
/** The best w when b is frozen, and the curvature L''(w) = 2·E[x²]. */
export const W1_OPT = (() => {
  const { xs, ys } = RAW;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += xs[i] * (ys[i] - B_FROZEN);
    den += xs[i] * xs[i];
  }
  return num / den;
})();
export const L1_MIN = loss1(W1_OPT);
