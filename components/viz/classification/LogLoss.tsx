"use client";

import { useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";

/**
 * Cross-entropy, felt. Pick the truth, slide the model's probability, and watch
 * the penalty. Being confidently wrong costs far more than being unsure.
 */

const W = 560;
const H = 330;
const M = { l: 52, r: 20, t: 20, b: 50 };
const YMAX = 5;
const PMIN = 0.001;

export function LogLoss({ initialP = 0.8 }: { initialP?: number }) {
  const [p, setP] = useState(Number(initialP));
  const [truth, setTruth] = useState<1 | 0>(1);
  const [compare, setCompare] = useState(false);
  const svg = useRef<SVGSVGElement>(null);

  const x = scaleLinear([0, 1], [M.l, W - M.r]);
  const y = scaleLinear([0, YMAX], [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (pt) => setP(clamp(Math.round(x.invert(pt.x) * 1000) / 1000, PMIN, 1 - PMIN)));

  const ce = (q: number, t: 0 | 1) => -Math.log(t ? q : 1 - q);
  const sq = (q: number, t: 0 | 1) => (t - q) ** 2;
  const path = (f: (q: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 200; i++) {
      const q = clamp(i / 200, PMIN, 1 - PMIN);
      pts.push(`${i ? "L" : "M"}${x(q).toFixed(1)},${y(Math.min(YMAX + 0.5, f(q))).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const loss = ce(p, truth);
  const lossColor = truth ? C.b : C.a;
  const dotY = y(Math.min(YMAX, loss));

  return (
    <VizFrame
      title="The cost of a wrong guess"
      hint="Drag the model's guess"
      readouts={
        <>
          <Readout label="model says spam with" value={`${(p * 100).toFixed(p < 0.01 || p > 0.99 ? 1 : 0)}%`} color={C.signal} />
          <Readout label="log loss" value={loss.toFixed(2)} color={C.b} big />
          {compare && <Readout label="squared error" value={sq(p, truth).toFixed(2)} color={C.ink2} />}
        </>
      }
      controls={
        <>
          <Segmented
            label="The message really is…"
            value={truth}
            onChange={setTruth}
            options={[
              { value: 1, label: "spam" },
              { value: 0, label: "not spam" },
            ]}
          />
          <Slider label="model's probability of spam" value={p} min={PMIN} max={1 - PMIN} step={0.001} onChange={setP} format={(v) => v.toFixed(3)} />
          <div className="flex items-end">
            <VizButton onClick={() => setCompare((c) => !c)} variant={compare ? "primary" : "ghost"}>
              {compare ? "Hide" : "Compare with"} squared error
            </VizButton>
          </div>
        </>
      }
      caption={
        truth
          ? "The message is spam. Saying 90% costs 0.11. Saying 50% costs 0.69. Saying 1% costs 4.6: the loss shoots up as the model becomes confidently wrong."
          : "The message is real. Now the curve flips: the penalty explodes as the model's spam probability heads towards 100%."
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Log loss as a function of predicted probability">
        <defs>
          <clipPath id="ll-clip">
            <rect x={M.l} y={M.t - 4} width={W - M.l - M.r} height={H - M.t - M.b + 4} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="model's probability of spam" yLabel="loss" xTicks={[0, 0.25, 0.5, 0.75, 1]} yTicks={[0, 1, 2, 3, 4, 5]} />
        <g clipPath="url(#ll-clip)">
          <path d={path((q) => ce(q, 1))} fill="none" stroke={C.b} strokeWidth={truth ? 3 : 1.5} strokeOpacity={truth ? 1 : 0.25} />
          <path d={path((q) => ce(q, 0))} fill="none" stroke={C.a} strokeWidth={truth ? 1.5 : 3} strokeOpacity={truth ? 0.25 : 1} />
          {compare && <path d={path((q) => sq(q, truth))} fill="none" stroke={C.ink2} strokeWidth={2} strokeDasharray="5 5" />}
        </g>
        <line x1={x(p)} x2={x(p)} y1={y(0)} y2={dotY} stroke={lossColor} strokeOpacity={0.5} strokeDasharray="3 4" />
        <rect x={x(p) - 24} y={M.t} width={48} height={H - M.t - M.b} fill="transparent" {...handlers} />
        <g transform={`translate(${x(p)} ${dotY})`} pointerEvents="none">
          <circle r={dragging ? 13 : 11} fill={withAlpha(lossColor, 0.2)} />
          <circle r={6.5} fill={lossColor} stroke={C.surface} strokeWidth={2} />
          {loss > YMAX && (
            <text y={18} textAnchor="middle" fontSize={11} fill={C.b}>
              ↑ {loss.toFixed(1)}
            </text>
          )}
        </g>
        <g transform={`translate(${x(p)} ${y(0)})`} pointerEvents="none">
          <path d="M0,-2 L-6,-11 L6,-11 Z" fill={C.signal} />
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.b, label: "loss if it is spam: −log(p)", shape: "line" },
            { color: C.a, label: "loss if it is not: −log(1 − p)", shape: "line" },
            ...(compare ? [{ color: C.ink2, label: "squared error", shape: "line" as const }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}
