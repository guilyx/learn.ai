"use client";

import type { ReactNode } from "react";
import { useReadableFontSize } from "@/components/viz/kit";
import { C, readableOn } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { EDGES, N, POS } from "./karate";
import { MONO } from "./shared";

/** Zachary's karate club drawn with its fixed layout. Shared by the visuals and the showcase. */

export const KW = 560;
const PAD = 30;
const YMAX = Math.max(...POS.map((p) => p[1]));
export const KH = Math.round(YMAX * (KW - 2 * PAD) + 2 * PAD);

export const kx = (i: number) => PAD + POS[i][0] * (KW - 2 * PAD);
export const ky = (i: number) => PAD + (YMAX - POS[i][1]) * (KW - 2 * PAD);

export function KarateSvg({
  fill,
  ring,
  edge,
  labels = true,
  onTap,
  label,
  radius = 15,
  ariaLabel,
  transition = true,
  children,
}: {
  /** Fill colour of node i. */
  fill: (i: number) => string;
  /** Optional ring around node i (colour, width, dashed). */
  ring?: (i: number) => { color: string; width?: number; dash?: boolean } | null;
  /** Optional edge style. */
  edge?: (a: number, b: number) => { color: string; width?: number } | null;
  labels?: boolean;
  onTap?: (i: number) => void;
  /** Text inside node i (defaults to its number). */
  label?: (i: number) => string;
  radius?: number;
  ariaLabel: string;
  transition?: boolean;
  children?: ReactNode;
}) {
  const [ref, fs] = useReadableFontSize<SVGGElement>(9, 16);
  const theme = useTheme();
  const r = labels ? Math.max(radius, fs * 1.05) : radius;
  return (
    <svg viewBox={`0 0 ${KW} ${KH}`} className="w-full select-none" role="img" aria-label={ariaLabel}>
      <g ref={ref}>
        {EDGES.map(([a, b]) => {
          const s = edge?.(a, b);
          return (
            <line
              key={`${a}-${b}`}
              x1={kx(a)}
              y1={ky(a)}
              x2={kx(b)}
              y2={ky(b)}
              stroke={s?.color ?? C.lineStrong}
              strokeWidth={s?.width ?? 1.2}
              style={{ transition: transition ? "stroke 250ms" : undefined }}
            />
          );
        })}
        {children}
        {Array.from({ length: N }, (_, i) => {
          const f = fill(i);
          const rg = ring?.(i);
          return (
            <g key={i} onClick={onTap ? () => onTap(i) : undefined} style={{ cursor: onTap ? "pointer" : undefined }}>
              {onTap && <circle cx={kx(i)} cy={ky(i)} r={r + 5} fill="transparent" />}
              {rg && (
                <circle
                  cx={kx(i)}
                  cy={ky(i)}
                  r={r + 3 + (rg.width ?? 2.5) / 2}
                  fill="none"
                  stroke={rg.color}
                  strokeWidth={rg.width ?? 2.5}
                  strokeDasharray={rg.dash ? "4 3" : undefined}
                />
              )}
              <circle
                cx={kx(i)}
                cy={ky(i)}
                r={r}
                fill={f}
                stroke={C.surface}
                strokeWidth={1.5}
                style={{ transition: transition ? "fill 250ms" : undefined }}
              />
              {labels && (
                <text
                  x={kx(i)}
                  y={ky(i) + fs * 0.36}
                  textAnchor="middle"
                  fontSize={fs}
                  fontFamily={MONO}
                  fontWeight={600}
                  fill={readableOn(f, theme)}
                  style={{ pointerEvents: "none" }}
                >
                  {label ? label(i) : i}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
