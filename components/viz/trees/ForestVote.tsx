"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { moons, rng } from "@/lib/data";
import { accuracyOf, argmax, forestVotes, growForest, growTree, predictTree } from "./cart";

/**
 * Many shaky trees, one steady vote. Two interlocking crescents: 120 points to learn from, 120 held back.
 * "One tree" shows trees grown on different bootstrap samples, one at a time. "Forest" lets the first
 * n of them vote. The strip underneath puts every single tree's test score next to the forest's.
 */

const W = 560;
const H = 340;
const M = { l: 14, r: 14, t: 14, b: 14 };
const XD: [number, number] = [-1.85, 1.85];
const YD: [number, number] = [-1.12, 1.12];
const GX = 56;
const GY = 34;
const NTREES = 50;
const COL = [C.a, C.b];
const NAME = ["A", "B"];

const DATA = moons(240, 13, 0.15);
const TR = DATA.slice(0, 120);
const TE = DATA.slice(120);
const XA = TR.map((p) => [p.x, p.y]);
const YA = TR.map((p) => p.label);
const XB = TE.map((p) => [p.x, p.y]);
const YB = TE.map((p) => p.label);

let cache: ReturnType<typeof build> | null = null;
function build() {
  const forest = growForest(XA, YA, { nClasses: 2, nTrees: NTREES, nFeatures: 1, rand: rng(1) });
  const full = growTree(XA, YA, { nClasses: 2 });
  const singles = forest.map((t) => accuracyOf(t.tree, XB, YB));
  const forestAcc = Array.from({ length: NTREES }, (_, n) => {
    const trees = forest.slice(0, n + 1).map((t) => t.tree);
    return XB.filter((x, i) => argmax(forestVotes(trees, x, 2)) === YB[i]).length / XB.length;
  });
  return { forest, full: accuracyOf(full, XB, YB), singles, forestAcc };
}
const model = () => (cache ??= build());

export function ForestVote({ initialMode = "one" }: { initialMode?: "one" | "forest" }) {
  const [mode, setMode] = useState<"one" | "forest">(initialMode);
  const [which, setWhich] = useState(0);
  const [n, setN] = useState(initialMode === "forest" ? 10 : 1);
  const [q, setQ] = useState({ x: 0.35, y: 0.1 });
  const svg = useRef<SVGSVGElement>(null);
  const { forest, full, singles, forestAcc } = model();

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (p) => setQ({ x: clamp(x.invert(p.x), XD[0], XD[1]), y: clamp(y.invert(p.y), YD[0], YD[1]) }));

  const trees = useMemo(() => (mode === "one" ? [forest[which].tree] : forest.slice(0, n).map((t) => t.tree)), [mode, which, n, forest]);
  const inSample = useMemo(() => new Set(mode === "one" ? forest[which].sample : []), [mode, which, forest]);

  const cells = useMemo(() => {
    const out: { i: number; j: number; win: number; conf: number }[] = [];
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const p = [XD[0] + ((i + 0.5) / GX) * (XD[1] - XD[0]), YD[0] + ((j + 0.5) / GY) * (YD[1] - YD[0])];
        const v = forestVotes(trees, p, 2);
        const win = argmax(v);
        out.push({ i, j, win, conf: v[win] / trees.length });
      }
    return out;
  }, [trees]);

  const votes = forestVotes(trees, [q.x, q.y], 2);
  const winner = argmax(votes);
  const acc = mode === "one" ? singles[which] : forestAcc[n - 1];
  const cw = (W - M.l - M.r) / GX;
  const ch = (H - M.t - M.b) / GY;

  // strip of test scores
  const SW = 560;
  const SH = 120;
  const sm = { l: 40, r: 24, t: 16, b: 34 };
  const sx = scaleLinear([0.8, 1], [sm.l, SW - sm.r]);
  const stackY = new Map<number, number>();
  const dots = singles.map((a, i) => {
    const key = Math.round(a * 120);
    const k = stackY.get(key) ?? 0;
    stackY.set(key, k + 1);
    return { i, a, k };
  });

  return (
    <VizFrame
      title="Many trees, one vote"
      hint="Drag the ring · change the forest"
      readouts={
        <>
          <Readout label={mode === "one" ? `tree ${which + 1} on new points` : `forest of ${n} on new points`} value={`${Math.round(acc * 100)}%`} color={C.signal} big />
          <Readout label="votes at the ring" value={`A ${votes[0]} · B ${votes[1]}`} />
          <Readout label="says" value={NAME[winner]} color={COL[winner]} big />
        </>
      }
      controls={
        <>
          <Segmented
            label="Show"
            value={mode}
            onChange={setMode}
            options={[
              { value: "one", label: "One tree at a time" },
              { value: "forest", label: "The forest" },
            ]}
          />
          {mode === "one" ? (
            <div className="flex items-end gap-2">
              <VizButton onClick={() => setWhich((w) => (w + 1) % NTREES)} variant="primary">
                Grow another tree
              </VizButton>
            </div>
          ) : (
            <Slider label="Trees that vote" value={n} min={1} max={NTREES} step={1} onChange={setN} format={(v) => String(v)} />
          )}
        </>
      }
      caption={
        mode === "one"
          ? "Each tree learns from its own bootstrap sample of the 120 training points. Points it never saw are faded. Same data, very different trees."
          : "The shading shows the vote: deep colour where the trees agree, pale where they split. Rings are the 120 test points."
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={mode === "one" ? `Decision regions of tree ${which + 1}` : `Majority vote of ${n} trees`}>
        {cells.map((c) => (
          <rect
            key={`${c.i}-${c.j}`}
            x={M.l + c.i * cw}
            y={H - M.b - (c.j + 1) * ch}
            width={cw + 0.5}
            height={ch + 0.5}
            fill={mix(COL[c.win], mode === "one" ? 0.16 : 0.05 + 0.3 * (c.conf - 0.5) * 2)}
            shapeRendering="crispEdges"
          />
        ))}
        <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke={C.lineStrong} />
        {mode === "one" &&
          TR.map((p, i) => (
            <circle key={`tr${i}`} cx={x(p.x)} cy={y(p.y)} r={4.2} fill={COL[p.label]} stroke={C.surface} strokeWidth={1} opacity={inSample.has(i) ? 1 : 0.22} />
          ))}
        {mode === "forest" &&
          TE.map((p, i) => {
            const ok = argmax(forestVotes(trees, XB[i], 2)) === YB[i];
            return (
              <g key={`te${i}`}>
                <circle cx={x(p.x)} cy={y(p.y)} r={4.5} fill={C.surface} stroke={COL[p.label]} strokeWidth={2} />
                {!ok && <circle cx={x(p.x)} cy={y(p.y)} r={8.5} fill="none" stroke={C.bad} strokeWidth={1.4} strokeDasharray="2 3" />}
              </g>
            );
          })}
        <g transform={`translate(${x(q.x)} ${y(q.y)})`} {...handlers}>
          <circle r={22} fill="transparent" />
          <circle r={dragging ? 13 : 11} fill={C.bg} stroke={C.signal} strokeWidth={3} />
          <circle r={5} fill={COL[winner]} />
          {/* vote bar */}
          <g transform="translate(16 -24)">
            <rect width={44} height={8} rx={4} fill={mix(C.ink3, 0.15)} />
            <rect width={(44 * votes[0]) / trees.length} height={8} rx={4} fill={C.a} />
            <rect x={(44 * votes[0]) / trees.length} width={(44 * votes[1]) / trees.length} height={8} rx={4} fill={C.b} />
          </g>
        </g>
      </svg>
      <div className="border-t border-line">
        <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full" role="img" aria-label="Test accuracy of each single tree compared with the forest">
          <Axes x={sx} y={scaleLinear([0, 1], [SH - sm.b, sm.t])} xTicks={[0.8, 0.85, 0.9, 0.95, 1]} yTicks={[]} xFormat={(v) => `${Math.round(v * 100)}%`} grid={false} />
          {dots.map((d) => (
            <circle
              key={d.i}
              cx={sx(d.a)}
              cy={SH - sm.b - 7 - d.k * 9}
              r={4}
              fill={mode === "one" && d.i === which ? C.signal : mode === "forest" && d.i < n ? C.ink2 : mix(C.ink3, 0.45)}
            />
          ))}
          <line x1={sx(full)} x2={sx(full)} y1={sm.t} y2={SH - sm.b} stroke={C.ink} strokeDasharray="3 3" />
          <text x={sx(full) - 4} y={sm.t + 8} textAnchor="end" fontSize={11} fill={C.ink2}>
            one tree, all the data
          </text>
          {mode === "forest" && (
            <g>
              <line x1={sx(forestAcc[n - 1])} x2={sx(forestAcc[n - 1])} y1={sm.t} y2={SH - sm.b} stroke={C.signal} strokeWidth={2.5} />
              <text x={sx(forestAcc[n - 1]) + 5} y={sm.t + 8} fontSize={11} fill={C.signal} fontWeight={600}>
                forest of {n}
              </text>
            </g>
          )}
        </svg>
        <div className="px-5 pb-3">
          <Legend
            items={[
              { color: C.a, label: "class A" },
              { color: C.b, label: "class B" },
              { color: mix(C.ink3, 0.6), label: "one dot per bootstrap tree: its score on new points" },
            ]}
          />
        </div>
      </div>
    </VizFrame>
  );
}
