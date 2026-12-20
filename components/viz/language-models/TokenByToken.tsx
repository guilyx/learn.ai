"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Readout, Segmented, VizButton, VizFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { rng } from "@/lib/data";
import { C, withAlpha } from "@/lib/palette";
import { backoffDist, pick } from "./corpus";
import { ProbBars, TokenChip } from "./ProbBars";

/**
 * Autoregression: predict a distribution, pick one token, append it,
 * repeat. The learner can pick by tapping a bar or let the model sample.
 */

const START = ["the", "cat"];
const MAX_TOKENS = 36;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function TokenByToken({ initialContext = 2 }: { initialContext?: number }) {
  const [n, setN] = useState(Number(initialContext));
  const [tokens, setTokens] = useState<string[]>(START);
  const [playing, setPlaying] = useState(false);
  const [lastPick, setLastPick] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();

  const { dist, used } = backoffDist(tokens, n);
  const full = tokens.length >= MAX_TOKENS;

  const append = (t: string) => {
    if (tokens.length >= MAX_TOKENS) return;
    setLastPick(t);
    setTokens((ts) => [...ts, t]);
  };
  const sample = () => {
    // Deterministic: the same text so far always gives the same roll.
    const r = rng(hash(tokens.join(" ") + "|" + n));
    append(pick(dist, r()).token);
  };

  const sampleRef = useRef(sample);
  sampleRef.current = sample;
  useEffect(() => {
    if (!playing || !inView) return;
    if (full) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => sampleRef.current(), reduced ? 900 : 650);
    return () => clearTimeout(id);
  }, [playing, inView, tokens, full, reduced]);

  const split = Math.max(0, tokens.length - used);
  const ctx = tokens.slice(split);

  return (
    <VizFrame
      title="Writing one token at a time"
      hint="Tap a bar, or let the model pick"
      readouts={
        <>
          <Readout label="tokens" value={`${tokens.length}`} color={C.ink} />
          <Readout label="model sees" value={`“${ctx.join(" ")}”`} color={C.violet} />
        </>
      }
      controls={
        <>
          <Segmented
            label="Context the model looks at"
            value={n}
            onChange={(v) => setN(v)}
            options={[
              { value: 1, label: "1 word" },
              { value: 2, label: "2 words" },
              { value: 3, label: "3 words" },
            ]}
          />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton variant="primary" onClick={sample} disabled={full || playing}>
              Pick for me
            </VizButton>
            <VizButton onClick={() => setPlaying((p) => !p)} disabled={full}>
              {playing ? "Pause" : "Auto ▸"}
            </VizButton>
            <VizButton
              onClick={() => {
                setPlaying(false);
                setLastPick(null);
                setTokens(START);
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption="Predict a probability for every next word, pick one, stick it on the end, repeat. Each new word becomes part of the context for the next."
    >
      <div ref={ref} className="px-5 pt-5">
        <div className="flex min-h-20 flex-wrap items-center gap-1.5" aria-live="polite" aria-label={`Text so far: ${tokens.join(" ")}`}>
          {tokens.slice(0, split).map((t, i) => (
            <motion.span
              key={i}
              initial={reduced || i < START.length ? false : { opacity: 0, y: -8, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
            >
              <TokenChip token={t} color={i < START.length ? C.a : C.signal} />
            </motion.span>
          ))}
          <span
            className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed p-1"
            style={{ borderColor: withAlpha(C.violet, 0.7), background: withAlpha(C.violet, 0.06) }}
          >
            {ctx.map((t, j) => {
              const i = split + j;
              return (
                <motion.span
                  key={i}
                  initial={reduced || i < START.length ? false : { opacity: 0, y: -8, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                >
                  <TokenChip token={t} color={i < START.length ? C.a : C.signal} strong />
                </motion.span>
              );
            })}
          </span>
          {!full && (
            <span className="inline-flex h-7 w-10 animate-pulse-dot items-center justify-center rounded-md border border-dashed border-signal/60 font-mono text-[13px] text-signal">
              ?
            </span>
          )}
        </div>
        {used < n && (
          <p className="mt-2 text-xs text-ink-3">
            The last {n} words never appeared together in training, so the model falls back to the last {used}.
          </p>
        )}
      </div>

      <div className="mx-5 my-5 rounded-2xl border border-line bg-bg/40 p-4">
        <p className="mb-3 text-xs text-ink-3">
          Next word after <span className="font-mono text-violet">“{ctx.join(" ")}”</span>. Tap one to choose it yourself.
        </p>
        <ProbBars
          items={dist.slice(0, 6).map((d) => ({ token: d.token, p: d.p }))}
          onPick={full ? undefined : append}
          highlight={null}
          scaleMax={1}
          label="Next-word probabilities"
        />
        {dist.length > 6 && <p className="mt-2 pl-1.5 text-[11px] text-ink-3">+ {dist.length - 6} rarer words</p>}
        {lastPick && (
          <p className="mt-3 text-xs text-ink-3">
            Last pick: <span className="font-mono text-signal">{lastPick}</span>
            {full && " · that's enough for one demo. Reset to start again."}
          </p>
        )}
      </div>
    </VizFrame>
  );
}
