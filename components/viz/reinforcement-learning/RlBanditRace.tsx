"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizFrame, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { PAYOUT, mean, race, smooth } from "./bandits";

/**
 * Greedy against ε-greedy, each played by 1,000 simulated players for 1,000 pulls.
 * The curve is the average coins per pull at each moment, across the players.
 */

const W = 560;
const H = 310;
const M = { l: 70, r: 26, t: 16, b: 56 };
const PULLS = 1000;
const BEST = Math.max(...PAYOUT);

export function RlBanditRace({ initialEpsilon = 0.1 }: { initialEpsilon?: number }) {
  const [eps, setEps] = useState(Number(initialEpsilon));
  const [view, setView] = useState<"reward" | "best">("reward");
  const greedy = useMemo(() => race(0), []);
  const eg = useMemo(() => race(eps), [eps]);
  const [fsRef, fs] = useReadableFontSize<SVGTextElement>(11, 17);

  const key = view === "reward" ? "reward" : "best";
  const x = scaleLinear([0, PULLS], [M.l, W - M.r]);
  const y = view === "reward" ? scaleLinear([0.3, 0.75], [H - M.b, M.t]) : scaleLinear([0, 1], [H - M.b, M.t]);
  const path = (xs: number[]) =>
    smooth(xs)
      .map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${y(Math.max(y.domain[0], Math.min(y.domain[1], v))).toFixed(1)}`)
      .join(" ");

  const gAvg = mean(greedy.reward);
  const eAvg = mean(eg.reward);
  const gBest = mean(greedy.best.slice(-100));
  const eBest = mean(eg.best.slice(-100));

  return (
    <VizFrame
      title="Greedy vs ε-greedy"
      hint="Slide ε"
      readouts={
        <>
          <Readout label="greedy, coins per pull" value={gAvg.toFixed(2)} color={C.ink2} />
          <Readout label={`ε-greedy (ε = ${eps.toFixed(2)})`} value={eAvg.toFixed(2)} color={C.signal} big />
        </>
      }
      controls={
        <>
          <Slider label="ε, the chance of a random pull" value={eps} min={0} max={0.5} step={0.01} onChange={setEps} />
          <Segmented
            label="Show"
            value={view}
            onChange={setView}
            options={[
              { value: "reward", label: "Coins per pull" },
              { value: "best", label: "Picks the best machine" },
            ]}
          />
        </>
      }
      caption={
        <>
          Each line is the average of 1,000 players, each making 1,000 pulls on the same five machines. Over the last 100 pulls,
          greedy players pick the best machine {Math.round(gBest * 100)}% of the time, ε-greedy players {Math.round(eBest * 100)}%.
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Average reward per pull over 1000 pulls, greedy against epsilon-greedy">
        <Axes
          x={x}
          y={y}
          xLabel="pull number"
          yLabel={view === "reward" ? "coins per pull" : "share on best machine"}
          xTicks={[0, 200, 400, 600, 800, 1000]}
          yTicks={view === "reward" ? [0.3, 0.4, 0.5, 0.6, 0.7] : [0, 0.25, 0.5, 0.75, 1]}
          yFormat={(v) => (view === "reward" ? v.toFixed(1) : `${Math.round(v * 100)}%`)}
        />
        {view === "reward" && (
          <>
            <line x1={x(0)} x2={x(PULLS)} y1={y(BEST)} y2={y(BEST)} stroke={C.ink3} strokeDasharray="4 4" />
            <text ref={fsRef} x={x(PULLS) - 4} y={y(BEST) - 6} textAnchor="end" fontSize={fs} fill={C.ink3}>
              best machine: {BEST.toFixed(2)}
            </text>
          </>
        )}
        <path d={path(greedy[key])} fill="none" stroke={C.ink3} strokeWidth={2} />
        <path d={path(eg[key])} fill="none" stroke={C.signal} strokeWidth={2.5} />
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.ink3, label: "greedy: always the best estimate", shape: "line" },
            { color: C.signal, label: `ε-greedy: random pull ${Math.round(eps * 100)}% of the time`, shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
