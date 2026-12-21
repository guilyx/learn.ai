"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Slider, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { accuracyOf, growTree, nodeRegions, pathOf, type TreeNode } from "./cart";
import { SPECIES, SPECIES_COLOR, TRAIN, fmtThreshold } from "./penguins";
import { TreeDiagram } from "./TreeDiagram";

/**
 * A decision tree learned from the training penguins, using two features: bill length and bill depth.
 * Left: the flowchart. Below: the map it carves into boxes. Drag the test penguin and its path lights up;
 * hover or tap a leaf (or a box) to see which part of the map that answer owns.
 */

const W = 560;
const H = 380;
const M = { l: 66, r: 16, t: 14, b: 56 };
const XD: [number, number] = [32, 60];
const YD: [number, number] = [13, 22];
const FEATURE_NAMES = ["bill length", "bill depth"];

const X2 = TRAIN.map((p) => [p.x[0], p.x[1]]);
const Y2 = TRAIN.map((p) => p.species as number);

export function PenguinTree({ depth: initialDepth = 2, grow = false }: { depth?: number; grow?: boolean }) {
  const [depth, setDepth] = useState(Number(initialDepth));
  const [q, setQ] = useState({ x: 47.5, y: 18.4 });
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const tree: TreeNode = useMemo(() => growTree(X2, Y2, { nClasses: 3, maxDepth: depth }), [depth]);
  const regions = useMemo(() => nodeRegions(tree, { x0: XD[0], x1: XD[1], y0: YD[0], y1: YD[1] }), [tree]);
  const trainAcc = useMemo(() => accuracyOf(tree, X2, Y2), [tree]);

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (p) => setQ({ x: clamp(x.invert(p.x), XD[0], XD[1]), y: clamp(y.invert(p.y), YD[0], YD[1]) }));

  const path = pathOf(tree, [q.x, q.y]);
  const pathIds = new Set(path.map((n) => n.id));
  const leaf = path[path.length - 1];
  const nodes: TreeNode[] = [];
  const walk = (n: TreeNode) => {
    nodes.push(n);
    if (n.kind === "split") {
      walk(n.left);
      walk(n.right);
    }
  };
  walk(tree);

  return (
    <VizFrame
      title="A tree and the map it carves"
      hint="Drag the ringed penguin · tap a leaf"
      readouts={
        <>
          <Readout label="ringed penguin's bill" value={`${q.x.toFixed(1)} × ${q.y.toFixed(1)} mm`} />
          <Readout label="tree says" value={SPECIES[leaf.label]} color={SPECIES_COLOR[leaf.label]} big />
          <Readout label="training penguins right" value={`${Math.round(trainAcc * X2.length)} / ${X2.length}`} />
        </>
      }
      controls={
        grow ? (
          <Slider
            label="Questions deep (max depth)"
            value={depth}
            min={1}
            max={3}
            step={1}
            onChange={(v) => {
              setDepth(v);
              setHover(null);
            }}
            format={(v) => String(v)}
          />
        ) : undefined
      }
    >
      <div className="border-b border-line px-2 pt-2">
        <TreeDiagram
          tree={tree}
          featureName={(f) => FEATURE_NAMES[f]}
          fmtThreshold={fmtThreshold}
          classNames={SPECIES}
          classColors={SPECIES_COLOR}
          path={pathIds}
          hover={hover}
          onHover={setHover}
          levelHeight={depth > 2 ? 58 : 66}
          ariaLabel={`Decision tree of depth ${depth} on bill length and bill depth. The ringed penguin is classified as ${SPECIES[leaf.label]}.`}
        />
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Penguins plotted by bill length and bill depth, with the boxes each leaf of the tree owns">
        {nodes
          .filter((n) => n.kind === "leaf")
          .map((n) => {
            const b = regions.get(n.id)!;
            const hot = hover === n.id;
            return (
              <rect
                key={`b${n.id}`}
                x={x(b.x0)}
                y={y(b.y1)}
                width={x(b.x1) - x(b.x0)}
                height={y(b.y0) - y(b.y1)}
                fill={mix(SPECIES_COLOR[n.label], hot ? 0.3 : 0.12)}
                shapeRendering="crispEdges"
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover(null)}
                style={{ transition: "fill 150ms" }}
              />
            );
          })}
        <Axes x={x} y={y} xLabel="Bill length (mm)" yLabel="Bill depth (mm)" grid={false} />
        {/* the cuts: one per question */}
        {nodes.map((n) => {
          if (n.kind !== "split") return null;
          const b = regions.get(n.id)!;
          const on = pathIds.has(n.id);
          const props = { stroke: on ? C.signal : C.ink3, strokeWidth: on ? 2.5 : 1.2, strokeDasharray: on ? undefined : "5 4" };
          return n.feature === 0 ? (
            <line key={`c${n.id}`} x1={x(n.threshold)} x2={x(n.threshold)} y1={y(b.y0)} y2={y(b.y1)} {...props} />
          ) : (
            <line key={`c${n.id}`} x1={x(b.x0)} x2={x(b.x1)} y1={y(n.threshold)} y2={y(n.threshold)} {...props} />
          );
        })}
        {hover !== null && regions.get(hover) && (
          <rect
            x={x(regions.get(hover)!.x0)}
            y={y(regions.get(hover)!.y1)}
            width={x(regions.get(hover)!.x1) - x(regions.get(hover)!.x0)}
            height={y(regions.get(hover)!.y0) - y(regions.get(hover)!.y1)}
            fill="none"
            stroke={C.ink}
            strokeWidth={2}
            pointerEvents="none"
          />
        )}
        <g pointerEvents="none">
          {TRAIN.map((p) => (
            <circle key={p.id} cx={x(p.x[0])} cy={y(p.x[1])} r={4} fill={SPECIES_COLOR[p.species]} stroke={C.surface} strokeWidth={1} />
          ))}
        </g>
        {/* the test penguin */}
        <g transform={`translate(${x(q.x)} ${y(q.y)})`} {...handlers}>
          <circle r={22} fill="transparent" />
          <circle r={dragging ? 13 : 11} fill={C.bg} stroke={C.signal} strokeWidth={3} style={{ transition: "r 120ms" }} />
          <circle r={5} fill={SPECIES_COLOR[leaf.label]} />
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            ...SPECIES.map((s, i) => ({ color: SPECIES_COLOR[i], label: s })),
            { color: C.signal, label: "ringed penguin and its path" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
