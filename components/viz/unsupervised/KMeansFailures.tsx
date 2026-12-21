"use client";

import { useMemo, useState } from "react";
import { Axes, Readout, Segmented, VizButton, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { AGE_INCOME, MOONS, type Labelled } from "./data";
import { bestOf2, type P2 } from "./kmeans";
import { CentreMarker, clusterColour, polyPath, voronoiCells } from "./parts";

/**
 * Two ways k-means (k = 2) goes wrong: shapes that aren't round blobs,
 * and features measured in very different units.
 */

const W = 560;
const H = 370;
const M = { l: 66, r: 16, t: 16, b: 58 };

type Case = "moons" | "units";

function stats(pts: P2[]) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sx = Math.sqrt(pts.reduce((s, p) => s + (p.x - mx) ** 2, 0) / n);
  const sy = Math.sqrt(pts.reduce((s, p) => s + (p.y - my) ** 2, 0) / n);
  return { mx, my, sx, sy };
}

function agreement(labels: number[], truth: Labelled[]) {
  const same = labels.filter((l, i) => l === truth[i].label).length / truth.length;
  return Math.max(same, 1 - same);
}

export function KMeansFailures({ initial = "moons" }: { initial?: Case }) {
  const [which, setWhich] = useState<Case>(initial === "units" ? "units" : "moons");
  const [truth, setTruth] = useState(false);
  const [scaled, setScaled] = useState(false);

  const data = which === "moons" ? MOONS : AGE_INCOME;
  const st = useMemo(() => stats(data), [data]);
  // the space k-means works in
  const useScaled = which === "units" && scaled;
  const toSpace = useMemo(
    () => (p: P2) => (useScaled ? { x: (p.x - st.mx) / st.sx, y: (p.y - st.my) / st.sy } : { x: p.x, y: p.y }),
    [useScaled, st],
  );
  const result = useMemo(() => bestOf2(data.map(toSpace), 2, 10, 3), [data, toSpace]);
  const match = agreement(result.labels, data);

  // keep cluster colours lined up with the real groups so "show the real groups" doesn't swap them
  const flip = result.labels.filter((l, i) => l === data[i].label).length < data.length / 2;
  const colourOf = (l: number) => clusterColour(flip ? 1 - l : l);

  const xd: [number, number] = which === "moons" ? [-1.5, 1.5] : [10000, 70000];
  const yd: [number, number] = which === "moons" ? [-0.92, 0.92] : [15, 70];
  const x = scaleLinear(xd, [M.l, W - M.r]);
  const y = scaleLinear(yd, [H - M.b, M.t]);

  const cells = useMemo(
    () => voronoiCells(result.centres, { x0: xd[0], x1: xd[1], y0: yd[0], y1: yd[1] }, toSpace),
    // xd / yd follow `which`
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result, toSpace, which],
  );

  const centres = result.centres.map((c) => (useScaled ? { x: c.x * st.sx + st.mx, y: c.y * st.sy + st.my } : c));

  return (
    <VizFrame
      title="When k-means gets it wrong"
      hint="Switch the data"
      readouts={
        <>
          <Readout label="k" value={2} color={C.signal} />
          <Readout label="matches the real groups" value={`${Math.round(match * 100)}%`} color={match > 0.95 ? C.good : C.b} big />
        </>
      }
      controls={
        <>
          <Segmented
            label="Data"
            value={which}
            onChange={(v) => {
              setWhich(v);
              setScaled(false);
            }}
            options={[
              { value: "moons", label: "Two moons" },
              { value: "units", label: "Income and age" },
            ]}
          />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton onClick={() => setTruth((t) => !t)} variant={truth ? "primary" : "ghost"}>
              {truth ? "Show k-means" : "Show the real groups"}
            </VizButton>
            {which === "units" && (
              <VizButton onClick={() => setScaled((s) => !s)} variant={scaled ? "primary" : "ghost"}>
                {scaled ? "Scaled ✓" : "Scale the features"}
              </VizButton>
            )}
          </div>
        </>
      }
      caption={
        which === "moons"
          ? "k-means splits space with straight borders halfway between centres, so it can't follow a curve."
          : scaled
            ? "Each feature rescaled to an average of 0 and a spread of 1. Now both count equally, and the split follows age."
            : "Raw numbers: £1,000 of income counts as much as 1,000 years of age, so the split is by income alone."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="k-means with k = 2 on data where it struggles">
        {!truth &&
          cells.map((poly, j) => (
            <path key={j} d={polyPath(poly.map((p) => ({ x: x(p.x), y: y(p.y) })))} fill={mix(colourOf(j), 0.1)} stroke={C.surface} strokeWidth={2} />
          ))}
        <Axes
          x={x}
          y={y}
          grid={truth}
          xLabel={which === "moons" ? "feature 1" : "annual income (£)"}
          yLabel={which === "moons" ? "feature 2" : "age (years)"}
          xFormat={which === "moons" ? (v) => v.toFixed(1) : (v) => `${v / 1000}k`}
          yFormat={which === "moons" ? (v) => v.toFixed(1) : (v) => String(v)}
        />
        {data.map((p, i) => (
          <circle
            key={i}
            cx={x(p.x)}
            cy={y(p.y)}
            r={4.5}
            fill={truth ? (p.label ? C.b : C.a) : colourOf(result.labels[i])}
            stroke={C.surface}
            strokeWidth={1.2}
            style={{ transition: "fill 300ms" }}
          />
        ))}
        {!truth && centres.map((c, j) => <CentreMarker key={j} x={x(c.x)} y={y(c.y)} color={colourOf(j)} r={9} />)}
      </svg>
    </VizFrame>
  );
}
