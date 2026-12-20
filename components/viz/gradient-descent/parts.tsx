"use client";

import { useMemo } from "react";
import { Axes, scaleLinear, type Scale } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { contour, loss, type Bowl, type Data } from "./landscape";

/** Shared pieces for the chapter 3 visuals. */

export const mono = "var(--font-geist-mono), monospace";

/** A straight arrow with a triangular head. */
export function Arrow({
  x1,
  y1,
  x2,
  y2,
  color,
  width = 2.5,
  dashed = false,
  head = 8,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width?: number;
  dashed?: boolean;
  head?: number;
}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const h = Math.min(head, len * 0.6);
  const bx = x2 - ux * h;
  const by = y2 - uy * h;
  return (
    <g pointerEvents="none">
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "4 4" : undefined} strokeLinecap="round" />
      <path d={`M${x2} ${y2} L${bx - uy * h * 0.55} ${by + ux * h * 0.55} L${bx + uy * h * 0.55} ${by - ux * h * 0.55} Z`} fill={color} />
    </g>
  );
}

/**
 * Domain for b so that one unit of w and one unit of b take the same number
 * of pixels. Then contour ellipses aren't distorted and the gradient arrow
 * really is at right angles to them.
 */
export function equalAspectB(wDomain: [number, number], plotW: number, plotH: number, centre: number): [number, number] {
  const span = ((wDomain[1] - wDomain[0]) * plotH) / plotW;
  return [centre - span / 2, centre + span / 2];
}

const LEVELS = [0.04, 0.07, 0.12, 0.25, 0.5, 1, 2, 4, 8, 16];

/** Heat map + exact contour ellipses of the MSE over (w, b). */
export function ContourMap({
  x,
  y,
  bowl,
  data,
  clipId,
  cells = [64, 48],
  showOpt = true,
}: {
  x: Scale;
  y: Scale;
  bowl: Bowl;
  data: Data;
  clipId: string;
  cells?: [number, number];
  showOpt?: boolean;
}) {
  const [GX, GY] = cells;
  const [w0, w1] = x.domain;
  const [b0, b1] = y.domain;
  const heat = useMemo(() => {
    const vals: { i: number; j: number; v: number }[] = [];
    let hi = 0;
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const v = loss(w0 + ((i + 0.5) / GX) * (w1 - w0), b0 + ((j + 0.5) / GY) * (b1 - b0), data);
        hi = Math.max(hi, v);
        vals.push({ i, j, v });
      }
    const lo = bowl.lmin;
    const span = Math.log(hi / lo);
    return vals.map((c) => ({ ...c, t: Math.log(c.v / lo) / span }));
  }, [GX, GY, w0, w1, b0, b1, data, bowl.lmin]);

  const px0 = x(w0);
  const py0 = y(b0);
  const cw = (x(w1) - px0) / GX;
  const ch = (py0 - y(b1)) / GY;
  // The cells never change while you drag, so build them once.
  const cellEls = useMemo(
    () =>
      heat.map((c) => (
        <rect
          key={`${c.i}-${c.j}`}
          x={px0 + c.i * cw}
          y={py0 - (c.j + 1) * ch}
          width={cw + 0.6}
          height={ch + 0.6}
          fill={mix(C.b, 0.03 + 0.42 * Math.pow(c.t, 1.15))}
          shapeRendering="crispEdges"
        />
      )),
    [heat, px0, py0, cw, ch],
  );
  const rings = useMemo(
    () =>
      LEVELS.map((lv) => contour(bowl, bowl.lmin + lv))
        .filter((pts) => pts.length)
        .map((pts) => pts.map((p, k) => `${k ? "L" : "M"}${x(p.w).toFixed(1)} ${y(p.b).toFixed(1)}`).join(" ")),
    [bowl, x, y],
  );

  return (
    <g>
      <g clipPath={`url(#${clipId})`}>
        {cellEls}
        {rings.map((d, k) => (
          <path key={k} d={d} fill="none" stroke={C.ink} strokeOpacity={k < 3 ? 0.32 : 0.18} strokeWidth={1} />
        ))}
      </g>
      <Axes x={x} y={y} xLabel="w (slope)" yLabel="b (intercept)" grid={false} />
      {showOpt && (
        <g transform={`translate(${x(bowl.opt.w)} ${y(bowl.opt.b)})`} pointerEvents="none">
          <circle r={7} fill="none" stroke={C.signal} strokeWidth={2} />
          <circle r={2.5} fill={C.signal} />
        </g>
      )}
    </g>
  );
}

/** The flats (in chapter 3 units) with a line and its residuals. */
export function DataPanel({
  w,
  b,
  data,
  width = 560,
  height = 230,
  clipId,
  label,
}: {
  w: number;
  b: number;
  data: Data;
  width?: number;
  height?: number;
  clipId: string;
  label?: string;
}) {
  const M = { l: 54, r: 14, t: 14, b: 42 };
  const x = scaleLinear([0.2, 1.25], [M.l, width - M.r]);
  const y = scaleLinear([1, 4.6], [height - M.b, M.t]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full select-none" role="img" aria-label="The flats and the current line">
      <defs>
        <clipPath id={clipId}>
          <rect x={M.l} y={M.t} width={width - M.l - M.r} height={height - M.t - M.b} />
        </clipPath>
      </defs>
      <Axes x={x} y={y} xLabel="size (100 m²)" yLabel="price (£100k)" xTicks={[0.25, 0.5, 0.75, 1]} yTicks={[1, 2, 3, 4]} />
      <g clipPath={`url(#${clipId})`}>
        {data.xs.map((xv, i) => (
          <line key={`r${i}`} x1={x(xv)} x2={x(xv)} y1={y(data.ys[i])} y2={y(w * xv + b)} stroke={C.b} strokeWidth={2} opacity={0.85} />
        ))}
        <line x1={x(0.2)} x2={x(1.25)} y1={y(w * 0.2 + b)} y2={y(w * 1.25 + b)} stroke={C.signal} strokeWidth={3} />
      </g>
      {data.xs.map((xv, i) => (
        <circle key={i} cx={x(xv)} cy={y(data.ys[i])} r={5} fill={C.a} stroke={C.surface} strokeWidth={1.5} />
      ))}
      {label && (
        <text x={M.l + 8} y={M.t + 14} fontSize={11} fill={C.ink3} fontFamily={mono}>
          {label}
        </text>
      )}
    </svg>
  );
}
