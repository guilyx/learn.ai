"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Legend, Readout, Segmented, VizFrame, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";

/**
 * Word arithmetic on a hand-made 2D plane: take the arrow from "man" to "woman",
 * start it at "king", and see where it lands.
 */

const W = 560;
const H = 372;
const UNIT = 108;
const OX = W / 2;
const OY = 232;
const sx = (x: number) => OX + x * UNIT;
const sy = (y: number) => OY - y * UNIT;

/** Hand-made: x leans male (−) or female (+); y runs child → adult → royal. Slightly uneven, like real data. */
export const PLANE: Record<string, [number, number]> = {
  boy: [-0.82, -1.0],
  girl: [0.78, -0.96],
  man: [-0.8, 0.02],
  woman: [0.84, 0.0],
  prince: [-0.76, 0.62],
  princess: [0.8, 0.58],
  king: [-0.78, 1.6],
  queen: [0.9, 1.48],
};

const PROBLEMS = [
  { a: "king", b: "man", c: "woman" },
  { a: "prince", b: "boy", c: "girl" },
  { a: "queen", b: "woman", c: "man" },
  { a: "king", b: "man", c: "boy" },
] as const;

const cosine = (u: [number, number], v: [number, number]) =>
  (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));

export function AnalogyPlane() {
  const [k, setK] = useState(0);
  const reduced = usePrefersReducedMotion();
  const { a, b, c } = PROBLEMS[k];
  const A = PLANE[a];
  const B = PLANE[b];
  const Cc = PLANE[c];
  const R: [number, number] = [A[0] - B[0] + Cc[0], A[1] - B[1] + Cc[1]];
  const ranked = Object.entries(PLANE)
    .filter(([w]) => ![a, b, c].includes(w as never))
    .map(([w, v]) => ({ w, cos: cosine(R, v) }))
    .sort((p, q) => q.cos - p.cos);
  const best = ranked[0];

  const offset = { x: (Cc[0] - B[0]) * UNIT, y: -(Cc[1] - B[1]) * UNIT };
  const arrow = (x0: number, y0: number, dx: number, dy: number, color: string, width = 3) => {
    const L = Math.hypot(dx, dy);
    const ux = dx / L;
    const uy = dy / L;
    const ex = x0 + dx - ux * 10;
    const ey = y0 + dy - uy * 10;
    return (
      <g>
        <line x1={x0 + ux * 8} y1={y0 + uy * 8} x2={ex} y2={ey} stroke={color} strokeWidth={width} strokeLinecap="round" />
        <polygon points={`${x0 + dx - ux * 2},${y0 + dy - uy * 2} ${ex - uy * 6},${ey + ux * 6} ${ex + uy * 6},${ey - ux * 6}`} fill={color} />
      </g>
    );
  };

  return (
    <VizFrame
      title="Arithmetic with meaning"
      hint="Pick a sum"
      readouts={
        <>
          <Readout label="sum" value={`${a} − ${b} + ${c}`} />
          <Readout label="closest word" value={best.w} color={C.signal} big />
          <Readout label="cosine" value={best.cos.toFixed(2)} color={C.signal} />
          <Readout label="runner-up" value={`${ranked[1].w} ${ranked[1].cos.toFixed(2)}`} color={C.ink3} />
        </>
      }
      controls={
        <Segmented
          value={k}
          onChange={setK}
          options={PROBLEMS.map((p, i) => ({ value: i, label: `${p.a} − ${p.b} + ${p.c}` }))}
        />
      }
      caption="The ochre arrow is “what changes from the second word to the third”. Slide it onto the first word and look for the nearest word to where it lands (not counting the three you started with). Vectors here are hand-made in 2D; in real embeddings this works only roughly."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`${a} minus ${b} plus ${c} lands closest to ${best.w}`}>
        <g fontSize={13} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
          <text x={18} y={H - 14}>← more male</text>
          <text x={W - 18} y={H - 14} textAnchor="end">
            more female →
          </text>
          <text x={18} y={sy(-0.98) + 4}>children</text>
          <text x={18} y={sy(0.01) + 4}>adults</text>
          <text x={18} y={sy(0.6) + 4}>young royals</text>
          <text x={18} y={sy(1.58) + 4}>royals</text>
        </g>

        {/* the offset, where it really is */}
        {arrow(sx(B[0]), sy(B[1]), offset.x, offset.y, C.grad, 2.5)}

        {/* the same offset, moved to start at a */}
        <motion.g
          key={k}
          initial={{ x: sx(B[0]) - sx(A[0]), y: sy(B[1]) - sy(A[1]), opacity: 0.4 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          transition={{ duration: reduced ? 0 : 1.1, delay: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {arrow(sx(A[0]), sy(A[1]), offset.x, offset.y, C.grad, 3.5)}
        </motion.g>

        {Object.entries(PLANE).map(([w, v]) => {
          const role = w === a || w === b || w === c ? "input" : w === best.w ? "best" : "other";
          return (
            <g key={w} transform={`translate(${sx(v[0])} ${sy(v[1])})`}>
              <circle r={role === "best" ? 7 : 5.5} fill={role === "best" ? C.signal : role === "input" ? C.a : C.ink3} />
              <text
                x={v[0] < 0 ? -12 : 12}
                y={5}
                textAnchor={v[0] < 0 ? "end" : "start"}
                fontSize={16}
                fontWeight={role === "other" ? 400 : 600}
                fill={role === "best" ? C.signal : role === "input" ? C.ink : C.ink3}
              >
                {w}
              </text>
            </g>
          );
        })}

        {/* where the sum lands */}
        <motion.g
          key={`r${k}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : 1.3 }}
        >
          <circle cx={sx(R[0])} cy={sy(R[1])} r={13} fill="none" stroke={C.signal} strokeWidth={2} strokeDasharray="3 3" />
        </motion.g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "the three words in the sum" },
            { color: C.grad, label: "the difference, moved", shape: "line" },
            { color: C.signal, label: "nearest word to the result" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
