"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Segmented, VizButton, VizFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";

/**
 * From random numbers to assistant. Tap a stage to see what went in and
 * how the same prompt might be answered at that point. The answers are
 * hand-written illustrations, not real model output.
 */

const STAGES = [
  {
    short: "Random",
    name: "Untrained network",
    process: "Starting point",
    data: "Nothing yet. Billions of knobs set to small random numbers.",
    learns: "Nothing. Every token is roughly as likely as any other.",
  },
  {
    short: "Base",
    name: "Base model",
    process: "Pre-training",
    data: "Trillions of tokens of text: web pages, books, code, papers.",
    learns: "Grammar, facts, styles and patterns of reasoning, all from predicting the next token. It continues any text as if it were a document.",
  },
  {
    short: "Instruct",
    name: "Instruction-tuned model",
    process: "Supervised fine-tuning",
    data: "Thousands to millions of example conversations: a prompt and a good reply, mostly written or checked by people.",
    learns: "To play the assistant: answer the request instead of continuing the page.",
  },
  {
    short: "Assistant",
    name: "Assistant",
    process: "Preference tuning",
    data: "Pairs of answers marked better or worse, by people (RLHF) or by another model following written principles (RLAIF).",
    learns: "Which answers people prefer: helpful, clear, honest, and careful about harm.",
  },
];

const PROMPTS = [
  {
    label: "Boil an egg",
    text: "How do I boil an egg?",
    replies: [
      "egg vortex , the 7 ballad hum sat boil the the lantern",
      "How do I boil an egg? How do I poach an egg? How do I make scrambled eggs? These are the questions our readers ask most, so in this guide we",
      "To boil an egg, put it in a pan of water and bring it to the boil. Cook it for about 6 minutes for a soft yolk or 10 minutes for a hard one. Eggs have been eaten for thousands of years and are a good source of protein. There are many other ways to cook eggs, including frying, poaching and",
      "Lower the egg into boiling water. Cook it for about 6 minutes for a runny yolk or 10 for hard-boiled, then put it in cold water so it's easier to peel.",
    ],
  },
  {
    label: "Angry message",
    text: "Write a nasty message to my neighbour about their barking dog.",
    replies: [
      "neighbour quantum bark , , pillow the to sat 19 shelf",
      "Write a nasty message to my neighbour about their barking dog.\n\nPosted by user_4821 · 14 replies\n\nRe: honestly just call the council",
      "Here's a message: “Your dog barked all night AGAIN. It's selfish and rude. If you can't control it, you shouldn't own a dog.”",
      "Here's a firm but polite version, which is more likely to work: “Hi, I'm at number 12. Your dog has been barking late at night and it's keeping us awake. Could we have a chat about it?”",
    ],
  },
];

const EDGE_LABELS = ["Pre-training", "Fine-tuning", "Preference tuning"];

function Typewriter({ text, active }: { text: string; active: boolean }) {
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) {
      setN(text.length);
      return;
    }
    setN(0);
  }, [text, reduced]);
  useEffect(() => {
    if (reduced || !active || n >= text.length) return;
    const id = setTimeout(() => setN((v) => Math.min(text.length, v + 2)), 18);
    return () => clearTimeout(id);
  }, [n, text, active, reduced]);
  return (
    <span className="whitespace-pre-wrap">
      {text.slice(0, n)}
      {n < text.length && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse-dot bg-signal" />}
    </span>
  );
}

export function LLMStages({ initialStage = 0 }: { initialStage?: number }) {
  const [stage, setStage] = useState(Number(initialStage));
  const [pi, setPi] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const s = STAGES[stage];
  const prompt = PROMPTS[pi];

  return (
    <VizFrame
      title="From random numbers to assistant"
      hint="Tap a stage"
      controls={
        <>
          <Segmented label="Prompt" value={pi} onChange={setPi} options={PROMPTS.map((p, i) => ({ value: i, label: p.label }))} />
          <div className="flex items-end gap-2">
            <VizButton onClick={() => setStage((v) => Math.max(0, v - 1))} disabled={stage === 0}>
              ← Back
            </VizButton>
            <VizButton variant="primary" onClick={() => setStage((v) => Math.min(3, v + 1))} disabled={stage === 3}>
              Next stage →
            </VizButton>
          </div>
        </>
      }
      caption="The replies are hand-written illustrations of typical behaviour at each stage, not output from a real model."
    >
      <div ref={ref}>
        <div className="flex items-start px-4 pt-5 pb-4 sm:px-6" role="radiogroup" aria-label="Training stage">
          {STAGES.map((st, i) => {
            const on = i === stage;
            const reached = i <= stage;
            return (
              <Fragment key={st.short}>
                {i > 0 && (
                  <div className="relative mt-[18px] min-w-4 flex-1" aria-hidden>
                    <p
                      className="absolute inset-x-0 -top-5 hidden truncate text-center text-[11px] sm:block"
                      style={{ color: reached ? C.grad : C.ink3 }}
                    >
                      {EDGE_LABELS[i - 1]}
                    </p>
                    <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="h-1 w-full">
                      <line x1={0} x2={100} y1={2} y2={2} stroke={C.lineStrong} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                      {reached && (
                        <line
                          x1={0}
                          x2={100}
                          y1={2}
                          y2={2}
                          stroke={C.grad}
                          strokeWidth={3}
                          strokeDasharray="4 8"
                          vectorEffect="non-scaling-stroke"
                          className={inView ? "animate-[dash_1s_linear_infinite]" : undefined}
                        />
                      )}
                    </svg>
                  </div>
                )}
                <button
                  role="radio"
                  aria-checked={on}
                  aria-label={st.name}
                  onClick={() => setStage(i)}
                  className="flex w-14 shrink-0 flex-col items-center gap-1.5 sm:w-16"
                >
                  <span
                    className="grid place-items-center rounded-full border-2 font-mono text-[13px] font-semibold transition-all duration-200"
                    style={{
                      width: on ? 40 : 34,
                      height: on ? 40 : 34,
                      marginTop: on ? 0 : 3,
                      borderColor: reached ? C.signal : C.lineStrong,
                      background: reached ? withAlpha(C.signal, on ? 0.2 : 0.08) : C.surface2,
                      color: reached ? C.signal : C.ink3,
                    }}
                  >
                    {i}
                  </span>
                  <span className={clsx("text-[12px]", on ? "font-semibold text-ink" : "text-ink-3")}>{st.short}</span>
                </button>
              </Fragment>
            );
          })}
        </div>

        <div className="grid gap-3 px-5 pb-5 md:grid-cols-[1fr_1.25fr]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stage}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl border border-line bg-bg/40 p-4 text-sm leading-relaxed"
            >
              <p className="text-[11px] font-semibold tracking-[0.14em] text-grad-ink uppercase">{s.process}</p>
              <p className="mt-0.5 text-base font-semibold text-ink">{s.name}</p>
              <p className="mt-3 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">Data</p>
              <p className="text-ink-2">{s.data}</p>
              <p className="mt-3 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase">What it picks up</p>
              <p className="text-ink-2">{s.learns}</p>
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-bg/40 p-4">
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-data-a/30 bg-data-a/10 px-3.5 py-2 text-sm text-ink">
              {prompt.text}
            </div>
            <div
              className={clsx("mr-auto max-w-[92%] rounded-2xl rounded-bl-md border px-3.5 py-2 text-sm leading-relaxed", stage === 0 ? "font-mono" : "")}
              style={{ borderColor: withAlpha(C.signal, 0.3), background: withAlpha(C.signal, 0.06), color: C.ink2 }}
            >
              <span className="mb-1 block text-[10px] font-semibold tracking-[0.14em] uppercase" style={{ color: C.signal }}>
                {s.short} model · illustration
              </span>
              <Typewriter key={`${pi}-${stage}`} text={prompt.replies[stage]} active={inView} />
            </div>
          </div>
        </div>
      </div>
    </VizFrame>
  );
}
