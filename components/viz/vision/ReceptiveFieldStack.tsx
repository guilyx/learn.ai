"use client";

import { useState } from "react";
import { Legend, Readout, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";

/**
 * A side view of a stack of layers (one row of pixels, so it's easy to see).
 * Tap a unit in the top layer to light up every unit below it that it
 * depends on, down to the input pixels: its receptive field.
 */

const W = 560;
const N0 = 32;
const LABEL_W = 62;
const X0 = LABEL_W;
const X1 = W - 12;
const ROW = 46;
const CELL_H = 22;
const MAX_LAYERS = 6;

type Layer = "conv" | "pool";

function sizes(layers: Layer[]) {
  const out = [N0];
  for (const l of layers) out.push(l === "pool" ? Math.floor(out[out.length - 1] / 2) : out[out.length - 1]);
  return out;
}

export function ReceptiveFieldStack({ start = "conv,conv" }: { start?: string }) {
  const initial = String(start)
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is Layer => s === "conv" || s === "pool")
    .slice(0, MAX_LAYERS);
  const [layers, setLayers] = useState<Layer[]>(initial);
  const ns = sizes(layers);
  const topN = ns[ns.length - 1];
  const [pick, setPick] = useState<number | null>(null);
  const sel = pick !== null && pick < topN ? pick : Math.floor((topN - 1) / 2);

  // ranges[i] = [lo, hi] in row i (0 = input) that the selected top unit depends on
  const ranges: [number, number][] = new Array(ns.length);
  ranges[ns.length - 1] = [sel, sel];
  for (let i = ns.length - 1; i > 0; i--) {
    const [lo, hi] = ranges[i];
    ranges[i - 1] =
      layers[i - 1] === "conv" ? [Math.max(0, lo - 1), Math.min(ns[i - 1] - 1, hi + 1)] : [2 * lo, Math.min(ns[i - 1] - 1, 2 * hi + 1)];
  }

  const rows = ns.length;
  const H = 30 + rows * ROW;
  const rowY = (i: number) => H - 22 - CELL_H - i * ROW; // i = 0 is the input, at the bottom
  const cw = (i: number) => (X1 - X0) / ns[i];
  const seen = ranges[0][1] - ranges[0][0] + 1;

  const add = (l: Layer) => {
    if (layers.length >= MAX_LAYERS) return;
    setLayers((ls) => [...ls, l]);
    setPick(null);
  };

  return (
    <VizFrame
      title="How far down can one unit see?"
      hint="Add layers, tap a top unit"
      readouts={
        <>
          <Readout label="layers" value={layers.length} />
          <Readout label="top unit sees" value={`${seen} input pixel${seen === 1 ? "" : "s"}`} color={C.a} big />
          <Readout label="in 2D, a patch of" value={`${seen} × ${seen}`} color={C.a} />
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton variant="primary" onClick={() => add("conv")} disabled={layers.length >= MAX_LAYERS}>
            + 3×3 conv
          </VizButton>
          <VizButton variant="primary" onClick={() => add("pool")} disabled={layers.length >= MAX_LAYERS || topN < 2}>
            + 2×2 pool
          </VizButton>
          <VizButton
            onClick={() => {
              setLayers((ls) => ls.slice(0, -1));
              setPick(null);
            }}
            disabled={layers.length === 0}
          >
            Remove top layer
          </VizButton>
        </div>
      }
      caption="Each 3×3 conv unit reads 3 neighbours in the layer below, so every conv layer widens the view by one pixel on each side. A 2×2 pool halves the grid, so everything above it reaches twice as far."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Side view of stacked layers showing the receptive field of one unit">
        {/* cones between rows */}
        {ns.slice(1).map((_, k) => {
          const i = k + 1;
          const [lo, hi] = ranges[i];
          const [blo, bhi] = ranges[i - 1];
          const yTop = rowY(i) + CELL_H;
          const yBot = rowY(i - 1);
          const pts = [
            [X0 + lo * cw(i), yTop],
            [X0 + (hi + 1) * cw(i), yTop],
            [X0 + (bhi + 1) * cw(i - 1), yBot],
            [X0 + blo * cw(i - 1), yBot],
          ]
            .map((p) => p.join(","))
            .join(" ");
          return <polygon key={`cone${i}`} points={pts} fill={C.violet} fillOpacity={0.14} stroke={C.violet} strokeOpacity={0.35} />;
        })}
        {ns.map((n, i) => {
          const [lo, hi] = ranges[i];
          const isTop = i === ns.length - 1;
          const label = i === 0 ? "input" : layers[i - 1] === "conv" ? "conv 3×3" : "pool 2×2";
          return (
            <g key={`row${i}`}>
              <text x={6} y={rowY(i) + CELL_H / 2 + 4} fontSize={11} fill={isTop ? C.ink : C.ink3}>
                {label}
              </text>
              {Array.from({ length: n }, (_, c) => {
                const inside = c >= lo && c <= hi;
                const col = i === 0 ? C.a : isTop ? C.signal : C.violet;
                const fill = inside ? (isTop ? C.signal : mix(col, i === 0 ? 0.75 : 0.6)) : C.surface3;
                return (
                  <rect
                    key={c}
                    x={X0 + c * cw(i) + 1}
                    y={rowY(i)}
                    width={Math.max(1, cw(i) - 2)}
                    height={CELL_H}
                    rx={3}
                    fill={fill}
                    style={{ cursor: isTop ? "pointer" : undefined, transition: "fill 200ms" }}
                    onClick={isTop ? () => setPick(c) : undefined}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "the unit you picked" },
            { color: C.violet, label: "units it depends on" },
            { color: C.a, label: "input pixels it can see" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
