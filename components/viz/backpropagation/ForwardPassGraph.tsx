"use client";

import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  Legend,
  Readout,
  Slider,
  VizButton,
  VizFrame,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { DEFAULTS, NODES, OPS, edges, fmt, forward, type Inputs, type NodeId, type Values } from "./neuron";
import { GraphEdge, GraphNode, Pulse } from "./GraphParts";

/**
 * The neuron's loss drawn as a graph of tiny operations. Run the forward pass
 * and watch values flow left to right, one node at a time. Tap a node to see
 * which part of the formula it computes.
 */

const W = 560;
const H = 292;
const STAGE_SECONDS = 0.75;

const INPUTS_OF: Record<NodeId, NodeId[]> = {
  x: [],
  w: [],
  b: [],
  y: [],
  p: ["w", "x"],
  z: ["p", "b"],
  a: ["z"],
  e: ["a", "y"],
  L: ["e"],
};

function upstream(id: NodeId, acc = new Set<NodeId>()) {
  acc.add(id);
  for (const i of INPUTS_OF[id]) upstream(i, acc);
  return acc;
}

const TOKENS: { text: string; owner: NodeId }[] = [
  { text: "L = (", owner: "L" },
  { text: "tanh(", owner: "a" },
  { text: "w", owner: "w" },
  { text: " · ", owner: "p" },
  { text: "x", owner: "x" },
  { text: " + ", owner: "z" },
  { text: "b", owner: "b" },
  { text: ")", owner: "a" },
  { text: " − ", owner: "e" },
  { text: "y", owner: "y" },
  { text: ")²", owner: "L" },
];

const par = (v: number) => (v < 0 ? `(${fmt(v)})` : fmt(v));

function explain(id: NodeId, v: Values): string {
  switch (id) {
    case "x":
      return `x = ${fmt(v.x)}: the input. Data you feed in.`;
    case "y":
      return `y = ${fmt(v.y)}: the target, the answer we want the neuron to give.`;
    case "w":
      return `w = ${fmt(v.w)}: the weight. A knob that training will turn.`;
    case "b":
      return `b = ${fmt(v.b)}: the bias. The other knob.`;
    case "p":
      return `p = w · x = ${par(v.w)} × ${par(v.x)} = ${fmt(v.p)}`;
    case "z":
      return `z = p + b = ${par(v.p)} + ${par(v.b)} = ${fmt(v.z)}`;
    case "a":
      return `a = tanh(z) = tanh(${fmt(v.z)}) = ${fmt(v.a)}. The neuron's prediction.`;
    case "e":
      return `e = a − y = ${par(v.a)} − ${par(v.y)} = ${fmt(v.e)}. How far off the prediction is.`;
    case "L":
      return `L = e² = ${par(v.e)}² = ${fmt(v.L)}. The loss: one number for "how wrong".`;
  }
}

export function ForwardPassGraph() {
  const [inp, setInp] = useState<Inputs>(DEFAULTS);
  const [stage, setStage] = useState(0);
  const [target, setTarget] = useState(0);
  const [t, setT] = useState(0);
  const [selected, setSelected] = useState<NodeId | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();

  const v = useMemo(() => forward(inp), [inp]);
  const es = useMemo(() => edges(false), []);
  const known = (id: NodeId) => !OPS.includes(id) || OPS.indexOf(id) < stage;
  const animating = stage < target;
  const activeNode = animating ? OPS[stage] : null;

  const stageRef = useRef(0);
  stageRef.current = stage;
  const tRef = useRef(0);
  useAnimationFrame(
    (dt) => {
      tRef.current += dt / STAGE_SECONDS;
      if (tRef.current >= 1) {
        tRef.current = 0;
        const ns = Math.min(stageRef.current + 1, 5);
        stageRef.current = ns;
        setStage(ns);
        setSelected(OPS[ns - 1]);
      }
      setT(tRef.current);
    },
    animating && inView && !reduced,
  );

  const go = (to: number) => {
    const goal = Math.min(5, to);
    if (reduced) {
      setStage(goal);
      setTarget(goal);
      setSelected(OPS[goal - 1] ?? null);
      return;
    }
    tRef.current = 0;
    setT(0);
    setTarget(goal);
  };
  const reset = () => {
    setStage(0);
    setTarget(0);
    tRef.current = 0;
    setT(0);
    setSelected(null);
  };

  const focus = activeNode ?? selected;
  const lit = focus ? upstream(focus) : null;
  const set = (k: keyof Inputs) => (val: number) => setInp((s) => ({ ...s, [k]: val }));

  return (
    <VizFrame
      title="The neuron as a graph"
      hint="Run it, then tap any node"
      readouts={
        <>
          <Readout label="prediction a" value={known("a") ? fmt(v.a) : "?"} color={C.signal} />
          <Readout label="loss L" value={known("L") ? fmt(v.L) : "?"} color={C.b} big />
        </>
      }
      controls={
        <>
          <Slider label="x (input)" value={inp.x} min={-3} max={3} step={0.1} onChange={set("x")} color={C.a} format={(n) => fmt(n, 1)} />
          <Slider label="y (target)" value={inp.y} min={-1} max={1} step={0.1} onChange={set("y")} color={C.a} format={(n) => fmt(n, 1)} />
          <Slider label="w (weight)" value={inp.w} min={-2} max={2} step={0.05} onChange={set("w")} format={(n) => fmt(n, 2)} />
          <Slider label="b (bias)" value={inp.b} min={-2} max={2} step={0.05} onChange={set("b")} format={(n) => fmt(n, 2)} />
        </>
      }
      caption={
        focus ? (
          <span className="font-mono text-[13px] text-ink-2">{known(focus) ? explain(focus, v) : `${NODES[focus].label}: computing…`}</span>
        ) : (
          "Leaves on the left and bottom are the numbers you start with. Each circle with a formula is one tiny step. Press Run to compute them in order."
        )
      }
    >
      <div ref={ref}>
        <p className="px-5 pt-4 text-center font-mono text-[15px] tracking-tight whitespace-nowrap sm:text-base" aria-label="L equals open bracket tanh of w times x plus b, minus y, close bracket squared">
          {TOKENS.map((tk, i) => (
            <span
              key={i}
              className={clsx("transition-colors duration-300", lit?.has(tk.owner) ? "bg-signal/15 text-signal" : "text-ink-3")}
            >
              {tk.text.replace(/ /g, "\u00a0")}
            </span>
          ))}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Computational graph of one neuron and its loss">
          {es.map((ed) => {
            const carried = known(ed.to);
            const feeding = activeNode === ed.to;
            return (
              <GraphEdge
                key={ed.key}
                edge={ed}
                color={feeding ? C.a : carried ? C.ink3 : C.lineStrong}
                width={feeding ? 2.2 : 1.6}
                glow={feeding}
                dashed={!carried && !feeding}
              />
            );
          })}
          {activeNode && es.filter((ed) => ed.to === activeNode).map((ed) => <Pulse key={ed.key} edge={ed} t={t} color={C.a} />)}
          {(Object.keys(NODES) as NodeId[]).map((id) => (
            <GraphNode
              key={id}
              id={id}
              value={v[id]}
              known={known(id)}
              active={activeNode === id}
              selected={selected === id && !activeNode}
              onSelect={() => setSelected((s) => (s === id ? null : id))}
            />
          ))}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
          <div className="flex flex-wrap gap-2">
            <VizButton variant="primary" onClick={() => go(5)} disabled={stage === 5 || animating}>
              ▶ Run forward pass
            </VizButton>
            <VizButton onClick={() => go(stage + 1)} disabled={stage === 5 || animating}>
              Step
            </VizButton>
            <VizButton onClick={reset} disabled={stage === 0 && !animating}>
              Reset
            </VizButton>
          </div>
          <Legend
            items={[
              { color: C.a, label: "data" },
              { color: C.signal, label: "knobs & prediction" },
              { color: C.violet, label: "in-between" },
              { color: C.b, label: "error & loss" },
            ]}
          />
        </div>
      </div>
    </VizFrame>
  );
}
