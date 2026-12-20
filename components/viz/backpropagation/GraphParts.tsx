"use client";

/** SVG pieces shared by the forward and backward graph visuals. */

import { C, mix } from "@/lib/palette";
import { KIND_COLOR, NODES, NODE_R, edgeGeom, type GEdge, type NodeId } from "./neuron";

const MONO = "var(--font-geist-mono), monospace";
const SANS = "var(--font-geist-sans), sans-serif";

export function GraphNode({
  id,
  label,
  value,
  known = true,
  active = false,
  selected = false,
  onSelect,
}: {
  id: NodeId;
  /** Override the label shown above the node. */
  label?: string;
  value: number | null;
  known?: boolean;
  active?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const n = NODES[id];
  const col = KIND_COLOR[n.kind];
  const leaf = !!n.role;
  return (
    <g
      transform={`translate(${n.x} ${n.y})`}
      onClick={onSelect}
      style={{ cursor: onSelect ? "pointer" : undefined }}
      role={onSelect ? "button" : undefined}
      aria-label={onSelect ? `Node ${n.label}` : undefined}
    >
      {(active || selected) && (
        <circle r={NODE_R + 7} fill="none" stroke={col} strokeOpacity={active ? 0.55 : 0.35} strokeWidth={active ? 3 : 2} />
      )}
      <circle r={NODE_R + 10} fill="transparent" />
      <circle
        r={NODE_R}
        fill={known ? mix(col, 0.13) : C.surface2}
        stroke={known ? col : C.lineStrong}
        strokeWidth={leaf ? 2 : 1.6}
        strokeDasharray={leaf ? undefined : known ? undefined : "3 3"}
        style={{ transition: "fill 300ms, stroke 300ms" }}
      />
      <text y={4.5} textAnchor="middle" fontSize={13} fontFamily={MONO} fill={known ? C.ink : C.ink3} fontWeight={600}>
        {known && value !== null ? formatNodeValue(value) : "?"}
      </text>
      <text y={-NODE_R - 9} textAnchor="middle" fontSize={11.5} fontFamily={MONO} fill={selected || active ? C.ink : C.ink2}>
        {label ?? n.label}
        {n.role && (
          <tspan fill={C.ink3} fontFamily={SANS} fontSize={10.5}>
            {" "}
            {n.role}
          </tspan>
        )}
      </text>
    </g>
  );
}

function formatNodeValue(v: number) {
  const r = Math.abs(v) < 0.0005 ? 0 : v;
  const s = r.toFixed(Math.abs(r) >= 10 ? 1 : 3);
  return s.startsWith("-") ? `−${s.slice(1)}` : s;
}

export function GraphEdge({
  edge,
  color = C.lineStrong,
  width = 1.6,
  glow = false,
  dashed = false,
}: {
  edge: GEdge;
  color?: string;
  width?: number;
  glow?: boolean;
  dashed?: boolean;
}) {
  const g = edgeGeom(edge);
  const tip = g.p1;
  const L = 7;
  const W = 4.2;
  const bx = tip.x - g.dir.x * L;
  const by = tip.y - g.dir.y * L;
  const head = `M${tip.x + g.dir.x * 2},${tip.y + g.dir.y * 2} L${bx - g.dir.y * W},${by + g.dir.x * W} L${bx + g.dir.y * W},${by - g.dir.x * W} Z`;
  return (
    <g>
      {glow && <path d={g.d} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={width + 6} strokeLinecap="round" />}
      <path d={g.d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed ? "4 4" : undefined} style={{ transition: "stroke 250ms" }} />
      <path d={head} fill={color} style={{ transition: "fill 250ms" }} />
    </g>
  );
}

/** A dot travelling along an edge. t = 0 at the source, 1 at the target. */
export function Pulse({ edge, t, color, reverse = false }: { edge: GEdge; t: number; color: string; reverse?: boolean }) {
  const g = edgeGeom(edge);
  const p = g.at(reverse ? 1 - t : t);
  return (
    <g>
      <circle cx={p.x} cy={p.y} r={9} fill={color} opacity={0.18} />
      <circle cx={p.x} cy={p.y} r={4.5} fill={color} />
    </g>
  );
}

/** Small rounded label, e.g. a local slope on an edge or a gradient under a node. */
export function Pill({
  x,
  y,
  text,
  color,
  strong = false,
  size = 10.5,
}: {
  x: number;
  y: number;
  text: string;
  color: string;
  strong?: boolean;
  size?: number;
}) {
  const w = text.length * size * 0.62 + 10;
  const h = size + 7;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill={strong ? mix(color, 0.22) : C.surface}
        stroke={color}
        strokeOpacity={strong ? 0.9 : 0.45}
      />
      <text y={size * 0.36} textAnchor="middle" fontSize={size} fontFamily={MONO} fill={color === C.grad ? C.gradInk : color} fontWeight={600}>
        {text}
      </text>
    </g>
  );
}

/** Where an edge's label goes (its midpoint unless the edge says otherwise). */
export function edgeMid(edge: GEdge) {
  return edgeGeom(edge).at(edge.labelT ?? 0.5);
}
