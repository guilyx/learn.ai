"use client";

import { useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Readout, Slider, VizButton, VizFrame } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { distFor, pct } from "./corpus";
import { ProbBars, TokenChip } from "./ProbBars";

/**
 * Guess the next word, then see what a tiny counting model thinks.
 * The context slider shows why more context helps, until the exact
 * context has never been seen.
 */

const PROMPTS = [
  { text: "the dog drank the", options: ["ball", "cat", "cheese", "milk", "tree", "water"] },
  { text: "the bird sang in the", options: ["box", "cat", "mat", "park", "tree", "water"] },
  { text: "the mouse ate the", options: ["ball", "bone", "cat", "cheese", "fish", "seeds"] },
  { text: "the sun is", options: ["asleep", "happy", "small", "soft", "the", "warm"] },
  { text: "the mouse drank the", options: ["cat", "cheese", "hole", "milk", "tree", "water"] },
];

export function NextTokenGame({ initialContext = 2 }: { initialContext?: number }) {
  const [pi, setPi] = useState(0);
  const [n, setN] = useState(Number(initialContext));
  const [guesses, setGuesses] = useState<Record<number, string>>({});

  const prompt = PROMPTS[pi];
  const words = prompt.text.split(" ");
  const guess = guesses[pi] ?? null;
  const dist = distFor(words, n);
  const top = dist?.slice(0, 6) ?? [];
  const guessP = guess && dist ? (dist.find((d) => d.token === guess)?.p ?? 0) : null;
  const total = dist?.reduce((s, d) => s + d.count, 0) ?? 0;

  return (
    <VizFrame
      title="Guess the next word"
      hint={guess ? "Change the context length" : "Pick your guess"}
      readouts={
        <>
          <Readout label="context" value={`last ${n} word${n === 1 ? "" : "s"}`} color={C.a} />
          {guess && <Readout label="your guess" value={`${guess} · ${guessP === null ? "–" : pct(guessP)}`} color={C.grad} />}
          {guess && <Readout label="model's top pick" value={top[0]?.token ?? "no idea"} color={C.signal} big />}
        </>
      }
      controls={
        <>
          <Slider
            label="Words of context the model looks at"
            value={n}
            min={1}
            max={3}
            step={1}
            onChange={setN}
            format={(v) => `${v}`}
            color={C.a}
          />
          <div className="flex items-end gap-2">
            <VizButton onClick={() => setPi((i) => (i + 1) % PROMPTS.length)}>Next sentence →</VizButton>
          </div>
        </>
      }
      caption="The model's only knowledge: in its 38 training sentences, which word came after these context words, and how often."
    >
      <div className="px-5 pt-4">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Sentence">
          {PROMPTS.map((p, i) => (
            <button
              key={p.text}
              role="radio"
              aria-checked={i === pi}
              onClick={() => setPi(i)}
              className={clsx(
                "rounded-full border px-3 py-1 font-mono text-[12px] transition",
                i === pi ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-3 hover:text-ink",
              )}
            >
              {p.text} …{guesses[i] ? " ✓" : ""}
            </button>
          ))}
        </div>

        {/* the sentence */}
        <div className="mt-6 flex flex-wrap items-center gap-1.5" aria-label={`Sentence: ${prompt.text} blank`}>
          {words.map((w, i) => {
            const inContext = i >= words.length - n;
            return <TokenChip key={`${pi}-${i}`} token={w} color={C.a} strong={inContext} dim={!inContext} />;
          })}
          <span
            className="inline-flex h-7 min-w-14 items-center justify-center rounded-md border border-dashed px-2 font-mono text-[13px]"
            style={{ borderColor: guess ? C.grad : C.signal, color: guess ? C.grad : C.signal }}
          >
            {guess ?? "?"}
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-3">
          <span className="text-data-a">Blue</span> words are the context the model can see.
        </p>

        {/* guess chips */}
        <p className="mt-5 mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">Your guess</p>
        <div className="flex flex-wrap gap-2">
          {prompt.options.map((o) => (
            <button
              key={o}
              onClick={() => setGuesses((g) => ({ ...g, [pi]: o }))}
              aria-pressed={guess === o}
              className={clsx(
                "h-9 rounded-full border px-4 font-mono text-[13px] transition",
                guess === o ? "border-grad bg-grad/15 text-grad-ink" : "border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink",
              )}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      {/* the model's answer */}
      <div className="mx-5 my-5 min-h-48 rounded-2xl border border-line bg-bg/40 p-4">
        <AnimatePresence mode="wait" initial={false}>
          {!guess ? (
            <motion.div
              key="locked"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid h-40 place-items-center text-center text-sm text-ink-3"
            >
              <span>
                <span className="mb-3 block space-y-2" aria-hidden>
                  {[0.8, 0.55, 0.35].map((w, i) => (
                    <span key={i} className="mx-auto block h-2.5 rounded-full bg-surface-3" style={{ width: `${w * 12}rem` }} />
                  ))}
                </span>
                Commit to a guess to see the model&apos;s probabilities.
              </span>
            </motion.div>
          ) : dist ? (
            <motion.div key={`d-${pi}-${n}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="mb-3 text-xs text-ink-3">
                After <span className="font-mono text-data-a">“{words.slice(-n).join(" ")}”</span>, seen {total} time
                {total === 1 ? "" : "s"} in training, the next word was:
              </p>
              <ProbBars
                items={top.map((d) => ({ token: d.token, p: d.p, note: `×${d.count}` }))}
                highlight={guess}
                scaleMax={1}
                label="Model's next-word probabilities"
              />
              {dist.length > top.length && (
                <p className="mt-2 pl-1.5 text-[11px] text-ink-3">+ {dist.length - top.length} rarer words</p>
              )}
              {guessP === 0 && (
                <p className="mt-3 text-sm text-ink-2">
                  The model gives <span className="font-mono text-grad-ink">{guess}</span> no chance at all: it never saw it after
                  this context.
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`none-${pi}-${n}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid h-40 place-items-center text-center"
            >
              <span className="max-w-sm text-sm leading-relaxed text-ink-2">
                <span className="mb-1 block font-semibold text-data-b">Never seen this context</span>
                <span className="font-mono text-data-a">“{words.slice(-n).join(" ")}”</span> doesn&apos;t appear anywhere in
                the training sentences. A counting model has nothing to go on. Try fewer words of context.
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </VizFrame>
  );
}
