"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Slider, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { bce, sigmoid } from "./shared";

/**
 * One feature, one sigmoid. w sets how steep the curve is, b slides it left
 * and right. The point where it crosses 50% is the model's dividing line.
 */

const W = 560;
const H = 340;
const M = { l: 52, r: 20, t: 22, b: 50 };

// Number of "suspicious words" (free, win, claim, …) in 35 messages.
const HAM = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6];
const SPAM = [2, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9, 10];

type Dot = { x: number; label: 0 | 1; dx: number };

function makeDots(): Dot[] {
  const out: Dot[] = [];
  for (const [arr, label] of [
    [HAM, 0],
    [SPAM, 1],
  ] as const) {
    const counts = new Map<number, number>();
    arr.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
    const seen = new Map<number, number>();
    for (const v of arr) {
      const k = counts.get(v)!;
      const i = seen.get(v) ?? 0;
      seen.set(v, i + 1);
      out.push({ x: v, label, dx: (i - (k - 1) / 2) * 0.2 });
    }
  }
  return out;
}

export function SigmoidFit({ initialW = 1, initialB = 0 }: { initialW?: number; initialB?: number }) {
  const dots = useMemo(makeDots, []);
  const [w, setW] = useState(Number(initialW));
  const [b, setB] = useState(Number(initialB));
  const [fitting, setFitting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const steps = useRef(0);

  const x = scaleLinear([-0.6, 10.6], [M.l, W - M.r]);
  const y = scaleLinear([-0.1, 1.1], [H - M.b, M.t]);

  const ps = dots.map((d) => sigmoid(w * d.x + b));
  const ys = dots.map((d) => d.label);
  const loss = bce(ps, ys);
  const correct = dots.filter((d, i) => (ps[i] > 0.5 ? 1 : 0) === d.label).length;
  const mid = Math.abs(w) > 1e-6 ? -b / w : NaN;
  const midIn = Number.isFinite(mid) && mid > -0.6 && mid < 10.6;

  // Gradient descent on cross-entropy, a few hundred tiny steps per frame.
  useAnimationFrame(() => {
    let ww = w;
    let bb = b;
    let gw = 0;
    let gb = 0;
    for (let s = 0; s < 80; s++) {
      gw = 0;
      gb = 0;
      for (const d of dots) {
        const e = sigmoid(ww * d.x + bb) - d.label;
        gw += e * d.x;
        gb += e;
      }
      gw /= dots.length;
      gb /= dots.length;
      ww -= 0.05 * gw;
      bb -= 0.05 * gb;
    }
    steps.current += 80;
    setW(ww);
    setB(bb);
    if (Math.hypot(gw, gb) < 2e-4 || steps.current > 12000) setFitting(false);
  }, fitting && inView);

  const curve = Array.from({ length: 141 }, (_, i) => {
    const v = -0.6 + (i / 140) * 11.2;
    return `${i ? "L" : "M"}${x(v).toFixed(1)},${y(sigmoid(w * v + b)).toFixed(1)}`;
  }).join(" ");

  // which side of the midpoint is "flagged as spam"
  const flagLeft = w < 0;

  return (
    <VizFrame
      title="Fit a sigmoid to messages"
      hint="Move w and b"
      readouts={
        <>
          <Readout label="50% point" value={midIn ? `${mid.toFixed(1)} words` : "off the chart"} color={C.signal} />
          <Readout label="sorted right" value={`${correct}/${dots.length}`} color={C.ink} />
          <Readout label="loss" value={loss.toFixed(3)} color={C.b} />
        </>
      }
      controls={
        <>
          <Slider label="w (steepness)" value={w} min={-1} max={3} step={0.01} onChange={(v) => (setFitting(false), setW(v))} />
          <Slider label="b (shift)" value={b} min={-12} max={4} step={0.05} onChange={(v) => (setFitting(false), setB(v))} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton
              variant="primary"
              onClick={() => {
                steps.current = 0;
                setFitting((f) => !f);
              }}
            >
              {fitting ? "Pause" : "Fit it for me"}
            </VizButton>
            <VizButton
              onClick={() => {
                setFitting(false);
                setW(Number(initialW));
                setB(Number(initialB));
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption="Each dot is a message, placed by how many suspicious words it contains. Spam sits on the top row, real messages on the bottom. The curve is the model's probability of spam."
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="A sigmoid curve fitted to messages by number of suspicious words">
          {midIn && (
            <rect
              x={flagLeft ? x(-0.6) : x(mid)}
              y={M.t}
              width={flagLeft ? x(mid) - x(-0.6) : x(10.6) - x(mid)}
              height={H - M.t - M.b}
              fill={withAlpha(C.b, 0.07)}
            />
          )}
          <Axes x={x} y={y} xLabel="suspicious words in the message" yLabel="P(spam)" xTicks={[0, 2, 4, 6, 8, 10]} yTicks={[0, 0.5, 1]} />
          <line x1={x(-0.6)} x2={x(10.6)} y1={y(0.5)} y2={y(0.5)} stroke={C.ink3} strokeOpacity={0.4} strokeDasharray="3 5" />
          {midIn && (
            <>
              <line x1={x(mid)} x2={x(mid)} y1={M.t} y2={H - M.b} stroke={C.signal} strokeOpacity={0.7} strokeDasharray="5 4" strokeWidth={1.5} />
              <text x={x(mid) + (flagLeft ? -6 : 6)} y={M.t + 12} fontSize={11} fill={C.b} textAnchor={flagLeft ? "end" : "start"}>
                flagged as spam
              </text>
            </>
          )}
          <path d={curve} fill="none" stroke={C.signal} strokeWidth={3} strokeLinecap="round" />
          {dots.map((d, i) => {
            const wrong = (ps[i] > 0.5 ? 1 : 0) !== d.label;
            const cx = x(d.x + d.dx);
            const cy = y(d.label);
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={6} fill={d.label ? C.b : C.a} stroke={C.surface} strokeWidth={1.5} />
                {wrong && <circle cx={cx} cy={cy} r={10} fill="none" stroke={C.bad} strokeWidth={1.5} strokeDasharray="2 3" />}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.b, label: "spam" },
            { color: C.a, label: "not spam" },
            { color: C.signal, label: "model: P(spam)", shape: "line" },
            { color: C.bad, label: "sorted wrong" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
