"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { fallen, probRight, randomStart, rng, step } from "./cartpole";
import { mono } from "./Scene";
import { TRAINED_W } from "./trained";

/**
 * A slice of the cart-pole's state space: angle across, spin up. Dots are the states that
 * 40 episodes of random pushing passed through. Chop the slice into boxes (a table) and most
 * boxes stay empty; switch to a network and every point gets an answer.
 */

const W = 560;
const H = 380;
const M = { l: 62, r: 16, t: 16, b: 52 };
const A_MAX = 12; // degrees
const S_MAX = 120; // degrees per second
const HEAT = 56;

type Mode = "table" | "network";
const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

function randomVisits(episodes: number, seed: number) {
  const rand = rng(seed);
  const pts: { x: number; v: number; a: number; s: number }[] = [];
  for (let e = 0; e < episodes; e++) {
    let s = randomStart(rand);
    while (!fallen(s)) {
      pts.push({ x: s[0], v: s[1], a: deg(s[2]), s: deg(s[3]) });
      s = step(s, rand() < 0.5 ? 1 : 0);
    }
  }
  return pts;
}

export function StateGrid({ initialMode = "table", initialBins = 10, allowNetwork = true }: { initialMode?: Mode; initialBins?: number; allowNetwork?: boolean }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [bins, setBins] = useState(Number(initialBins));
  const [probe, setProbe] = useState({ a: 4, s: -30 });
  const svg = useRef<SVGSVGElement>(null);
  const pts = useMemo(() => randomVisits(40, 5), []);

  const x = scaleLinear([-A_MAX, A_MAX], [M.l, W - M.r]);
  const y = scaleLinear([-S_MAX, S_MAX], [H - M.b, M.t]);
  const { handlers, dragging } = useSvgDrag(svg, (p) => setProbe({ a: clamp(x.invert(p.x), -A_MAX, A_MAX), s: clamp(y.invert(p.y), -S_MAX, S_MAX) }));

  const cellOf = (a: number, s: number) => [
    clamp(Math.floor(((a + A_MAX) / (2 * A_MAX)) * bins), 0, bins - 1),
    clamp(Math.floor(((s + S_MAX) / (2 * S_MAX)) * bins), 0, bins - 1),
  ];

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of pts) {
      if (Math.abs(p.s) > S_MAX) continue;
      const [i, j] = cellOf(p.a, p.s);
      const k = `${i},${j}`;
      c.set(k, (c.get(k) ?? 0) + 1);
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, bins]);

  // the full four-number table: position ±2.4 m, speed ±3 m/s, angle ±12°, spin ±120°/s (as in the lesson's Python)
  const rows4 = useMemo(() => {
    const box = (v: number, lim: number) => clamp(Math.floor(((v + lim) / (2 * lim)) * bins), 0, bins - 1);
    return new Set(pts.map((p) => `${box(p.x, 2.4)},${box(p.v, 3)},${box(p.a, A_MAX)},${box(p.s, S_MAX)}`)).size;
  }, [pts, bins]);

  const heat = useMemo(() => {
    const out: { i: number; j: number; p: number }[] = [];
    for (let j = 0; j < HEAT; j++)
      for (let i = 0; i < HEAT; i++) {
        const a = -A_MAX + ((i + 0.5) / HEAT) * 2 * A_MAX;
        const s = -S_MAX + ((j + 0.5) / HEAT) * 2 * S_MAX;
        out.push({ i, j, p: probRight(TRAINED_W, [0, 0, rad(a), rad(s)]) });
      }
    return out;
  }, []);

  const [pi, pj] = cellOf(probe.a, probe.s);
  const probeCount = counts.get(`${pi},${pj}`) ?? 0;
  const pRight = probRight(TRAINED_W, [0, 0, rad(probe.a), rad(probe.s)]);
  const cw = (W - M.l - M.r) / bins;
  const ch = (H - M.t - M.b) / bins;
  const hw = (W - M.l - M.r) / HEAT;
  const hh = (H - M.t - M.b) / HEAT;
  // the P = 0.5 line: w2·angle + w3·spin = 0 (position and speed held at 0)
  const sOnLine = (a: number) => deg((-TRAINED_W[2] * rad(a)) / TRAINED_W[3]);

  return (
    <VizFrame
      title={mode === "table" ? "A table: one box per state" : "A network: one smooth function"}
      hint="Drag the ring"
      readouts={
        mode === "table" ? (
          <>
            <Readout label="rows in the full table" value={(bins ** 4).toLocaleString("en-GB")} color={C.violet} big />
            <Readout label="rows with any data" value={rows4.toLocaleString("en-GB")} color={C.a} />
            <Readout label="ring's box" value={probeCount ? `seen ${probeCount}×` : "never seen"} color={probeCount ? C.ink : C.bad} />
          </>
        ) : (
          <>
            <Readout label="numbers to learn" value="4 weights" color={C.signal} big />
            <Readout label="P(push right) at the ring" value={pRight.toFixed(2)} color={C.signal} />
          </>
        )
      }
      controls={
        <>
          {allowNetwork && (
            <Segmented<Mode>
              options={[
                { value: "table", label: "Table" },
                { value: "network", label: "Network" },
              ]}
              value={mode}
              onChange={setMode}
            />
          )}
          {mode === "table" && <Slider label="boxes per number" value={bins} min={2} max={30} step={1} onChange={setBins} format={(v) => String(v)} color={C.violet} />}
        </>
      }
      caption={
        mode === "table"
          ? "Dots: every state that 40 episodes of random pushing passed through (about 900 steps), drawn by angle and spin. The full table chops all four numbers. A table learns each row separately, so it knows nothing about the empty ones."
          : "The policy you'll train in the project: one neuron, four weights. Position and speed are held at 0. Darker means more likely to push right. It has an answer for every state, visited or not."
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="States of the cart-pole plotted by angle and spin">
        {mode === "network" &&
          heat.map((c) => (
            <rect
              key={`${c.i}-${c.j}`}
              x={M.l + c.i * hw}
              y={H - M.b - (c.j + 1) * hh}
              width={hw + 0.5}
              height={hh + 0.5}
              fill={mix(C.signal, 0.04 + 0.5 * c.p)}
              shapeRendering="crispEdges"
            />
          ))}
        {mode === "table" &&
          [...counts.keys()].map((k) => {
            const [i, j] = k.split(",").map(Number);
            return (
              <rect
                key={k}
                x={M.l + i * cw}
                y={H - M.b - (j + 1) * ch}
                width={cw}
                height={ch}
                fill={mix(C.violet, Math.min(0.32, 0.1 + 0.02 * (counts.get(k) ?? 0)))}
                shapeRendering="crispEdges"
              />
            );
          })}
        <Axes x={x} y={y} xLabel="angle of the pole (°)" yLabel="spin (°/s)" grid={false} xTicks={[-12, -6, 0, 6, 12]} yTicks={[-120, -60, 0, 60, 120]} />
        {mode === "table" &&
          Array.from({ length: bins + 1 }, (_, i) => (
            <g key={i} stroke={C.violet} strokeOpacity={0.28}>
              <line x1={M.l + i * cw} x2={M.l + i * cw} y1={M.t} y2={H - M.b} />
              <line y1={M.t + i * ch} y2={M.t + i * ch} x1={M.l} x2={W - M.r} />
            </g>
          ))}
        {mode === "network" && (
          <line x1={x(-A_MAX)} y1={y(sOnLine(-A_MAX))} x2={x(A_MAX)} y2={y(sOnLine(A_MAX))} stroke={C.signal} strokeWidth={2} strokeDasharray="6 4" />
        )}
        {pts.map((p, i) =>
          Math.abs(p.s) <= S_MAX ? <circle key={i} cx={x(p.a)} cy={y(p.s)} r={1.8} fill={C.a} opacity={mode === "table" ? 0.75 : 0.35} /> : null,
        )}
        {mode === "table" && (
          <rect x={M.l + pi * cw} y={H - M.b - (pj + 1) * ch} width={cw} height={ch} fill="none" stroke={C.signal} strokeWidth={2} />
        )}
        <g transform={`translate(${x(probe.a)} ${y(probe.s)})`} {...handlers}>
          <circle r={20} fill="transparent" />
          <circle r={dragging ? 11 : 9} fill="none" stroke={C.signal} strokeWidth={3} />
        </g>
        {mode === "network" && (
          <text x={x(A_MAX) - 6} y={y(sOnLine(A_MAX)) - 8} textAnchor="end" fontSize={11} fill={C.signal} fontFamily={mono}>
            P = 0.5
          </text>
        )}
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={
            mode === "table"
              ? [
                  { color: C.a, label: "a state visited by random play" },
                  { color: mix(C.violet, 0.3), label: "a box the table has data for" },
                ]
              : [
                  { color: mix(C.signal, 0.54), label: "likely to push right" },
                  { color: mix(C.signal, 0.06), label: "likely to push left" },
                  { color: C.signal, label: "P = 0.5", shape: "line" },
                ]
          }
        />
      </div>
    </VizFrame>
  );
}
