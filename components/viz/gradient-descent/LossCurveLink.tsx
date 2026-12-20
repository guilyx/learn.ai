"use client";

import { useId, useRef, useState } from "react";
import { Axes, Readout, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { B_FROZEN, RAW, W1_OPT, loss1 } from "./landscape";
import { DataPanel, mono } from "./parts";

/**
 * Two linked views of one knob. Top: the line on the data (b frozen at 0.4).
 * Bottom: the loss for every slope you've tried. Explore and the bowl appears.
 */

const W = 560;
const H = 250;
const M = { l: 54, r: 14, t: 16, b: 44 };
const WD: [number, number] = [0, 6];
const BIN = 0.05;
const NB = Math.round((WD[1] - WD[0]) / BIN);

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

export function LossCurveLink({ initialW = 1, reveal: initialReveal = false }: { initialW?: number; reveal?: boolean }) {
  const [w, setWRaw] = useState(Number(initialW));
  const [seen, setSeen] = useState<Set<number>>(() => new Set([Math.round(Number(initialW) / BIN)]));
  const [reveal, setReveal] = useState(Boolean(initialReveal));
  const svg = useRef<SVGSVGElement>(null);
  const uid = safe(useId());

  const x = scaleLinear(WD, [M.l, W - M.r]);
  const y = scaleLinear([0, 6], [H - M.b, M.t]);

  const setW = (v: number) => {
    const c = clamp(v, WD[0], WD[1]);
    setWRaw(c);
    setSeen((s) => {
      const k = Math.round(c / BIN);
      if (s.has(k)) return s;
      const n = new Set(s);
      n.add(k);
      return n;
    });
  };

  const { handlers } = useSvgDrag(svg, (p) => setW(x.invert(p.x)));

  const curve = Array.from({ length: NB + 1 }, (_, i) => {
    const wv = WD[0] + i * BIN;
    return `${i ? "L" : "M"}${x(wv).toFixed(1)} ${y(loss1(wv)).toFixed(1)}`;
  }).join(" ");
  const L = loss1(w);

  return (
    <VizFrame
      title="One knob, one curve"
      hint="Slide w, or drag on the lower plot"
      readouts={
        <>
          <Readout label="w (slope)" value={w.toFixed(2)} color={C.signal} />
          <Readout label="b (frozen)" value={B_FROZEN.toFixed(1)} color={C.ink3} />
          <Readout label="loss (MSE)" value={L.toFixed(3)} color={C.b} big />
          <Readout label="slopes tried" value={String(seen.size)} color={C.ink2} />
        </>
      }
      controls={
        <>
          <Slider label="w (slope)" value={w} min={WD[0]} max={WD[1]} step={0.01} onChange={setW} format={(v) => v.toFixed(2)} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton onClick={() => setReveal((r) => !r)} variant={reveal ? "primary" : "ghost"}>
              {reveal ? "Hide" : "Reveal"} the whole curve
            </VizButton>
            <VizButton
              onClick={() => {
                setSeen(new Set([Math.round(w / BIN)]));
                setReveal(false);
              }}
            >
              Clear
            </VizButton>
          </div>
        </>
      }
      caption="Top: the line for the current w, with its residuals. Bottom: each dot is the loss of a slope you've tried. b stays at 0.4 throughout, so w is the only knob."
    >
      <DataPanel w={w} b={B_FROZEN} data={RAW} clipId={`${uid}d`} height={210} />
      <div className="border-t border-line">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Loss against the slope w" {...handlers} style={{ touchAction: "pan-y", cursor: "ew-resize" }}>
          <defs>
            <clipPath id={`${uid}c`}>
              <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
            </clipPath>
          </defs>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="transparent" />
          <Axes x={x} y={y} xLabel="w (slope)" yLabel="loss" yTicks={[0, 2, 4, 6]} />
          <g clipPath={`url(#${uid}c)`}>
            {reveal && <path d={curve} fill="none" stroke={C.b} strokeWidth={2.5} />}
            {[...seen].map((k) => {
              const wv = k * BIN;
              return <circle key={k} cx={x(wv)} cy={y(loss1(wv))} r={2.6} fill={C.b} opacity={0.75} />;
            })}
            <line x1={x(w)} x2={x(w)} y1={y(0)} y2={y(L)} stroke={C.ink} strokeOpacity={0.35} strokeDasharray="3 4" />
          </g>
          {reveal && (
            <g pointerEvents="none">
              <line x1={x(W1_OPT)} x2={x(W1_OPT)} y1={M.t + 18} y2={y(0)} stroke={C.signal} strokeOpacity={0.6} strokeDasharray="4 4" />
              <text x={x(W1_OPT)} y={M.t + 10} textAnchor="middle" fontSize={11} fill={C.signal} fontFamily={mono}>
                lowest loss at w ≈ {W1_OPT.toFixed(2)}
              </text>
            </g>
          )}
          <circle cx={x(w)} cy={y(L)} r={8} fill={C.b} stroke={C.bg} strokeWidth={2.5} pointerEvents="none" />
        </svg>
      </div>
    </VizFrame>
  );
}
