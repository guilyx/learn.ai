"use client";

import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { motion } from "motion/react";
import { VizButton, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix, withAlpha } from "@/lib/palette";
import { CHUNKS, DOCS, buildPrompt, extractiveAnswer, rank, sentences, type Chunk } from "./library";

/**
 * The finished mini RAG: ask the makerspace handbook a question. Every passage gets a score,
 * the best three light up and are numbered, and the answer comes back with its source cited,
 * exactly as the project's retrieve(), build_prompt() and answer() produce them.
 * Compact mode asks its own questions.
 */

const EXAMPLES = [
  "How much does a student membership cost?",
  "When does it open at weekends?",
  "Is 3D printing filament free?",
  "Who can use the table saw?",
  "When is the Repair Café?",
  "What is the wifi password?",
];
const SHORT: Record<string, string> = {
  "Opening hours": "Hours",
  Membership: "Members",
  "Laser cutter": "Laser",
  "3D printers": "3D print",
  Woodshop: "Wood",
  Events: "Events",
};
const K = 3;
const NOT_FOUND = "I couldn't find that in the handbook.";
const TYPE_SECONDS = 0.035;
const SHOW_SECONDS = 3.4;

function useRag(question: string) {
  return useMemo(() => {
    const ranked = rank(question);
    const hits = ranked.slice(0, K);
    const scores = new Map(ranked.map((r) => [r.chunk.id, r.score]));
    const slot = new Map(hits.map((h, i) => [h.chunk.id, i + 1]));
    const answer = extractiveAnswer(
      question,
      hits.map((h) => h.chunk),
    );
    return { hits, scores, slot, answer, prompt: buildPrompt(question, hits.map((h) => h.chunk)) };
  }, [question]);
}

/** All twelve passages, grouped by handbook section; bars show each one's score, the top three are numbered. */
function Library({ scores, slot, big, reduced, delay }: { scores: Map<number, number>; slot: Map<number, number>; big: boolean; reduced: boolean; delay: number }) {
  return (
    <div className={clsx("grid grid-cols-6", big ? "gap-1.5 sm:gap-3" : "gap-1.5")} aria-hidden>
      {DOCS.map((d) => {
        const own = CHUNKS.filter((c) => c.doc === d.title);
        return (
          <div key={d.title} className="min-w-0">
            <div className="flex gap-0.5">
              {own.map((c) => {
                const s = scores.get(c.id) ?? 0;
                const n = s > 0 ? slot.get(c.id) : undefined;
                return (
                  <div key={c.id} className={clsx("relative flex-1 rounded-[4px] border", big ? "h-14" : "h-10")} style={{ borderColor: n ? C.signal : C.line, background: C.surface2 }}>
                    <motion.div
                      className="absolute inset-x-0 bottom-0 rounded-[3px]"
                      initial={false}
                      animate={{ height: `${Math.min(1, s) * 100}%` }}
                      transition={reduced ? { duration: 0 } : { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
                      style={{ background: n ? C.signal : mix(C.ink3, 0.45) }}
                    />
                    {n && (
                      <motion.span
                        key={`${c.id}-${n}`}
                        initial={reduced ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: reduced ? 0 : delay + 0.45 + 0.08 * n }}
                        className="absolute -top-2 left-1/2 grid size-4 -translate-x-1/2 place-items-center rounded-full bg-signal font-mono text-[9px] font-semibold text-signal-ink"
                      >
                        {n}
                      </motion.span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className={clsx("mt-1 flex justify-center whitespace-nowrap text-ink-3", big ? "text-[10px] sm:text-[11px]" : "text-[10px]")}>{SHORT[d.title]}</p>
          </div>
        );
      })}
    </div>
  );
}

function Answer({ answer, hits, reduced, delay, compact }: { answer: ReturnType<typeof extractiveAnswer>; hits: { chunk: Chunk }[]; reduced: boolean; delay: number; compact: boolean }) {
  const text = answer?.sentence ?? NOT_FOUND;
  return (
    <motion.div
      key={text}
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduced ? 0 : delay, duration: 0.35 }}
      className={clsx("rounded-xl border", compact ? "px-2.5 py-2 text-[13px] leading-snug" : "px-3.5 py-3 text-[15px] leading-relaxed")}
      style={{ borderColor: withAlpha(C.signal, 0.35), background: mix(C.signal, 0.05) }}
    >
      <span className={answer ? "text-ink" : "text-ink-2"}>{text}</span>
      {answer && (
        <>
          {" "}
          <span className="rounded px-1 font-mono text-[12px] font-semibold whitespace-nowrap" style={{ background: withAlpha(C.signal, 0.16), color: C.signal }}>
            [{answer.source}] {hits[answer.source - 1].chunk.doc}
          </span>
        </>
      )}
    </motion.div>
  );
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const [question, setQuestion] = useState(EXAMPLES[0]);
  const [typed, setTyped] = useState(EXAMPLES[0]);
  const [showPrompt, setShowPrompt] = useState(false);
  const clock = useRef({ i: 0, t: 0, phase: "show" as "show" | "type" });

  useAnimationFrame(
    (dt) => {
      const k = clock.current;
      k.t += dt;
      if (k.phase === "show" && k.t > SHOW_SECONDS) {
        k.phase = "type";
        k.t = 0;
        k.i = (k.i + 1) % EXAMPLES.length;
        setTyped("");
      } else if (k.phase === "type") {
        const target = EXAMPLES[k.i];
        const n = Math.min(target.length, Math.floor(k.t / TYPE_SECONDS));
        setTyped(target.slice(0, n));
        if (n === target.length && k.t > target.length * TYPE_SECONDS + 0.2) {
          k.phase = "show";
          k.t = 0;
          setQuestion(target);
        }
      }
    },
    compact && inView && !reduced,
  );

  const next = () => {
    const k = clock.current;
    k.i = (k.i + 1) % EXAMPLES.length;
    k.phase = "show";
    k.t = 0;
    setTyped(EXAMPLES[k.i]);
    setQuestion(EXAMPLES[k.i]);
  };

  const { hits, scores, slot, answer, prompt } = useRag(question);
  const found = hits.some((h) => h.score > 0);
  const aria = `Question: ${question} Best passages: ${hits
    .map((h, i) => `[${i + 1}] ${h.chunk.doc}, score ${h.score.toFixed(2)}`)
    .join("; ")}. Answer: ${answer ? `${answer.sentence} [${answer.source}]` : NOT_FOUND}`;

  if (compact) {
    const typing = typed !== question;
    return (
      <div className="w-full" ref={wrap}>
        <div className="cursor-pointer overflow-hidden rounded-2xl border border-line bg-surface p-3" role="img" aria-label={aria} onClick={next}>
          <div className="flex h-8 items-center gap-2 rounded-full border border-line-strong bg-bg px-3 text-[13px]">
            <span className="font-mono text-[11px] text-ink-3">Q</span>
            <span className="min-w-0 flex-1 truncate text-ink">
              {typed}
              {!reduced && <span className="ml-px inline-block h-3.5 w-px translate-y-0.5 animate-pulse bg-signal" />}
            </span>
          </div>
          <div className={clsx("mt-3.5 transition-opacity duration-300", typing && "opacity-40")}>
            <Library scores={scores} slot={slot} big={false} reduced={reduced} delay={0} />
          </div>
          <div className={clsx("mt-2.5 min-h-[58px] transition-opacity duration-300", typing && "opacity-0")}>
            <Answer answer={answer} hits={hits} reduced={reduced} delay={0.75} compact />
          </div>
        </div>
      </div>
    );
  }

  const cited = answer ? hits[answer.source - 1].chunk.id : -1;
  return (
    <div className="w-full" ref={wrap}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="p-3 sm:p-5">
          <label className="flex h-11 items-center gap-2 rounded-full border border-line-strong bg-bg px-4 focus-within:border-signal">
            <span className="font-mono text-xs text-ink-3">Q</span>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 120))}
              placeholder="Ask the makerspace handbook"
              aria-label="Your question"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((q) => (
              <button
                key={q}
                onClick={() => setQuestion(q)}
                className={clsx(
                  "rounded-full border px-2.5 py-1 text-xs transition",
                  q === question ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink",
                )}
              >
                {q}
              </button>
            ))}
          </div>

          <p className="mt-5 mb-3 text-xs text-ink-3">Every passage in the handbook, scored against the question</p>
          <div role="img" aria-label={aria}>
            <Library scores={scores} slot={slot} big reduced={reduced} delay={0} />
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-[1.25fr_1fr]">
            <div className="min-w-0">
              <p className="mb-2 text-xs text-ink-3">Retrieved: the top {K}, numbered for the prompt</p>
              <ol className="grid gap-1.5">
                {hits.map((h, i) => (
                  <li
                    key={h.chunk.id}
                    className="rounded-xl border px-3 py-2"
                    style={{ borderColor: h.chunk.id === cited ? C.signal : C.line, background: h.score > 0 ? C.surface : C.surface2 }}
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className={clsx("grid size-5 place-items-center rounded-full font-mono text-[10px] font-semibold", h.score > 0 ? "bg-signal text-signal-ink" : "border border-line-strong text-ink-3")}>
                        {i + 1}
                      </span>
                      <span className="font-medium text-ink-2">{h.chunk.doc}</span>
                      <span className="ml-auto font-mono text-ink-3 tabular-nums">{h.score.toFixed(2)}</span>
                    </div>
                    <p className={clsx("mt-1 text-[13px] leading-snug", h.score > 0 ? "text-ink-2" : "text-ink-3")}>
                      {sentences(h.chunk.text).map((s, j) => (
                        <span key={j}>
                          {j > 0 && " "}
                          {h.chunk.id === cited && s === answer?.sentence ? (
                            <mark className="rounded px-0.5 text-ink" style={{ background: withAlpha(C.signal, 0.16) }}>
                              {s}
                            </mark>
                          ) : (
                            s
                          )}
                        </span>
                      ))}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="order-first min-w-0 md:order-none">
              <p className="mb-2 text-xs text-ink-3">Answer, with its source</p>
              <Answer answer={answer} hits={hits} reduced={reduced} delay={0.35} compact={false} />
              {!found && <p className="mt-2 text-xs text-ink-3">No passage shares a word with the question, so it says so instead of guessing.</p>}
              <VizButton onClick={() => setShowPrompt((s) => !s)} className="mt-3">
                {showPrompt ? "Hide the prompt" : "Show the prompt it builds"}
              </VizButton>
              {showPrompt && (
                <pre className="mt-2 max-h-64 overflow-auto rounded-xl border border-line bg-bg p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-ink-2">
                  {prompt}
                </pre>
              )}
            </div>
          </div>
        </div>
        <p className="border-t border-line px-4 py-3 text-sm text-ink-3 sm:px-5">
          TF-IDF retrieval over 12 passages. With no LLM in the browser, a stand-in picks the best sentence and cites it.
        </p>
      </div>
    </div>
  );
}
