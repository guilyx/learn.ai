import { gaussian, rng } from "@/lib/data";
import { C } from "@/lib/palette";

/** The fruit basket used throughout chapter 1 (and its project). */

export type FruitKind = "apple" | "lemon";
export interface Fruit {
  id: number;
  kind: FruitKind;
  weight: number; // grams
  sweetness: number; // 0–10
  roundness: number; // 0–1
}

export const FRUIT_COLOR: Record<FruitKind, string> = { apple: C.b, lemon: C.grad };
export const FRUIT_EMOJI: Record<FruitKind, string> = { apple: "🍎", lemon: "🍋" };

export const FEATURES = {
  weight: { label: "Weight", unit: "g", min: 60, max: 240, fmt: (v: number) => `${Math.round(v)} g` },
  sweetness: { label: "Sweetness", unit: "/10", min: 0, max: 10, fmt: (v: number) => `${v.toFixed(1)}` },
  roundness: { label: "Roundness", unit: "", min: 0.5, max: 1, fmt: (v: number) => v.toFixed(2) },
} as const;
export type Feature = keyof typeof FEATURES;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Deterministic basket. `overlap` > 1 makes the two kinds harder to tell apart.
 * `appleShare` other than 0.5 makes the basket lopsided (used to show underfitting).
 */
export function makeFruits(n = 36, seed = 21, overlap = 1, appleShare = 0.5): Fruit[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, id) => {
    const kind: FruitKind = appleShare === 0.5 ? (id % 2 === 0 ? "apple" : "lemon") : r() < appleShare ? "apple" : "lemon";
    const apple = kind === "apple";
    return {
      id,
      kind,
      weight: clamp((apple ? 172 : 118) + gaussian(r) * (apple ? 24 : 20) * overlap, 65, 235),
      sweetness: clamp((apple ? 6.8 : 3.4) + gaussian(r) * 1.1 * overlap, 0.3, 9.8),
      roundness: clamp((apple ? 0.82 : 0.78) + gaussian(r) * 0.07, 0.52, 0.99),
    };
  });
}

/** Position of a fruit in [0,1]² for a pair of features (min-max scaled). */
export function toUnit(f: Fruit, fx: Feature, fy: Feature) {
  const X = FEATURES[fx];
  const Y = FEATURES[fy];
  return { x: (f[fx] - X.min) / (X.max - X.min), y: (f[fy] - Y.min) / (Y.max - Y.min) };
}

export interface Neighbour {
  fruit: Fruit;
  d: number;
}

/** k nearest neighbours of a point (in unit space) among fruits. */
export function nearest(p: { x: number; y: number }, fruits: Fruit[], k: number, fx: Feature = "weight", fy: Feature = "sweetness"): Neighbour[] {
  return fruits
    .map((fruit) => {
      const u = toUnit(fruit, fx, fy);
      return { fruit, d: Math.hypot(u.x - p.x, u.y - p.y) };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, k);
}

export function vote(ns: Neighbour[]): { winner: FruitKind; apple: number; lemon: number } {
  const apple = ns.filter((n) => n.fruit.kind === "apple").length;
  const lemon = ns.length - apple;
  // Ties go to the single closest neighbour.
  const winner = apple === lemon ? ns[0].fruit.kind : apple > lemon ? "apple" : "lemon";
  return { winner, apple, lemon };
}
