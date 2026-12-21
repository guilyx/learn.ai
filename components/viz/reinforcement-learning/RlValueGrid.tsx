"use client";

import { useMemo, useState } from "react";
import { Readout, Slider, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { PolicyArrow, Tiles, WORLD_GEOM as G, centre, mono } from "./board";
import { LIVE, START, bestMoves, followPolicy, lookahead, valueIteration, argmax } from "./world";

/**
 * The value of every square: the return you can expect from there if you play well.
 * Darker violet means more valuable. Arrows point along the best move(s).
 * With `sweeps`, you watch value iteration fill the values in, one sweep at a time.
 */

export function RlValueGrid({ initialGamma = 0.9, sweeps = false }: { initialGamma?: number; sweeps?: boolean }) {
  const [gamma, setGamma] = useState(Number(initialGamma));
  const full = useMemo(() => valueIteration(gamma), [gamma]);
  const [k, setK] = useState(sweeps ? 0 : Infinity);
  const shown = Math.min(k, full.sweeps);
  const V = useMemo(() => (Number.isFinite(shown) ? valueIteration(gamma, shown).V : full.V), [gamma, shown, full]);
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(12, 22);

  const live = LIVE.map((s) => V[s]);
  const lo = Math.min(...live);
  const hi = Math.max(...live);
  const tint = (v: number) => mix(C.violet, 0.03 + (hi > lo ? (0.33 * (v - lo)) / (hi - lo) : 0));

  const route = followPolicy((s) => argmax(lookahead(V, s, gamma)));
  const heads = route.end === "big" ? "the +10" : route.end === "small" ? "the +2" : "no prize in sight";

  return (
    <VizFrame
      title={sweeps ? "Value iteration, one sweep at a time" : "The value of every square"}
      hint={sweeps ? "Slide the sweeps" : "Slide γ"}
      readouts={
        <>
          <Readout label="value of the start" value={V[START].toFixed(2)} color={C.violet} big />
          <Readout label="from the start, head for" value={heads} color={route.end === "big" ? C.good : route.end === "small" ? C.good : C.ink3} />
        </>
      }
      controls={
        <>
          <Slider label="γ, the discount factor" value={gamma} min={0} max={1} step={0.05} onChange={setGamma} />
          {sweeps && (
            <Slider
              label="sweeps"
              value={Math.min(k, full.sweeps)}
              min={0}
              max={full.sweeps}
              step={1}
              onChange={setK}
              color={C.violet}
              format={(v) => (v >= full.sweeps ? `${v} (settled)` : String(v))}
            />
          )}
        </>
      }
      caption={
        sweeps ? (
          <>
            All values start at 0. In each sweep, every square looks one move ahead: the reward for each move plus γ times the value
            of where it lands, and keeps the best. Good news spreads backwards from the prizes, one square per sweep.
          </>
        ) : (
          <>
            Each number is the return you can expect from that square if you always make the best move. Darker squares are worth
            more. Arrows show the best move. Two arrows mean a tie; no arrow means several moves look equally good.
          </>
        )
      }
    >
      <svg viewBox={`0 0 ${G.width} ${G.height}`} className="w-full select-none" role="img" aria-label="Gridworld with a value in every square and arrows for the best moves">
        <g ref={fsRef}>
          <Tiles g={G} fs={fs} fill={(s) => tint(V[s])} />
        </g>
        {LIVE.map((s) => {
          const q = lookahead(V, s, gamma);
          const best = bestMoves(q, 1e-6);
          const [cx, cy] = centre(G, s);
          return (
            <g key={s}>
              {best.length <= 2 && best.map((a) => <PolicyArrow key={a} g={G} s={s} a={a} length={0.14} offset={0.335} width={2.6} opacity={best.length > 1 ? 0.7 : 1} />)}
              <text x={cx} y={cy + fs * 0.38} textAnchor="middle" fontSize={fs * 1.02} fontWeight={600} fill={C.ink} fontFamily={mono}>
                {V[s].toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
