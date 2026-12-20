"use client";

import { useId, useRef, useState } from "react";
import { Legend, Readout, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { RAW, RAW_BOWL, loss } from "./landscape";
import { ContourMap, DataPanel, equalAspectB, mono } from "./parts";

/**
 * The loss landscape for both knobs. Every spot on the map is one line;
 * colour and contour rings show its loss. Drag the marker to explore.
 */

const W = 420;
const H = 360;
const M = { l: 52, r: 14, t: 14, b: 46 };
const WD: [number, number] = [0, 6];
const BD = equalAspectB(WD, W - M.l - M.r, H - M.t - M.b, 0.35);

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

export function LossMap({ initialW = 5, initialB = -0.5 }: { initialW?: number; initialB?: number }) {
  const [p, setP] = useState({ w: Number(initialW), b: Number(initialB) });
  const [showBest, setShowBest] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const uid = safe(useId());

  const x = scaleLinear(WD, [M.l, W - M.r]);
  const y = scaleLinear(BD, [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (q) =>
    setP({ w: clamp(x.invert(q.x), WD[0], WD[1]), b: clamp(y.invert(q.y), BD[0], BD[1]) }),
  );
  const L = loss(p.w, p.b);

  return (
    <VizFrame
      title="The loss landscape"
      hint="Drag anywhere on the map"
      readouts={
        <>
          <Readout label="w" value={p.w.toFixed(2)} color={C.signal} />
          <Readout label="b" value={p.b.toFixed(2)} color={C.signal} />
          <Readout label="loss (MSE)" value={L.toFixed(3)} color={C.b} big />
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton onClick={() => setShowBest((s) => !s)} variant={showBest ? "primary" : "ghost"}>
            {showBest ? "Hide" : "Show"} the lowest point
          </VizButton>
          <VizButton onClick={() => setP({ w: Number(initialW), b: Number(initialB) })}>Reset</VizButton>
        </div>
      }
      caption="Each spot on the map is one line: across is w, up is b. The stronger the colour, the higher the loss. The rings join settings with equal loss, like contour lines on a hiking map."
    >
      <div className="grid items-center sm:grid-cols-[3fr_2fr]">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          role="img"
          aria-label="Map of the loss for every slope and intercept"
          {...handlers}
          style={{ touchAction: "none", cursor: dragging ? "grabbing" : "crosshair" }}
        >
          <defs>
            <clipPath id={`${uid}m`}>
              <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
            </clipPath>
          </defs>
          <ContourMap x={x} y={y} bowl={RAW_BOWL} data={RAW} clipId={`${uid}m`} showOpt={showBest} />
          {showBest && (
            <text x={x(RAW_BOWL.opt.w) + 12} y={y(RAW_BOWL.opt.b) + 4} fontSize={11} fill={C.signal} fontFamily={mono} pointerEvents="none">
              lowest
            </text>
          )}
          <g transform={`translate(${x(p.w)} ${y(p.b)})`} pointerEvents="none">
            <circle r={dragging ? 13 : 11} fill="none" stroke={C.bg} strokeWidth={5} />
            <circle r={dragging ? 13 : 11} fill="none" stroke={C.signal} strokeWidth={3} />
            <circle r={3} fill={C.signal} />
          </g>
        </svg>
        <div className="border-t border-line sm:border-t-0 sm:border-l">
          <DataPanel w={p.w} b={p.b} data={RAW} width={320} height={300} clipId={`${uid}d`} label="the line at this spot" />
        </div>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "your line (one spot on the map)" },
            { color: C.b, label: "high loss" },
            { color: C.a, label: "flats" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
