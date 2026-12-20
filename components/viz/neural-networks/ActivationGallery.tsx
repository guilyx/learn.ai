"use client";

import { useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { ACTS, type ActName } from "./activations";

/**
 * The usual activation functions side by side, with their slopes in the gradient colour.
 * The slope is what gradient descent gets to work with.
 */

const W = 560;
const H = 330;
const M = { l: 44, r: 18, t: 18, b: 44 };
const ZD: [number, number] = [-4, 4];
const YD: [number, number] = [-1.4, 2.6];

const num = (v: number, d = 2) => (v < 0 ? `−${Math.abs(v).toFixed(d)}` : v.toFixed(d));

export function ActivationGallery({ initial = "sigmoid" }: { initial?: ActName }) {
  const [name, setName] = useState<ActName>(initial);
  const [z, setZ] = useState(1);
  const [slope, setSlope] = useState(true);
  const svg = useRef<SVGSVGElement>(null);
  const a = ACTS[name];

  const x = scaleLinear(ZD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (pt) => setZ(clamp(Math.round(x.invert(pt.x) * 20) / 20, ZD[0], ZD[1])));

  const path = (f: (v: number) => number, jump = false) => {
    const pts: string[] = [];
    let prev = NaN;
    for (let i = 0; i <= 320; i++) {
      const v = ZD[0] + (i / 320) * (ZD[1] - ZD[0]);
      const fy = clamp(f(v), YD[0] - 0.5, YD[1] + 0.5);
      // break the path at jumps (step function and its derivative)
      const move = i === 0 || (jump && Math.abs(fy - prev) > 0.5);
      pts.push(`${move ? "M" : "L"}${x(v).toFixed(1)},${y(fy).toFixed(1)}`);
      prev = fy;
    }
    return pts.join(" ");
  };

  const fz = a.f(z);
  const dz = a.df(z);
  // tangent line through the point
  const tx0 = z - 0.9;
  const tx1 = z + 0.9;

  return (
    <VizFrame
      title="Activation functions"
      hint="Pick one, drag the point"
      readouts={
        <>
          <Readout label="input z" value={num(z)} color={C.ink} />
          <Readout label="output f(z)" value={num(fz)} color={C.signal} big />
          <Readout label="slope" value={num(dz)} color={C.gradInk} />
          <Readout label="range" value={a.range} color={C.ink2} />
        </>
      }
      controls={
        <>
          <div className="sm:col-span-2">
            <Segmented
              label="Function"
            value={name}
            onChange={setName}
              options={(Object.keys(ACTS) as ActName[]).map((k) => ({ value: k, label: ACTS[k].label }))}
            />
          </div>
          <Slider label="input z" value={z} min={ZD[0]} max={ZD[1]} step={0.05} onChange={setZ} format={num} />
          <div className="flex items-end">
            <VizButton onClick={() => setSlope((s) => !s)} variant={slope ? "primary" : "ghost"}>
              {slope ? "Hide" : "Show"} slope
            </VizButton>
          </div>
        </>
      }
      caption={a.note}
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img" aria-label={`${a.label} activation function and its slope`}>
        <defs>
          <clipPath id="ag-clip">
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="input z" xTicks={[-4, -2, 0, 2, 4]} yTicks={[-1, 0, 1, 2]} />
        <line x1={x(0)} x2={x(0)} y1={y(YD[0])} y2={y(YD[1])} stroke={C.lineStrong} />
        <line x1={x(ZD[0])} x2={x(ZD[1])} y1={y(0)} y2={y(0)} stroke={C.lineStrong} />
        <g clipPath="url(#ag-clip)">
          {(Object.keys(ACTS) as ActName[])
            .filter((k) => k !== name)
            .map((k) => (
              <path key={k} d={path(ACTS[k].f, k === "step")} fill="none" stroke={C.ink3} strokeOpacity={0.22} strokeWidth={1.5} />
            ))}
          {slope && <path d={path(a.df, name === "step" || name === "relu" || name === "leaky")} fill="none" stroke={C.grad} strokeWidth={2} strokeDasharray="5 4" />}
          <path d={path(a.f, name === "step")} fill="none" stroke={C.signal} strokeWidth={3} strokeLinecap="round" />
          {slope && (
            <line x1={x(tx0)} y1={y(fz - 0.9 * dz)} x2={x(tx1)} y2={y(fz + 0.9 * dz)} stroke={C.grad} strokeWidth={2} strokeOpacity={0.85} />
          )}
        </g>
        <line x1={x(z)} x2={x(z)} y1={y(0)} y2={y(fz)} stroke={C.ink2} strokeOpacity={0.4} strokeDasharray="3 4" />
        <rect x={x(z) - 24} y={M.t} width={48} height={H - M.t - M.b} fill="transparent" {...handlers} />
        <g transform={`translate(${x(z)} ${y(clamp(fz, YD[0], YD[1]))})`} pointerEvents="none">
          <circle r={dragging ? 13 : 11} fill={withAlpha(C.signal, 0.18)} />
          <circle r={6} fill={C.signal} stroke={C.surface} strokeWidth={2} />
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: `${a.label}: f(z)`, shape: "line" },
            ...(slope ? [{ color: C.grad, label: "its slope f′(z)", shape: "line" as const }] : []),
            { color: C.ink3, label: "the others, for comparison", shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
