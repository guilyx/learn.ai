"use client";

/**
 * Helpers shared by the classification visuals (and reused by the neural-networks chapter).
 * A linear model's probability only changes along its weight vector, so it can be
 * shaded exactly with one SVG linear gradient instead of thousands of cells.
 */

import { useId } from "react";
import { C } from "@/lib/palette";
import type { Scale } from "@/components/viz/kit";

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const A = rgb(C.a);
const B = rgb(C.b);

/** Colour for "probability of class B" p: class A colour at 0, class B colour at 1. */
export function probColor(p: number) {
  const m = (i: number) => Math.round(A[i] + (B[i] - A[i]) * p);
  return `rgb(${m(0)}, ${m(1)}, ${m(2)})`;
}
/** Background opacity: faint when unsure, stronger when confident. */
export const probAlpha = (p: number, base = 0.05, extra = 0.22) => base + extra * Math.abs(2 * p - 1);

/** Mean binary cross-entropy, clipped so log(0) never happens. */
export function bce(ps: number[], ys: number[]) {
  let s = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = Math.min(1 - 1e-9, Math.max(1e-9, ps[i]));
    s += -(ys[i] * Math.log(p) + (1 - ys[i]) * Math.log(1 - p));
  }
  return s / ps.length;
}

/**
 * Where the line w1·x + w2·y + b = 0 crosses a box. Returns two points in data
 * coordinates, or null if the line misses the box (or w is ~0).
 */
export function lineInBox(w1: number, w2: number, b: number, x0: number, x1: number, y0: number, y1: number, level = 0) {
  const c = b - level;
  const pts: [number, number][] = [];
  const eps = 1e-9;
  if (Math.abs(w2) > eps) {
    for (const x of [x0, x1]) {
      const y = -(w1 * x + c) / w2;
      if (y >= y0 - eps && y <= y1 + eps) pts.push([x, y]);
    }
  }
  if (Math.abs(w1) > eps) {
    for (const y of [y0, y1]) {
      const x = -(w2 * y + c) / w1;
      if (x >= x0 - eps && x <= x1 + eps) pts.push([x, y]);
    }
  }
  // dedupe corner hits
  const out: [number, number][] = [];
  for (const p of pts) if (!out.some((q) => Math.abs(q[0] - p[0]) < 1e-7 && Math.abs(q[1] - p[1]) < 1e-7)) out.push(p);
  return out.length >= 2 ? ([out[0], out[1]] as const) : null;
}

/**
 * Shade a rectangle by σ(w1·x + w2·y + b). Needs x and y scales with the same
 * pixels-per-unit so the gradient stays perpendicular to the boundary.
 * `hard` draws a step instead of a sigmoid (for perceptron-style neurons).
 */
export function LinearShade({
  w1,
  w2,
  b,
  x,
  y,
  hard = false,
  strength = 1,
}: {
  w1: number;
  w2: number;
  b: number;
  x: Scale;
  y: Scale;
  hard?: boolean;
  strength?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [px0, px1] = x.range;
  const [py0, py1] = y.range;
  const left = Math.min(px0, px1);
  const top = Math.min(py0, py1);
  const width = Math.abs(px1 - px0);
  const height = Math.abs(py1 - py0);
  const n2 = w1 * w1 + w2 * w2;

  if (n2 < 1e-6) {
    const p = sigmoid(b);
    const fill = hard ? (b > 0 ? C.b : C.a) : probColor(p);
    const op = hard ? 0.16 * strength : probAlpha(p) * strength;
    return <rect x={left} y={top} width={width} height={height} fill={fill} opacity={op} />;
  }

  // gradient runs along w from z = -Z to z = +Z, through the point nearest the origin
  const Z = hard ? 0.02 : 6;
  const cx = (-b * w1) / n2;
  const cy = (-b * w2) / n2;
  const ux = w1 / n2;
  const uy = w2 / n2;
  const g0 = { x: x(cx - Z * ux), y: y(cy - Z * uy) };
  const g1 = { x: x(cx + Z * ux), y: y(cy + Z * uy) };
  const stops = hard
    ? [
        { o: 0, c: C.a, a: 0.16 },
        { o: 0.5, c: C.a, a: 0.16 },
        { o: 0.5, c: C.b, a: 0.16 },
        { o: 1, c: C.b, a: 0.16 },
      ]
    : Array.from({ length: 13 }, (_, i) => {
        const z = -Z + (2 * Z * i) / 12;
        const p = sigmoid(z);
        return { o: i / 12, c: probColor(p), a: probAlpha(p) };
      });

  return (
    <>
      <defs>
        <linearGradient id={`ls${id}`} gradientUnits="userSpaceOnUse" x1={g0.x} y1={g0.y} x2={g1.x} y2={g1.y}>
          {stops.map((s, i) => (
            <stop key={i} offset={s.o} stopColor={s.c} stopOpacity={s.a * strength} />
          ))}
        </linearGradient>
      </defs>
      <rect x={left} y={top} width={width} height={height} fill={`url(#ls${id})`} />
    </>
  );
}

/** Small arrow head path pointing along (dx, dy) in SVG pixels, tip at (x, y). */
export function arrowHead(x: number, y: number, dx: number, dy: number, size = 9) {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const bx = x - ux * size;
  const by = y - uy * size;
  const px = -uy * size * 0.55;
  const py = ux * size * 0.55;
  return `M${x},${y} L${bx + px},${by + py} L${bx - px},${by - py} Z`;
}
