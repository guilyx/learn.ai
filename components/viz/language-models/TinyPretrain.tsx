"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { Axes, Readout, Segmented, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { ProbBars } from "./ProbBars";
import { BEST_LOSS, N_PAIRS, START_LOSS, V, lossOf, newWeights, topNext, trainStep, writeSample } from "./tinyModel";

/**
 * Pre-training in miniature. A V×V table of logits learns next-word
 * prediction on the pets corpus by gradient descent. Watch the loss fall
 * and the writing go from word salad to something sentence-shaped.
 */

const MAX_STEPS = 400;
const W_ = 560;
const H_ = 250;
const M = { l: 52, r: 16, t: 16, b: 42 };
const PROBES = ["the", "cat", "drank", "sat"];
const RATES = [
  { value: 5, label: "5 · timid" },
  { value: 20, label: "20 · steady" },
  { value: 100, label: "100 · wild" },
];

export function TinyPretrain({ initialRate = 20 }: { initialRate?: number }) {
  const W = useRef(newWeights());
  const losses = useRef<number[]>([START_LOSS]);
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const [lr, setLr] = useState(Number(initialRate));
  const [probe, setProbe] = useState("the");
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);

  const steps = losses.current.length - 1;
  const done = steps >= MAX_STEPS;

  const advance = (k: number) => {
    for (let i = 0; i < k && losses.current.length - 1 < MAX_STEPS; i++) {
      trainStep(W.current, lr);
      losses.current.push(lossOf(W.current));
    }
    setTick((t) => t + 1);
  };

  useAnimationFrame(() => {
    if (losses.current.length - 1 >= MAX_STEPS) {
      setRunning(false);
      return;
    }
    advance(1);
  }, running && inView);

  const reset = () => {
    W.current = newWeights();
    losses.current = [START_LOSS];
    setRunning(false);
    setTick((t) => t + 1);
  };

  const x = scaleLinear([0, MAX_STEPS], [M.l, W_ - M.r]);
  const y = scaleLinear([0, 4], [H_ - M.b, M.t]);
  const path = losses.current.map((l, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(Math.min(4, l)).toFixed(1)}`).join(" ");
  const loss = losses.current[losses.current.length - 1];
  const sample = writeSample(W.current);
  const bars = topNext(W.current, probe, 5);
  const ln = { start: START_LOSS, best: BEST_LOSS };

  return (
    <VizFrame
      title="Pre-training, in miniature"
      hint={steps === 0 ? "Press Train" : done ? "Try another learning rate" : "Watch the writing change"}
      readouts={
        <>
          <Readout label="step" value={`${steps} / ${MAX_STEPS}`} color={C.ink} />
          <Readout label="loss" value={loss.toFixed(2)} color={C.b} big />
          <Readout label="knobs" value={`${V}×${V} = ${(V * V).toLocaleString("en-GB")}`} color={C.violet} />
        </>
      }
      controls={
        <>
          <Segmented
            label="Learning rate"
            value={lr}
            onChange={(v) => {
              setLr(v);
              reset();
            }}
            options={RATES}
          />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton variant="primary" onClick={() => setRunning((r) => !r)} disabled={done}>
              {running ? "Pause" : steps === 0 ? "Train ▸" : "Resume ▸"}
            </VizButton>
            <VizButton onClick={() => advance(10)} disabled={done || running}>
              +10 steps
            </VizButton>
            <VizButton onClick={reset}>Reset</VizButton>
          </div>
        </>
      }
      caption={`Every step: predict the next word at all ${N_PAIRS} positions in the text, measure the loss, nudge every knob downhill. The same loop, at vastly larger scale, is how a real LLM is pre-trained.`}
    >
      <div ref={box}>
        <svg viewBox={`0 0 ${W_} ${H_}`} className="w-full" role="img" aria-label={`Training loss over ${steps} steps, now ${loss.toFixed(2)}`}>
          <Axes x={x} y={y} xLabel="training step" yLabel="loss" yTicks={[0, 1, 2, 3, 4]} xTicks={[0, 100, 200, 300, 400]} />
          <line x1={x(0)} x2={x(MAX_STEPS)} y1={y(ln.start)} y2={y(ln.start)} stroke={C.ink3} strokeDasharray="4 5" />
          <text x={x(MAX_STEPS) - 4} y={y(ln.start) - 7} textAnchor="end" fontSize={13} fill={C.ink3}>
            guessing at random ({ln.start.toFixed(2)})
          </text>
          <line x1={x(0)} x2={x(MAX_STEPS)} y1={y(ln.best)} y2={y(ln.best)} stroke={C.signal} strokeOpacity={0.6} strokeDasharray="4 5" />
          <text x={x(MAX_STEPS) - 4} y={y(ln.best) + 17} textAnchor="end" fontSize={13} fill={C.signal}>
            best a 1-word model can do ({ln.best.toFixed(2)})
          </text>
          <path d={path} fill="none" stroke={C.b} strokeWidth={2.5} strokeLinejoin="round" />
          <circle cx={x(steps)} cy={y(Math.min(4, loss))} r={4.5} fill={C.b} stroke={C.surface} strokeWidth={2} />
        </svg>
      </div>

      <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-bg/40 p-4">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">It writes</p>
          <p className="font-mono text-[14px] leading-7 text-signal" aria-live="off">
            {sample.map((t, i) => (
              <span key={i}>
                {t === "." || i === 0 ? "" : " "}
                <span style={{ color: i === 0 ? C.a : undefined }}>{t}</span>
              </span>
            ))}
          </p>
          <p className="mt-2 text-[11px] text-ink-3">Same dice rolls every time, so only the training changes the text.</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg/40 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">After</span>
            {PROBES.map((w) => (
              <button
                key={w}
                onClick={() => setProbe(w)}
                aria-pressed={probe === w}
                className={clsx(
                  "rounded-md border px-2 py-0.5 font-mono text-[12px] transition",
                  probe === w ? "border-data-a bg-data-a/15 text-ink" : "border-line-strong text-ink-3 hover:text-ink",
                )}
              >
                {w}
              </button>
            ))}
          </div>
          <ProbBars items={bars} scaleMax={1} compact label={`Predicted next words after ${probe}`} />
        </div>
      </div>
    </VizFrame>
  );
}
