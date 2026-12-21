"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, VizButton, VizFrame, clamp, scaleLinear, useReadableFontSize, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { countsOf, giniOf, scanThresholds } from "./cart";
import { FEATURES, SPECIES, SPECIES_COLOR, TRAIN, fmtThreshold } from "./penguins";

/**
 * One question, scored. Pick a feature and drag the threshold: penguins at or below it go left ("yes"),
 * the rest go right. Each side gets a Gini impurity; the split's score is their average, weighted by size.
 * The curve underneath is that score at every possible threshold.
 */

const W = 560;
const MR = 16;
const LANE = 30;
const STRIP_T = 16;
const STRIP_H = LANE * 3;
const CURVE_T = STRIP_T + STRIP_H + 52;
const CURVE_H = 120;
const H = CURVE_T + CURVE_H + 48;

const Y = TRAIN.map((p) => p.species as number);
const PARENT = giniOf(countsOf(Y, 3));

// fixed jitter inside each species' lane
const jitter = TRAIN.map((p) => {
  const s = Math.sin(p.id * 12.9898) * 43758.5453;
  return s - Math.floor(s);
});

function Side({ title, counts, n, g }: { title: string; counts: number[]; n: number; g: number }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3">
      <p className="flex items-baseline justify-between text-sm">
        <span className="text-ink-2">{title}</span>
        <span className="font-mono text-[13px] text-ink tabular-nums">{n} penguins</span>
      </p>
      <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full" style={{ background: mix(C.ink3, 0.12) }}>
        {counts.map((c, i) => (
          <div key={i} style={{ width: n ? `${(c / n) * 100}%` : 0, background: SPECIES_COLOR[i], transition: "width 200ms" }} />
        ))}
      </div>
      <p className="mt-2 flex items-baseline justify-between text-xs text-ink-3">
        <span>{counts.map((c, i) => `${c} ${SPECIES[i]}`).join(" · ")}</span>
        <span className="font-mono text-[13px] text-ink">Gini {g.toFixed(3)}</span>
      </p>
    </div>
  );
}

export function SplitScanner({ feature: initialFeature = 2 }: { feature?: number }) {
  const [f, setF] = useState(Number(initialFeature));
  const F = FEATURES[f];
  const xs = useMemo(() => TRAIN.map((p) => p.x[f]), [f]);
  const scan = useMemo(() => scanThresholds(xs, Y, 3), [xs]);
  const best = useMemo(() => scan.reduce((a, b) => (b.score < a.score ? b : a)), [scan]);
  const [t, setT] = useState(() => {
    const v = TRAIN.map((p) => p.x[f]);
    return (Math.min(...v) + Math.max(...v)) / 2;
  });
  const svg = useRef<SVGSVGElement>(null);
  const [txt, fs] = useReadableFontSize<SVGGElement>(11.5, 18);
  const M = { l: Math.max(72, 14 + fs * 5.4), r: MR };

  const x = scaleLinear([F.min, F.max], [M.l, W - M.r]);
  const gy = scaleLinear([0, 0.7], [CURVE_T + CURVE_H, CURVE_T]);
  const { handlers, dragging } = useSvgDrag(svg, (p) => setT(clamp(x.invert(p.x), F.min, F.max)));

  const changeFeature = (nf: number) => {
    setF(nf);
    const v = TRAIN.map((p) => p.x[nf]);
    setT((Math.min(...v) + Math.max(...v)) / 2);
  };

  const left = countsOf(
    Y.filter((_, i) => xs[i] <= t),
    3,
  );
  const right = countsOf(
    Y.filter((_, i) => xs[i] > t),
    3,
  );
  const nl = left.reduce((a, b) => a + b, 0);
  const nr = right.reduce((a, b) => a + b, 0);
  const gl = giniOf(left);
  const gr = giniOf(right);
  const score = (nl * gl + nr * gr) / (nl + nr);
  const curve = scan.map((c, i) => `${i ? "L" : "M"}${x(c.threshold).toFixed(1)},${gy(c.score).toFixed(1)}`).join(" ");

  return (
    <VizFrame
      title="Score a question"
      hint="Drag the threshold"
      readouts={
        <>
          <Readout label="question" value={`${F.short} ≤ ${fmtThreshold(f, t)}?`} />
          <Readout label="weighted Gini" value={score.toFixed(3)} color={C.signal} big />
          <Readout label="information gain" value={(PARENT - score).toFixed(3)} />
        </>
      }
      controls={
        <>
          <div className="sm:col-span-2">
            <Segmented
              label="Feature"
              value={f}
              onChange={changeFeature}
              options={FEATURES.map((ft, i) => ({ value: i, label: ft.label }))}
            />
          </div>
          <div className="flex items-end">
            <VizButton onClick={() => setT(best.threshold)} variant="primary">
              Jump to the best threshold
            </VizButton>
          </div>
        </>
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`Training penguins along ${F.label}, split at ${fmtThreshold(f, t)}`}>
        {/* left side shading */}
        <rect x={M.l} y={STRIP_T - 6} width={Math.max(0, x(t) - M.l)} height={STRIP_H + 12} fill={mix(C.signal, 0.05)} />
        <g ref={txt} />
        {SPECIES.map((s, i) => (
          <g key={s}>
            <line x1={M.l} x2={W - M.r} y1={STRIP_T + LANE * (i + 1)} y2={STRIP_T + LANE * (i + 1)} stroke={C.line} />
            <text x={M.l - 8} y={STRIP_T + LANE * i + LANE / 2 + 4} textAnchor="end" fontSize={fs} fill={SPECIES_COLOR[i]} fontWeight={600}>
              {s}
            </text>
          </g>
        ))}
        {TRAIN.map((p, i) => (
          <circle
            key={p.id}
            cx={x(p.x[f])}
            cy={STRIP_T + LANE * p.species + 5 + jitter[i] * (LANE - 10)}
            r={3.3}
            fill={SPECIES_COLOR[p.species]}
            opacity={0.85}
          />
        ))}
        <text x={x(t) - 8} y={STRIP_T + STRIP_H + 8 + fs} textAnchor="end" fontSize={fs} fill={C.signal} fontWeight={600}>
          ← yes ({nl})
        </text>
        <text x={x(t) + 8} y={STRIP_T + STRIP_H + 8 + fs} fontSize={fs} fill={C.ink2} fontWeight={600}>
          no ({nr}) →
        </text>

        {/* score at every threshold */}
        <Axes x={x} y={gy} xLabel={`${F.label} (${F.unit})`} yLabel="weighted Gini" yTicks={[0, 0.2, 0.4, 0.6]} />
        <line x1={M.l} x2={W - M.r} y1={gy(PARENT)} y2={gy(PARENT)} stroke={C.ink3} strokeDasharray="4 4" />
        <text x={W - M.r - 4} y={gy(PARENT) - 5} textAnchor="end" fontSize={fs * 0.92} fill={C.ink3}>
          before splitting: 0.638
        </text>
        <path d={curve} fill="none" stroke={C.ink2} strokeWidth={1.8} />
        <circle cx={x(best.threshold)} cy={gy(best.score)} r={5} fill={C.surface} stroke={C.ink} strokeWidth={2} />
        <text x={x(best.threshold)} y={gy(best.score) + 8 + fs} textAnchor="middle" fontSize={fs * 0.92} fill={C.ink}>
          best: {best.score.toFixed(3)}
        </text>

        {/* the threshold */}
        <g {...handlers}>
          <rect x={x(t) - 14} y={STRIP_T - 10} width={28} height={CURVE_T + CURVE_H - STRIP_T + 10} fill="transparent" />
          <line x1={x(t)} x2={x(t)} y1={STRIP_T - 8} y2={CURVE_T + CURVE_H} stroke={C.signal} strokeWidth={dragging ? 3 : 2.2} />
          <circle cx={x(t)} cy={STRIP_T - 8} r={dragging ? 9 : 7.5} fill={C.signal} stroke={C.surface} strokeWidth={2} />
          <circle cx={x(t)} cy={gy(score)} r={5.5} fill={C.signal} stroke={C.surface} strokeWidth={1.5} />
        </g>
      </svg>
      <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2">
        <Side title={`Yes: ${F.short} ≤ ${fmtThreshold(f, t)}`} counts={left} n={nl} g={gl} />
        <Side title={`No: ${F.short} > ${fmtThreshold(f, t)}`} counts={right} n={nr} g={gr} />
      </div>
      <div className="px-5 pb-3">
        <Legend items={[{ color: C.signal, label: "your threshold and its score" }, { color: C.ink2, label: "score at every threshold", shape: "line" }]} />
      </div>
    </VizFrame>
  );
}
