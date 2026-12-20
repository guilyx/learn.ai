/**
 * The 12 apartments used throughout chapters 2 and 3 (and both projects).
 * Size in m², price in £ thousands. Fixed values, so the lesson text, the
 * visuals and the Python cells all agree to the last digit.
 *
 * Best line by MSE (least squares): w ≈ 2.997, b ≈ 39.33, MSE ≈ 296.2
 * Best line by MAE:                 w ≈ 3.069, b ≈ 34.69, MAE ≈ 13.89
 */

export const SIZES = [30, 42, 48, 54, 62, 69, 77, 86, 91, 103, 105, 115] as const;
export const PRICES = [156, 182, 182, 184, 199, 234, 271, 268, 320, 362, 355, 402] as const;

export interface Apt {
  id: number;
  size: number;
  price: number;
}

export const APARTMENTS: Apt[] = SIZES.map((size, id) => ({ id, size, price: PRICES[id] }));

export interface Line {
  w: number;
  b: number;
}

export const predict = (l: Line, x: number) => l.w * x + l.b;
export const residual = (l: Line, p: Apt) => p.price - predict(l, p.size);

export const sumResiduals = (l: Line, pts: Apt[]) => pts.reduce((s, p) => s + residual(l, p), 0);
export const mae = (l: Line, pts: Apt[]) => pts.reduce((s, p) => s + Math.abs(residual(l, p)), 0) / pts.length;
export const mse = (l: Line, pts: Apt[]) => pts.reduce((s, p) => s + residual(l, p) ** 2, 0) / pts.length;

/** Least squares: the line with the smallest MSE (closed form). */
export function fitMSE(pts: Apt[]): Line {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.size, 0) / n;
  const my = pts.reduce((s, p) => s + p.price, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (const p of pts) {
    sxy += (p.size - mx) * (p.price - my);
    sxx += (p.size - mx) ** 2;
  }
  const w = sxx === 0 ? 0 : sxy / sxx;
  return { w, b: my - w * mx };
}

/**
 * Least absolute deviations: the line with the smallest MAE.
 * Some best line always passes through two of the data points, so with
 * a dozen points we can try every pair.
 */
export function fitMAE(pts: Apt[]): Line {
  let best: Line = fitMSE(pts);
  let bestLoss = mae(best, pts);
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].size - pts[i].size;
      if (dx === 0) continue;
      const w = (pts[j].price - pts[i].price) / dx;
      const l = { w, b: pts[i].price - w * pts[i].size };
      const loss = mae(l, pts);
      if (loss < bestLoss - 1e-9) {
        best = l;
        bestLoss = loss;
      }
    }
  return best;
}

export const BEST_MSE = fitMSE(APARTMENTS);
export const BEST_MAE = fitMAE(APARTMENTS);

export const fmtK = (v: number, digits = 0) => `£${v.toFixed(digits)}k`;
export const fmtSigned = (v: number, digits = 0) => {
  const s = Math.abs(v).toFixed(digits);
  if (Number(s) === 0) return s;
  return `${v > 0 ? "+" : "−"}${s}`;
};
