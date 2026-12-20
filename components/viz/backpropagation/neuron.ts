/**
 * The running example for chapter 6: one neuron and its loss,
 *
 *   L = (tanh(w·x + b) − y)²
 *
 * broken into five tiny steps. Shared by every visual in the chapter so the
 * numbers in the text, the graphs and the Python all agree.
 */

import { C } from "@/lib/palette";

export type NodeId = "x" | "w" | "b" | "y" | "p" | "z" | "a" | "e" | "L";
export type Inputs = { x: number; w: number; b: number; y: number };
export type Values = Record<NodeId, number>;

export const DEFAULTS: Inputs = { x: 2, w: 0.5, b: -0.5, y: 1 };
export const LEAVES: NodeId[] = ["x", "w", "b", "y"];
/** Operation nodes in the order the forward pass computes them. */
export const OPS: NodeId[] = ["p", "z", "a", "e", "L"];

export function forward(v: Inputs): Values {
  const p = v.w * v.x;
  const z = p + v.b;
  const a = Math.tanh(z);
  const e = a - v.y;
  const L = e * e;
  return { x: v.x, w: v.w, b: v.b, y: v.y, p, z, a, e, L };
}

type Kind = "data" | "param" | "hidden" | "pred" | "loss";

export const KIND_COLOR: Record<Kind, string> = {
  data: C.a,
  param: C.signal,
  hidden: C.violet,
  pred: C.signal,
  loss: C.b,
};

export interface GNode {
  id: NodeId;
  /** Shown above the node. */
  label: string;
  /** Short role, for leaves. */
  role?: string;
  kind: Kind;
  x: number;
  y: number;
}

export const NODES: Record<NodeId, GNode> = {
  x: { id: "x", label: "x", role: "input", kind: "data", x: 40, y: 62 },
  w: { id: "w", label: "w", role: "weight", kind: "param", x: 40, y: 200 },
  b: { id: "b", label: "b", role: "bias", kind: "param", x: 160, y: 250 },
  y: { id: "y", label: "y", role: "target", kind: "data", x: 345, y: 250 },
  p: { id: "p", label: "p = w·x", kind: "hidden", x: 135, y: 131 },
  z: { id: "z", label: "z = p + b", kind: "hidden", x: 230, y: 131 },
  a: { id: "a", label: "a = tanh z", kind: "pred", x: 325, y: 131 },
  e: { id: "e", label: "e = a − y", kind: "loss", x: 420, y: 131 },
  L: { id: "L", label: "L = e²", kind: "loss", x: 526, y: 131 },
};

export const NODE_R = 26;

export interface GEdge {
  key: string;
  from: NodeId;
  to: NodeId;
  /** Curve the edge sideways (px), so two edges between the same nodes don't overlap. */
  bend: number;
  /** Local derivative ∂to/∂from, evaluated at the current values. */
  local: (v: Values) => number;
  /** The same thing as a formula. */
  localText: string;
  /** Where along the edge to put its label (0–1). */
  labelT?: number;
}

/**
 * Edges of the graph. With `split`, the square is written as e × e, so e feeds
 * the last node twice (and its gradient becomes a sum of two contributions).
 */
export function edges(split = false): GEdge[] {
  const common: GEdge[] = [
    { key: "x-p", from: "x", to: "p", bend: 0, local: (v) => v.w, localText: "w", labelT: 0.7 },
    { key: "w-p", from: "w", to: "p", bend: 0, local: (v) => v.x, localText: "x", labelT: 0.6 },
    { key: "p-z", from: "p", to: "z", bend: 0, local: () => 1, localText: "1" },
    { key: "b-z", from: "b", to: "z", bend: 0, local: () => 1, localText: "1" },
    { key: "z-a", from: "z", to: "a", bend: 0, local: (v) => 1 - v.a * v.a, localText: "1 − a²" },
    { key: "a-e", from: "a", to: "e", bend: 0, local: () => 1, localText: "1" },
    { key: "y-e", from: "y", to: "e", bend: 0, local: () => -1, localText: "−1" },
  ];
  if (!split) return [...common, { key: "e-L", from: "e", to: "L", bend: 0, local: (v) => 2 * v.e, localText: "2e" }];
  return [
    ...common,
    { key: "e-L-1", from: "e", to: "L", bend: -11, local: (v) => v.e, localText: "e" },
    { key: "e-L-2", from: "e", to: "L", bend: 11, local: (v) => v.e, localText: "e" },
  ];
}

/** Order the backward pass visits operation nodes: the reverse of the forward pass. */
export const BACK_ORDER: NodeId[] = ["L", "e", "a", "z", "p"];

/** Gradients of L with respect to every node, plus each edge's contribution. */
export function backward(v: Values, es: GEdge[]) {
  const grad = { x: 0, w: 0, b: 0, y: 0, p: 0, z: 0, a: 0, e: 0, L: 1 } as Values;
  const contrib: Record<string, number> = {};
  for (const n of BACK_ORDER) {
    for (const ed of es.filter((d) => d.to === n)) {
      const c = grad[n] * ed.local(v);
      contrib[ed.key] = c;
      grad[ed.from] += c;
    }
  }
  return { grad, contrib };
}

/** Which nodes have a finished gradient after `stage` backward steps (0 = only L). */
export function gradKnown(stage: number, es: GEdge[]) {
  const known = new Set<NodeId>(["L"]);
  for (let i = 0; i < stage && i < BACK_ORDER.length; i++) {
    for (const ed of es) if (ed.to === BACK_ORDER[i]) known.add(ed.from);
  }
  return known;
}

/** Slope measured the slow way: nudge one leaf up and down, re-run everything. */
export function numericalGrad(inp: Inputs, leaf: keyof Inputs, h = 1e-4) {
  const up = forward({ ...inp, [leaf]: inp[leaf] + h }).L;
  const down = forward({ ...inp, [leaf]: inp[leaf] - h }).L;
  return (up - down) / (2 * h);
}

/** Pretty number with a real minus sign. */
export function fmt(v: number, d = 3) {
  const r = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
  const s = r.toFixed(d);
  return s.startsWith("-") ? `−${s.slice(1)}` : s;
}

/** Short multiplier label: "×1", "×−1", "×0.79". */
export function fmtMul(v: number) {
  if (Math.abs(v - Math.round(v)) < 1e-9) return `×${fmt(Math.round(v), 0)}`;
  return `×${fmt(v, 2)}`;
}

/* ───────────── geometry ───────────── */

/** Point where the segment from a's centre towards b leaves a circle of radius r around a. */
function rim(ax: number, ay: number, bx: number, by: number, r: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  return { x: ax + (dx / d) * r, y: ay + (dy / d) * r };
}

/** A quadratic curve from node to node, trimmed to the circles' rims. */
export function edgeGeom(ed: GEdge, pad = 3) {
  const A = NODES[ed.from];
  const B = NODES[ed.to];
  const mx = (A.x + B.x) / 2;
  const my = (A.y + B.y) / 2;
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const c = { x: mx + nx * ed.bend * 2, y: my + ny * ed.bend * 2 };
  const p0 = rim(A.x, A.y, c.x, c.y, NODE_R + pad);
  const p1 = rim(B.x, B.y, c.x, c.y, NODE_R + pad + 4);
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x,
    y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y,
  });
  // direction at the end, for the arrow head
  const tx = p1.x - c.x;
  const ty = p1.y - c.y;
  const tl = Math.hypot(tx, ty) || 1;
  return { p0, p1, c, at, d: `M${p0.x},${p0.y} Q${c.x},${c.y} ${p1.x},${p1.y}`, dir: { x: tx / tl, y: ty / tl } };
}
