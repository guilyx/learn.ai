"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, VizButton, VizFrame, clamp, svgPoint } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { argmax, digitAt, forward, scale, shift, type CnnWeights } from "./cnn";
import { CellGrid, Loading, MONO, inkFill, pct, useDigitData } from "./parts";

/**
 * Drag a test digit a pixel or two. Two copies of the same CNN read it: one trained on the digits
 * as they are, one trained with extra copies shifted by one pixel. Under each, its accuracy on all
 * 300 test digits for every shift (precomputed in the lesson's Python).
 */

const W = 560;
const H = 372;
const IN = { x: 14, y: 46, cell: 18 };
const PANEL_X = [196, 384];
const PANEL_W = 162;
const GRID = { y: 214, cell: 26 };

export function CnnShiftTest() {
  const data = useDigitData();
  const [i, setI] = useState(0);
  const [dr, setDr] = useState(0);
  const [dc, setDc] = useState(1);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; dr: number; dc: number } | null>(null);

  if (!data) return <VizFrame title="Move it a pixel">{<Loading ratio={`${W} / ${H}`} />}</VizFrame>;

  const MODELS: { name: string; sub: string; w: CnnWeights; table: number[][] }[] = [
    { name: "Trained on originals", sub: "1,000 digits", w: data.trained, table: data.shiftAccuracy.plain },
    { name: "Trained with shifts", sub: "+ 4 shifted copies of each", w: data.augmented, table: data.shiftAccuracy.aug },
  ];
  const truth = data.testLabels[i];
  const px = shift(digitAt(data.test, i), dr, dc);
  const x = scale(px);
  const results = MODELS.map((m) => {
    const P = forward(m.w, x).P;
    return { P, pred: argmax(P) };
  });

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    const p = svgPoint(svg.current, e);
    if (p.x < IN.x - 10 || p.x > IN.x + 8 * IN.cell + 10 || p.y < IN.y - 10 || p.y > IN.y + 8 * IN.cell + 10) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: p.x, y: p.y, dr, dc };
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag.current || !svg.current) return;
    const p = svgPoint(svg.current, e);
    setDr(clamp(drag.current.dr + Math.round((p.y - drag.current.y) / IN.cell), -2, 2));
    setDc(clamp(drag.current.dc + Math.round((p.x - drag.current.x) / IN.cell), -2, 2));
  };
  const end = () => (drag.current = null);

  const nudge = (r: number, c: number) => {
    setDr((v) => clamp(v + r, -2, 2));
    setDc((v) => clamp(v + c, -2, 2));
  };
  const moved = Math.max(Math.abs(dr), Math.abs(dc));

  return (
    <VizFrame
      title="Move it a pixel"
      hint="Drag the digit"
      readouts={
        <>
          <Readout label="shift" value={`${dr === 0 ? "" : `${Math.abs(dr)} ${dr > 0 ? "down" : "up"}`}${dr && dc ? ", " : ""}${dc === 0 ? "" : `${Math.abs(dc)} ${dc > 0 ? "right" : "left"}`}${!dr && !dc ? "none" : ""}`} />
          <Readout label="true label" value={truth} />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap items-center gap-2">
            <VizButton onClick={() => nudge(0, -1)}>←</VizButton>
            <VizButton onClick={() => nudge(-1, 0)}>↑</VizButton>
            <VizButton onClick={() => nudge(1, 0)}>↓</VizButton>
            <VizButton onClick={() => nudge(0, 1)}>→</VizButton>
            <VizButton
              onClick={() => {
                setDr(0);
                setDc(0);
              }}
            >
              Centre
            </VizButton>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <VizButton onClick={() => setI((v) => (v + 299) % 300)}>← Digit</VizButton>
            <VizButton onClick={() => setI((v) => (v + 1) % 300)}>Digit →</VizButton>
          </div>
        </>
      }
      caption="The grids show each network's accuracy on all 300 test digits, moved by every shift up to 2 pixels (the centre is no shift). Two pixels is a quarter of the image, so parts of the digit fall off the edge."
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        style={{ touchAction: "none" }}
        role="img"
        aria-label={`Test digit ${i}, a ${truth}, shifted by ${dr} rows and ${dc} columns. ${MODELS.map((m, k) => `${m.name} says ${results[k].pred}`).join("; ")}.`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <text x={IN.x} y={IN.y - 14} fontSize={11.5} fill={C.ink2}>
          Test digit {i} <tspan fill={C.ink3}>(drag)</tspan>
        </text>
        <g style={{ cursor: "grab" }}>
          <CellGrid x={IN.x} y={IN.y} rows={8} cols={8} cell={IN.cell} values={x} fill={inkFill} />
        </g>
        {moved > 0 && (
          <rect
            x={IN.x + dc * IN.cell}
            y={IN.y + dr * IN.cell}
            width={8 * IN.cell}
            height={8 * IN.cell}
            fill="none"
            stroke={C.a}
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />
        )}
        <text x={IN.x} y={IN.y + 10 * IN.cell + 18} fontSize={10.5} fill={C.ink3}>
          dashed: the moved frame
        </text>

        {MODELS.map((m, k) => {
          const x0 = PANEL_X[k];
          const { P, pred } = results[k];
          const ok = pred === truth;
          const bw = PANEL_W / 10;
          return (
            <g key={m.name}>
              <text x={x0} y={18} fontSize={12} fontWeight={600} fill={C.ink}>
                {m.name}
              </text>
              <text x={x0} y={33} fontSize={10.5} fill={C.ink3}>
                {m.sub}
              </text>
              <text x={x0} y={66} fontSize={26} fontWeight={700} fill={ok ? C.signal : C.bad} fontFamily={MONO}>
                {pred}
              </text>
              <text x={x0 + 24} y={66} fontSize={11.5} fill={ok ? C.good : C.bad}>
                {ok ? "✓" : "✗"} {pct(P[pred])} sure
              </text>
              <line x1={x0} x2={x0 + PANEL_W} y1={150} y2={150} stroke={C.lineStrong} />
              {P.map((p, d) => (
                <g key={d}>
                  <rect x={x0 + d * bw + 2} y={150 - p * 66} width={bw - 4} height={Math.max(0.5, p * 66)} rx={1.5} fill={d === pred ? (ok ? C.signal : C.bad) : C.signal} opacity={d === pred ? 1 : 0.5} />
                  <text x={x0 + (d + 0.5) * bw} y={163} fontSize={10} textAnchor="middle" fontFamily={MONO} fill={d === truth ? C.ink : C.ink3} fontWeight={d === truth ? 700 : 400}>
                    {d}
                  </text>
                </g>
              ))}

              <text x={x0} y={GRID.y - 22} fontSize={10.5} fill={C.ink2}>
                Test accuracy by shift
              </text>
              {m.table.map((row, r) =>
                row.map((v, c) => {
                  const here = r - 2 === dr && c - 2 === dc;
                  const fill = mix(C.good, 0.08 + 0.75 * v, C.surface);
                  return (
                    <g key={`${r}-${c}`}>
                      <rect x={x0 + c * GRID.cell} y={GRID.y - 10 + r * GRID.cell} width={GRID.cell} height={GRID.cell} fill={fill} shapeRendering="crispEdges" />
                      <text
                        x={x0 + (c + 0.5) * GRID.cell}
                        y={GRID.y - 10 + (r + 0.5) * GRID.cell + 3.5}
                        fontSize={9.5}
                        textAnchor="middle"
                        fontFamily={MONO}
                        fill={v > 0.55 ? C.surface : C.ink2}
                      >
                        {Math.round(v * 100)}
                      </text>
                    </g>
                  );
                }),
              )}
              <rect
                x={x0 + (dc + 2) * GRID.cell}
                y={GRID.y - 10 + (dr + 2) * GRID.cell}
                width={GRID.cell}
                height={GRID.cell}
                fill="none"
                stroke={C.ink}
                strokeWidth={2}
              />
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
