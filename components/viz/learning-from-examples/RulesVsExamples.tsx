"use client";

import { useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { Segmented, VizFrame } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";

/** The flip at the heart of ML: data + answers in, rules out. */

type Mode = "classic" | "ml";

const CHIPS = {
  rules: { label: "Rules", sub: "if … then …", color: C.signal },
  data: { label: "Data", sub: "emails, photos…", color: C.a },
  answers: { label: "Answers", sub: "spam / not spam", color: C.b },
} as const;
type ChipId = keyof typeof CHIPS;

function Chip({ id }: { id: ChipId }) {
  const c = CHIPS[id];
  return (
    <motion.div
      layoutId={id}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="flex items-center gap-2.5 rounded-2xl border bg-surface-2 px-3.5 py-2.5"
      style={{ borderColor: withAlpha(c.color, 0.35) }}
    >
      <span className="size-2.5 rounded-full" style={{ background: c.color }} />
      <span>
        <span className="block text-sm font-semibold text-ink">{c.label}</span>
        <span className="block text-[11px] text-ink-3">{c.sub}</span>
      </span>
    </motion.div>
  );
}

function Flow() {
  return (
    <svg viewBox="0 0 60 12" className="h-3 w-10 shrink-0 sm:w-16" aria-hidden>
      <line x1="0" y1="6" x2="52" y2="6" stroke={C.lineStrong} strokeWidth="2" />
      <line x1="0" y1="6" x2="52" y2="6" stroke={C.signal} strokeWidth="2" strokeDasharray="4 10" className="animate-[dash_1s_linear_infinite]" />
      <path d="M50 1l7 5-7 5" fill="none" stroke={C.ink3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RulesVsExamples() {
  const [mode, setMode] = useState<Mode>("classic");
  const inputs: ChipId[] = mode === "classic" ? ["rules", "data"] : ["data", "answers"];
  const output: ChipId = mode === "classic" ? "answers" : "rules";

  return (
    <VizFrame
      title="Two ways to make a computer do something"
      controls={
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "classic", label: "Classic programming" },
            { value: "ml", label: "Machine learning" },
          ]}
        />
      }
      caption={
        mode === "classic"
          ? "You write the rules. The computer applies them to data and produces answers."
          : "You provide data with the answers. The computer works out the rules. Those learned rules are called a model."
      }
    >
      <LayoutGroup>
        <div className="flex min-h-56 items-center justify-center gap-2 px-4 py-10 sm:gap-4">
          <div className="flex flex-col gap-2">
            {inputs.map((id) => (
              <Chip key={id} id={id} />
            ))}
          </div>
          <Flow />
          <motion.div
            layout
            className="grid size-24 shrink-0 place-items-center rounded-3xl border border-line-strong bg-bg text-center sm:size-28"
          >
            <span>
              <span className="block text-2xl">{mode === "classic" ? "⚙️" : "🧠"}</span>
              <span className="mt-1 block text-xs font-semibold text-ink-2">{mode === "classic" ? "Program" : "Learning"}</span>
            </span>
          </motion.div>
          <Flow />
          <div className="flex flex-col gap-2">
            <Chip id={output} />
          </div>
        </div>
      </LayoutGroup>
    </VizFrame>
  );
}
