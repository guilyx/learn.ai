"use client";

import { useState } from "react";
import { Readout, Segmented, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { MONO } from "./shared";

/**
 * Four kinds of data that are all graphs: friendships, a molecule, a road map, web pages.
 * Same picture every time (dots and lines); only what they stand for changes.
 */

type Kind = "friends" | "molecule" | "roads" | "web";

type Scene = {
  nodes: { x: number; y: number; label: string; small?: boolean }[];
  edges: { a: number; b: number; w?: string }[];
  directed?: boolean;
  nodeWord: string;
  edgeWord: string;
  caption: string;
};

const SCENES: Record<Kind, Scene> = {
  friends: {
    nodes: [
      { x: 90, y: 80, label: "Ana" },
      { x: 220, y: 56, label: "Ben" },
      { x: 150, y: 200, label: "Cai" },
      { x: 300, y: 168, label: "Dev" },
      { x: 420, y: 80, label: "Eli" },
      { x: 470, y: 214, label: "Fay" },
    ],
    edges: [
      { a: 0, b: 1 },
      { a: 0, b: 2 },
      { a: 1, b: 2 },
      { a: 1, b: 3 },
      { a: 2, b: 3 },
      { a: 3, b: 4 },
      { a: 3, b: 5 },
      { a: 4, b: 5 },
    ],
    nodeWord: "people",
    edgeWord: "friendships",
    caption: "Nodes are people, edges are friendships. A friendship goes both ways, so the edges have no direction.",
  },
  molecule: {
    nodes: [
      { x: 210, y: 140, label: "C" },
      { x: 330, y: 140, label: "C" },
      { x: 440, y: 140, label: "O" },
      { x: 150, y: 66, label: "H", small: true },
      { x: 110, y: 140, label: "H", small: true },
      { x: 150, y: 214, label: "H", small: true },
      { x: 330, y: 50, label: "H", small: true },
      { x: 330, y: 230, label: "H", small: true },
      { x: 500, y: 76, label: "H", small: true },
    ],
    edges: [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
      { a: 0, b: 3 },
      { a: 0, b: 4 },
      { a: 0, b: 5 },
      { a: 1, b: 6 },
      { a: 1, b: 7 },
      { a: 2, b: 8 },
    ],
    nodeWord: "atoms",
    edgeWord: "bonds",
    caption: "Ethanol, the alcohol in drinks. Nodes are atoms (carbon, oxygen, hydrogen), edges are chemical bonds.",
  },
  roads: {
    nodes: [
      { x: 80, y: 84, label: "A" },
      { x: 250, y: 56, label: "B" },
      { x: 440, y: 84, label: "C" },
      { x: 130, y: 222, label: "D" },
      { x: 310, y: 196, label: "E" },
      { x: 480, y: 232, label: "F" },
    ],
    edges: [
      { a: 0, b: 1, w: "4 km" },
      { a: 1, b: 2, w: "5 km" },
      { a: 0, b: 3, w: "3 km" },
      { a: 1, b: 4, w: "3 km" },
      { a: 3, b: 4, w: "4 km" },
      { a: 2, b: 4, w: "6 km" },
      { a: 2, b: 5, w: "2 km" },
      { a: 4, b: 5, w: "4 km" },
    ],
    nodeWord: "junctions",
    edgeWord: "roads",
    caption: "Nodes are junctions, edges are roads. Each edge carries a number, its length: a weighted graph.",
  },
  web: {
    nodes: [
      { x: 90, y: 140, label: "Home" },
      { x: 260, y: 60, label: "News" },
      { x: 260, y: 222, label: "About" },
      { x: 440, y: 60, label: "Story" },
      { x: 450, y: 210, label: "Shop" },
    ],
    edges: [
      { a: 0, b: 1 },
      { a: 0, b: 2 },
      { a: 1, b: 3 },
      { a: 3, b: 0 },
      { a: 3, b: 4 },
      { a: 2, b: 4 },
    ],
    directed: true,
    nodeWord: "pages",
    edgeWord: "links",
    caption: "Nodes are web pages, edges are links. A link goes one way (Story links to Home, Home doesn't link to Story): a directed graph.",
  },
};

const W = 560;
const H = 280;

export function GraphGallery({ initial = "friends" }: { initial?: Kind }) {
  const [kind, setKind] = useState<Kind>(SCENES[initial] ? initial : "friends");
  const s = SCENES[kind];
  const [ref, fs] = useReadableFontSize<SVGGElement>(12, 18);
  const r = Math.max(24, fs * 1.6);
  const rSmall = Math.max(15, fs * 1.05);
  const rad = (i: number) => (s.nodes[i].small ? rSmall : r);

  return (
    <VizFrame
      title="Four graphs"
      hint="Switch examples"
      readouts={
        <>
          <Readout label="nodes" value={`${s.nodes.length} ${s.nodeWord}`} color={C.a} />
          <Readout label="edges" value={`${s.edges.length} ${s.edgeWord}`} />
          <Readout label="direction" value={s.directed ? "yes" : "no"} />
          <Readout label="weights" value={s.edges.some((e) => e.w) ? "yes" : "no"} />
        </>
      }
      controls={
        <Segmented
          options={[
            { value: "friends", label: "Friends" },
            { value: "molecule", label: "Molecule" },
            { value: "roads", label: "Roads" },
            { value: "web", label: "Web" },
          ]}
          value={kind}
          onChange={setKind}
        />
      }
      caption={s.caption}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`A graph of ${s.nodeWord} joined by ${s.edgeWord}`}>
        <defs>
          <marker id="gg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.ink2} />
          </marker>
        </defs>
        <g ref={ref}>
          {s.edges.map((e, k) => {
            const a = s.nodes[e.a];
            const b = s.nodes[e.b];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy);
            const ux = dx / len;
            const uy = dy / len;
            const x1 = a.x + ux * (rad(e.a) + 2);
            const y1 = a.y + uy * (rad(e.a) + 2);
            const x2 = b.x - ux * (rad(e.b) + (s.directed ? 4 : 2));
            const y2 = b.y - uy * (rad(e.b) + (s.directed ? 4 : 2));
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            return (
              <g key={`${kind}-e${k}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={C.ink2}
                  strokeWidth={kind === "molecule" ? 2.5 : 1.8}
                  markerEnd={s.directed ? "url(#gg-arrow)" : undefined}
                />
                {e.w && (
                  <g>
                    <rect x={mx - fs * 1.9} y={my - fs * 0.75} width={fs * 3.8} height={fs * 1.5} rx={fs * 0.4} fill={C.surface} stroke={C.line} />
                    <text x={mx} y={my + fs * 0.35} textAnchor="middle" fontSize={fs * 0.92} fill={C.gradInk} fontFamily={MONO}>
                      {e.w}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {s.nodes.map((n, i) => (
            <g key={`${kind}-n${i}`}>
              <circle
                cx={n.x}
                cy={n.y}
                r={rad(i)}
                fill={n.small ? C.surface2 : mix(C.a, 0.14)}
                stroke={n.small ? C.lineStrong : C.a}
                strokeWidth={1.8}
              />
              <text
                x={n.x}
                y={n.y + fs * 0.36}
                textAnchor="middle"
                fontSize={n.small ? fs * 0.9 : n.label.length > 3 ? fs * 0.85 : fs}
                fontWeight={600}
                fill={C.ink}
              >
                {n.label}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </VizFrame>
  );
}
