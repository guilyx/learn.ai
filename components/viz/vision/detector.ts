/**
 * The edge detector from the chapter 9 project, in JavaScript: the same scene, kernels and
 * steps as the learner's NumPy (blur with a 5 × 5 Gaussian, Sobel strength, scale to 0–1,
 * threshold, 2 × 2 max pool), so every map and percentage matches the notebook.
 */

import { conv2d, makeGrid, smiley, type Grid } from "./images";
import { NOISY_SCENE_U16 } from "./noisy-scene";

export const SIZE = 64;

/** make_scene(): a bright rectangle, a light grey disc and a dim triangle on black (0–1). */
export function makeScene(): Grid {
  return makeGrid(SIZE, SIZE, (r, c) => {
    if (r >= 8 && r < 26 && c >= 8 && c < 30) return 1;
    if (r >= 36 && r < 58 && c >= 6 && c - 6 <= r - 36) return 0.4;
    if ((r - 44) ** 2 + (c - 44) ** 2 < 144) return 0.7;
    return 0;
  });
}

/** The project's noisy scene, decoded from 16-bit pixels. */
export function noisyScene(): Grid {
  const bin = atob(NOISY_SCENE_U16);
  return makeGrid(SIZE, SIZE, (r, c) => {
    const i = 2 * (r * SIZE + c);
    return (bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8)) / 65535;
  });
}

/** smiley(64) / 255, the face from the lessons. */
export const faceScene = (): Grid => smiley(SIZE).map((row) => row.map((v) => v / 255));

export const SOBEL_X: Grid = [
  [-1, 0, 1],
  [-2, 0, 2],
  [-1, 0, 1],
];
export const SOBEL_Y: Grid = SOBEL_X[0].map((_, c) => SOBEL_X.map((row) => row[c]));

export function gaussianKernel(size = 5, sigma = 1): Grid {
  const off = Array.from({ length: size }, (_, i) => i - (size - 1) / 2);
  const g = off.map((a) => off.map((b) => Math.exp(-(a * a + b * b) / (2 * sigma * sigma))));
  const s = g.flat().reduce((x, y) => x + y, 0);
  return g.map((row) => row.map((v) => v / s));
}

/** Sobel edge strength, scaled so the strongest edge is 1. */
export function strength(img: Grid): Grid {
  const gx = conv2d(img, SOBEL_X);
  const gy = conv2d(img, SOBEL_Y);
  const s = gx.map((row, r) => row.map((v, c) => Math.sqrt(v * v + gy[r][c] * gy[r][c])));
  const m = Math.max(...s.flat());
  return m > 0 ? s.map((row) => row.map((v) => v / m)) : s;
}

/** Keep strengths above the threshold (1 or 0), then 2 × 2 max pooling. */
export function thresholdPool(s: Grid, threshold: number): Grid {
  const h = Math.floor(s.length / 2);
  const w = Math.floor(s[0].length / 2);
  return makeGrid(h, w, (r, c) => (s[2 * r][2 * c] > threshold || s[2 * r][2 * c + 1] > threshold || s[2 * r + 1][2 * c] > threshold || s[2 * r + 1][2 * c + 1] > threshold ? 1 : 0));
}

/** Sobel x, Sobel y and scaled strength of one picture. */
function sobel(img: Grid) {
  const gx = conv2d(img, SOBEL_X);
  const gy = conv2d(img, SOBEL_Y);
  return { gx, gy, strength: strength(img) };
}

/** Everything the demo shows for one picture, computed once: straight on the pixels, and blurred first. */
export function analyse(img: Grid) {
  return {
    img,
    /** as in no_blur() */
    plain: sobel(img),
    /** as in detect_edges(): a 5 × 5 Gaussian blur (sigma 1) first */
    blur: sobel(conv2d(img, gaussianKernel(5, 1))),
  };
}

/** Share of cells where two same-sized 0/1 maps agree. */
export function agreement(a: Grid, b: Grid) {
  let same = 0;
  let n = 0;
  a.forEach((row, r) => row.forEach((v, c) => ((same += v === b[r][c] ? 1 : 0), n++)));
  return same / n;
}
