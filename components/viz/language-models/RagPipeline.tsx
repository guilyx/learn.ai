"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { motion } from "motion/react";
import { Readout, Slider, VizButton, VizFrame, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { CHUNKS, buildPrompt, extractiveAnswer, knownWord, rank, tokenize } from "./library";

/**
 * Retrieval-augmented generation you can run: question → vector → score
 * every passage → keep the top k → paste them into a numbered prompt.
 * The retriever is TF-IDF (keyword based); real systems use embeddings.
 */

const EXAMPLES = [
  "How much does a student membership cost?",
  "Can I cut PVC on the laser cutter?",
  "Is it open on bank holidays?",
  "Can kids come to events?",
  "What is the wifi password?",
];

const STAGES = ["Question", "Vector", "Score", "Top k", "Prompt"];

function Highlight({ text, words }: { text: string; words: Set<string> }) {
  return (
    <>
      {text.split(/(\s+)/).map((piece, i) => {
        const hit = tokenize(piece).some((t) => words.has(t));
        return hit ? (
          <mark key={i} className="rounded bg-grad/15 px-0.5 text-grad-ink">
            {piece}
          </mark>
        ) : (
          <span key={i}>{piece}</span>
        );
      })}
    </>
  );
}

export function RagPipeline({ initialK = 2 }: { initialK?: number }) {
  const [q, setQ] = useState(EXAMPLES[0]);
  const [k, setK] = useState(Number(initialK));
  const [showAll, setShowAll] = useState(false);
  const reduced = usePrefersReducedMotion();

  const qTokens = useMemo(() => tokenize(q), [q]);
  const qSet = useMemo(() => new Set(qTokens), [qTokens]);
  const ranked = useMemo(() => rank(q), [q]);
  const hits = ranked.slice(0, k).filter((r) => r.score > 0);
  const answer = extractiveAnswer(
    q,
    hits.map((h) => h.chunk),
  );
  const prompt = buildPrompt(
    q,
    hits.map((h) => h.chunk),
  );
  const ignored = (q.toLowerCase().match(/[a-zà-ÿ0-9]+/g) ?? []).filter((w) => tokenize(w).length === 0);
  const visible = showAll ? ranked : ranked.slice(0, 6);
  const best = ranked[0]?.score ?? 0;

  return (
    <VizFrame
      title="A retriever you can run"
      hint="Type a question or pick one"
      readouts={
        <>
          <Readout label="passages in library" value={CHUNKS.length} color={C.a} />
          <Readout label="best match" value={best.toFixed(2)} color={best > 0 ? C.signal : C.b} />
        </>
      }
      controls={
        <>
          <Slider label="k: passages to retrieve" value={k} min={1} max={4} step={1} onChange={setK} format={(v) => String(v)} />
          <div className="flex items-end">
            <VizButton onClick={() => setShowAll((s) => !s)}>{showAll ? "Show top 6" : `Show all ${CHUNKS.length} passages`}</VizButton>
          </div>
        </>
      }
      caption="This retriever matches words (TF-IDF). Real systems usually compare embeddings, so “kids” can match “children”."
    >
      <div className="px-5 pt-4">
        <label className="block">
          <span className="sr-only">Your question</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value.slice(0, 120))}
            className="h-11 w-full rounded-xl border border-line-strong bg-bg px-3.5 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-data-a"
            placeholder="Ask the makerspace handbook…"
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button
              key={e}
              onClick={() => setQ(e)}
              className={clsx(
                "rounded-full border px-2.5 py-1 text-[12px] transition",
                q === e ? "border-data-a bg-data-a/15 text-ink" : "border-line-strong text-ink-3 hover:text-ink",
              )}
            >
              {e}
            </button>
          ))}
        </div>

        {/* pipeline strip */}
        <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-[11px] font-semibold tracking-wide uppercase" aria-hidden>
          {STAGES.map((s, i) => (
            <span key={s} className="flex shrink-0 items-center gap-1">
              <motion.span
                key={`${q}-${k}-${s}`}
                initial={reduced ? false : { backgroundColor: withAlpha(C.signal, 0.35), color: C.signal }}
                animate={{ backgroundColor: withAlpha(C.ink3, 0.08), color: C.ink3 }}
                transition={{ delay: i * 0.16, duration: 0.6 }}
                className="rounded-full px-2 py-0.5"
              >
                {s}
              </motion.span>
              {i < STAGES.length - 1 && <span className="text-ink-3">→</span>}
            </span>
          ))}
        </div>

        {/* question as the retriever sees it */}
        <p className="mt-4 text-xs text-ink-3">The retriever keeps these words:</p>
        <div className="mt-1.5 flex min-h-7 flex-wrap items-center gap-1.5">
          {qTokens.length ? (
            qTokens.map((t, i) => (
              <span
                key={i}
                className="rounded-md border px-2 py-0.5 font-mono text-[12px]"
                style={
                  knownWord(t)
                    ? { borderColor: withAlpha(C.a, 0.6), background: withAlpha(C.a, 0.14), color: C.ink }
                    : { borderColor: C.lineStrong, borderStyle: "dashed", color: C.ink3 }
                }
                title={knownWord(t) ? "appears in the library" : "not in any passage"}
              >
                {t}
              </span>
            ))
          ) : (
            <span className="text-xs text-ink-3">nothing yet</span>
          )}
          {ignored.length > 0 && <span className="text-[11px] text-ink-3">· ignored: {ignored.slice(0, 6).join(", ")}</span>}
        </div>
      </div>

      {/* ranked passages */}
      <div className="mt-4 px-3 sm:px-5">
        <ul className="grid gap-1.5">
          {visible.map((r, i) => {
            const chosen = i < k && r.score > 0;
            return (
              <motion.li
                layout={!reduced}
                key={r.chunk.id}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className="rounded-xl border px-3 py-2"
                style={{
                  borderColor: chosen ? withAlpha(C.signal, 0.45) : C.line,
                  background: chosen ? withAlpha(C.signal, 0.05) : C.surface2,
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={clsx(
                      "grid size-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold",
                      chosen ? "bg-signal text-signal-ink" : "border border-line-strong text-ink-3",
                    )}
                  >
                    {chosen ? i + 1 : "·"}
                  </span>
                  <span className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{r.chunk.doc}</span>
                  <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-surface-3 sm:w-24">
                    <span
                      className="block h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${Math.min(1, r.score) * 100}%`, background: chosen ? C.signal : C.ink3 }}
                    />
                  </span>
                  <span className="w-9 text-right font-mono text-[11px] text-ink-2 tabular-nums">{r.score.toFixed(2)}</span>
                </div>
                <p className={clsx("mt-1 text-[13px] leading-snug", chosen ? "text-ink-2" : "text-ink-3")}>
                  <Highlight text={r.chunk.text} words={qSet} />
                </p>
              </motion.li>
            );
          })}
        </ul>
      </div>

      {/* the assembled prompt + stand-in answer */}
      <div className="grid gap-3 p-5 md:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-line bg-bg/60 p-4">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">Prompt sent to the model</p>
          <pre className="font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-ink-2">
            {prompt.split("\n").map((line, i) => {
              const m = line.match(/^\[(\d+)\]/);
              if (m)
                return (
                  <span key={i} className="block">
                    <span style={{ color: C.signal }}>{m[0]}</span>
                    {line.slice(m[0].length)}
                  </span>
                );
              if (line.startsWith("Question:"))
                return (
                  <span key={i} className="block" style={{ color: C.a }}>
                    {line}
                  </span>
                );
              return (
                <span key={i} className="block min-h-[1em]">
                  {line}
                </span>
              );
            })}
          </pre>
          {hits.length === 0 && (
            <p className="mt-2 text-xs text-data-b">No passage shares a single word with the question, so there is nothing to paste in.</p>
          )}
        </div>
        <div className="rounded-2xl border p-4" style={{ borderColor: withAlpha(C.signal, 0.3), background: withAlpha(C.signal, 0.04) }}>
          <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: C.signal }}>
            Stand-in answer
          </p>
          {answer ? (
            <p className="text-sm leading-relaxed text-ink">
              {answer.sentence}{" "}
              <span className="rounded px-1 font-mono text-[12px]" style={{ background: withAlpha(C.signal, 0.18), color: C.signal }}>
                [{answer.source}]
              </span>
            </p>
          ) : (
            <p className="text-sm text-ink-2">I couldn&apos;t find that in the handbook.</p>
          )}
          <p className="mt-3 text-[11px] leading-snug text-ink-3">
            No LLM here: this picks the single best-matching sentence. A real model would read the sources and write the answer.
          </p>
        </div>
      </div>
    </VizFrame>
  );
}
