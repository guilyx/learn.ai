"use client";

import { Readout, Slider, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { useState } from "react";
import { mono, sans } from "./board";

/**
 * Two routes from the start square, as lists of rewards. Each reward is weighted by γ to the
 * power of how many moves away it is. The return is the weighted sum.
 */

const ROUTES = [
  { name: "Route to the +2 prize", moves: "← ↓", rewards: [-1, 2] },
  { name: "Route to the +10 prize", moves: "→ ↓ ↓ → ↓", rewards: [-1, -1, -1, -1, 10] },
];

const W = 560;
const ROW = 166;
const H = ROW * 2 + 8;
const X0 = 22;
const COLW = 68;
const UNIT = 5.2;

export const discountedReturn = (rewards: number[], gamma: number) => rewards.reduce((s, r, k) => s + r * gamma ** k, 0);

export function RlRouteReturns({ initialGamma = 0.9 }: { initialGamma?: number }) {
  const [gamma, setGamma] = useState(Number(initialGamma));
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(11, 19);
  const totals = ROUTES.map((r) => discountedReturn(r.rewards, gamma));
  const winner = Math.abs(totals[0] - totals[1]) < 1e-9 ? -1 : totals[0] > totals[1] ? 0 : 1;

  return (
    <VizFrame
      title="What is each route worth?"
      hint="Slide γ"
      readouts={
        <>
          {ROUTES.map((r, i) => (
            <Readout key={i} label={`return, ${i ? "+10" : "+2"} route`} value={totals[i].toFixed(2)} color={winner === i ? C.signal : C.ink2} big={winner === i} />
          ))}
        </>
      }
      controls={<Slider label="γ, the discount factor" value={gamma} min={0} max={1} step={0.05} onChange={setGamma} />}
      caption={
        <>
          Faint bars are the rewards as they come. Solid bars are what they count for today: each one is multiplied by γ once for
          every move you have to wait for it. The return is the sum of the solid bars.
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Two routes' rewards, each weighted by the discount factor, and their totals">
        <g ref={fsRef} fontFamily={sans}>
          {ROUTES.map((route, i) => {
            const top = 6 + i * ROW;
            const base = top + fs * 1.6 + 14 + 10 * UNIT;
            return (
              <g key={i}>
                <rect x={6} y={top} width={W - 12} height={ROW - 8} rx={16} fill={winner === i ? mix(C.signal, 0.06) : C.surface2} stroke={winner === i ? C.signal : "none"} strokeOpacity={0.5} />
                <text x={X0} y={top + fs * 1.6} fontSize={fs * 1.05} fontWeight={600} fill={C.ink}>
                  {route.name}
                  <tspan fill={C.ink3} fontWeight={400} fontFamily={mono}>
                    {"  "}
                    {route.moves}
                  </tspan>
                </text>
                <line x1={X0} x2={X0 + 5 * COLW} y1={base} y2={base} stroke={C.lineStrong} />
                {route.rewards.map((r, k) => {
                  const w = gamma ** k;
                  const cx = X0 + k * COLW + COLW / 2;
                  const color = r > 0 ? C.good : C.b;
                  const full = Math.abs(r) * UNIT;
                  const disc = Math.abs(r * w) * UNIT;
                  const bw = COLW * 0.42;
                  return (
                    <g key={k}>
                      <rect x={cx - bw / 2} y={r > 0 ? base - full : base} width={bw} height={Math.max(1, full)} fill={mix(color, 0.16)} />
                      <rect x={cx - bw / 2} y={r > 0 ? base - disc : base} width={bw} height={Math.max(disc > 0 ? 1 : 0, disc)} fill={color} />
                      <text x={cx} y={base + UNIT + 6 + fs} textAnchor="middle" fontSize={fs * 0.82} fill={C.ink3} fontFamily={mono}>
                        {r > 0 ? `+${r}` : r}×{w.toFixed(2)}
                      </text>
                      <text x={cx} y={base + UNIT + 8 + fs * 2.15} textAnchor="middle" fontSize={fs * 0.95} fill={C.ink} fontFamily={mono}>
                        {(r * w).toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                <text x={W - 24} y={base - 14} textAnchor="end" fontSize={fs * 0.9} fill={C.ink3}>
                  return
                </text>
                <text x={W - 24} y={base + fs * 0.9} textAnchor="end" fontSize={fs * 1.9} fontWeight={600} fill={winner === i ? C.signal : C.ink2} fontFamily={mono}>
                  {totals[i].toFixed(2)}
                </text>
                {winner === i && (
                  <text x={W - 24} y={base + fs * 2.4} textAnchor="end" fontSize={fs * 0.9} fill={C.signal}>
                    ✓ the better route
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </VizFrame>
  );
}
