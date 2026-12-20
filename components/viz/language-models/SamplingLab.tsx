"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { motion } from "motion/react";
import { Readout, Slider, VizButton, VizFrame, usePrefersReducedMotion } from "@/components/viz/kit";
import { rng } from "@/lib/data";
import { C } from "@/lib/palette";
import { pct, pick } from "./corpus";
import { ProbBars } from "./ProbBars";

/**
 * Temperature, top-k and top-p, live. The dashed outline is the model's
 * original distribution; the filled bar is what you actually sample from.
 * Numbers are illustrative, not from a real model.
 */

type Shape = { prompt: string; shape: string; probs: [string, number][] };

export const SAMPLING_PROMPTS: Shape[] = [
  {
    prompt: "The capital of France is",
    shape: "one clear winner",
    probs: [
      ["Paris", 0.8], ["a", 0.05], ["the", 0.04], ["known", 0.025], ["located", 0.02], ["not", 0.015],
      ["also", 0.012], ["home", 0.01], ["Lyon", 0.008], ["beautiful", 0.007], ["one", 0.005], ["banana", 0.0008],
    ],
  },
  {
    prompt: "I'd like a cup of",
    shape: "two strong options",
    probs: [
      ["tea", 0.46], ["coffee", 0.31], ["hot", 0.07], ["water", 0.045], ["cocoa", 0.035], ["soup", 0.02],
      ["milk", 0.015], ["warm", 0.012], ["sugar", 0.008], ["something", 0.006], ["kindness", 0.004], ["gravel", 0.0006],
    ],
  },
  {
    prompt: "My favourite colour is",
    shape: "many fair choices",
    probs: [
      ["blue", 0.22], ["green", 0.16], ["red", 0.13], ["purple", 0.11], ["black", 0.09], ["yellow", 0.07],
      ["orange", 0.055], ["pink", 0.05], ["white", 0.04], ["grey", 0.03], ["teal", 0.02], ["Tuesday", 0.002],
    ],
  },
];

/** Temperature → top-k → top-p, the order most libraries apply them. */
export function shapeDistribution(probs: [string, number][], T: number, k: number, p: number) {
  const logits = probs.map(([, q]) => Math.log(q));
  let w: number[];
  if (T <= 0.001) {
    const best = logits.indexOf(Math.max(...logits));
    w = logits.map((_, i) => (i === best ? 1 : 0));
  } else {
    const m = Math.max(...logits);
    w = logits.map((z) => Math.exp((z - m) / T));
  }
  const order = w.map((_, i) => i).sort((a, b) => w[b] - w[a]);
  const keep = new Set<number>();
  order.slice(0, k).forEach((i) => keep.add(i));
  // top-p on what survived top-k
  const sk = order.filter((i) => keep.has(i)).reduce((s, i) => s + w[i], 0);
  const nucleus = new Set<number>();
  let acc = 0;
  for (const i of order) {
    if (!keep.has(i)) break;
    nucleus.add(i);
    acc += w[i] / sk;
    if (acc >= p - 1e-9) break;
  }
  const total = [...nucleus].reduce((s, i) => s + w[i], 0);
  return probs.map(([token], i) => ({ token, p: nucleus.has(i) ? w[i] / total : 0, cut: !nucleus.has(i) }));
}

export function SamplingLab({
  initialPrompt = 1,
  show = "all",
}: {
  initialPrompt?: number;
  /** "temperature" hides the top-k and top-p sliders. */
  show?: "all" | "temperature";
}) {
  const full = show !== "temperature";
  const [pi, setPi] = useState(Number(initialPrompt));
  const [T, setT] = useState(1);
  const [k, setK] = useState(12);
  const [p, setP] = useState(1);
  const [rolls, setRolls] = useState(0);
  const [samples, setSamples] = useState<string[]>([]);
  const reduced = usePrefersReducedMotion();

  const src = SAMPLING_PROMPTS[pi];
  const shaped = useMemo(() => shapeDistribution(src.probs, T, k, p), [src, T, k, p]);
  const inPlay = shaped.filter((s) => !s.cut).length;
  const top = shaped.reduce((a, b) => (b.p > a.p ? b : a));
  const base = src.probs.reduce((s, [, q]) => s + q, 0);

  const reset = () => setSamples([]);
  const sample20 = () => {
    const r = rng(9001 + rolls * 131 + pi * 17);
    setSamples(Array.from({ length: 20 }, () => pick(shaped, r()).token));
    setRolls((n) => n + 1);
  };
  const tally = (t: string) => samples.filter((s) => s === t).length;

  return (
    <VizFrame
      title={full ? "Shaping the dice" : "Temperature"}
      hint="Move the sliders, then sample"
      readouts={
        <>
          {full && <Readout label="words still in play" value={`${inPlay} of ${shaped.length}`} color={C.ink} />}
          <Readout label="top word's chance" value={`${top.token} · ${pct(top.p)}`} color={C.signal} big />
        </>
      }
      controls={
        <>
          <Slider
            label="Temperature"
            value={T}
            min={0}
            max={2}
            step={0.05}
            onChange={(v) => (setT(v), reset())}
            format={(v) => (v === 0 ? "0 · greedy" : v.toFixed(2))}
            color={C.grad}
          />
          {full && (
            <Slider
              label="Top-k: keep the k likeliest"
              value={k}
              min={1}
              max={12}
              step={1}
              onChange={(v) => (setK(v), reset())}
              format={(v) => (v === 12 ? "off" : String(v))}
              color={C.grad}
            />
          )}
          {full && (
            <Slider
              label="Top-p: keep the likeliest until they add up to p"
              value={p}
              min={0.05}
              max={1}
              step={0.05}
              onChange={(v) => (setP(v), reset())}
              format={(v) => (v >= 1 ? "off" : v.toFixed(2))}
              color={C.grad}
            />
          )}
          <div className="flex flex-wrap items-end gap-2">
            <VizButton variant="primary" onClick={sample20}>
              Sample 20 times
            </VizButton>
            <VizButton
              onClick={() => {
                setT(1);
                setK(12);
                setP(1);
                reset();
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption="Dashed outline: the model's original probabilities. Filled bar: what you actually sample from after the settings. The numbers are made up for illustration; a real model scores every token in its vocabulary."
    >
      <div className="px-5 pt-4">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Prompt">
          {SAMPLING_PROMPTS.map((s, i) => (
            <button
              key={s.prompt}
              role="radio"
              aria-checked={i === pi}
              onClick={() => (setPi(i), reset())}
              className={clsx(
                "rounded-full border px-3 py-1 text-[12px] transition",
                i === pi ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-3 hover:text-ink",
              )}
            >
              <span className="font-mono">{s.prompt} …</span>
              <span className={clsx("ml-1.5", i === pi ? "text-bg/60" : "text-ink-3")}>{s.shape}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-4 pb-2">
        <ProbBars
          items={shaped.map((s, i) => ({
            token: s.token,
            p: s.p,
            ghost: src.probs[i][1] / base,
            cut: s.cut,
            note: samples.length ? <span className="text-grad-ink">{tally(s.token) ? `×${tally(s.token)}` : ""}</span> : undefined,
          }))}
          scaleMax={1}
          label="Next-token probabilities after temperature, top-k and top-p"
        />
      </div>

      <div className="mx-5 mb-5 min-h-16 rounded-2xl border border-line bg-bg/40 px-4 py-3">
        {samples.length ? (
          <>
            <p className="mb-2 text-xs text-ink-3">20 draws with these settings:</p>
            <div className="flex flex-wrap gap-1.5">
              {samples.map((s, i) => (
                <motion.span
                  key={`${rolls}-${i}`}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduced ? 0 : i * 0.03 }}
                  className="rounded-md border border-grad/40 bg-grad/10 px-2 py-0.5 font-mono text-[12px] text-grad-ink"
                >
                  {s}
                </motion.span>
              ))}
            </div>
          </>
        ) : (
          <p className="py-2 text-xs text-ink-3">Press “Sample 20 times” to roll the dice with these settings.</p>
        )}
      </div>
    </VizFrame>
  );
}
