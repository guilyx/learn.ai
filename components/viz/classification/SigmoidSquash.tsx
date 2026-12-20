"use client";

import { useRef, useState } from "react";
import { Axes, Readout, Segmented, Slider, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { probColor, sigmoid } from "./shared";

/**
 * A raw score goes in, a probability comes out. Drag along the curve and
 * compare the smooth sigmoid with a hard yes/no cut.
 */

const W = 560;
const H = 320;
const M = { l: 48, r: 104, t: 22, b: 46 };
const ZMAX = 8;

const fmtZ = (z: number) => `${z >= 0 ? "+" : "−"}${Math.abs(z).toFixed(1)}`;
const fmtP = (p: number) => (p === 0 || p === 1 ? `${p * 100}%` : p < 0.01 || p > 0.99 ? `${(p * 100).toFixed(2)}%` : `${Math.round(p * 100)}%`);

export function SigmoidSquash({ initialScore = 2, allowStep = true }: { initialScore?: number; allowStep?: boolean }) {
  const [z, setZ] = useState(Number(initialScore));
  const [mode, setMode] = useState<"sigmoid" | "step">("sigmoid");
  const svg = useRef<SVGSVGElement>(null);

  const x = scaleLinear([-ZMAX, ZMAX], [M.l, W - M.r]);
  const y = scaleLinear([0, 1], [H - M.b, M.t]);
  const f = (v: number) => (mode === "step" ? (v > 0 ? 1 : 0) : sigmoid(v));
  const p = f(z);

  const { handlers, dragging } = useSvgDrag(svg, (pt) => setZ(clamp(Math.round(x.invert(pt.x) * 10) / 10, -ZMAX, ZMAX)));

  const curve = Array.from({ length: 161 }, (_, i) => {
    const v = -ZMAX + (i / 160) * 2 * ZMAX;
    return `${i ? "L" : "M"}${x(v).toFixed(1)},${y(sigmoid(v)).toFixed(1)}`;
  }).join(" ");
  const step = `M${x(-ZMAX)},${y(0)} L${x(0)},${y(0)} M${x(0)},${y(1)} L${x(ZMAX)},${y(1)}`;

  // probability bar on the right
  const barX = W - M.r + 40;
  const barW = 26;
  const barTop = y(1);
  const barH = y(0) - y(1);

  return (
    <VizFrame
      title="From score to probability"
      hint="Drag along the curve"
      readouts={
        <>
          <Readout label="score" value={fmtZ(z)} color={C.ink} />
          <Readout label="probability of spam" value={fmtP(p)} color={C.signal} big />
          <Readout label="verdict" value={p > 0.5 ? "spam" : "not spam"} color={p > 0.5 ? C.b : C.a} />
        </>
      }
      controls={
        <>
          <Slider label="score from the model" value={z} min={-ZMAX} max={ZMAX} step={0.1} onChange={setZ} format={fmtZ} />
          {allowStep && (
            <Segmented
              label="Squash with"
              value={mode}
              onChange={setMode}
              options={[
                { value: "sigmoid", label: "Sigmoid" },
                { value: "step", label: "Hard cut at 0" },
              ]}
            />
          )}
        </>
      }
      caption={
        mode === "sigmoid"
          ? "Any score, however big or small, lands between 0 and 1. A score of 0 means 50/50. The further from 0, the more certain."
          : "A hard cut only says yes or no. A score of 0.1 and a score of 8 get the same answer, and there is no sense of how sure the model is."
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Sigmoid curve mapping a score to a probability">
        <Axes
          x={x}
          y={y}
          xLabel="score (any number)"
          yLabel="probability"
          xTicks={[-8, -4, 0, 4, 8]}
          yTicks={[0, 0.5, 1]}
          yFormat={(v) => (v === 0.5 ? "0.5" : String(v))}
        />
        {/* 50% guide */}
        <line x1={x(-ZMAX)} x2={x(ZMAX)} y1={y(0.5)} y2={y(0.5)} stroke={C.ink3} strokeOpacity={0.4} strokeDasharray="3 5" />

        {mode === "step" && <path d={curve} fill="none" stroke={C.ink3} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="4 5" />}
        <path d={mode === "step" ? step : curve} fill="none" stroke={C.signal} strokeWidth={3} strokeLinecap="round" />
        {mode === "step" && <circle cx={x(0)} cy={y(1)} r={4} fill={C.surface} stroke={C.signal} strokeWidth={2} />}

        {/* guides from the point to the axes */}
        <line x1={x(z)} x2={x(z)} y1={y(0)} y2={y(p)} stroke={C.ink2} strokeOpacity={0.5} strokeDasharray="3 4" />
        <line x1={x(z)} x2={barX - 6} y1={y(p)} y2={y(p)} stroke={C.ink2} strokeOpacity={0.5} strokeDasharray="3 4" />

        {/* drag surface */}
        <rect x={x(z) - 24} y={M.t} width={48} height={H - M.t - M.b} fill="transparent" {...handlers} />

        <g transform={`translate(${x(z)} ${y(p)})`} pointerEvents="none">
          <circle r={dragging ? 13 : 11} fill={withAlpha(C.signal, 0.18)} style={{ transition: "r 120ms" }} />
          <circle r={6.5} fill={C.signal} stroke={C.surface} strokeWidth={2} />
        </g>
        <g transform={`translate(${x(z)} ${y(0)})`} pointerEvents="none">
          <path d="M0,-2 L-6,-11 L6,-11 Z" fill={C.ink} />
        </g>

        {/* probability bar */}
        <rect x={barX} y={barTop} width={barW} height={barH} rx={6} fill={C.surface3} stroke={C.lineStrong} />
        <rect x={barX} y={y(p)} width={barW} height={y(0) - y(p)} rx={6} fill={probColor(p)} opacity={0.85} style={{ transition: "y 80ms, height 80ms" }} />
        <text x={barX + barW / 2} y={barTop - 8} textAnchor="middle" fontSize={11} fill={C.ink3}>
          spam?
        </text>
        <text x={barX + barW / 2} y={y(0) + 16} textAnchor="middle" fontSize={11} fill={C.ink} fontFamily="var(--font-geist-mono)">
          {Math.round(p * 100)}%
        </text>
      </svg>
    </VizFrame>
  );
}
