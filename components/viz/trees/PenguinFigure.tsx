"use client";

import { C, mix } from "@/lib/palette";
import { clamp } from "@/components/viz/kit";

/**
 * A penguin drawn from its four measurements, side on, facing right. Bill length and depth,
 * flipper length and body mass all change the drawing (a little exaggerated, so you can see it).
 * Draws inside a 120 × 132 box; place it with `transform`.
 */
export function PenguinFigure({ x, transform }: { x: number[]; transform?: string }) {
  const [billL, billD, flipper, mass] = x;
  const s = clamp(0.78 + ((mass - 2700) / 3600) * 0.36, 0.72, 1.18); // body scale
  const ground = 126;
  const bodyRy = 38 * s;
  const bodyRx = 25 * s;
  const cx = 52;
  const cy = ground - 6 - bodyRy;
  const headR = 15 * (0.85 + 0.15 * s);
  const hx = cx + 4;
  const hy = cy - bodyRy + 4;
  const L = 12 + ((clamp(billL, 30, 62) - 30) / 32) * 26; // 12..38
  const D = 5 + ((clamp(billD, 12, 23) - 12) / 11) * 9; // 5..14
  const bx = hx + headR * 0.82;
  const by = hy + 3;
  const F = 34 + ((clamp(flipper, 165, 235) - 165) / 70) * 34; // 34..68
  const sx = cx + 6;
  const sy = cy - bodyRy * 0.45;
  return (
    <g transform={transform}>
      {/* shadow */}
      <ellipse cx={cx} cy={ground} rx={bodyRx * 1.1} ry={3.5} fill={mix(C.ink, 0.12)} />
      {/* feet */}
      <ellipse cx={cx - 6} cy={ground - 3} rx={9} ry={3.5} fill={C.grad} />
      <ellipse cx={cx + 10} cy={ground - 3} rx={9} ry={3.5} fill={C.grad} />
      {/* body and belly */}
      <ellipse cx={cx} cy={cy} rx={bodyRx} ry={bodyRy} fill={C.ink} />
      <ellipse cx={cx + bodyRx * 0.28} cy={cy + bodyRy * 0.12} rx={bodyRx * 0.68} ry={bodyRy * 0.8} fill={C.surface} />
      {/* head */}
      <circle cx={hx} cy={hy} r={headR} fill={C.ink} />
      <circle cx={hx + headR * 0.38} cy={hy - headR * 0.22} r={3.6} fill={C.surface} />
      <circle cx={hx + headR * 0.45} cy={hy - headR * 0.22} r={1.8} fill={C.ink} />
      {/* bill: length and depth from the measurements */}
      <path d={`M${bx - 3},${by - D / 2} Q${bx + L * 0.55},${by - D * 0.45} ${bx + L},${by + D * 0.05} Q${bx + L * 0.5},${by + D * 0.5} ${bx - 3},${by + D / 2} Z`} fill={C.grad} stroke={C.ink} strokeWidth={0.8} />
      {/* flipper, hanging from the shoulder */}
      <path
        d={`M${sx - 5},${sy} Q${sx + 9},${sy + F * 0.35} ${sx + 3},${sy + F} Q${sx - 4},${sy + F * 0.45} ${sx - 5},${sy} Z`}
        fill={C.ink}
        stroke={C.surface}
        strokeWidth={1.2}
        transform={`rotate(-14 ${sx} ${sy})`}
      />
    </g>
  );
}
