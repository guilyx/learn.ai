"use client";

import { useMemo, useRef, useState } from "react";
import { Slider, VizButton, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { shuffle } from "@/lib/data";
import type { TreeNode } from "./cart";
import { FEATURES, SPECIES, SPECIES_COLOR, TEST, fmtFeature, fmtThreshold } from "./penguins";
import { PenguinFigure } from "./PenguinFigure";
import { TreeDiagram } from "./TreeDiagram";
import { FOREST, RESULT, TREE, type Node } from "./trained";

/**
 * The finished penguin detective: the project's depth-3 tree and its 25-tree forest, exported from the
 * project's solution. A penguin's path lights up through the tree to a species; the forest votes beside it.
 * Compact: cycles through the 114 test penguins (tap to skip). Full: set the measurements yourself.
 */

/** The trained tree in the shape the diagram expects (ids in pre-order). */
function toTreeNode(node: Node): TreeNode {
  let id = 0;
  const walk = (n: Node, depth: number): TreeNode => {
    const me = id++;
    if (typeof n === "number") return { kind: "leaf", id: me, depth, counts: [], n: 0, label: n };
    return { kind: "split", id: me, depth, counts: [], n: 0, label: 0, feature: n[0], threshold: n[1], gain: 0, left: walk(n[2], depth + 1), right: walk(n[3], depth + 1) };
  };
  return walk(node, 0);
}

function predict(n: Node, x: number[]): number {
  while (typeof n !== "number") n = x[n[0]] <= n[1] ? n[2] : n[3];
  return n;
}

function pathOf(t: TreeNode, x: number[]) {
  const out: TreeNode[] = [t];
  let n = t;
  while (n.kind === "split") {
    n = x[n.feature] <= n.threshold ? n.left : n.right;
    out.push(n);
  }
  return out;
}

function votes(x: number[]) {
  const v = [0, 0, 0];
  for (const t of FOREST) v[predict(t, x)]++;
  return v;
}

const TREE_NODE = toTreeNode(TREE);
const ORDER = shuffle(
  TEST.map((_, i) => i),
  5,
);
const SHORT = ["bill length", "bill depth", "flipper", "mass"];

/** A measurement or threshold without its unit, for the compact transcript: "46.1", "207.5", "4,550". */
function bare(f: number, v: number, threshold = false) {
  if (threshold) return Number(v.toFixed(f < 2 ? 2 : 1)).toLocaleString("en-GB");
  return f < 2 ? v.toFixed(1) : Math.round(v).toLocaleString("en-GB");
}

/* ───────────── compact: a mini tree drawn by hand ───────────── */

function MiniTree({ path, step }: { path: TreeNode[]; step: number }) {
  const nodes: TreeNode[] = [];
  const leaves: TreeNode[] = [];
  const walk = (n: TreeNode) => {
    nodes.push(n);
    if (n.kind === "leaf") leaves.push(n);
    else {
      walk(n.left);
      walk(n.right);
    }
  };
  walk(TREE_NODE);
  const X0 = 136;
  const X1 = 326;
  const pos = new Map<number, number>();
  leaves.forEach((l, i) => pos.set(l.id, X0 + (i / (leaves.length - 1)) * (X1 - X0)));
  const place = (n: TreeNode): number => {
    if (n.kind === "leaf") return pos.get(n.id)!;
    const v = (place(n.left) + place(n.right)) / 2;
    pos.set(n.id, v);
    return v;
  };
  place(TREE_NODE);
  const Y = (d: number) => 16 + d * 31;
  const lit = new Set(path.slice(0, Math.max(0, step + 1)).map((n) => n.id));
  return (
    <g>
      {nodes.map((n) =>
        n.kind === "split"
          ? [n.left, n.right].map((c) => {
              const on = lit.has(n.id) && lit.has(c.id);
              return (
                <line
                  key={`e${c.id}`}
                  x1={pos.get(n.id)}
                  y1={Y(n.depth)}
                  x2={pos.get(c.id)}
                  y2={Y(c.depth)}
                  stroke={on ? C.signal : C.lineStrong}
                  strokeWidth={on ? 3 : 1.4}
                />
              );
            })
          : null,
      )}
      {nodes.map((n) => {
        const on = lit.has(n.id);
        const x = pos.get(n.id)!;
        if (n.kind === "split") return <circle key={n.id} cx={x} cy={Y(n.depth)} r={on ? 6 : 5} fill={on ? C.signal : C.surface} stroke={on ? C.signal : C.lineStrong} strokeWidth={1.5} />;
        return (
          <g key={n.id}>
            {on && <circle cx={x} cy={Y(n.depth)} r={13} fill="none" stroke={C.signal} strokeWidth={2.5} />}
            <circle cx={x} cy={Y(n.depth)} r={9.5} fill={mix(SPECIES_COLOR[n.label], on ? 0.9 : 0.25)} stroke={SPECIES_COLOR[n.label]} strokeWidth={1.5} />
            <text x={x} y={Y(n.depth) + 4} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={on ? C.surface : C.ink}>
              {SPECIES[n.label][0]}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Compact() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [k, setK] = useState(0);
  const [shown, setShown] = useState<number[]>(() => [...TEST[ORDER[0]].x]);
  const clock = useRef(0);
  const [step, setStep] = useState(3);

  const p = TEST[ORDER[k % ORDER.length]];
  const target = p.x as number[];

  useAnimationFrame(
    (dt) => {
      clock.current += dt;
      // ease the drawing towards the new penguin
      setShown((s) => s.map((v, i) => v + (target[i] - v) * Math.min(1, dt * 6)));
      setStep(Math.min(3, Math.floor((clock.current - 0.5) / 0.38)));
      if (clock.current > 3.2) {
        clock.current = 0;
        setK((v) => v + 1);
      }
    },
    inView && !reduced,
  );

  const next = () => {
    clock.current = 0;
    setK((v) => v + 1);
    if (reduced) setShown([...TEST[ORDER[(k + 1) % ORDER.length]].x]);
  };

  const path = pathOf(TREE_NODE, target);
  const visible = reduced ? path.length : Math.max(0, step + 1);
  const pred = predict(TREE, target);
  const v = votes(target);
  const fWin = v.indexOf(Math.max(...v));
  const done = visible >= path.length;
  const right = pred === p.species;
  const asked = path.slice(0, -1).slice(0, Math.max(0, visible - 1));

  return (
    <div ref={box} className="w-full">
      <svg
        viewBox="0 0 340 212"
        className="block w-full cursor-pointer select-none"
        role="img"
        aria-label={`Penguin species detective. A test penguin with ${FEATURES.map((f, i) => `${f.label.toLowerCase()} ${fmtFeature(i, target[i])}`).join(", ")} goes down the tree to ${SPECIES[pred]}. It is really ${SPECIES[p.species]}. The forest votes ${v[fWin]} of 25 for ${SPECIES[fWin]}.`}
        onClick={next}
      >
        <PenguinFigure x={shown} transform="translate(4 0)" />
        <text x={60} y={150} textAnchor="middle" fontSize={15} fontWeight={700} fill={done ? SPECIES_COLOR[pred] : C.ink3}>
          {done ? SPECIES[pred] : "…"}
        </text>
        <text x={60} y={166} textAnchor="middle" fontSize={11} fill={C.ink2}>
          {done ? (right ? "✓ right" : `✗ really ${SPECIES[p.species]}`) : "asking"}
        </text>
        {/* forest votes */}
        <g transform="translate(14 178)">
          <rect width={92} height={8} rx={4} fill={mix(C.ink3, 0.15)} />
          {(() => {
            let acc = 0;
            return v.map((c, i) => {
              const w = (92 * c) / FOREST.length;
              const r = <rect key={i} x={acc} width={w} height={8} fill={SPECIES_COLOR[i]} />;
              acc += w;
              return r;
            });
          })()}
          <text x={46} y={22} textAnchor="middle" fontSize={10.5} fill={C.ink3}>
            forest: {v[fWin]}/25 {SPECIES[fWin]}
          </text>
        </g>

        <MiniTree path={path} step={visible - 1} />
        <g fontSize={11.5} fontFamily="var(--font-geist-mono), monospace">
          {asked.map((n, i) => {
            if (n.kind !== "split") return null;
            const yes = target[n.feature] <= n.threshold;
            return (
              <text key={n.id} x={132} y={146 + i * 18} fill={C.ink2}>
                <tspan fill={C.ink}>{SHORT[n.feature]}</tspan> {bare(n.feature, target[n.feature])} {yes ? "≤" : ">"} {bare(n.feature, n.threshold, true)}
                <tspan fill={C.signal} fontWeight={700}>
                  {" "}
                  {yes ? "yes" : "no"}
                </tspan>
              </text>
            );
          })}
        </g>
        <text x={326} y={206} textAnchor="end" fontSize={10} fill={C.ink3}>
          test penguin {(k % ORDER.length) + 1} of {ORDER.length}
        </text>
      </svg>
    </div>
  );
}

/* ───────────── full: set the measurements yourself ───────────── */

function Full() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [k, setK] = useState(0);
  const [x, setX] = useState<number[]>(() => [...TEST[ORDER[0]].x]);
  const [real, setReal] = useState<number | null>(TEST[ORDER[0]].species);
  const [touched, setTouched] = useState(false);
  const clock = useRef(0);

  const load = (i: number) => {
    const p = TEST[ORDER[i % ORDER.length]];
    setK(i);
    setX([...p.x]);
    setReal(p.species);
  };

  useAnimationFrame(
    (dt) => {
      clock.current += dt;
      if (clock.current > 3) {
        clock.current = 0;
        load(k + 1);
      }
    },
    inView && !reduced && !touched,
  );

  const path = useMemo(() => pathOf(TREE_NODE, x), [x]);
  const ids = useMemo(() => new Set(path.map((n) => n.id)), [path]);
  const pred = predict(TREE, x);
  const v = votes(x);

  return (
    <div ref={box} className="w-full">
      <TreeDiagram
        tree={TREE_NODE}
        featureName={(f) => SHORT[f]}
        fmtThreshold={fmtThreshold}
        classNames={SPECIES}
        classColors={SPECIES_COLOR}
        path={ids}
        levelHeight={64}
        ariaLabel={`The project's decision tree. This penguin's path ends at ${SPECIES[pred]}.`}
      />
      <div className="mt-2 grid items-center gap-4 sm:grid-cols-[170px_1fr]">
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 120 132" className="w-36" role="img" aria-label={`A penguin drawn from its measurements: ${FEATURES.map((f, i) => `${f.label.toLowerCase()} ${fmtFeature(i, x[i])}`).join(", ")}`}>
            <PenguinFigure x={x} />
          </svg>
          <p className="mt-1 text-lg font-semibold" style={{ color: SPECIES_COLOR[pred] }}>
            {SPECIES[pred]}
          </p>
          <p className="text-xs text-ink-2">{real === null ? "your own penguin" : real === pred ? "✓ right" : `✗ really ${SPECIES[real]}`}</p>
        </div>
        <div className="grid gap-3">
          <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Slider
                key={f.key}
                label={f.label}
                value={x[i]}
                min={f.min}
                max={f.max}
                step={f.step}
                onChange={(val) => {
                  setTouched(true);
                  setReal(null);
                  setX((old) => old.map((o, j) => (j === i ? val : o)));
                }}
                format={(val) => fmtFeature(i, val)}
              />
            ))}
          </div>
          <div>
            <p className="text-sm text-ink-2">The forest&apos;s 25 votes</p>
            <div className="mt-1.5 grid gap-1">
              {SPECIES.map((s, i) => (
                <div key={s} className="flex items-center gap-2 text-xs">
                  <span className="w-16 text-ink-2">{s}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: mix(C.ink3, 0.12) }}>
                    <span className="block h-full rounded-full" style={{ width: `${(v[i] / FOREST.length) * 100}%`, background: SPECIES_COLOR[i], transition: "width 250ms" }} />
                  </span>
                  <span className="w-6 text-right font-mono text-ink tabular-nums">{v[i]}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <VizButton
              onClick={() => {
                setTouched(true);
                load(k + 1);
              }}
              variant="primary"
            >
              Next test penguin
            </VizButton>
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-3">
        On the {RESULT.test} test penguins, the tree gets {RESULT.tree} right and the forest {RESULT.forest}.
      </p>
    </div>
  );
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  return compact ? <Compact /> : <Full />;
}
