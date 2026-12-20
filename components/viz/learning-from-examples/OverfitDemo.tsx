"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { FEATURES, FRUIT_COLOR, makeFruits, nearest, toUnit, vote, type Fruit } from "./fruits";

/**
 * Train vs test. Small k memorises the training fruits (100% on them),
 * huge k just guesses "apple" for everything. The test set tells the truth.
 */

const W = 560;
const H = 360;
const M = { l: 58, r: 18, t: 16, b: 48 };
const GX = 50;
const GY = 32;
const KS = Array.from({ length: 30 }, (_, i) => i * 2 + 1); // 1..59

export function OverfitDemo({ initialK = 1, showCurve = true }: { initialK?: number; showCurve?: boolean }) {
  const { train, test } = useMemo(() => {
    const all = makeFruits(90, 101, 1.6, 0.68);
    return { train: all.slice(0, 60), test: all.slice(60) };
  }, []);
  const [k, setK] = useState(Number(initialK));
  const [show, setShow] = useState<"train" | "both" | "test">("train");

  const acc = (set: Fruit[], kk: number) =>
    set.filter((f) => vote(nearest(toUnit(f, "weight", "sweetness"), train, kk)).winner === f.kind).length / set.length;

  const curve = useMemo(() => KS.map((kk) => ({ k: kk, train: acc(train, kk), test: acc(test, kk) })), [train, test]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = curve.find((c) => c.k === k) ?? { k, train: acc(train, k), test: acc(test, k) };

  const cells = useMemo(() => {
    const out: { i: number; j: number; kind: "apple" | "lemon" }[] = [];
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) out.push({ i, j, kind: vote(nearest({ x: (i + 0.5) / GX, y: (j + 0.5) / GY }, train, k)).winner });
    return out;
  }, [k, train]);

  const fx = scaleLinear([FEATURES.weight.min, FEATURES.weight.max], [M.l, W - M.r]);
  const fy = scaleLinear([FEATURES.sweetness.min, FEATURES.sweetness.max], [H - M.b, M.t]);
  const cw = (W - M.l - M.r) / GX;
  const chh = (H - M.t - M.b) / GY;

  // accuracy curve
  const CW = 560;
  const CH = 170;
  const cm = { l: 58, r: 18, t: 14, b: 40 };
  const kx = scaleLinear([1, 59], [cm.l, CW - cm.r]);
  const ay = scaleLinear([0.5, 1], [CH - cm.b, cm.t]);
  const path = (key: "train" | "test") => curve.map((c, i) => `${i ? "L" : "M"}${kx(c.k)},${ay(c[key])}`).join(" ");
  const best = curve.reduce((a, b) => (b.test > a.test ? b : a));

  return (
    <VizFrame
      title="Memorising vs. learning"
      hint="Slide k from 1 to 59"
      readouts={
        <>
          <Readout label="on training fruits" value={`${Math.round(now.train * 100)}%`} color={C.a} big />
          <Readout label="on new fruits (test)" value={`${Math.round(now.test * 100)}%`} color={C.signal} big />
        </>
      }
      controls={
        <>
          <Slider label="k" value={k} min={1} max={59} step={2} onChange={setK} format={(n) => String(n)} />
          <Segmented
            label="Show"
            value={show}
            onChange={setShow}
            options={[
              { value: "train", label: "Training" },
              { value: "test", label: "Test" },
              { value: "both", label: "Both" },
            ]}
          />
        </>
      }
      caption="Filled dots are the 60 fruits the model has seen. Rings are 30 fruits it has never seen. The coloured background is what the model would predict anywhere on the map."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="k-NN decision regions with training and test points">
        {cells.map((c) => (
          <rect key={`${c.i}-${c.j}`} x={M.l + c.i * cw} y={H - M.b - (c.j + 1) * chh} width={cw + 0.5} height={chh + 0.5} fill={mix(FRUIT_COLOR[c.kind], 0.14)} shapeRendering="crispEdges" />
        ))}
        <Axes x={fx} y={fy} xLabel="Weight (g)" yLabel="Sweetness" grid={false} />
        {show !== "test" &&
          train.map((f) => <circle key={`tr${f.id}`} cx={fx(f.weight)} cy={fy(f.sweetness)} r={5.5} fill={FRUIT_COLOR[f.kind]} stroke={C.surface} strokeWidth={1.5} />)}
        {show !== "train" &&
          test.map((f) => {
            const right = vote(nearest(toUnit(f, "weight", "sweetness"), train, k)).winner === f.kind;
            return (
              <g key={`te${f.id}`}>
                <circle cx={fx(f.weight)} cy={fy(f.sweetness)} r={6.5} fill={C.surface} stroke={FRUIT_COLOR[f.kind]} strokeWidth={2.5} />
                {!right && <circle cx={fx(f.weight)} cy={fy(f.sweetness)} r={11} fill="none" stroke={C.bad} strokeWidth={1.5} strokeDasharray="2 3" />}
              </g>
            );
          })}
      </svg>
      <div className="px-5 pb-2">
        <Legend
          items={[
            { color: FRUIT_COLOR.apple, label: "apple" },
            { color: FRUIT_COLOR.lemon, label: "lemon" },
            { color: C.bad, label: "test fruit it gets wrong" },
          ]}
        />
      </div>

      {showCurve && (
        <div className="border-t border-line">
          <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full" role="img" aria-label="Accuracy against k">
            <rect x={kx(1)} y={cm.t} width={kx(5) - kx(1)} height={CH - cm.t - cm.b} fill={C.b} opacity={0.06} />
            <rect x={kx(33)} y={cm.t} width={kx(59) - kx(33)} height={CH - cm.t - cm.b} fill={C.violet} opacity={0.06} />
            <text x={kx(1) + 5} y={CH - cm.b - 8} fontSize={10} fill={C.b}>memorising</text>
            <text x={kx(59) - 5} y={CH - cm.b - 8} fontSize={10} fill={C.violet} textAnchor="end">too simple</text>
            <Axes x={kx} y={ay} xLabel="k" yTicks={[0.5, 0.75, 1]} xTicks={[1, 11, 21, 31, 41, 51, 59]} yFormat={(v) => `${Math.round(v * 100)}%`} />
            <path d={path("train")} fill="none" stroke={C.a} strokeWidth={2} />
            <path d={path("test")} fill="none" stroke={C.signal} strokeWidth={2.5} />
            <circle cx={kx(best.k)} cy={ay(best.test)} r={4} fill={C.signal} />
            <text x={kx(best.k)} y={ay(best.test) - 9} fontSize={10} fill={C.signal} textAnchor="middle">best on test</text>
            <line x1={kx(k)} x2={kx(k)} y1={cm.t} y2={CH - cm.b} stroke={C.ink} strokeOpacity={0.5} strokeDasharray="3 3" />
          </svg>
          <div className="px-5 pb-3">
            <Legend
              items={[
                { color: C.a, label: "accuracy on training fruits", shape: "line" },
                { color: C.signal, label: "accuracy on new fruits", shape: "line" },
              ]}
            />
          </div>
        </div>
      )}
    </VizFrame>
  );
}
