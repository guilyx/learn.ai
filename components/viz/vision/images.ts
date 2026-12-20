/**
 * Tiny images for chapter 7, generated in code (no image files).
 * The smiley is drawn by the same recipe in the lessons' Python, so the
 * numbers learners see in a visual match the numbers in their notebook.
 */

import { rng, gaussian } from "@/lib/data";
import { C } from "@/lib/palette";

export type Grid = number[][];
export type RGB = [number, number, number];

export const makeGrid = (h: number, w: number, f: (r: number, c: number) => number): Grid =>
  Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => f(r, c)));

function smileyInside(x: number, y: number) {
  const d2 = x * x + y * y;
  const ring = d2 >= 0.5184 && d2 <= 0.8464;
  const eyes = (x + 0.33) ** 2 + (y + 0.25) ** 2 <= 0.0225 || (x - 0.33) ** 2 + (y + 0.25) ** 2 <= 0.0225;
  const dm2 = x * x + (y - 0.02) ** 2;
  const mouth = dm2 >= 0.119025 && dm2 <= 0.245025 && y > 0.2;
  return ring || eyes || mouth;
}

/** An n×n smiley, white on black, 0–255, anti-aliased by 4×4 supersampling. */
export function smiley(n = 16): Grid {
  return makeGrid(n, n, (r, c) => {
    let count = 0;
    for (let sy = 0; sy < 4; sy++)
      for (let sx = 0; sx < 4; sx++) {
        const y = ((r + (sy + 0.5) / 4) / n) * 2 - 1;
        const x = ((c + (sx + 0.5) / 4) / n) * 2 - 1;
        if (smileyInside(x, y)) count++;
      }
    return Math.round((255 * count) / 16);
  });
}

/** A bright square on black, 0–255. */
export function brightSquare(n = 16, from = 4, to = 11): Grid {
  return makeGrid(n, n, (r, c) => (r >= from && r <= to && c >= from && c <= to ? 255 : 0));
}

/** The same square with seeded noise, clipped to 0–255. */
export function noisySquare(n = 16, seed = 7): Grid {
  const rand = rng(seed);
  const sq = brightSquare(n);
  return sq.map((row) => row.map((v) => Math.round(Math.min(255, Math.max(0, v + gaussian(rand) * 55)))));
}

/** A 16×16 colour picture: sky, sun, grass and a house. */
export function landscape(): RGB[][] {
  return Array.from({ length: 16 }, (_, r) =>
    Array.from({ length: 16 }, (_, c) => {
      let col: RGB = [70 + 9 * r, 140 + 6 * r, 240];
      if ((r - 3) ** 2 + (c - 12) ** 2 <= 5) col = [255, 210, 60];
      const hill = 9 <= c && c <= 13 ? 10 : 11;
      if (r >= hill) col = r < 14 ? [70, 165, 70] : [55, 135, 55];
      if (r >= 8 && r <= 12 && c >= 3 && c <= 7) col = [240, 240, 235];
      if ((r === 5 && c >= 4 && c <= 6) || (r === 6 && c >= 3 && c <= 7) || (r === 7 && c >= 2 && c <= 8)) col = [215, 55, 50];
      if (r >= 10 && r <= 12 && c === 5) col = [95, 55, 35];
      if (r === 9 && (c === 4 || c === 6)) col = [120, 190, 255];
      return col;
    }),
  );
}

/** Deep-learning "convolution" (cross-correlation), valid padding, stride 1. */
export function conv2d(img: Grid, k: Grid): Grid {
  const kh = k.length;
  const kw = k[0].length;
  const oh = img.length - kh + 1;
  const ow = img[0].length - kw + 1;
  return makeGrid(oh, ow, (r, c) => {
    let s = 0;
    for (let i = 0; i < kh; i++) for (let j = 0; j < kw; j++) s += img[r + i][c + j] * k[i][j];
    return s;
  });
}

/** Same-size convolution with zero padding (used by the hand-built feature ladder). */
export function conv2dSame(img: Grid, k: Grid): Grid {
  const kh = k.length;
  const kw = k[0].length;
  const ph = Math.floor(kh / 2);
  const pw = Math.floor(kw / 2);
  const h = img.length;
  const w = img[0].length;
  return makeGrid(h, w, (r, c) => {
    let s = 0;
    for (let i = 0; i < kh; i++)
      for (let j = 0; j < kw; j++) {
        const rr = r + i - ph;
        const cc = c + j - pw;
        if (rr >= 0 && rr < h && cc >= 0 && cc < w) s += img[rr][cc] * k[i][j];
      }
    return s;
  });
}

export const relu = (g: Grid): Grid => g.map((row) => row.map((v) => Math.max(0, v)));

export function maxAbs(g: Grid) {
  let m = 0;
  for (const row of g) for (const v of row) m = Math.max(m, Math.abs(v));
  return m;
}

/** "0.50", "−1", "5": short and with a real minus sign. */
export function fmtNum(v: number, d = 2) {
  const r = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
  let s = Number.isInteger(r) ? String(r) : r.toFixed(d);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s.startsWith("-") ? `−${s.slice(1)}` : s;
}

/** Grey for a 0–255 value, as an opaque hex. */
export function grey(v: number) {
  const g = Math.max(0, Math.min(255, Math.round(v)));
  const h = g.toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
};
/** The darker and lighter of the theme's ink and background, whichever theme is active. */
const [DARK_INK, LIGHT_INK] = luminance(C.ink) < luminance(C.bg) ? [C.ink, C.bg] : [C.bg, C.ink];

/** Text colour that reads on top of a true-grey pixel (0–255). */
export const inkOn = (v: number) => (v > 140 ? DARK_INK : LIGHT_INK);

/** Text colour that reads on top of any opaque hex fill. */
export const readableOn = (hex: string) => (luminance(hex) > 150 ? DARK_INK : LIGHT_INK);
