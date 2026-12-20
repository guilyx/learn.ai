"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Segmented, VizButton, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { gaussian, rng } from "@/lib/data";

/**
 * One number in, one number out, with hidden layers of 3 units in between.
 * Without an activation, any stack of layers collapses into one straight line.
 * Add a bend and the output can curve.
 */

type Kind = "none" | "relu" | "tanh";
const F: Record<Kind, (z: number) => number> = {
  none: (z) => z,
  relu: (z) => Math.max(0, z),
  tanh: (z) => Math.tanh(z),
};

const W = 560;
const H = 320;
const M = { l: 44, r: 18, t: 18, b: 42 };
const XD: [number, number] = [-3, 3];
const UNITS = 3;
const N = 241;

type Net = { Ws: number[][][]; bs: number[][]; v: number[]; c: number };

function makeNet(depth: number, seed: number): Net {
  const r = rng(seed * 101 + depth);
  const Ws: number[][][] = [];
  const bs: number[][] = [];
  let fanIn = 1;
  for (let l = 0; l < depth; l++) {
    Ws.push(Array.from({ length: UNITS }, () => Array.from({ length: fanIn }, () => gaussian(r) * (l === 0 ? 1.3 : 1.1))));
    bs.push(Array.from({ length: UNITS }, () => gaussian(r) * 1.4));
    fanIn = UNITS;
  }
  return { Ws, bs, v: Array.from({ length: UNITS }, () => gaussian(r) * 1.1), c: gaussian(r) * 0.5 };
}

/** Returns the output and the last hidden layer's weighted contributions v_j·h_j. */
function run(net: Net, kind: Kind, x: number) {
  let a = [x];
  for (let l = 0; l < net.Ws.length; l++) {
    a = net.Ws[l].map((row, j) => F[kind](row.reduce((s, w, i) => s + w * a[i], net.bs[l][j])));
  }
  const parts = a.map((h, j) => net.v[j] * h);
  return { y: parts.reduce((s, p) => s + p, net.c), parts };
}

const num = (v: number) => (v < 0 ? `− ${Math.abs(v).toFixed(2)}` : `+ ${v.toFixed(2)}`);

export function StackedLayers({ initialKind = "none", initialDepth = 2 }: { initialKind?: Kind; initialDepth?: number }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [depth, setDepth] = useState(Number(initialDepth));
  const [seed, setSeed] = useState(8);
  const net = useMemo(() => makeNet(depth, seed), [depth, seed]);

  const xs = useMemo(() => Array.from({ length: N }, (_, i) => XD[0] + (i / (N - 1)) * (XD[1] - XD[0])), []);
  const res = xs.map((x) => run(net, kind, x));
  const ysAll = res.map((r) => r.y);
  let lo = Math.min(...ysAll);
  let hi = Math.max(...ysAll);
  const span = Math.max(2, hi - lo);
  const midY = (lo + hi) / 2;
  lo = midY - span * 0.62;
  hi = midY + span * 0.62;

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear([lo, hi], [H - M.b, M.t]);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(xs[i]).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  const y0 = run(net, kind, 0).y;
  const slope = run(net, kind, 1).y - y0;
  const fmt = (v: number) => String(Math.round(v * 100) / 100).replace("-", "−");

  return (
    <VizFrame
      title="Stack layers, see what comes out"
      hint="Try new weights"
      readouts={
        kind === "none" ? (
          <Readout label={`${depth} hidden layer${depth > 1 ? "s" : ""} collapse to`} value={`y = ${slope.toFixed(2).replace("-", "−")}·x ${num(y0)}`} color={C.signal} big />
        ) : (
          <Readout label="output" value={kind === "relu" ? "straight pieces with kinks" : "a smooth curve"} color={C.signal} big />
        )
      }
      controls={
        <>
          <Segmented
            label="Activation between layers"
            value={kind}
            onChange={setKind}
            options={[
              { value: "none", label: "None" },
              { value: "relu", label: "ReLU" },
              { value: "tanh", label: "Tanh" },
            ]}
          />
          <Segmented
            label="Hidden layers (3 units each)"
            value={depth}
            onChange={setDepth}
            options={[1, 2, 3].map((d) => ({ value: d, label: String(d) }))}
          />
          <div className="flex items-end">
            <VizButton variant="primary" onClick={() => setSeed((s) => s + 1)}>
              New random weights
            </VizButton>
          </div>
        </>
      }
      caption={
        kind === "none"
          ? "With no activation, every layer is a weighted sum, and a weighted sum of weighted sums is still a weighted sum. However many layers or weights you try, the output is one straight line."
          : "Each violet curve is one hidden unit's contribution. The solid output curve is their sum. A bend in each unit lets the sum bend too."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Output of a small stacked network as a function of its input">
        <defs>
          <clipPath id="sl-clip">
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="input x" xTicks={[-3, -2, -1, 0, 1, 2, 3]} yFormat={fmt} />
        <g clipPath="url(#sl-clip)">
          {kind !== "none" &&
            [0, 1, 2].map((j) => (
              <path key={j} d={line(res.map((r) => r.parts[j] + net.c / UNITS))} fill="none" stroke={C.violet} strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="5 4" />
            ))}
          <path d={line(ysAll)} fill="none" stroke={C.signal} strokeWidth={3} strokeLinecap="round" style={{ transition: "d 300ms" }} />
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "network output", shape: "line" },
            ...(kind !== "none" ? [{ color: C.violet, label: "each hidden unit's share", shape: "line" as const }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}
