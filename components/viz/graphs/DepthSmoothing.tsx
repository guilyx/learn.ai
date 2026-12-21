"use client";

import { useMemo, useState } from "react";
import { Readout, Slider, VizFrame, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { KarateSvg } from "./KarateSvg";
import { CLUB, EDGES, N } from "./karate";
import { MONO, classColour, neighbourLists } from "./shared";

/**
 * Over-smoothing on the karate club. Every member starts with their real club (0 or 1).
 * Each layer replaces a member's value with the mean over themselves and their friends
 * (mean aggregation with self-loops, no weights). After many layers everyone looks the same.
 */

const MAX = 40;
const CW = 560;
const CH = 156;
const M = { l: 46, r: 14, t: 14, b: 46 };

function simulate() {
  const nb = neighbourLists(N, EDGES);
  let x: number[] = CLUB.map(Number);
  const out = [x];
  for (let k = 0; k < MAX; k++) {
    x = x.map((v, i) => (v + nb[i].reduce((s, j) => s + x[j], 0)) / (nb[i].length + 1));
    out.push(x);
  }
  return out;
}

const gapOf = (x: number[]) => {
  let a = 0;
  let b = 0;
  let na = 0;
  let nb = 0;
  x.forEach((v, i) => (CLUB[i] ? ((b += v), nb++) : ((a += v), na++)));
  return b / nb - a / na;
};

export function DepthSmoothing({ layers = 2 }: { layers?: number }) {
  const states = useMemo(simulate, []);
  const gaps = useMemo(() => states.map(gapOf), [states]);
  const [k, setK] = useState(Number(layers));
  const [ref, fs] = useReadableFontSize<SVGGElement>(10, 15);
  const x = scaleLinear([0, MAX], [M.l, CW - M.r]);
  const y = scaleLinear([0, 1], [CH - M.b, M.t]);
  const path = gaps.map((g, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(g).toFixed(1)}`).join(" ");

  return (
    <VizFrame
      title="Too many layers"
      hint="Add layers"
      readouts={
        <>
          <Readout label="layers" value={k} big />
          <Readout label="gap between the two clubs" value={gaps[k].toFixed(2)} color={C.signal} big />
        </>
      }
      controls={<Slider label="layers of averaging" value={k} min={0} max={MAX} step={1} onChange={setK} format={(v) => String(v)} />}
      caption="Each member starts as their real club: 0 (blue) or 1 (red). Each layer averages every member with their friends. A few layers keep the clubs apart; dozens wash them into one colour."
    >
      <KarateSvg ariaLabel={`The karate club after ${k} layers of averaging`} fill={(i) => classColour(states[k][i])} labels={false} radius={13} />
      <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full select-none" role="img" aria-label="The gap between the clubs shrinks as layers are added">
        <g ref={ref} fontFamily={MONO} fontSize={fs} fill={C.ink3}>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={M.l} x2={CW - M.r} y1={y(t)} y2={y(t)} stroke={C.line} />
              <text x={M.l - 8} y={y(t) + fs * 0.36} textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {[0, 10, 20, 30, 40].map((t) => (
            <text key={t} x={x(t)} y={CH - M.b + fs + 4} textAnchor="middle">
              {t}
            </text>
          ))}
          <text x={(M.l + CW - M.r) / 2} y={CH - 2} textAnchor="middle" fill={C.ink2} fontFamily="var(--font-geist-sans), sans-serif">
            layers
          </text>
          <text x={CW - M.r} y={M.t + fs} textAnchor="end" fill={C.ink2} fontFamily="var(--font-geist-sans), sans-serif">
            gap between the clubs
          </text>
          <path d={path} fill="none" stroke={C.signal} strokeWidth={2.5} />
          <line x1={x(k)} x2={x(k)} y1={M.t} y2={CH - M.b} stroke={C.signal} strokeDasharray="3 4" strokeOpacity={0.6} />
          <circle cx={x(k)} cy={y(gaps[k])} r={6} fill={C.signal} stroke={C.surface} strokeWidth={2} />
        </g>
      </svg>
    </VizFrame>
  );
}
