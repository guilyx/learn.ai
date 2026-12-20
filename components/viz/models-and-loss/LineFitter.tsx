"use client";

import { useId, useRef, useState } from "react";
import { Axes, Legend, Readout, VizButton, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { APARTMENTS, BEST_MAE, fmtK, fmtSigned, mae, predict, residual, type Line } from "./apartments";
import { DraggableLine, safeId } from "./DraggableLine";

/**
 * Fit a line by hand. Drag the handles to tilt, the line to slide.
 * Optional: residuals (how far each flat is from the line), the average miss,
 * and the best possible line by that measure.
 */

const W = 560;
const H = 380;
const M = { l: 62, r: 22, t: 20, b: 50 };
const XD: [number, number] = [20, 125];
const YD: [number, number] = [100, 450];
const XL = 25;
const XR = 120;

export function LineFitter({
  residuals = false,
  score = false,
  best = false,
  initialW = 1.2,
  initialB = 170,
}: {
  residuals?: boolean;
  score?: boolean;
  best?: boolean;
  initialW?: number;
  initialB?: number;
}) {
  const init = { w: Number(initialW), b: Number(initialB) };
  const [line, setLine] = useState<Line>(init);
  const [selected, setSelected] = useState<number | null>(null);
  const [showBest, setShowBest] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const clip = safeId(useId());

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);
  const avgMiss = mae(line, APARTMENTS);
  const bestMiss = mae(BEST_MAE, APARTMENTS);
  const sel = selected === null ? null : APARTMENTS[selected];

  return (
    <VizFrame
      title={residuals ? "How far off is each flat?" : "Fit a line by hand"}
      hint="Drag the handles"
      readouts={
        <>
          <Readout label="w (slope)" value={line.w.toFixed(2)} color={C.signal} />
          <Readout label="b (intercept)" value={line.b.toFixed(0)} color={C.signal} />
          {score && <Readout label="average miss" value={fmtK(avgMiss, 1)} color={C.b} big />}
          {score && showBest && <Readout label="best possible" value={fmtK(bestMiss, 1)} color={C.ink2} />}
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          {best && (
            <VizButton onClick={() => setShowBest((s) => !s)} variant={showBest ? "primary" : "ghost"}>
              {showBest ? "Hide" : "Show"} the best line
            </VizButton>
          )}
          <VizButton
            onClick={() => {
              setLine(init);
              setSelected(null);
              setShowBest(false);
            }}
          >
            Reset
          </VizButton>
        </div>
      }
      caption={
        residuals
          ? "Each vertical bar is a residual: the real price minus the line's guess. Tap a flat to see its numbers."
          : "Drag the round handles to tilt the line. Drag the line itself to slide it up or down. Tap a flat to see its numbers."
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Twelve apartments and a line you can drag">
        <defs>
          <clipPath id={clip}>
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="Size (m²)" yLabel="Price (£k)" xTicks={[20, 40, 60, 80, 100, 120]} />

        {showBest && (
          <g clipPath={`url(#${clip})`}>
            <line
              x1={x(XD[0])}
              x2={x(XD[1])}
              y1={y(predict(BEST_MAE, XD[0]))}
              y2={y(predict(BEST_MAE, XD[1]))}
              stroke={C.signal}
              strokeOpacity={0.55}
              strokeWidth={2}
              strokeDasharray="6 6"
            />
            <text x={x(XD[1]) - 6} y={y(predict(BEST_MAE, XD[1])) + 18} textAnchor="end" fontSize={11} fill={C.signal} opacity={0.8}>
              best line
            </text>
          </g>
        )}

        {residuals && (
          <g clipPath={`url(#${clip})`}>
            {APARTMENTS.map((p) => (
              <line
                key={p.id}
                x1={x(p.size)}
                x2={x(p.size)}
                y1={y(p.price)}
                y2={y(predict(line, p.size))}
                stroke={C.b}
                strokeWidth={p.id === selected ? 3.5 : 2.5}
                strokeLinecap="round"
                opacity={selected === null || p.id === selected ? 0.9 : 0.45}
              />
            ))}
          </g>
        )}

        <DraggableLine svgRef={svg} x={x} y={y} line={line} onChange={setLine} xL={XL} xR={XR} clipId={clip} />

        {APARTMENTS.map((p) => (
          <g
            key={p.id}
            transform={`translate(${x(p.size)} ${y(p.price)})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelected((s) => (s === p.id ? null : p.id));
            }}
            style={{ cursor: "pointer" }}
          >
            <circle r={14} fill="transparent" />
            <circle r={p.id === selected ? 8 : 6.5} fill={C.a} stroke={p.id === selected ? C.ink : C.surface} strokeWidth={2} />
          </g>
        ))}

        {sel && <Tooltip x={x(sel.size)} y={y(sel.price)} line={line} apt={sel} showMiss={residuals} />}
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "apartment" },
            { color: C.signal, label: "your line (the model)", shape: "line" },
            ...(residuals ? [{ color: C.b, label: "residual (how far off)", shape: "line" as const }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}

function Tooltip({ x, y, line, apt, showMiss }: { x: number; y: number; line: Line; apt: (typeof APARTMENTS)[number]; showMiss: boolean }) {
  const r = residual(line, apt);
  const w = 150;
  const h = showMiss ? 66 : 48;
  const left = x + w + 16 > W - M.r ? x - w - 14 : x + 14;
  const top = Math.min(Math.max(y - h - 8, M.t), H - M.b - h);
  const mono = "var(--font-geist-mono), monospace";
  return (
    <g pointerEvents="none">
      <rect x={left} y={top} width={w} height={h} rx={10} fill={C.surface3} stroke={C.lineStrong} />
      <text x={left + 12} y={top + 19} fontSize={12} fill={C.a} fontFamily={mono}>
        {apt.size} m² · £{apt.price}k
      </text>
      <text x={left + 12} y={top + 37} fontSize={12} fill={C.signal} fontFamily={mono}>
        line says £{predict(line, apt.size).toFixed(0)}k
      </text>
      {showMiss && (
        <text x={left + 12} y={top + 55} fontSize={12} fill={C.b} fontFamily={mono}>
          residual {fmtSigned(r)}
        </text>
      )}
    </g>
  );
}
