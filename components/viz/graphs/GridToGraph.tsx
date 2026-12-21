"use client";

import { useState } from "react";
import { Readout, Segmented, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";

/**
 * A 5×5 image next to the same pixels drawn as a graph (each pixel linked to its 8 neighbours).
 * Tap a pixel: its 3×3 window on the left is its neighbourhood on the right.
 * "CNN" labels the 9 positions with 9 different weights; "GCN" uses one shared weight.
 */

const G = 5;
const CELL = 44;
const LX = 24;
const TOP = 34;
const RX = 316;
const W = 560;
const H = TOP + G * CELL + 24;
const SUB = ["₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export function GridToGraph() {
  const [sel, setSel] = useState({ r: 2, c: 2 });
  const [mode, setMode] = useState<"cnn" | "gcn">("cnn");
  const [ref, fs] = useReadableFontSize<SVGGElement>(10, 15);

  const inWin = (r: number, c: number) => Math.abs(r - sel.r) <= 1 && Math.abs(c - sel.c) <= 1;
  const weightLabel = (r: number, c: number) => {
    if (mode === "gcn") return "W";
    const k = (r - sel.r + 1) * 3 + (c - sel.c + 1);
    return `w${SUB[k]}`;
  };
  // a different tint per kernel position in CNN mode; one tint for all in GCN mode
  const tint = (r: number, c: number) => {
    if (mode === "gcn") return mix(C.signal, r === sel.r && c === sel.c ? 0.32 : 0.18);
    const k = (r - sel.r + 1) * 3 + (c - sel.c + 1);
    return mix(C.violet, 0.1 + 0.06 * k);
  };
  const nNeighbours = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => [sel.r + dr, sel.c + dc])).filter(
    ([r, c]) => (r !== sel.r || c !== sel.c) && r >= 0 && r < G && c >= 0 && c < G,
  ).length;

  const nodeX = (c: number) => RX + c * CELL + CELL / 2;
  const nodeY = (r: number) => TOP + r * CELL + CELL / 2;
  const graphEdges: [number, number, number, number][] = [];
  for (let r = 0; r < G; r++)
    for (let c = 0; c < G; c++)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ]) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= 0 && r2 < G && c2 >= 0 && c2 < G) graphEdges.push([r, c, r2, c2]);
      }

  return (
    <VizFrame
      title="A pixel's window is a graph neighbourhood"
      hint="Tap any pixel or node"
      readouts={
        <>
          <Readout label="neighbours" value={nNeighbours} color={C.a} />
          <Readout label="different weights used" value={mode === "cnn" ? "9, one per position" : "1, shared"} color={C.signal} />
        </>
      }
      controls={
        <Segmented
          label="Weights"
          options={[
            { value: "cnn", label: "CNN kernel" },
            { value: "gcn", label: "GCN layer" },
          ]}
          value={mode}
          onChange={setMode}
        />
      }
      caption={
        mode === "cnn"
          ? "A CNN kernel has a separate weight for each position: up-left, up, up-right and so on. That only makes sense because every pixel's neighbours sit in the same fixed places."
          : "A GCN layer treats every neighbour alike: one shared weight, with the sum scaled by how many neighbours there are. It works for any node, whatever its number of neighbours and in whatever order they come."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A 5 by 5 pixel grid next to the same pixels drawn as a graph">
        <g ref={ref}>
          <text x={LX} y={TOP - 12} fontSize={fs} fill={C.ink2}>
            an image (grid)
          </text>
          <text x={RX} y={TOP - 12} fontSize={fs} fill={C.ink2}>
            the same pixels as a graph
          </text>

          {/* grid */}
          {Array.from({ length: G }, (_, r) =>
            Array.from({ length: G }, (_, c) => {
              const w = inWin(r, c);
              const centre = r === sel.r && c === sel.c;
              return (
                <g key={`g${r}-${c}`} onClick={() => setSel({ r, c })} style={{ cursor: "pointer" }}>
                  <rect
                    x={LX + c * CELL}
                    y={TOP + r * CELL}
                    width={CELL}
                    height={CELL}
                    fill={w ? tint(r, c) : mix(C.a, 0.06 + 0.05 * ((r * 3 + c * 7) % 4))}
                    stroke={C.surface}
                    strokeWidth={2}
                    shapeRendering="crispEdges"
                  />
                  {w && (
                    <text
                      x={LX + c * CELL + CELL / 2}
                      y={TOP + r * CELL + CELL / 2 + fs * 0.36}
                      textAnchor="middle"
                      fontSize={fs}
                      fontWeight={centre ? 700 : 500}
                      fill={C.ink}
                      style={{ pointerEvents: "none" }}
                    >
                      {weightLabel(r, c)}
                    </text>
                  )}
                </g>
              );
            }),
          )}
          <rect
            x={LX + Math.max(0, sel.c - 1) * CELL}
            y={TOP + Math.max(0, sel.r - 1) * CELL}
            width={(Math.min(G - 1, sel.c + 1) - Math.max(0, sel.c - 1) + 1) * CELL}
            height={(Math.min(G - 1, sel.r + 1) - Math.max(0, sel.r - 1) + 1) * CELL}
            fill="none"
            stroke={C.signal}
            strokeWidth={2.5}
            rx={4}
            style={{ pointerEvents: "none", transition: "x 150ms, y 150ms" }}
          />
          <rect x={LX} y={TOP} width={G * CELL} height={G * CELL} fill="none" stroke={C.lineStrong} style={{ pointerEvents: "none" }} />

          {/* graph */}
          {graphEdges.map(([r, c, r2, c2]) => {
            const hot = (r === sel.r && c === sel.c && inWin(r2, c2)) || (r2 === sel.r && c2 === sel.c && inWin(r, c));
            return (
              <line
                key={`ge${r}-${c}-${r2}-${c2}`}
                x1={nodeX(c)}
                y1={nodeY(r)}
                x2={nodeX(c2)}
                y2={nodeY(r2)}
                stroke={hot ? C.signal : C.line}
                strokeWidth={hot ? 2.5 : 1.2}
              />
            );
          })}
          {Array.from({ length: G }, (_, r) =>
            Array.from({ length: G }, (_, c) => {
              const w = inWin(r, c);
              const centre = r === sel.r && c === sel.c;
              const rad = centre ? 16 : w ? 13 : 10;
              return (
                <g key={`n${r}-${c}`} onClick={() => setSel({ r, c })} style={{ cursor: "pointer" }}>
                  <circle cx={nodeX(c)} cy={nodeY(r)} r={20} fill="transparent" />
                  <circle
                    cx={nodeX(c)}
                    cy={nodeY(r)}
                    r={rad}
                    fill={w ? tint(r, c) : mix(C.a, 0.12)}
                    stroke={centre ? C.signal : w ? C.violet : C.lineStrong}
                    strokeWidth={centre ? 2.5 : 1.4}
                  />
                </g>
              );
            }),
          )}
        </g>
      </svg>
    </VizFrame>
  );
}
