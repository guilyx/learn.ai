/**
 * Seeded datasets for the chapter's visuals. Same seed, same dots, for everyone,
 * so the lesson text can point at "the group in the top left".
 */

import { blobs, gaussian, moons, rng } from "@/lib/data";
import type { P2 } from "./kmeans";

export type Labelled = P2 & { label: number };

function groups(seed: number, spec: { n: number; mx: number; my: number; sx: number; sy: number }[]): Labelled[] {
  const r = rng(seed);
  return spec.flatMap((g, label) =>
    Array.from({ length: g.n }, () => ({ x: g.mx + gaussian(r) * g.sx, y: g.my + gaussian(r) * g.sy, label })),
  );
}

/* ───────────── Lesson 1: no labels ───────────── */

/** Shoppers: visits per month (x) and average spend per visit in £ (y). Three hidden groups. */
export const SHOPPER_GROUPS = ["big weekly shop", "in between", "daily top-ups"];
export const SHOPPERS: Labelled[] = groups(31, [
  { n: 24, mx: 4, my: 84, sx: 1.1, sy: 11 },
  { n: 24, mx: 9.5, my: 46, sx: 1.6, sy: 8 },
  { n: 24, mx: 15.5, my: 17, sx: 2, sy: 5 },
]).map((p) => ({ ...p, x: Math.max(0.5, Math.min(20, p.x)), y: Math.max(3, Math.min(118, p.y)) }));

/** Points with no structure at all: uniform in the square. */
export const NOISE: Labelled[] = (() => {
  const r = rng(77);
  return Array.from({ length: 72 }, () => ({ x: r(), y: r(), label: 0 }));
})();

/** Card payments: hour of the day (x) and amount in £ (y). The last four are planted oddities. */
export const PAYMENTS: Labelled[] = [
  ...groups(12, [
    { n: 22, mx: 8.2, my: 5, sx: 0.8, sy: 1.6 }, // morning coffee
    { n: 22, mx: 12.8, my: 11, sx: 0.8, sy: 3 }, // lunch
    { n: 26, mx: 18.8, my: 42, sx: 1.4, sy: 14 }, // evening shopping and dinner
  ]).map((p) => ({ ...p, label: 0, x: Math.max(0, Math.min(24, p.x)), y: Math.max(1, p.y) })),
  { x: 3.4, y: 178, label: 1 },
  { x: 2.1, y: 64, label: 1 },
  { x: 11.6, y: 148, label: 1 },
  { x: 22.9, y: 122, label: 1 },
];
export const PAYMENT_RANGE = { x: [0, 24] as [number, number], y: [0, 200] as [number, number] };

/* ───────────── Lesson 2: k-means ───────────── */

/** Three blobs, coordinates in [-1, 1]. */
export const KM_POINTS: P2[] = blobs(90, 8, 0.16, [
  [-0.5, 0.4],
  [0.45, 0.42],
  [0.02, -0.45],
]).map(({ x, y }) => ({ x, y }));

export const KM_STARTS: Record<"good" | "bad", P2[]> = {
  good: [
    { x: -0.15, y: 0.75 },
    { x: 0.75, y: -0.1 },
    { x: -0.7, y: -0.6 },
  ],
  bad: [
    { x: -0.62, y: 0.55 },
    { x: -0.38, y: 0.3 },
    { x: 0.3, y: 0 },
  ],
};

/* ───────────── Lesson 3: choosing k ───────────── */

/** Four groups of different sizes and spreads, coordinates in [-1, 1]. */
export const ELBOW_POINTS: Labelled[] = groups(19, [
  { n: 34, mx: -0.5, my: 0.45, sx: 0.13, sy: 0.13 },
  { n: 30, mx: 0.42, my: 0.52, sx: 0.12, sy: 0.12 },
  { n: 30, mx: 0.5, my: -0.38, sx: 0.14, sy: 0.14 },
  { n: 26, mx: -0.35, my: -0.5, sx: 0.12, sy: 0.12 },
]);

/** Two crescents: k-means can't follow the curves. */
export const MOONS: Labelled[] = moons(160, 13, 0.07);

/** Customers: annual income in £ (x) and age in years (y). The real groups differ by age. */
export const AGE_INCOME: Labelled[] = groups(23, [
  { n: 40, mx: 38000, my: 26, sx: 11000, sy: 3.5 },
  { n: 40, mx: 42000, my: 57, sx: 11000, sy: 5 },
]).map((p) => ({ ...p, x: Math.max(12000, Math.min(78000, p.x)), y: Math.max(18, Math.min(75, p.y)) }));
