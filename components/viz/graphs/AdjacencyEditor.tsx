"use client";

import { useState } from "react";
import { Readout, VizButton, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix, readableOn } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { MONO } from "./shared";

/**
 * A six-person friendship graph and its adjacency matrix, side by side.
 * Tap two people (or one cell of the matrix) to add or remove a friendship.
 */

const NAMES = ["Ana", "Ben", "Cai", "Dev", "Eli", "Fay"];
const N = NAMES.length;
const START: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [3, 5],
  [4, 5],
];
const POS = [
  { x: 52, y: 74 },
  { x: 160, y: 46 },
  { x: 92, y: 200 },
  { x: 190, y: 160 },
  { x: 248, y: 70 },
  { x: 236, y: 252 },
];

const W = 560;
const H = 300;
const CELL = 34;
const MX = 316; // matrix left
const MY = 54; // matrix top

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function AdjacencyEditor() {
  const [edges, setEdges] = useState<Set<string>>(() => new Set(START.map(([a, b]) => key(a, b))));
  const [sel, setSel] = useState<number | null>(3);
  const [pending, setPending] = useState<number | null>(null);
  const [ref, fs] = useReadableFontSize<SVGGElement>(11, 17);
  const theme = useTheme();

  const has = (a: number, b: number) => a !== b && edges.has(key(a, b));
  const toggle = (a: number, b: number) => {
    if (a === b) return;
    setEdges((s) => {
      const next = new Set(s);
      const k = key(a, b);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };
  const deg = (i: number) => NAMES.reduce((s, _, j) => s + (has(i, j) ? 1 : 0), 0);

  const tapNode = (i: number) => {
    if (pending === null) {
      setPending(i);
      setSel(i);
    } else if (pending === i) {
      setPending(null);
    } else {
      toggle(pending, i);
      setSel(pending);
      setPending(null);
    }
  };

  const r = Math.max(20, fs * 1.55);
  const focus = pending ?? sel;

  return (
    <VizFrame
      title="A graph and its adjacency matrix"
      hint={pending === null ? "Tap two people to link them" : `Now tap someone to link or unlink ${NAMES[pending]}`}
      readouts={
        <>
          <Readout label="friendships" value={edges.size} />
          <Readout label="1s in the matrix" value={edges.size * 2} color={C.a} />
          {focus !== null && <Readout label={`${NAMES[focus]}'s degree`} value={deg(focus)} color={C.signal} big />}
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton
            onClick={() => {
              setEdges(new Set(START.map(([a, b]) => key(a, b))));
              setPending(null);
            }}
          >
            Reset
          </VizButton>
          <VizButton
            onClick={() => {
              setEdges(new Set());
              setPending(null);
            }}
          >
            Remove all
          </VizButton>
        </div>
      }
      caption="Each friendship is a 1 in two cells: row Ana, column Ben, and row Ben, column Ana. A row adds up to that person's degree: their number of friends."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A six-person friendship graph and its adjacency matrix">
        <g ref={ref}>
          <rect x={0} y={0} width={290} height={H} fill="transparent" onClick={() => setPending(null)} />

          {/* edges */}
          {NAMES.map((_, a) =>
            NAMES.map((__, b) => {
              if (b <= a || !has(a, b)) return null;
              const hot = focus !== null && (a === focus || b === focus);
              return (
                <line
                  key={`e${a}-${b}`}
                  x1={POS[a].x}
                  y1={POS[a].y}
                  x2={POS[b].x}
                  y2={POS[b].y}
                  stroke={hot ? C.signal : C.ink3}
                  strokeWidth={hot ? 3 : 1.8}
                  style={{ cursor: "pointer" }}
                  onClick={() => toggle(a, b)}
                />
              );
            }),
          )}

          {/* nodes */}
          {NAMES.map((name, i) => {
            const isFocus = focus === i;
            return (
              <g key={name} onClick={() => tapNode(i)} style={{ cursor: "pointer" }}>
                <circle cx={POS[i].x} cy={POS[i].y} r={r + 8} fill="transparent" />
                <circle
                  cx={POS[i].x}
                  cy={POS[i].y}
                  r={r}
                  fill={isFocus ? mix(C.signal, 0.14) : mix(C.a, 0.14)}
                  stroke={isFocus ? C.signal : C.a}
                  strokeWidth={pending === i ? 3.5 : 2}
                  strokeDasharray={pending === i ? "5 3" : undefined}
                />
                <text x={POS[i].x} y={POS[i].y + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={600} fill={C.ink}>
                  {name}
                </text>
              </g>
            );
          })}

          {/* matrix */}
          {NAMES.map((name, j) => (
            <text
              key={`ch${j}`}
              x={MX + j * CELL + CELL / 2}
              y={MY - 10}
              textAnchor="middle"
              fontSize={fs}
              fontWeight={focus === j ? 700 : 500}
              fill={focus === j ? C.signal : C.ink2}
            >
              {name[0]}
            </text>
          ))}
          <text x={MX + N * CELL + 22} y={MY - 10} textAnchor="middle" fontSize={fs * 0.85} fill={C.ink3}>
            deg
          </text>
          {NAMES.map((name, i) => (
            <g key={`row${i}`}>
              <text
                x={MX - 9}
                y={MY + i * CELL + CELL / 2 + fs * 0.36}
                textAnchor="end"
                fontSize={fs}
                fontWeight={focus === i ? 700 : 500}
                fill={focus === i ? C.signal : C.ink2}
              >
                {name[0]}
              </text>
              {NAMES.map((_, j) => {
                const on = has(i, j);
                const inFocus = focus !== null && (i === focus || j === focus);
                const fill = i === j ? C.surface3 : on ? mix(C.a, inFocus ? 0.85 : 0.6) : inFocus ? mix(C.signal, 0.08) : C.surface2;
                return (
                  <g key={`c${i}-${j}`} onClick={() => (i !== j ? (toggle(i, j), setSel(i), setPending(null)) : undefined)} style={{ cursor: i !== j ? "pointer" : undefined }}>
                    <rect x={MX + j * CELL} y={MY + i * CELL} width={CELL} height={CELL} fill={fill} stroke={C.surface} strokeWidth={2} shapeRendering="crispEdges" />
                    <text
                      x={MX + j * CELL + CELL / 2}
                      y={MY + i * CELL + CELL / 2 + fs * 0.36}
                      textAnchor="middle"
                      fontSize={fs}
                      fontFamily={MONO}
                      fill={on ? readableOn(fill, theme) : C.ink3}
                      style={{ pointerEvents: "none" }}
                    >
                      {on ? 1 : 0}
                    </text>
                  </g>
                );
              })}
              <text
                x={MX + N * CELL + 22}
                y={MY + i * CELL + CELL / 2 + fs * 0.36}
                textAnchor="middle"
                fontSize={fs}
                fontFamily={MONO}
                fontWeight={focus === i ? 700 : 400}
                fill={focus === i ? C.signal : C.ink2}
              >
                {deg(i)}
              </text>
            </g>
          ))}
          {focus !== null && (
            <rect
              x={MX - 1}
              y={MY + focus * CELL - 1}
              width={N * CELL + 2}
              height={CELL + 2}
              fill="none"
              stroke={C.signal}
              strokeWidth={2}
              rx={3}
              style={{ pointerEvents: "none" }}
            />
          )}
        </g>
      </svg>
    </VizFrame>
  );
}
