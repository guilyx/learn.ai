"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Readout, Segmented, Slider, VizButton, VizFrame } from "@/components/viz/kit";
import { rng } from "@/lib/data";
import { C } from "@/lib/palette";
import { generate } from "./corpus";

/**
 * Same tiny model, two ways of choosing. Greedy always takes the top word
 * and falls into a loop. Sampling rolls weighted dice and wanders.
 */

const PROMPTS = ["the cat", "the dog", "the bird", "the mouse"];
const STEPS = 30;

/** Earliest point after which the text repeats with some period. */
function findLoop(s: string[], from: number) {
  let best: { start: number; period: number } | null = null;
  for (let P = 2; P <= 12; P++) {
    let start = s.length - P;
    while (start - 1 >= from && s[start - 1] === s[start - 1 + P]) start--;
    // need at least one full repeat after the first cycle
    if (s.length - start >= 2 * P && (!best || start + P < best.start + best.period)) best = { start, period: P };
  }
  return best;
}

function Words({ tokens, promptLen, loopFrom, color }: { tokens: string[]; promptLen: number; loopFrom?: number; color: string }) {
  return (
    <p className="font-mono text-[14px] leading-7">
      {tokens.map((t, i) => {
        const isPrompt = i < promptLen;
        const looped = loopFrom !== undefined && i >= loopFrom;
        return (
          <span key={i}>
            {t === "." || i === 0 ? "" : " "}
            <span
              className={clsx(looped && "underline decoration-2 underline-offset-4")}
              style={{ color: isPrompt ? C.a : color, textDecorationColor: looped ? C.b : undefined }}
            >
              {t}
            </span>
          </span>
        );
      })}
    </p>
  );
}

export function GreedyVsSampled({ initialContext = 1 }: { initialContext?: number }) {
  const [pi, setPi] = useState(0);
  const [n, setN] = useState(Number(initialContext));
  const [T, setT] = useState(1);
  const [seed, setSeed] = useState(1);

  const prompt = PROMPTS[pi].split(" ");
  const greedy = useMemo(() => generate(prompt, n, STEPS), [pi, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const sampled = useMemo(() => generate(prompt, n, STEPS, rng(seed * 7919 + pi * 31 + n), T), [pi, n, T, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const loop = findLoop(greedy, prompt.length);
  const distinct = (ts: string[]) => new Set(ts.slice(prompt.length).filter((t) => t !== ".")).size;

  return (
    <VizFrame
      title="Greedy vs. sampled"
      hint="Sample again a few times"
      readouts={
        <>
          <Readout label="different words · greedy" value={distinct(greedy)} color={C.b} />
          <Readout label="different words · sampled" value={distinct(sampled)} color={C.signal} />
        </>
      }
      controls={
        <>
          <Segmented
            label="Start with"
            value={pi}
            onChange={setPi}
            options={PROMPTS.map((p, i) => ({ value: i, label: p }))}
          />
          <Segmented
            label="Context the model looks at"
            value={n}
            onChange={setN}
            options={[
              { value: 1, label: "1 word" },
              { value: 2, label: "2 words" },
              { value: 3, label: "3 words" },
            ]}
          />
          <Slider label="Temperature (sampled side)" value={T} min={0.2} max={2} step={0.1} onChange={setT} format={(v) => v.toFixed(1)} color={C.grad} />
          <div className="flex items-end">
            <VizButton variant="primary" onClick={() => setSeed((s) => s + 1)}>
              Sample again
            </VizButton>
          </div>
        </>
      }
      caption="Both columns use the same counting model from the last lesson. Only the way the next word is chosen differs."
    >
      <div className="grid gap-3 p-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-bg/40 p-4">
          <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">Greedy · always the top word</p>
          <Words tokens={greedy} promptLen={prompt.length} loopFrom={loop ? loop.start + loop.period : undefined} color={C.ink} />
          {loop && (
            <p className="mt-2 text-xs text-data-b">
              Stuck: repeats every {loop.period} tokens. Press “Sample again”: this side never changes.
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-bg/40 p-4">
          <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">Sampled · weighted dice, T = {T.toFixed(1)}</p>
          <Words tokens={sampled} promptLen={prompt.length} color={C.signal} />
          <p className="mt-2 text-xs text-ink-3">Roll #{seed}. Every roll gives a different text.</p>
        </div>
      </div>
    </VizFrame>
  );
}
