"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Readout, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { TOY_WORDS, bestPair, countPairs, mergeSeq, type Pair, type Seq } from "./bpe";

/**
 * Byte-pair encoding, one merge at a time. Start from single letters, find the
 * most common neighbouring pair, glue it into a new token, repeat.
 */

const MAX_STEPS = 12;

interface State {
  words: { word: string; count: number; seq: Seq }[];
  merges: Pair[];
  pairs: Pair[];
}

function replay(steps: number): State {
  let words = TOY_WORDS.map(([word, count]) => ({ word, count, seq: word.split("") }));
  const merges: Pair[] = [];
  for (let s = 0; s < steps; s++) {
    const best = bestPair(countPairs(words));
    if (!best) break;
    merges.push(best);
    words = words.map((w) => ({ ...w, seq: mergeSeq(w.seq, best.a, best.b) }));
  }
  return { words, merges, pairs: countPairs(words) };
}

const BASE = [...new Set(TOY_WORDS.flatMap(([w]) => w.split("")))].sort();

export function BpeStepper() {
  const [step, setStep] = useState(0);
  const state = useMemo(() => replay(step), [step]);
  const next = bestPair(state.pairs);
  const top = [...state.pairs].sort((p, q) => q.n - p.n).slice(0, 5);
  const maxN = top[0]?.n ?? 1;
  const last = state.merges[state.merges.length - 1];
  const totalTokens = state.words.reduce((s, w) => s + w.count * w.seq.length, 0);
  const vocab = [...BASE, ...state.merges.map((m) => m.a + m.b)];

  return (
    <VizFrame
      title="Byte-pair encoding, step by step"
      hint="Press merge"
      readouts={
        <>
          <Readout label="vocabulary" value={`${vocab.length} tokens`} color={C.a} />
          <Readout label="text length" value={`${totalTokens} tokens`} color={C.signal} big />
          <Readout label="merges" value={step} />
        </>
      }
      controls={
        <div className="flex flex-wrap items-center gap-2">
          <VizButton variant="primary" onClick={() => setStep((s) => Math.min(MAX_STEPS, s + 1))} disabled={step >= MAX_STEPS || !next}>
            Merge {next ? `“${next.a}” + “${next.b}”` : ""}
          </VizButton>
          <VizButton onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            Undo
          </VizButton>
          <VizButton onClick={() => setStep(0)} disabled={step === 0}>
            Reset
          </VizButton>
        </div>
      }
      caption={
        step === 0
          ? "Every word starts as single letters. The number next to a word is how often it appears in the training text."
          : step >= MAX_STEPS
            ? "Common words became single tokens and common endings like “ing” became reusable pieces. Fewer tokens per word, but a bigger vocabulary."
            : `Merge ${step}: “${last.a}” + “${last.b}” appeared ${last.n} times, more than any other pair, so it became the new token “${last.a + last.b}”.`
      }
    >
      <div className="grid gap-5 p-5 sm:grid-cols-[1fr_200px]">
        <ul className="grid content-start gap-1.5" aria-label="Words split into tokens">
          {state.words.map((w) => (
            <li key={w.word} className="flex items-center gap-2">
              <span className="flex flex-wrap gap-1">
                {w.seq.map((t, i) => {
                  const fresh = last && t === last.a + last.b;
                  return (
                    <span
                      key={`${t}-${i}`}
                      className={clsx(
                        "rounded-md border px-1.5 py-0.5 font-mono text-[13px] leading-tight transition-colors",
                        fresh ? "border-signal/60 text-ink" : t.length > 1 ? "border-line-strong text-ink" : "border-line text-ink-2",
                      )}
                      style={{ background: fresh ? mix(C.signal, 0.18) : t.length > 1 ? mix(C.a, 0.12) : C.surface2 }}
                    >
                      {t}
                    </span>
                  );
                })}
              </span>
              <span className="ml-auto shrink-0 font-mono text-xs text-ink-3 tabular-nums">×{w.count}</span>
            </li>
          ))}
        </ul>

        <div className="grid content-start gap-4">
          <div>
            <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">Most common pairs</p>
            <ul className="grid gap-1.5">
              {top.map((p, i) => (
                <li key={`${p.a}|${p.b}`} className="grid grid-cols-[72px_1fr_24px] items-center gap-2 text-[13px]">
                  <span className="truncate font-mono text-ink-2">
                    {p.a}+{p.b}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-surface-3">
                    <span
                      className="block h-full rounded-full transition-all duration-500"
                      style={{ width: `${(p.n / maxN) * 100}%`, background: i === 0 ? C.grad : C.ink3 }}
                    />
                  </span>
                  <span className="text-right font-mono text-xs text-ink-3 tabular-nums">{p.n}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">New tokens</p>
            {state.merges.length === 0 ? (
              <p className="text-[13px] text-ink-3">None yet. Only the {BASE.length} letters.</p>
            ) : (
              <ol className="flex flex-wrap gap-1">
                {state.merges.map((m, i) => (
                  <li
                    key={i}
                    className="rounded-md border border-line-strong px-1.5 py-0.5 font-mono text-[12px] text-ink"
                    style={{ background: i === state.merges.length - 1 ? mix(C.signal, 0.18) : mix(C.a, 0.12) }}
                  >
                    {m.a + m.b}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </VizFrame>
  );
}
