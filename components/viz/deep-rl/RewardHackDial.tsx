"use client";

import { useMemo, useState } from "react";
import { Axes, Legend, Readout, Slider, VizFrame, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { mono } from "./Scene";

/**
 * Reward hacking, computed exactly on a toy. Replies differ only in length (1–20 sentences).
 * People like about 6 best. The reward model was fitted to comparisons between short replies,
 * so it learned "longer is better". Optimising against it with a drift penalty has a closed
 * form: π(L) ∝ π₀(L) · exp(push × reward(L)). Push harder and the reward model's score keeps
 * rising while what people actually think peaks and then falls.
 */

const LENGTHS = Array.from({ length: 20 }, (_, i) => i + 1);
const START = (() => {
  const raw = LENGTHS.map((l) => Math.exp(-((l - 4) ** 2) / (2 * 1.5 ** 2)));
  const s = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / s);
})();
const QUALITY = LENGTHS.map((l) => 1 - ((l - 6) / 4) ** 2);
/** Reward model: SLOPE × length. Fitted in the lesson's Python cell (0.566 points per sentence). */
const SLOPE = 0.566;
const PUSH_MAX = 8;

function policy(push: number) {
  const raw = START.map((p, i) => p * Math.exp(push * SLOPE * LENGTHS[i]));
  const s = raw.reduce((a, b) => a + b, 0);
  const pi = raw.map((v) => v / s);
  const mean = (f: (i: number) => number) => pi.reduce((acc, p, i) => acc + p * f(i), 0);
  const kl = pi.reduce((acc, p, i) => acc + (p > 1e-12 ? p * Math.log(p / START[i]) : 0), 0);
  return { pi, length: mean((i) => LENGTHS[i]), rm: mean((i) => SLOPE * LENGTHS[i]), quality: mean((i) => QUALITY[i]), kl };
}

const W = 560;
const TH = 210;
const TM = { l: 64, r: 14, t: 22, b: 54 };
const SW = 280;
const SH = 200;
const SM = { l: 56, r: 14, t: 28, b: 50 };

export function RewardHackDial({ initialPush = 0 }: { initialPush?: number }) {
  const [push, setPush] = useState(Number(initialPush));
  const [lblRef, f] = useReadableFontSize<SVGGElement>(11, 20);
  const now = policy(push);
  const curve = useMemo(() => Array.from({ length: 81 }, (_, i) => ({ push: (i / 80) * PUSH_MAX, ...policy((i / 80) * PUSH_MAX) })), []);
  const best = curve.reduce((a, b) => (b.quality > a.quality ? b : a));

  const bx = scaleLinear([0.5, 20.5], [TM.l, W - TM.r]);
  const by = scaleLinear([0, 0.6], [TH - TM.b, TM.t]);
  const bw = (W - TM.l - TM.r) / 20;

  const sx = scaleLinear([0, PUSH_MAX], [SM.l, SW - SM.r]);
  const rmY = scaleLinear([2, 9], [SH - SM.b, SM.t]);
  const qY = scaleLinear([-4, 1], [SH - SM.b, SM.t]);
  const line = (ys: (c: (typeof curve)[number]) => number) => curve.map((c, i) => `${i ? "L" : "M"}${sx(c.push).toFixed(1)} ${ys(c).toFixed(1)}`).join(" ");

  return (
    <VizFrame
      title="Chasing the reward model"
      hint="Slide to push harder"
      readouts={
        <>
          <Readout label="average length" value={`${now.length.toFixed(1)} sentences`} />
          <Readout label="reward model says" value={now.rm.toFixed(2)} color={C.signal} />
          <Readout label="people say" value={now.quality.toFixed(2)} color={now.quality >= 0.6 ? C.a : C.bad} />
          <Readout label="drift (KL)" value={now.kl.toFixed(2)} color={C.violet} />
        </>
      }
      controls={<Slider label="how hard to push on the reward model" value={push} min={0} max={PUSH_MAX} step={0.1} onChange={setPush} format={(v) => v.toFixed(1)} />}
      caption={`A toy, computed exactly. Replies differ only in length, and people like about 6 sentences best. The reward model learned from comparisons of short replies, so it believes each extra sentence is worth ${SLOPE.toFixed(2)} points. What people think is best at a push of about ${best.push.toFixed(1)}.`}
    >
      <svg viewBox={`0 0 ${W} ${TH}`} className="w-full select-none" role="img" aria-label="How often the tuned model writes replies of each length">
        <g ref={lblRef} />
        <Axes x={bx} y={by} xLabel="reply length (sentences)" yLabel="share" xTicks={[1, 5, 10, 15, 20]} yTicks={[0, 0.3, 0.6]} grid={false} />
        {LENGTHS.map((l, i) => (
          <g key={l}>
            <rect x={bx(l) - bw * 0.4} y={by(Math.min(0.6, now.pi[i]))} width={bw * 0.8} height={by(0) - by(Math.min(0.6, now.pi[i]))} fill={mix(C.signal, 0.8)} rx={2} />
            <rect x={bx(l) - bw * 0.4} y={by(START[i])} width={bw * 0.8} height={by(0) - by(START[i])} fill="none" stroke={C.ink3} strokeDasharray="3 3" rx={2} />
          </g>
        ))}
        <line x1={bx(6)} x2={bx(6)} y1={by(0.6)} y2={by(0)} stroke={C.a} strokeWidth={2} strokeDasharray="5 4" />
        <text x={bx(6) + 6} y={by(0.6) + f} fontSize={f} fill={C.a} fontFamily={mono}>
          people like 6 best
        </text>
      </svg>
      <div className="grid border-t border-line sm:grid-cols-2">
        <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full select-none" role="img" aria-label="The reward model's score keeps rising as you push harder">
          <text x={SM.l} y={16} fontSize={12} fill={C.signal}>
            reward model's score
          </text>
          <Axes x={sx} y={rmY} xLabel="push" xTicks={[0, 4, 8]} yTicks={[2, 5, 8]} />
          <path d={line((c) => rmY(c.rm))} fill="none" stroke={C.signal} strokeWidth={2.2} />
          <circle cx={sx(push)} cy={rmY(now.rm)} r={5} fill={C.signal} stroke={C.surface} strokeWidth={1.5} />
        </svg>
        <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full select-none border-line sm:border-l" role="img" aria-label="What people think rises at first, then falls as you push harder">
          <text x={SM.l} y={16} fontSize={12} fill={C.a}>
            what people think
          </text>
          <Axes x={sx} y={qY} xLabel="push" xTicks={[0, 4, 8]} yTicks={[-4, -2, 0]} />
          <line x1={sx(best.push)} x2={sx(best.push)} y1={SM.t} y2={SH - SM.b} stroke={C.ink3} strokeDasharray="3 4" />
          <path d={line((c) => qY(Math.max(-4, c.quality)))} fill="none" stroke={C.a} strokeWidth={2.2} />
          <circle cx={sx(push)} cy={qY(Math.max(-4, now.quality))} r={5} fill={C.a} stroke={C.surface} strokeWidth={1.5} />
        </svg>
      </div>
      <div className="px-5 py-3">
        <Legend
          items={[
            { color: mix(C.signal, 0.8), label: "replies from the tuned model" },
            { color: C.ink3, label: "the starting model (dashed)", shape: "line" },
            { color: C.a, label: "the length people like best", shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
