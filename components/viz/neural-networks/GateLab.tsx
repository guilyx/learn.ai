"use client";

import { useState } from "react";
import { Readout, Segmented, Slider, VizButton, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { LinearShade, arrowHead, lineInBox } from "@/components/viz/classification/shared";

/**
 * A single step neuron with two inputs is a straight line through a square.
 * It can be AND, OR or NAND. It can never be XOR.
 */

type Gate = "AND" | "OR" | "NAND" | "XOR";

const CORNERS: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];
const TARGET: Record<Gate, number[]> = {
  AND: [0, 0, 0, 1],
  OR: [0, 1, 1, 1],
  NAND: [1, 1, 1, 0],
  XOR: [0, 1, 1, 0],
};
const SOLUTION: Record<Gate, { w1: number; w2: number; b: number }> = {
  AND: { w1: 1, w2: 1, b: -1.5 },
  OR: { w1: 1, w2: 1, b: -0.5 },
  NAND: { w1: -1, w2: -1, b: 1.5 },
  XOR: { w1: 1, w2: 1, b: -0.5 }, // the best a line can do: 3 of 4
};

const W = 560;
const H = 380;
const PLOT = { l: 34, t: 20, s: 340 };
const D: [number, number] = [-0.55, 1.55];

const num = (v: number) => (v < 0 ? `−${Math.abs(v).toFixed(1)}` : v.toFixed(1));

export function GateLab({ gate: initialGate = "AND" }: { gate?: Gate }) {
  const [gate, setGate] = useState<Gate>(initialGate);
  const [w1, setW1] = useState(1);
  const [w2, setW2] = useState(0);
  const [b, setB] = useState(-0.5);

  const x = scaleLinear(D, [PLOT.l, PLOT.l + PLOT.s]);
  const y = scaleLinear(D, [PLOT.t + PLOT.s, PLOT.t]);
  const out = CORNERS.map(([a, c]) => (w1 * a + w2 * c + b > 0 ? 1 : 0));
  const target = TARGET[gate];
  const correct = out.filter((o, i) => o === target[i]).length;
  const seg = lineInBox(w1, w2, b, D[0], D[1], D[0], D[1]);
  const norm = Math.hypot(w1, w2);

  // weight arrow from the middle of the visible boundary
  const mid = seg ? { x: (seg[0][0] + seg[1][0]) / 2, y: (seg[0][1] + seg[1][1]) / 2 } : null;
  const arrow = mid && norm > 1e-3 ? { x: mid.x + (w1 / norm) * 0.32, y: mid.y + (w2 / norm) * 0.32 } : null;

  // truth table
  const TX = PLOT.l + PLOT.s + 30;
  const cols = [TX, TX + 34, TX + 78, TX + 126];

  return (
    <VizFrame
      title="Can one neuron be a logic gate?"
      hint="Move the weights and bias"
      readouts={
        <>
          <Readout label="corners right" value={`${correct}/4`} color={correct === 4 ? C.good : C.ink} big />
          <Readout label="neuron" value={`step(${num(w1)}·x₁ ${w2 < 0 ? "−" : "+"} ${Math.abs(w2).toFixed(1)}·x₂ ${b < 0 ? "−" : "+"} ${Math.abs(b).toFixed(1)})`} color={C.ink2} />
        </>
      }
      controls={
        <>
          <Segmented label="Target gate" value={gate} onChange={setGate} options={(Object.keys(TARGET) as Gate[]).map((g) => ({ value: g, label: g }))} />
          <div className="flex items-end">
            <VizButton
              onClick={() => {
                const s = SOLUTION[gate];
                setW1(s.w1);
                setW2(s.w2);
                setB(s.b);
              }}
            >
              {gate === "XOR" ? "Show the best a line can do" : "Show me a solution"}
            </VizButton>
          </div>
          <Slider label="w₁" value={w1} min={-2} max={2} step={0.1} onChange={setW1} format={num} />
          <Slider label="w₂" value={w2} min={-2} max={2} step={0.1} onChange={setW2} format={num} />
          <Slider label="b" value={b} min={-2} max={2} step={0.1} onChange={setB} format={num} />
        </>
      }
      caption={
        gate === "XOR"
          ? "XOR wants the two corners marked 1 on one side and the two marked 0 on the other. They sit on opposite diagonals, so no straight line can split them. Three out of four is the best one neuron can do."
          : "The neuron fires (outputs 1) on the shaded class B side of the line and stays quiet (0) on the other. Get all four corners to match the gate."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Two-input neuron trying to act as an ${gate} gate`}>
        <LinearShade w1={w1} w2={w2} b={b} x={x} y={y} hard />
        <rect x={PLOT.l} y={PLOT.t} width={PLOT.s} height={PLOT.s} fill="none" stroke={C.line} />
        {[0, 1].map((v) => (
          <g key={v} fontSize={11} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
            <line x1={x(v)} x2={x(v)} y1={PLOT.t} y2={PLOT.t + PLOT.s} stroke={C.lineStrong} strokeOpacity={0.5} strokeDasharray="2 5" />
            <line y1={y(v)} y2={y(v)} x1={PLOT.l} x2={PLOT.l + PLOT.s} stroke={C.lineStrong} strokeOpacity={0.5} strokeDasharray="2 5" />
            <text x={x(v)} y={PLOT.t + PLOT.s + 15} textAnchor="middle">
              {v}
            </text>
            <text x={PLOT.l - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={PLOT.l + PLOT.s - 4} y={PLOT.t + PLOT.s + 15} textAnchor="end" fontSize={11} fill={C.ink2}>
          x₁
        </text>
        <text x={PLOT.l - 8} y={PLOT.t + 12} textAnchor="end" fontSize={11} fill={C.ink2}>
          x₂
        </text>

        {seg && <line x1={x(seg[0][0])} y1={y(seg[0][1])} x2={x(seg[1][0])} y2={y(seg[1][1])} stroke={C.signal} strokeWidth={3} strokeLinecap="round" />}
        {mid && arrow && (
          <g opacity={0.8}>
            <line x1={x(mid.x)} y1={y(mid.y)} x2={x(arrow.x)} y2={y(arrow.y)} stroke={C.ink} strokeWidth={2} />
            <path d={arrowHead(x(arrow.x), y(arrow.y), x(arrow.x) - x(mid.x), y(arrow.y) - y(mid.y), 9)} fill={C.ink} />
          </g>
        )}

        {CORNERS.map(([a, c], i) => {
          const ok = out[i] === target[i];
          return (
            <g key={i} transform={`translate(${x(a)} ${y(c)})`}>
              {!ok && <circle r={24} fill="none" stroke={C.bad} strokeWidth={2} strokeDasharray="3 4" />}
              <circle r={16} fill={target[i] ? C.b : C.a} stroke={C.surface} strokeWidth={2} />
              <text y={5} textAnchor="middle" fontSize={14} fontWeight={700} fill={C.surface} fontFamily="var(--font-geist-mono), monospace">
                {target[i]}
              </text>
            </g>
          );
        })}

        {/* truth table */}
        <g fontFamily="var(--font-geist-mono), monospace" fontSize={12.5}>
          {["x₁", "x₂", "want", "gets"].map((h, j) => (
            <text key={h} x={cols[j]} y={PLOT.t + 30} fill={C.ink3} textAnchor="middle" fontSize={11}>
              {h}
            </text>
          ))}
          <line x1={TX - 16} x2={cols[3] + 22} y1={PLOT.t + 40} y2={PLOT.t + 40} stroke={C.lineStrong} />
          {CORNERS.map(([a, c], i) => {
            const ry = PLOT.t + 66 + i * 34;
            const ok = out[i] === target[i];
            return (
              <g key={i}>
                <text x={cols[0]} y={ry} textAnchor="middle" fill={C.ink2}>
                  {a}
                </text>
                <text x={cols[1]} y={ry} textAnchor="middle" fill={C.ink2}>
                  {c}
                </text>
                <text x={cols[2]} y={ry} textAnchor="middle" fill={target[i] ? C.b : C.a} fontWeight={600}>
                  {target[i]}
                </text>
                <text x={cols[3]} y={ry} textAnchor="middle" fill={ok ? C.good : C.bad} fontWeight={600}>
                  {out[i]} {ok ? "✓" : "✗"}
                </text>
              </g>
            );
          })}
          <text x={(TX + cols[3]) / 2} y={PLOT.t + 66 + 4 * 34 + 6} textAnchor="middle" fill={C.ink3} fontSize={11} fontFamily="var(--font-geist-sans), sans-serif">
            {gate} gate
          </text>
        </g>
      </svg>
    </VizFrame>
  );
}
