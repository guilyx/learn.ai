"use client";

/**
 * Small shared pieces for the chapter's visuals: pixel grids, the colour rules, number formatting,
 * and a hook that loads the digit data on demand (it's ~80 KB, so it isn't in the main bundle).
 *
 * Colour rules in this chapter:
 *   digit pixels      → ink on paper (more ink = darker), like handwriting
 *   filter weights    → magenta (signal) positive, ink negative, as in chapter 9
 *   feature maps      → violet (internal state)
 *   probabilities     → magenta (the model's answer)
 */

import { useEffect, useState } from "react";
import { C, mix } from "@/lib/palette";
import { decodeDigits, type CnnWeights } from "./cnn";

export const MONO = "var(--font-geist-mono), monospace";

/** A pixel 0–1 as ink on paper. */
export const inkFill = (v: number) => mix(C.ink, 0.03 + 0.92 * Math.max(0, Math.min(1, v)), C.surface);

/** A signed weight: magenta for positive, ink for negative, faint for zero. */
export function signedFill(v: number, scale: number) {
  if (scale === 0 || Math.abs(v) < 1e-9) return C.surface2;
  const a = 0.1 + 0.8 * Math.min(1, Math.abs(v) / scale);
  return mix(v > 0 ? C.signal : C.ink, v > 0 ? a : a * 0.85, C.surface2);
}

/** A non-negative activation as violet. */
export const actFill = (v: number, scale: number) =>
  v <= 1e-9 || scale <= 0 ? C.surface2 : mix(C.violet, 0.12 + 0.83 * Math.min(1, v / scale), C.surface2);

/** "0.5", "−1.25", "3": short, with a real minus sign. */
export function fmt(v: number, d = 2) {
  const r = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
  let s = r.toFixed(d);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s.startsWith("-") ? `−${s.slice(1)}` : s;
}

export const pct = (p: number) => `${Math.round(p * 100)}%`;

/** A rows × cols grid of opaque cells. values are row-major. */
export function CellGrid({
  x,
  y,
  rows,
  cols,
  cell,
  values,
  fill,
  outline = C.lineStrong,
  rx = 0,
  gap = 0,
}: {
  x: number;
  y: number;
  rows: number;
  cols: number;
  cell: number;
  values: ArrayLike<number>;
  fill: (v: number, i: number) => string;
  outline?: string | null;
  rx?: number;
  gap?: number;
}) {
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      cells.push(
        <rect
          key={i}
          x={x + c * cell + gap / 2}
          y={y + r * cell + gap / 2}
          width={cell - gap}
          height={cell - gap}
          rx={rx}
          fill={fill(values[i], i)}
          shapeRendering={gap || rx ? undefined : "crispEdges"}
        />,
      );
    }
  return (
    <g>
      {cells}
      {outline && <rect x={x} y={y} width={cols * cell} height={rows * cell} fill="none" stroke={outline} rx={rx ? rx + 1 : 0} />}
    </g>
  );
}

export type DigitData = {
  train: Uint8Array;
  trainLabels: number[];
  test: Uint8Array;
  testLabels: number[];
  /** the project's trained network, and the same network trained with shifted copies */
  trained: CnnWeights;
  augmented: CnnWeights;
  shiftAccuracy: { plain: number[][]; aug: number[][] };
};

let cache: Promise<DigitData> | null = null;

/** The 1,000 training and 300 test digits and the trained weights, loaded on first use. null until ready. */
export function useDigitData() {
  const [data, setData] = useState<DigitData | null>(null);
  useEffect(() => {
    let live = true;
    cache ??= Promise.all([import("./digits"), import("./trained")]).then(([m, t]) => ({
      train: decodeDigits(m.TRAIN_PIXELS),
      trainLabels: Array.from(m.TRAIN_LABELS, Number),
      test: decodeDigits(m.TEST_PIXELS),
      testLabels: Array.from(m.TEST_LABELS, Number),
      trained: t.TRAINED,
      augmented: t.AUGMENTED,
      shiftAccuracy: t.SHIFT_ACCURACY,
    }));
    cache.then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, []);
  return data;
}

/** Placeholder with the visual's proportions while data loads. */
export function Loading({ ratio = "560 / 360" }: { ratio?: string }) {
  return <div className="w-full animate-pulse bg-surface-2" style={{ aspectRatio: ratio }} aria-hidden />;
}
