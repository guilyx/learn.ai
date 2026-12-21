"use client";

import { useMemo, useState } from "react";
import { Axes, Readout, Segmented, Slider, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { ELBOW_POINTS } from "./data";
import { bestOf2, silhouette2 } from "./kmeans";
import { CentreMarker, clusterColour, polyPath, voronoiCells } from "./parts";

/**
 * Inertia (or silhouette) for k = 1…8, linked to the clustering it came from.
 * Each k is the best of 10 seeded random starts.
 */

const KS = [1, 2, 3, 4, 5, 6, 7, 8];

const PW = 300;
const PH = 240;
const PAD = 10;
const S = Math.min((PW - 2 * PAD) / 2.1, (PH - 2 * PAD) / 2.0);
const px = scaleLinear([-(PW / 2 - PAD) / S, (PW / 2 - PAD) / S], [PAD, PW - PAD]);
const py = scaleLinear([-(PH / 2 - PAD) / S, (PH / 2 - PAD) / S], [PH - PAD, PAD]);
const DOMAIN = { x0: px.domain[0], x1: px.domain[1], y0: py.domain[0], y1: py.domain[1] };

const CW = 300;
const CH = 230;
const CM = { l: 54, r: 14, t: 14, b: 50 };

type Score = "inertia" | "silhouette";

export function ElbowExplorer({ initialK = 2, score: initialScore = "inertia" }: { initialK?: number; score?: Score }) {
  const points = ELBOW_POINTS;
  const [k, setK] = useState(Number(initialK));
  const [score, setScore] = useState<Score>(initialScore === "silhouette" ? "silhouette" : "inertia");

  const runs = useMemo(
    () =>
      KS.map((kk) => {
        const r = bestOf2(points, kk, 10, 1);
        return { ...r, sil: silhouette2(points, r.labels, kk) };
      }),
    [points],
  );
  const run = runs[k - 1];
  const cells = useMemo(() => voronoiCells(run.centres, DOMAIN), [run]);

  const values = runs.map((r, i) => (score === "inertia" ? r.inertia : i === 0 ? null : r.sil.mean));
  const yMax = score === "inertia" ? 60 : 1;
  const cx = scaleLinear([0.5, 8.5], [CM.l, CW - CM.r]);
  const cy = scaleLinear([0, yMax], [CH - CM.b, CM.t]);
  const line = values
    .map((v, i) => (v === null ? null : `${cx(i + 1).toFixed(1)},${cy(v).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");

  return (
    <VizFrame
      title="How many groups?"
      hint="Change k or tap the chart"
      readouts={
        <>
          <Readout label="k" value={k} color={C.signal} big />
          <Readout label="inertia" value={run.inertia.toFixed(1)} color={C.b} />
          <Readout label="silhouette" value={k === 1 ? "–" : run.sil.mean.toFixed(2)} color={C.good} />
        </>
      }
      controls={
        <>
          <Slider label="k (number of groups)" value={k} min={1} max={8} step={1} onChange={setK} format={(v) => String(v)} />
          <Segmented
            label="Chart"
            value={score}
            onChange={setScore}
            options={[
              { value: "inertia", label: "Inertia" },
              { value: "silhouette", label: "Silhouette" },
            ]}
          />
        </>
      }
      caption={
        score === "inertia"
          ? "Inertia: the total squared distance from each point to its centre. It always falls as k grows. Look for the bend."
          : "Silhouette: how much closer each point is to its own group than to the next one, averaged. Higher is better. Faint points sit near a border."
      }
    >
      <div className="grid gap-2 px-3 pt-3 sm:grid-cols-2">
        <svg viewBox={`0 0 ${PW} ${PH}`} className="w-full select-none" role="img" aria-label={`The points split into ${k} groups by k-means`}>
          {cells.map((poly, j) => (
            <path key={j} d={polyPath(poly.map((p) => ({ x: px(p.x), y: py(p.y) })))} fill={mix(clusterColour(j), 0.1)} stroke={C.surface} strokeWidth={2} />
          ))}
          {points.map((p, i) => {
            const l = run.labels[i];
            const sil = run.sil.each[i];
            const strength = score === "silhouette" && k > 1 ? 0.2 + 0.8 * Math.max(0, sil) : 1;
            return (
              <circle
                key={i}
                cx={px(p.x)}
                cy={py(p.y)}
                r={4.2}
                fill={mix(clusterColour(l), strength)}
                stroke={score === "silhouette" && sil < 0 ? C.ink : C.surface}
                strokeWidth={1.2}
                style={{ transition: "fill 300ms" }}
              />
            );
          })}
          {run.centres.map((c, j) => (
            <CentreMarker key={j} x={px(c.x)} y={py(c.y)} color={clusterColour(j)} r={8} />
          ))}
        </svg>
        <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full select-none" role="img" aria-label={`${score} for k from 1 to 8`}>
          <Axes
            x={cx}
            y={cy}
            xTicks={KS}
            yTicks={score === "inertia" ? [0, 20, 40, 60] : [0, 0.25, 0.5, 0.75, 1]}
            xLabel="k"
            yLabel={score === "inertia" ? "inertia" : "mean silhouette"}
            yFormat={(v) => (score === "inertia" ? String(v) : v.toFixed(2))}
          />
          <line x1={cx(k)} x2={cx(k)} y1={CM.t} y2={CH - CM.b} stroke={C.signal} strokeOpacity={0.35} strokeDasharray="3 4" />
          <polyline points={line} fill="none" stroke={score === "inertia" ? C.b : C.good} strokeWidth={2.5} strokeLinejoin="round" />
          {values.map((v, i) =>
            v === null ? null : (
              <g key={i} onClick={() => setK(i + 1)} style={{ cursor: "pointer" }}>
                <circle cx={cx(i + 1)} cy={cy(v)} r={16} fill="transparent" />
                <circle
                  cx={cx(i + 1)}
                  cy={cy(v)}
                  r={i + 1 === k ? 7 : 4.5}
                  fill={i + 1 === k ? C.signal : score === "inertia" ? C.b : C.good}
                  stroke={C.surface}
                  strokeWidth={2}
                />
              </g>
            ),
          )}
        </svg>
      </div>
    </VizFrame>
  );
}
