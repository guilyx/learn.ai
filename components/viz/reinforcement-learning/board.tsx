"use client";

import type { ReactNode } from "react";
import { C, mix } from "@/lib/palette";
import { CELLS, COLS, MOVES, ROWS, type Kind } from "./world";

/** Drawing pieces for gridworlds: tiles, prize and trap marks, policy arrows, the agent. */

export const mono = "var(--font-geist-mono), monospace";
export const sans = "var(--font-geist-sans), sans-serif";

export type Geom = { rows: number; cols: number; cell: number; padX: number; padY: number; width: number; height: number };

export function makeGeom(rows: number, cols: number, cell: number, padX = 12, padY = 12, width?: number): Geom {
  const w = width ?? cols * cell + 2 * padX;
  return { rows, cols, cell, padX: (w - cols * cell) / 2, padY, width: w, height: rows * cell + 2 * padY };
}

/** Geometry of the chapter's small world, 560 wide like every visual. */
export const WORLD_GEOM = makeGeom(ROWS, COLS, 86, 12, 10, 560);

export const cellX = (g: Geom, s: number) => g.padX + (s % g.cols) * g.cell;
export const cellY = (g: Geom, s: number) => g.padY + Math.floor(s / g.cols) * g.cell;
export const centre = (g: Geom, s: number): [number, number] => [cellX(g, s) + g.cell / 2, cellY(g, s) + g.cell / 2];

export const WALL_FILL = mix(C.ink, 0.72);
export const OPEN_FILL = C.surface2;
export const PRIZE_FILL = (big: boolean) => mix(C.good, big ? 0.26 : 0.14);
export const TRAP_FILL = mix(C.bad, 0.14);

/** Tiles of a gridworld. `fill` overrides the colour of squares the agent can stand on. */
export function Tiles({
  g,
  kinds = CELLS,
  fill,
  fs,
  rewards = { small: "+2", big: "+10", trap: "−10" },
  subs = { small: "prize", big: "big prize" },
  showStart = true,
}: {
  g: Geom;
  kinds?: Kind[];
  fill?: (s: number) => string | undefined;
  fs: number;
  rewards?: { small?: string; big?: string; trap?: string };
  subs?: { small?: string; big?: string };
  showStart?: boolean;
}) {
  const inset = Math.max(1.5, g.cell * 0.03);
  const rx = g.cell * 0.12;
  return (
    <g>
      {kinds.map((k, s) => {
        const x = cellX(g, s) + inset;
        const y = cellY(g, s) + inset;
        const size = g.cell - 2 * inset;
        const [cx, cy] = [x + size / 2, y + size / 2];
        const base =
          k === "wall" ? WALL_FILL : k === "small" ? PRIZE_FILL(false) : k === "big" ? PRIZE_FILL(true) : k === "trap" ? TRAP_FILL : fill?.(s) ?? OPEN_FILL;
        return (
          <g key={s}>
            <rect x={x} y={y} width={size} height={size} rx={rx} fill={base} />
            {(k === "small" || k === "big") && (
              <>
                <text x={cx} y={cy - fs * 0.15} textAnchor="middle" fontSize={fs * (k === "big" ? 1.55 : 1.35)} fontWeight={700} fill={C.good} fontFamily={mono}>
                  {k === "big" ? rewards.big : rewards.small}
                </text>
                <text x={cx} y={cy + fs * 1.2} textAnchor="middle" fontSize={fs * 0.85} fill={C.good} fontFamily={sans}>
                  {k === "big" ? subs.big : subs.small}
                </text>
              </>
            )}
            {k === "trap" && (
              <>
                <text x={cx} y={cy - fs * 0.1} textAnchor="middle" fontSize={fs * 1.6} fontWeight={700} fill={C.bad} fontFamily={sans}>
                  ✗
                </text>
                <text x={cx} y={cy + fs * 1.25} textAnchor="middle" fontSize={fs * 0.85} fill={C.bad} fontFamily={mono}>
                  {rewards.trap}
                </text>
              </>
            )}
            {k === "start" && showStart && (
              <text x={x + 6} y={y + fs * 0.95} fontSize={fs * 0.78} fill={C.ink3} fontFamily={sans}>
                start
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** A policy arrow pointing from the centre of square `s` in direction `a`. */
export function PolicyArrow({
  g,
  s,
  a,
  color = C.signal,
  opacity = 1,
  length = 0.3,
  width = 3,
  offset = 0,
}: {
  g: Geom;
  s: number;
  a: number;
  color?: string;
  opacity?: number;
  length?: number;
  width?: number;
  /** shift the arrow along its direction (in cells) */
  offset?: number;
}) {
  const [cx, cy] = centre(g, s);
  const [dr, dc] = MOVES[a];
  const L = g.cell * length;
  const o = g.cell * offset;
  const x0 = cx - (dc * L) / 2 + dc * o;
  const y0 = cy - (dr * L) / 2 + dr * o;
  const x1 = cx + (dc * L) / 2 + dc * o;
  const y1 = cy + (dr * L) / 2 + dr * o;
  const h = Math.max(5, width * 2.4);
  // arrowhead
  const px = -dr;
  const py = dc;
  const head = `${x1 + dc * h * 0.6},${y1 + dr * h * 0.6} ${x1 + px * h * 0.75},${y1 + py * h * 0.75} ${x1 - px * h * 0.75},${y1 - py * h * 0.75}`;
  return (
    <g opacity={opacity}>
      <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <polygon points={head} fill={color} />
    </g>
  );
}

/** The agent: a magenta disc that glides between squares (no glide with reduced motion). */
export function Agent({ g, s, reduced, r = 0.2, children }: { g: Geom; s: number; reduced?: boolean; r?: number; children?: ReactNode }) {
  const [cx, cy] = centre(g, s);
  return (
    <g style={{ transform: `translate(${cx}px, ${cy}px)`, transition: reduced ? undefined : "transform 160ms ease-out" }}>
      <circle r={g.cell * r} fill={C.signal} stroke={C.surface} strokeWidth={3} />
      {children}
    </g>
  );
}
