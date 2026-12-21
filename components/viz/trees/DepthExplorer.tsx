"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { FEATURES, FRUIT_COLOR, makeFruits, type FruitKind } from "../learning-from-examples/fruits";
import { accuracyOf, growTree, leafBoxes, leavesOf, predictTree, type TreeNode } from "./cart";

/**
 * How deep should a tree grow? Chapter 1's fruit stall again: 100 fruits to learn from, 100 held back.
 * Slide the depth and watch the boxes shrink around single fruits, while the score on new fruits falls.
 */

const W = 560;
const H = 360;
const M = { l: 66, r: 18, t: 16, b: 56 };
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8];
const KIND: FruitKind[] = ["apple", "lemon"];

const ALL = makeFruits(200, 101, 1.4);
const TR = ALL.slice(0, 100);
const TE = ALL.slice(100);
const feat = (f: { weight: number; sweetness: number }) => [f.weight, f.sweetness];
const XA = TR.map(feat);
const YA = TR.map((f) => (f.kind === "apple" ? 0 : 1));
const XB = TE.map(feat);
const YB = TE.map((f) => (f.kind === "apple" ? 0 : 1));

export function DepthExplorer({ initialDepth = 1, minLeafControl = false }: { initialDepth?: number; minLeafControl?: boolean }) {
  const [depth, setDepth] = useState(Number(initialDepth));
  const [minLeaf, setMinLeaf] = useState(1);
  const [show, setShow] = useState<"train" | "test" | "both">("train");

  const trees = useMemo(() => DEPTHS.map((d) => growTree(XA, YA, { nClasses: 2, maxDepth: d, minLeaf })), [minLeaf]);
  const curve = useMemo(() => trees.map((t, i) => ({ d: DEPTHS[i], train: accuracyOf(t, XA, YA), test: accuracyOf(t, XB, YB), leaves: leavesOf(t).length })), [trees]);
  const tree: TreeNode = trees[depth - 1];
  const now = curve[depth - 1];
  const boxes = useMemo(
    () => leafBoxes(tree, { x0: FEATURES.weight.min, x1: FEATURES.weight.max, y0: FEATURES.sweetness.min, y1: FEATURES.sweetness.max }),
    [tree],
  );

  const fx = scaleLinear([FEATURES.weight.min, FEATURES.weight.max], [M.l, W - M.r]);
  const fy = scaleLinear([FEATURES.sweetness.min, FEATURES.sweetness.max], [H - M.b, M.t]);

  // accuracy curve
  const CW = 560;
  const CH = 180;
  const cm = { l: 58, r: 18, t: 14, b: 50 };
  const kx = scaleLinear([1, 8], [cm.l, CW - cm.r]);
  const ay = scaleLinear([0.7, 1], [CH - cm.b, cm.t]);
  const line = (key: "train" | "test") => curve.map((c, i) => `${i ? "L" : "M"}${kx(c.d)},${ay(c[key])}`).join(" ");

  return (
    <VizFrame
      title="How deep should it grow?"
      hint="Slide the depth"
      readouts={
        <>
          <Readout label="leaves" value={now.leaves} />
          <Readout label="on training fruits" value={`${Math.round(now.train * 100)}%`} color={C.a} big />
          <Readout label="on new fruits (test)" value={`${Math.round(now.test * 100)}%`} color={C.signal} big />
        </>
      }
      controls={
        <>
          <Slider label="Max depth" value={depth} min={1} max={8} step={1} onChange={setDepth} format={(v) => String(v)} />
          {minLeafControl && (
            <Slider label="Min fruits per leaf" value={minLeaf} min={1} max={15} step={1} onChange={setMinLeaf} format={(v) => String(v)} />
          )}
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
      caption="Filled dots are the 100 fruits the tree learns from. Rings are 100 fruits it never sees. Each box is one leaf, coloured by its answer."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Decision tree regions at depth ${depth} on the fruit data`}>
        {boxes.map(({ leaf, box }) => (
          <rect
            key={leaf.id}
            x={fx(box.x0)}
            y={fy(box.y1)}
            width={fx(box.x1) - fx(box.x0)}
            height={fy(box.y0) - fy(box.y1)}
            fill={mix(FRUIT_COLOR[KIND[leaf.label]], 0.16)}
            stroke={mix(C.ink3, 0.45)}
            strokeWidth={0.8}
            shapeRendering="crispEdges"
          />
        ))}
        <Axes x={fx} y={fy} xLabel="Weight (g)" yLabel="Sweetness" grid={false} />
        {show !== "test" &&
          TR.map((f) => <circle key={`tr${f.id}`} cx={fx(f.weight)} cy={fy(f.sweetness)} r={4.5} fill={FRUIT_COLOR[f.kind]} stroke={C.surface} strokeWidth={1.2} />)}
        {show !== "train" &&
          TE.map((f, i) => {
            const right = predictTree(tree, XB[i]) === YB[i];
            return (
              <g key={`te${f.id}`}>
                <circle cx={fx(f.weight)} cy={fy(f.sweetness)} r={5} fill={C.surface} stroke={FRUIT_COLOR[f.kind]} strokeWidth={2.2} />
                {!right && <circle cx={fx(f.weight)} cy={fy(f.sweetness)} r={9.5} fill="none" stroke={C.bad} strokeWidth={1.5} strokeDasharray="2 3" />}
              </g>
            );
          })}
      </svg>
      <div className="px-5 pb-2">
        <Legend
          items={[
            { color: FRUIT_COLOR.apple, label: "apple" },
            { color: FRUIT_COLOR.lemon, label: "lemon" },
            ...(show !== "train" ? [{ color: C.bad, label: "new fruit it gets wrong" }] : []),
          ]}
        />
      </div>
      <div className="border-t border-line">
        <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full" role="img" aria-label="Accuracy on training and test fruits against tree depth">
          <Axes x={kx} y={ay} xLabel="max depth" xTicks={DEPTHS} yTicks={[0.7, 0.8, 0.9, 1]} yFormat={(v) => `${Math.round(v * 100)}%`} />
          <path d={line("train")} fill="none" stroke={C.a} strokeWidth={2} />
          <path d={line("test")} fill="none" stroke={C.signal} strokeWidth={2.5} />
          {curve.map((c) => (
            <g key={c.d}>
              <circle cx={kx(c.d)} cy={ay(c.train)} r={3} fill={C.a} />
              <circle cx={kx(c.d)} cy={ay(c.test)} r={3.5} fill={C.signal} />
            </g>
          ))}
          <line x1={kx(depth)} x2={kx(depth)} y1={cm.t} y2={CH - cm.b} stroke={C.ink} strokeOpacity={0.5} strokeDasharray="3 3" />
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
    </VizFrame>
  );
}
