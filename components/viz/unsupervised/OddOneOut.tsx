"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Slider, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { PAYMENTS, PAYMENT_RANGE } from "./data";

/**
 * Spotting oddities without labels: a payment is suspicious when even its
 * nearest neighbour is far away. Distances use both features rescaled to 0–1.
 */

const W = 560;
const H = 350;
const M = { l: 64, r: 16, t: 16, b: 58 };

export function OddOneOut({ initial = 0.05 }: { initial?: number }) {
  const [t, setT] = useState(Number(initial));
  const x = scaleLinear(PAYMENT_RANGE.x, [M.l, W - M.r]);
  const y = scaleLinear(PAYMENT_RANGE.y, [H - M.b, M.t]);
  const ux = (W - M.l - M.r) / (PAYMENT_RANGE.x[1] - PAYMENT_RANGE.x[0]);
  const uy = (H - M.t - M.b) / (PAYMENT_RANGE.y[1] - PAYMENT_RANGE.y[0]);

  const nn = useMemo(() => {
    const sc = PAYMENTS.map((p) => ({ x: p.x / 24, y: p.y / 200 }));
    return sc.map((p, i) => {
      let best = -1;
      let bd = Infinity;
      sc.forEach((q, j) => {
        if (i === j) return;
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      return { d: bd, j: best };
    });
  }, []);

  const flagged = nn.map((n) => n.d > t);
  const caught = PAYMENTS.filter((p, i) => p.label === 1 && flagged[i]).length;
  const planted = PAYMENTS.filter((p) => p.label === 1).length;
  const falseAlarms = PAYMENTS.filter((p, i) => p.label === 0 && flagged[i]).length;

  return (
    <VizFrame
      title="The odd one out"
      hint="Slide the threshold"
      readouts={
        <>
          <Readout label="flagged" value={flagged.filter(Boolean).length} color={C.b} big />
          <Readout label="planted oddities caught" value={`${caught} of ${planted}`} color={caught === planted ? C.good : C.ink} />
          <Readout label="ordinary payments flagged" value={falseAlarms} color={falseAlarms ? C.bad : C.good} />
        </>
      }
      controls={
        <Slider
          label="Flag a payment if its nearest neighbour is further than"
          value={t}
          min={0.02}
          max={0.4}
          step={0.01}
          onChange={setT}
          color={C.b}
          format={(v) => v.toFixed(2)}
        />
      }
      caption="Each payment by time of day and amount. Distances are measured with both features rescaled to 0–1, as in chapter 1. The circles show how far each flagged payment had to look for a neighbour."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Card payments by hour and amount, with unusual ones flagged">
        <Axes x={x} y={y} xLabel="hour of the day" yLabel="amount (£)" xTicks={[0, 6, 12, 18, 24]} />
        {PAYMENTS.map((p, i) =>
          flagged[i] ? (
            <g key={`f${i}`}>
              <ellipse cx={x(p.x)} cy={y(p.y)} rx={t * 24 * ux} ry={t * 200 * uy} fill={withAlpha(C.b, 0.06)} stroke={C.b} strokeOpacity={0.5} strokeDasharray="4 4" />
              <line x1={x(p.x)} y1={y(p.y)} x2={x(PAYMENTS[nn[i].j].x)} y2={y(PAYMENTS[nn[i].j].y)} stroke={C.b} strokeOpacity={0.45} strokeWidth={1.2} />
            </g>
          ) : null,
        )}
        {PAYMENTS.map((p, i) => (
          <circle
            key={i}
            cx={x(p.x)}
            cy={y(p.y)}
            r={flagged[i] ? 7 : 5}
            fill={flagged[i] ? C.b : C.a}
            stroke={flagged[i] ? C.ink : C.surface}
            strokeWidth={flagged[i] ? 1.8 : 1.4}
            style={{ transition: "r 150ms, fill 200ms" }}
          />
        ))}
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "looks ordinary" },
            { color: C.b, label: "flagged as odd" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
