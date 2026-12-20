"use client";

import { useRef, useState } from "react";
import { Readout, Segmented, Slider, VizFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix, withAlpha } from "@/lib/palette";

/**
 * One artificial neuron, opened up. Inputs flow along weighted wires into a sum,
 * the sum goes through an activation, and out comes a single number.
 * Wire thickness = weight size. Colour = whether it pushes the total up or down.
 */

const W = 560;
const H = 300;
const IN_X = 104;
const IN_Y = [62, 150, 238];
const SUM = { x: 290, y: 150, r: 30 };
const ACT = { x: 370, y: 115, s: 70 };
const OUT = { x: 506, y: 150, r: 26 };

type Act = "step" | "sigmoid";
const f = (a: Act, z: number) => (a === "step" ? (z > 0 ? 1 : 0) : 1 / (1 + Math.exp(-z)));

const DEFAULT = {
  names: ["sunny", "free time", "tired"],
  x: [0.8, 1, 0.3],
  w: [1.5, 2, -2.5],
  b: -1,
};

const num = (v: number, d = 1) => (v < 0 ? `−${Math.abs(v).toFixed(d)}` : v.toFixed(d));

export function NeuronDiagram({ activation = "sigmoid", output = "go for a run?" }: { activation?: Act; output?: string }) {
  const [xs, setXs] = useState(DEFAULT.x);
  const [ws, setWs] = useState(DEFAULT.w);
  const [b, setB] = useState(DEFAULT.b);
  const [act, setAct] = useState<Act>(activation);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();
  const animate = inView && !reduced;

  const contrib = xs.map((v, i) => v * ws[i]);
  const z = contrib.reduce((s, v) => s + v, 0) + b;
  const out = f(act, z);

  const wire = (c: number) => (c > 0.001 ? C.signal : c < -0.001 ? C.a : C.ink3);
  const flow = (c: number) => (Math.abs(c) < 0.02 ? undefined : `dash ${Math.max(0.25, 1.4 - Math.abs(c) * 0.45)}s linear infinite`);

  // activation mini-plot
  const zr = 6;
  const ax = (v: number) => ACT.x + ((Math.max(-zr, Math.min(zr, v)) + zr) / (2 * zr)) * ACT.s;
  const ay = (v: number) => ACT.y + ACT.s - 8 - v * (ACT.s - 16);
  const actPath =
    act === "step"
      ? `M${ax(-zr)},${ay(0)} L${ax(0)},${ay(0)} L${ax(0)},${ay(1)} L${ax(zr)},${ay(1)}`
      : Array.from({ length: 41 }, (_, i) => {
          const v = -zr + (i / 40) * 2 * zr;
          return `${i ? "L" : "M"}${ax(v).toFixed(1)},${ay(f("sigmoid", v)).toFixed(1)}`;
        }).join(" ");

  const setAt = (arr: number[], i: number, v: number) => arr.map((a, j) => (j === i ? v : a));

  return (
    <VizFrame
      title="Inside one neuron"
      hint="Change the inputs and weights"
      readouts={
        <>
          <Readout label="weighted sum z" value={num(z, 2)} color={C.ink} />
          <Readout label={output} value={act === "step" ? (out ? "yes (1)" : "no (0)") : out.toFixed(2)} color={C.signal} big />
        </>
      }
      controls={
        <>
          {DEFAULT.names.map((n, i) => (
            <Slider key={`x${i}`} label={`input: ${n}`} value={xs[i]} min={0} max={1} step={0.05} color={C.a} onChange={(v) => setXs((a) => setAt(a, i, v))} />
          ))}
          {DEFAULT.names.map((n, i) => (
            <Slider key={`w${i}`} label={`weight on “${n}”`} value={ws[i]} min={-3} max={3} step={0.1} onChange={(v) => setWs((a) => setAt(a, i, v))} format={(v) => num(v)} />
          ))}
          <Slider label="bias b" value={b} min={-3} max={3} step={0.1} onChange={setB} format={(v) => num(v)} />
          <Segmented
            label="Activation"
            value={act}
            onChange={setAct}
            options={[
              { value: "step", label: "Step (yes/no)" },
              { value: "sigmoid", label: "Sigmoid" },
            ]}
          />
        </>
      }
      caption={
        <span className="font-mono text-[12.5px] text-ink-2">
          z = {xs.map((v, i) => `${ws[i] < 0 ? `(${num(ws[i])})` : num(ws[i])}×${v.toFixed(2)}`).join(" + ")} + {b < 0 ? `(${num(b)})` : num(b)} = {num(z, 2)} → {act === "step" ? `step(z) = ${out}` : `σ(z) = ${out.toFixed(2)}`}
        </span>
      }
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Diagram of one neuron: inputs, weights, sum, activation and output">
          {/* input wires */}
          {IN_Y.map((yy, i) => {
            const c = contrib[i];
            const width = 1.5 + Math.min(3, Math.abs(ws[i])) * 1.8;
            const midX = (IN_X + SUM.x) / 2;
            const midY = (yy + SUM.y) / 2;
            return (
              <g key={i}>
                <line x1={IN_X} y1={yy} x2={SUM.x} y2={SUM.y} stroke={wire(ws[i])} strokeOpacity={0.22} strokeWidth={width} strokeLinecap="round" />
                <line
                  x1={IN_X}
                  y1={yy}
                  x2={SUM.x}
                  y2={SUM.y}
                  stroke={wire(c)}
                  strokeWidth={Math.max(1.5, width - 1)}
                  strokeDasharray="4 10"
                  strokeLinecap="round"
                  style={{ animation: animate ? flow(c) : undefined }}
                  opacity={Math.abs(c) < 0.02 ? 0 : 0.95}
                />
                <g transform={`translate(${midX} ${midY - 2})`}>
                  <rect x={-27} y={-12} width={54} height={23} rx={11.5} fill={C.surface2} stroke={C.lineStrong} />
                  <text y={4.5} textAnchor="middle" fontSize={13} fill={wire(ws[i])} fontFamily="var(--font-geist-mono), monospace">
                    ×{num(ws[i])}
                  </text>
                </g>
              </g>
            );
          })}

          {/* bias */}
          <line x1={SUM.x} y1={40} x2={SUM.x} y2={SUM.y - SUM.r} stroke={wire(b)} strokeWidth={2} strokeOpacity={0.6} strokeDasharray="3 4" />
          <g transform={`translate(${SUM.x} 30)`}>
            <rect x={-38} y={-13} width={76} height={25} rx={12.5} fill={C.surface2} stroke={C.lineStrong} />
            <text y={4.5} textAnchor="middle" fontSize={13} fill={C.ink2} fontFamily="var(--font-geist-mono), monospace">
              b {num(b)}
            </text>
          </g>

          {/* inputs */}
          {IN_Y.map((yy, i) => (
            <g key={i} transform={`translate(${IN_X} ${yy})`}>
              <circle r={23} fill={mix(C.a, 0.12 + 0.5 * xs[i])} stroke={C.a} strokeWidth={1.5} />
              <text y={5} textAnchor="middle" fontSize={14} fill={C.ink} fontFamily="var(--font-geist-mono), monospace">
                {xs[i].toFixed(2)}
              </text>
              <text x={-31} y={5} textAnchor="end" fontSize={13.5} fill={C.ink2}>
                {DEFAULT.names[i]}
              </text>
            </g>
          ))}

          {/* sum */}
          <line x1={SUM.x + SUM.r} y1={SUM.y} x2={ACT.x} y2={SUM.y} stroke={C.ink3} strokeWidth={2} />
          <line
            x1={SUM.x + SUM.r}
            y1={SUM.y}
            x2={ACT.x}
            y2={SUM.y}
            stroke={wire(z)}
            strokeWidth={2}
            strokeDasharray="4 10"
            style={{ animation: animate ? flow(z) : undefined }}
          />
          <circle cx={SUM.x} cy={SUM.y} r={SUM.r} fill={C.surface2} stroke={C.ink2} strokeWidth={1.5} />
          <text x={SUM.x} y={SUM.y - 4} textAnchor="middle" fontSize={16} fill={C.ink}>
            Σ
          </text>
          <text x={SUM.x} y={SUM.y + 15} textAnchor="middle" fontSize={12.5} fill={C.ink2} fontFamily="var(--font-geist-mono), monospace">
            {num(z, 2)}
          </text>

          {/* activation */}
          <rect x={ACT.x} y={ACT.y} width={ACT.s} height={ACT.s} rx={12} fill={C.surface2} stroke={C.lineStrong} />
          <line x1={ax(0)} x2={ax(0)} y1={ACT.y + 6} y2={ACT.y + ACT.s - 6} stroke={C.lineStrong} />
          <path d={actPath} fill="none" stroke={C.signal} strokeWidth={2} />
          <circle cx={ax(z)} cy={ay(out)} r={4} fill={C.ink} />
          <text x={ACT.x + ACT.s / 2} y={ACT.y + ACT.s + 17} textAnchor="middle" fontSize={12.5} fill={C.ink3}>
            {act === "step" ? "step" : "sigmoid"}
          </text>

          {/* output */}
          <line x1={ACT.x + ACT.s} y1={SUM.y} x2={OUT.x - OUT.r} y2={SUM.y} stroke={C.ink3} strokeWidth={2} />
          <line
            x1={ACT.x + ACT.s}
            y1={SUM.y}
            x2={OUT.x - OUT.r}
            y2={SUM.y}
            stroke={C.signal}
            strokeWidth={2}
            strokeDasharray="4 10"
            opacity={out > 0.02 ? 1 : 0}
            style={{ animation: animate ? flow(out * 2) : undefined }}
          />
          <circle cx={OUT.x} cy={OUT.y} r={OUT.r + 8} fill={withAlpha(C.signal, 0.15 * out)} style={{ transition: "fill 200ms" }} />
          <circle cx={OUT.x} cy={OUT.y} r={OUT.r} fill={mix(C.signal, 0.1 + 0.75 * out)} stroke={C.signal} strokeWidth={1.5} style={{ transition: "fill 200ms" }} />
          <text x={OUT.x} y={OUT.y + 4.5} textAnchor="middle" fontSize={14} fill={out > 0.55 ? C.surface : C.ink} fontFamily="var(--font-geist-mono), monospace" fontWeight={600}>
            {act === "step" ? out : out.toFixed(2)}
          </text>
          <text x={OUT.x} y={OUT.y + OUT.r + 21} textAnchor="middle" fontSize={13} fill={C.ink2}>
            {output}
          </text>
        </svg>
      </div>
    </VizFrame>
  );
}
