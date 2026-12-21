/**
 * Procedural scenes for the palette extractor. Each is a 120 × 80 RGB image, drawn
 * from gradients and shapes, so it's the same on every device.
 *
 * `sunset` is a line-by-line port of make_sunset() in the chapter's project
 * (content/chapters/unsupervised/project.mdx). Keep the two in step: the showcase's
 * numbers are only true while they draw the same pixels.
 */

export const SCENE_W = 120;
export const SCENE_H = 80;

export interface RGBImage {
  w: number;
  h: number;
  /** r, g, b, r, g, b, … row by row, 0–255 */
  data: Uint8Array;
}

type RGB = [number, number, number];
type Stops = [number, RGB][];

/** Piecewise-linear gradient, same arithmetic as _ramp() in the project. */
function ramp(t: number, stops: Stops): RGB {
  const lo = stops[0][0];
  const hi = stops[stops.length - 1][0];
  const tt = Math.min(hi, Math.max(lo, t));
  let out: RGB = [0, 0, 0];
  for (let i = 0; i < stops.length - 1; i++) {
    const [s0, c0] = stops[i];
    const [s1, c1] = stops[i + 1];
    if (tt >= s0) {
      const f = (tt - s0) / (s1 - s0);
      out = [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f];
    }
  }
  return out;
}

const blend = (b: RGB, c: RGB, a: number): RGB => [b[0] + (c[0] - b[0]) * a, b[1] + (c[1] - b[1]) * a, b[2] + (c[2] - b[2]) * a];
const sq = (x: number) => x * x;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function render(w: number, h: number, pixel: (u: number, v: number) => RGB): RGBImage {
  const data = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = pixel((x + 0.5) / w, (y + 0.5) / h);
      const i = (y * w + x) * 3;
      data[i] = Math.floor(clamp01(c[0]) * 255 + 0.5);
      data[i + 1] = Math.floor(clamp01(c[1]) * 255 + 0.5);
      data[i + 2] = Math.floor(clamp01(c[2]) * 255 + 0.5);
    }
  return { w, h, data };
}

/** Tiny integer hash → [0, 1), for stars, windows and flowers. */
function hash(a: number, b: number, seed = 0) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seed, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* ───────────── Sunset (the project's scene) ───────────── */

const SUNSET_SKY: Stops = [
  [0.0, [0.15, 0.12, 0.35]],
  [0.28, [0.55, 0.22, 0.48]],
  [0.45, [0.93, 0.42, 0.38]],
  [0.6, [1.0, 0.78, 0.45]],
];
const CLOUDS = [
  [0.2, 0.3, 0.22, 0.025],
  [0.3, 0.78, 0.18, 0.02],
  [0.38, 0.18, 0.14, 0.018],
];

export function sunset(w = SCENE_W, h = SCENE_H) {
  const aspect = w / h;
  const horizon = 0.6;
  const [su, sv, sr] = [0.68, 0.56, 0.1];
  return render(w, h, (u, v) => {
    let img = ramp(v, SUNSET_SKY);
    const d = Math.sqrt(sq((u - su) * aspect) + sq(v - sv));
    img = blend(img, [1.0, 0.85, 0.55], 0.55 * Math.exp(-(d * d) / 0.03));
    if (d < sr) img = [1.0, 0.95, 0.72];
    for (const [cv, cu, cw, ch] of CLOUDS) {
      const c = 1 - sq((u - cu) / cw) - sq((v - cv) / ch);
      if (c > 0) img = blend(img, [0.98, 0.6, 0.55], Math.min(0.85, Math.max(0, c * 2.5)));
    }
    const hill = 0.5 + 0.03 * Math.sin(u * 9.0 + 1.0) + 0.015 * Math.sin(u * 23.0) + 0.2 * Math.exp(-sq((u - su) / 0.13));
    if (v > hill && v < horizon) img = ramp(v, [[0.45, [0.5, 0.24, 0.45]], [0.6, [0.36, 0.16, 0.36]]]);
    let sea = ramp(v, [[horizon, [0.62, 0.32, 0.46]], [1.0, [0.13, 0.1, 0.3]]]);
    const glint = Math.abs(u - su) * aspect < 0.11 * (1.15 - (v - horizon) * 1.6) && Math.sin(v * 140.0) > 0.1;
    if (glint) sea = blend(sea, [1.0, 0.8, 0.5], 0.8);
    if (v >= horizon) img = sea;
    if (v > 0.68 + 0.9 * sq(u - 0.08)) img = ramp(v, [[0.6, [0.2, 0.1, 0.22]], [1.0, [0.07, 0.05, 0.12]]]);
    return img;
  });
}

/* ───────────── Coast: a sunny bay ───────────── */

export function coast(w = SCENE_W, h = SCENE_H) {
  const aspect = w / h;
  const puffs: [number, number, number][] = [
    [0.18, 0.18, 0.07], [0.25, 0.14, 0.09], [0.33, 0.19, 0.07], [0.62, 0.1, 0.05], [0.68, 0.08, 0.07], [0.75, 0.11, 0.05],
  ];
  return render(w, h, (u, v) => {
    let img = ramp(v, [[0, [0.33, 0.6, 0.88]], [0.45, [0.7, 0.86, 0.96]]]);
    let cloud = 0;
    for (const [cu, cv, r] of puffs) cloud = Math.max(cloud, 1 - Math.sqrt(sq((u - cu) * aspect) + sq((v - cv) * 1.6)) / r);
    if (cloud > 0) img = blend(img, v < 0.17 ? [1, 1, 1] : [0.86, 0.9, 0.95], Math.min(1, cloud * 4));
    const horizon = 0.45;
    if (v >= horizon) {
      img = ramp(v, [[horizon, [0.12, 0.45, 0.66]], [0.75, [0.1, 0.62, 0.7]], [1, [0.35, 0.8, 0.78]]]);
      if (Math.sin(u * 60 + v * 220) > 0.92 && v > 0.5) img = blend(img, [1, 1, 1], 0.35);
    }
    // headland with grass on the right
    const cliff = 0.32 + 0.6 * sq(Math.max(0, 1 - u) / 0.42) * 0.25;
    if (u > 0.62 && v > cliff + (1 - u) * 0.5) img = v < cliff + (1 - u) * 0.5 + 0.06 ? [0.36, 0.6, 0.27] : ramp(v, [[0.3, [0.55, 0.47, 0.38]], [1, [0.4, 0.33, 0.27]]]);
    // beach and foam
    const shore = 0.78 + 0.12 * Math.sin(u * 3.2 + 0.6) - 0.25 * u;
    if (u < 0.75 && v > shore) img = v < shore + 0.025 ? [0.95, 0.97, 0.96] : ramp(v, [[0.6, [0.93, 0.84, 0.64]], [1, [0.86, 0.74, 0.52]]]);
    return img;
  });
}

/* ───────────── Meadow: rolling hills in spring ───────────── */

export function meadow(w = SCENE_W, h = SCENE_H) {
  const aspect = w / h;
  return render(w, h, (u, v) => {
    let img = ramp(v, [[0, [0.45, 0.7, 0.93]], [0.5, [0.86, 0.93, 0.97]]]);
    const d = Math.sqrt(sq((u - 0.2) * aspect) + sq(v - 0.2));
    img = blend(img, [1, 0.97, 0.8], 0.6 * Math.exp(-(d * d) / 0.02));
    if (d < 0.075) img = [1, 0.93, 0.6];
    const far = 0.46 + 0.05 * Math.sin(u * 5 + 2) + 0.02 * Math.sin(u * 13);
    const mid = 0.6 + 0.07 * Math.sin(u * 4 - 0.5);
    const near = 0.76 - 0.1 * Math.sin(u * 3 + 1.2);
    if (v > far) img = [0.42, 0.62, 0.5];
    if (v > mid) img = ramp(v, [[0.5, [0.47, 0.72, 0.33]], [0.8, [0.36, 0.6, 0.25]]]);
    // a red-roofed cottage on the middle hill
    const hx = 0.72;
    const top = 0.6 + 0.07 * Math.sin(hx * 4 - 0.5);
    if (Math.abs(u - hx) < 0.045 && v > top - 0.07 && v < top) img = [0.95, 0.92, 0.84];
    if (v > top - 0.13 && v < top - 0.06 && Math.abs(u - hx) * aspect < (v - (top - 0.13)) * 1.1) img = [0.75, 0.22, 0.18];
    if (v > near) {
      img = ramp(v, [[0.6, [0.3, 0.55, 0.2]], [1, [0.2, 0.42, 0.14]]]);
      const cx = Math.floor(u * w);
      const cy = Math.floor(v * h);
      const r = hash(cx, cy, 3);
      if (r > 0.95) img = r > 0.975 ? [0.98, 0.84, 0.2] : [0.98, 0.98, 0.95];
      else if (r > 0.93) img = [0.86, 0.36, 0.55];
    }
    return img;
  });
}

/* ───────────── Night: a city by the water ───────────── */

export function night(w = SCENE_W, h = SCENE_H) {
  const aspect = w / h;
  return render(w, h, (u, v) => {
    let img = ramp(v, [[0, [0.03, 0.05, 0.16]], [0.6, [0.12, 0.16, 0.38]]]);
    const x = Math.floor(u * w);
    const y = Math.floor(v * h);
    if (v < 0.45 && hash(x, y, 1) > 0.985) img = [0.95, 0.95, 0.85];
    const d = Math.sqrt(sq((u - 0.78) * aspect) + sq(v - 0.18));
    img = blend(img, [0.6, 0.65, 0.85], 0.35 * Math.exp(-(d * d) / 0.015));
    if (d < 0.07) img = [0.96, 0.94, 0.84];
    const waterline = 0.7;
    const block = Math.floor(u * 17);
    const roof = 0.32 + 0.3 * hash(block, 0, 7);
    if (v > roof && v < waterline) {
      img = [0.07, 0.07, 0.13];
      const wx = x % 3;
      const wy = y % 3;
      if (wx === 1 && wy === 1 && hash(x, y, 9) > 0.55) img = hash(x, y, 4) > 0.3 ? [1, 0.8, 0.38] : [0.6, 0.85, 1];
    }
    if (v >= waterline) {
      img = ramp(v, [[waterline, [0.1, 0.13, 0.3]], [1, [0.03, 0.05, 0.14]]]);
      const ry = 2 * waterline - v;
      const rroof = roof;
      if (ry > rroof && Math.sin(v * 180 + u * 6) > -0.2) img = blend(img, [0.07, 0.07, 0.13], 0.6);
      if (hash(x, y, 11) > 0.93 && Math.abs(u - 0.78) < 0.06) img = [0.8, 0.8, 0.75];
      if (Math.sin(v * 160) > 0.6 && hash(block, y, 5) > 0.75) img = blend(img, [1, 0.8, 0.38], 0.5);
    }
    return img;
  });
}

export const SCENES = [
  { id: "sunset", name: "Sunset", draw: sunset },
  { id: "coast", name: "Coast", draw: coast },
  { id: "meadow", name: "Meadow", draw: meadow },
  { id: "night", name: "Night", draw: night },
] as const;

export type SceneId = (typeof SCENES)[number]["id"];
