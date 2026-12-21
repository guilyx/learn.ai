"use client";

import { C, mix } from "@/lib/palette";
import type { P2 } from "./kmeans";

/** One colour per cluster, in a colour-blind-checked order, then two lighter extras for k = 7, 8. */
export const CLUSTER = [C.a, C.b, C.good, C.grad, C.violet, C.signal, C.ink2, mix(C.a, 0.45)];
export const clusterColour = (j: number) => CLUSTER[j % CLUSTER.length];

/** A cluster centre: a ringed disc with a cross, so it never reads as just another point. */
export function CentreMarker({ x, y, color, r = 11, dragging }: { x: number; y: number; color: string; r?: number; dragging?: boolean }) {
  const s = dragging ? r + 2 : r;
  return (
    <g transform={`translate(${x} ${y})`} style={{ transition: "transform 450ms cubic-bezier(.22,1,.36,1)" }}>
      <circle r={s} fill={color} stroke={C.ink} strokeWidth={2.5} />
      <path d={`M${-s * 0.5} 0H${s * 0.5}M0 ${-s * 0.5}V${s * 0.5}`} stroke={C.surface} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

/**
 * The region of the rectangle closer to centres[i] than to any other centre (a Voronoi cell),
 * found by clipping the rectangle with one half-plane per other centre.
 */
export function voronoiCells(
  centres: P2[],
  rect: { x0: number; y0: number; x1: number; y1: number },
  /** optional affine map from the rectangle's space to the space the centres live in */
  toSpace: (p: P2) => P2 = (p) => p,
): P2[][] {
  const box: P2[] = [
    { x: rect.x0, y: rect.y0 },
    { x: rect.x1, y: rect.y0 },
    { x: rect.x1, y: rect.y1 },
    { x: rect.x0, y: rect.y1 },
  ];
  return centres.map((c, i) => {
    let poly = box;
    centres.forEach((o, j) => {
      if (i === j || poly.length === 0) return;
      // keep points p with (p - m) · (o - c) <= 0, m = midpoint
      const nx = o.x - c.x;
      const ny = o.y - c.y;
      if (nx === 0 && ny === 0) return;
      const mx = (o.x + c.x) / 2;
      const my = (o.y + c.y) / 2;
      const side = (p: P2) => {
        const q = toSpace(p);
        return (q.x - mx) * nx + (q.y - my) * ny;
      };
      const out: P2[] = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const sa = side(a);
        const sb = side(b);
        if (sa <= 0) out.push(a);
        if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
          const t = sa / (sa - sb);
          out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
      poly = out;
    });
    return poly;
  });
}

export const polyPath = (pts: P2[]) => (pts.length ? `M${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L")}Z` : "");

export const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
