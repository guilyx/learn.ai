"use client";

import { useMemo, useRef, useState } from "react";
import {
  Legend,
  Readout,
  Segmented,
  VizButton,
  VizFrame,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import {
  BACK_ORDER,
  DEFAULTS,
  LEAVES,
  NODES,
  NODE_R,
  backward,
  edges,
  fmt,
  fmtMul,
  forward,
  gradKnown,
  numericalGrad,
  type GEdge,
  type Inputs,
  type NodeId,
  type Values,
} from "./neuron";
import { GraphEdge, GraphNode, Pill, Pulse, edgeMid } from "./GraphParts";

/**
 * The backward pass, one node at a time. Gradients (ochre) start at the loss
 * and flow right to left; each edge multiplies by its local slope. Optional:
 * check against nudging, write the square as e × e to see gradients add up,
 * and take a gradient-descent step with the result.
 */

const W = 560;
const H = 318;
const STAGE_SECONDS = 0.8;
const LR = 0.1;

const par = (v: number) => (v < 0 ? `(${fmt(v)})` : fmt(v));

function stageText(done: number, v: Values, g: Values, split: boolean): string {
  if (done === 0)
    return "Start at the loss. Its gradient with respect to itself is 1: nudge L by a hair and L moves by that same hair. Press Step backward.";
  const n = BACK_ORDER[done - 1];
  switch (n) {
    case "L":
      if (split)
        return `L = e × e uses e twice. Each arrow sends back the other factor, e = ${fmt(v.e)}. A value used twice adds up what it receives: ${fmt(v.e)} + ${par(v.e)} = ${fmt(g.e)}. Same as 2e.`;
      return `L = e². Its local slope is 2e = 2 × ${par(v.e)} = ${fmt(2 * v.e)}. So e's gradient is 1 × ${par(2 * v.e)} = ${fmt(g.e)}.`;
    case "e":
      return `e = a − y. Local slopes: 1 for a, −1 for y. So a gets ${fmt(g.e)} × 1 = ${fmt(g.a)} and y gets ${fmt(g.e)} × (−1) = ${fmt(g.y)}.`;
    case "a":
      return `a = tanh z. tanh's local slope is 1 − a² = ${fmt(1 - v.a * v.a)}. So z gets ${fmt(g.a)} × ${fmt(1 - v.a * v.a)} = ${fmt(g.z)}.`;
    case "z":
      return `z = p + b. Adding passes the gradient through unchanged: p and b both get ${fmt(g.z)}.`;
    case "p":
      return `p = w · x. Multiplying swaps the inputs: w gets ${fmt(g.p)} × x = ${fmt(g.w)}, and x gets ${fmt(g.p)} × w = ${fmt(g.x)}. Every number now has its slope.`;
  }
  return "";
}

export function BackwardPassGraph({ split: splitInit = false }: { split?: boolean }) {
  const [inp, setInp] = useState<Inputs>(DEFAULTS);
  const [split, setSplit] = useState(Boolean(splitInit));
  const [stage, setStage] = useState(0);
  const [target, setTarget] = useState(0);
  const [t, setT] = useState(0);
  const [check, setCheck] = useState(false);
  const [history, setHistory] = useState<number[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();

  const v = useMemo(() => forward(inp), [inp]);
  const es = useMemo(() => edges(split), [split]);
  const { grad } = useMemo(() => backward(v, es), [v, es]);
  const known = gradKnown(stage, es);
  const animating = stage < target;
  const activeNode = animating ? BACK_ORDER[stage] : null;
  const done = stage >= BACK_ORDER.length;

  const stageRef = useRef(0);
  stageRef.current = stage;
  const tRef = useRef(0);
  useAnimationFrame(
    (dt) => {
      tRef.current += dt / STAGE_SECONDS;
      if (tRef.current >= 1) {
        tRef.current = 0;
        const ns = Math.min(stageRef.current + 1, BACK_ORDER.length);
        stageRef.current = ns;
        setStage(ns);
      }
      setT(tRef.current);
    },
    animating && inView && !reduced,
  );

  const go = (to: number) => {
    const goal = Math.min(BACK_ORDER.length, to);
    if (reduced) {
      setStage(goal);
      setTarget(goal);
      return;
    }
    tRef.current = 0;
    setT(0);
    setTarget(goal);
  };
  const restart = () => {
    setStage(0);
    setTarget(0);
    tRef.current = 0;
    setT(0);
  };
  const stepDownhill = () => {
    setHistory((h) => [...h, v.L]);
    setInp((s) => ({ ...s, w: s.w - LR * grad.w, b: s.b - LR * grad.b }));
    restart();
  };
  const resetAll = () => {
    setInp(DEFAULTS);
    setHistory([]);
    restart();
  };

  const processed = (ed: GEdge) => BACK_ORDER.indexOf(ed.to) < stage;
  const lossTrail = [...history, v.L].map((l) => fmt(l)).slice(-4);

  return (
    <VizFrame
      title="The backward pass"
      hint="Step from the loss backwards"
      readouts={
        <>
          <Readout label="loss L" value={fmt(v.L)} color={C.b} big />
          <Readout label="∂L/∂w" value={known.has("w") ? fmt(grad.w) : "?"} color={C.gradInk} />
          <Readout label="∂L/∂b" value={known.has("b") ? fmt(grad.b) : "?"} color={C.gradInk} />
        </>
      }
      controls={
        <>
          <Segmented
            label="Write the square as"
            value={split ? "split" : "square"}
            onChange={(val) => {
              setSplit(val === "split");
              restart();
            }}
            options={[
              { value: "square", label: "e²" },
              { value: "split", label: "e × e" },
            ]}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-ink-2">Compare with the slow way</span>
            <VizButton onClick={() => setCheck((c) => !c)} variant={check ? "primary" : "ghost"} className="w-fit">
              {check ? "✓ Showing nudge estimates" : "Check by nudging"}
            </VizButton>
          </div>
        </>
      }
      caption={<span className="text-ink-2">{stageText(stage, v, grad, split)}</span>}
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Backward pass through the neuron's computational graph">
          {es.map((ed) => {
            const on = activeNode === ed.to;
            const past = processed(ed);
            return (
              <GraphEdge
                key={ed.key}
                edge={ed}
                color={on ? C.grad : past ? C.grad : C.ink3}
                width={on ? 2.4 : 1.6}
                glow={on}
              />
            );
          })}
          {activeNode &&
            es.filter((ed) => ed.to === activeNode).map((ed) => <Pulse key={ed.key} edge={ed} t={t} color={C.grad} reverse />)}
          {(Object.keys(NODES) as NodeId[]).map((id) => (
            <GraphNode key={id} id={id} label={id === "L" && split ? "L = e × e" : undefined} value={v[id]} active={activeNode === id} />
          ))}
          {/* local slopes on edges that have carried a gradient */}
          {es.map((ed) => {
            const on = activeNode === ed.to;
            if (!on && !processed(ed)) return null;
            const m = edgeMid(ed);
            const dy = ed.bend < 0 ? -4 : ed.bend > 0 ? 4 : 0;
            return <Pill key={`l${ed.key}`} x={m.x} y={m.y + dy} text={fmtMul(ed.local(v))} color={C.grad} strong={on} size={10} />;
          })}
          {/* gradients under nodes */}
          {(Object.keys(NODES) as NodeId[]).map((id) => {
            const n = NODES[id];
            const show = known.has(id);
            const isLeaf = LEAVES.includes(id);
            return (
              <g key={`g${id}`}>
                {show && (
                  <g style={{ transition: "opacity 300ms" }}>
                    <Pill x={n.x} y={n.y + NODE_R + 13} text={fmt(grad[id])} color={C.grad} strong />
                  </g>
                )}
                {check && isLeaf && (
                  <text
                    x={n.x}
                    y={n.y + NODE_R + 33}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill={C.ink3}
                    fontFamily="var(--font-geist-mono), monospace"
                  >
                    nudge {fmt(numericalGrad(inp, id as keyof Inputs))}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
          <div className="flex flex-wrap gap-2">
            {!done ? (
              <>
                <VizButton variant="primary" onClick={() => go(stage + 1)} disabled={animating}>
                  ◀ Step backward
                </VizButton>
                <VizButton onClick={() => go(BACK_ORDER.length)} disabled={animating}>
                  Run to the end
                </VizButton>
              </>
            ) : (
              <VizButton variant="primary" onClick={stepDownhill}>
                Take a step downhill
              </VizButton>
            )}
            <VizButton onClick={history.length ? resetAll : restart} disabled={stage === 0 && !animating && !history.length}>
              Reset
            </VizButton>
          </div>
          <Legend
            items={[
              { color: C.grad, label: "gradient ∂L/∂(node)" },
              { color: C.grad, label: "local slope on an edge", shape: "line" },
            ]}
          />
        </div>
        {history.length > 0 && (
          <p className="px-5 pb-4 font-mono text-xs text-ink-3">
            loss after each step: <span className="text-data-b">{lossTrail.join(" → ")}</span> · w and b moved against their gradients (learning rate {LR})
          </p>
        )}
      </div>
    </VizFrame>
  );
}
