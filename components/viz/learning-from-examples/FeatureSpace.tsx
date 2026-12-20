"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Axes, Legend, Segmented, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { FEATURES, FRUIT_COLOR, FRUIT_EMOJI, makeFruits, type Feature } from "./fruits";

/** Fruits as rows in a table and as dots on a map. Pick which features become the axes. */

const W = 560;
const H = 380;
const M = { l: 58, r: 18, t: 18, b: 50 };

export function FeatureSpace({ initialX = "weight", initialY = "sweetness" }: { initialX?: Feature; initialY?: Feature }) {
  const fruits = useMemo(() => makeFruits(24, 21), []);
  const [fx, setFx] = useState<Feature>(initialX);
  const [fy, setFy] = useState<Feature>(initialY);
  const [showLabels, setShowLabels] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  const X = FEATURES[fx];
  const Y = FEATURES[fy];
  const x = scaleLinear([X.min, X.max], [M.l, W - M.r]);
  const y = scaleLinear([Y.min, Y.max], [H - M.b, M.t]);
  const opts = (Object.keys(FEATURES) as Feature[]).map((f) => ({ value: f, label: FEATURES[f].label }));

  return (
    <VizFrame
      title="Every fruit becomes a dot"
      hint="Hover a row or a dot"
      controls={
        <>
          <Segmented label="Across (x-axis)" value={fx} onChange={(v) => (v === fy ? (setFy(fx), setFx(v)) : setFx(v))} options={opts} />
          <Segmented label="Up (y-axis)" value={fy} onChange={(v) => (v === fx ? (setFx(fy), setFy(v)) : setFy(v))} options={opts} />
        </>
      }
      caption="Same fruits, different features on the axes. Some pairs of features pull the two kinds apart. Others mash them together."
    >
      <div className="grid md:grid-cols-[1fr_200px]">
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Scatter plot of fruits by ${X.label} and ${Y.label}`}>
            <Axes x={x} y={y} xLabel={`${X.label}${X.unit ? ` (${X.unit})` : ""}`} yLabel={Y.label} />
            {fruits.map((f) => {
              const cx = x(f[fx]);
              const cy = y(f[fy]);
              const active = hover === f.id;
              return (
                <g
                  key={f.id}
                  onPointerEnter={() => setHover(f.id)}
                  onPointerLeave={() => setHover(null)}
                  style={{ transition: "transform 600ms cubic-bezier(.22,1,.36,1)", transform: `translate(${cx}px, ${cy}px)` }}
                >
                  <circle r={active ? 11 : 7} fill={showLabels ? FRUIT_COLOR[f.kind] : C.ink3} stroke={C.surface} strokeWidth={2} style={{ transition: "r 150ms, fill 300ms" }} />
                  {active && (
                    <text y={-16} textAnchor="middle" fontSize={16}>
                      {FRUIT_EMOJI[f.kind]}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="flex items-center justify-between gap-3 px-5 pb-3">
            <Legend
              items={[
                { color: showLabels ? FRUIT_COLOR.apple : C.ink3, label: "apple" },
                { color: showLabels ? FRUIT_COLOR.lemon : C.ink3, label: "lemon" },
              ]}
            />
            <button
              onClick={() => setShowLabels((s) => !s)}
              className="rounded-full border border-line-strong px-3 py-1 text-xs text-ink-2 transition hover:text-ink"
            >
              {showLabels ? "Hide the answers" : "Show the answers"}
            </button>
          </div>
        </div>

        <div className="max-h-[380px] overflow-y-auto border-t border-line md:border-t-0 md:border-l">
          <table className="w-full font-mono text-[11px]">
            <thead className="sticky top-0 bg-surface text-ink-3">
              <tr>
                <th className="px-2 py-2 text-left font-normal"> </th>
                <th className="px-2 py-2 text-right font-normal">{FEATURES[fx].label.slice(0, 5)}</th>
                <th className="px-2 py-2 text-right font-normal">{FEATURES[fy].label.slice(0, 5)}</th>
              </tr>
            </thead>
            <tbody>
              {fruits.map((f) => (
                <tr
                  key={f.id}
                  onPointerEnter={() => setHover(f.id)}
                  onPointerLeave={() => setHover(null)}
                  className={clsx("border-t border-line/60 transition-colors", hover === f.id ? "bg-surface-3 text-ink" : "text-ink-2")}
                >
                  <td className="px-2 py-1.5">{showLabels ? FRUIT_EMOJI[f.kind] : "?"}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{FEATURES[fx].fmt(f[fx])}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{FEATURES[fy].fmt(f[fy])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </VizFrame>
  );
}
