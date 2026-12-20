"use client";

import { useState } from "react";
import clsx from "clsx";
import { VizFrame } from "@/components/viz/kit";

/** Try being the programmer: write spam rules by hand and watch them misfire. */

const MESSAGES = [
  { text: "FREE iPhone!!! Claim now: bit.ly/x9q", spam: true },
  { text: "Your parcel is waiting. Pay €1.99 customs fee at dhl-track.co", spam: true },
  { text: "Free for lunch tomorrow? 🍜", spam: false },
  { text: "Here's the recipe I mentioned: bbc.co.uk/food/pasta", spam: false },
  { text: "U HAVE WON. REPLY YES TO CLAIM", spam: true },
  { text: "Rent is $850 this month, receipt attached", spam: false },
  { text: "Congrats, you were selected for a reward. Reply to claim it.", spam: true },
  { text: "OMG!!! We won the match!!!", spam: false },
  { text: "Meeting moved to 3pm, same room", spam: false },
  { text: "Limited offer: 90% off designer bags this weekend only", spam: true },
];

const RULES = [
  { id: "free", label: "says “free”", test: (t: string) => /\bfree\b/i.test(t) },
  { id: "money", label: "mentions $ or €", test: (t: string) => /[$€]/.test(t) },
  { id: "bang", label: "has “!!!”", test: (t: string) => /!!!/.test(t) },
  { id: "caps", label: "mostly CAPITALS", test: (t: string) => {
      const letters = t.replace(/[^a-z]/gi, "");
      return letters.length > 0 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6;
    } },
  { id: "link", label: "contains a link", test: (t: string) => /\b[\w-]+\.(co|com|ly|uk|io)\b/i.test(t) },
  { id: "claim", label: "says “claim”", test: (t: string) => /claim/i.test(t) },
];

export function RuleBuilder() {
  const [on, setOn] = useState<Set<string>>(new Set(["free"]));
  const active = RULES.filter((r) => on.has(r.id));
  const results = MESSAGES.map((m) => {
    const flagged = active.some((r) => r.test(m.text));
    return { ...m, flagged, correct: flagged === m.spam };
  });
  const correct = results.filter((r) => r.correct).length;
  const caught = results.filter((r) => r.spam && r.flagged).length;
  const falseAlarms = results.filter((r) => !r.spam && r.flagged).length;
  const totalSpam = MESSAGES.filter((m) => m.spam).length;

  const toggle = (id: string) =>
    setOn((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <VizFrame
      title="Be the programmer: write a spam filter"
      hint="Toggle rules"
      caption={
        <>
          A message is marked spam if <em>any</em> rule matches. Try to get all 10 right. (Spoiler: real spammers
          change their wording every week.)
        </>
      }
    >
      <div className="px-5 pt-4">
        <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">Mark as spam if the message…</p>
        <div className="flex flex-wrap gap-2">
          {RULES.map((r) => (
            <button
              key={r.id}
              onClick={() => toggle(r.id)}
              aria-pressed={on.has(r.id)}
              className={clsx(
                "rounded-full border px-3 py-1.5 text-[13px] font-medium transition",
                on.has(r.id) ? "border-signal bg-signal/15 text-signal" : "border-line-strong text-ink-3 hover:text-ink",
              )}
            >
              {on.has(r.id) ? "✓ " : "+ "}
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-2 px-5 pt-5">
        <p>
          <span className="font-mono text-4xl font-semibold tracking-tight text-ink tabular-nums">{correct}</span>
          <span className="font-mono text-lg text-ink-3">/10</span>
          <span className="ml-2 text-sm text-ink-3">sorted right</span>
        </p>
        <p className="text-sm text-ink-3">
          caught <span className="font-mono text-good">{caught}/{totalSpam}</span> spam ·{" "}
          <span className="font-mono text-bad">{falseAlarms}</span> false alarm{falseAlarms === 1 ? "" : "s"}
        </p>
      </div>

      <ul className="grid gap-1.5 p-5 sm:grid-cols-2">
        {results.map((m, i) => (
          <li
            key={i}
            className={clsx(
              "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] leading-snug transition-colors",
              m.flagged ? "border-data-b/30 bg-data-b/[0.06]" : "border-line bg-surface-2",
            )}
          >
            <span
              className={clsx(
                "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold",
                m.correct ? "bg-good text-bg" : "bg-bad text-bg",
              )}
              title={m.correct ? "Sorted correctly" : "Sorted wrong"}
            >
              {m.correct ? "✓" : "✗"}
            </span>
            <span className="min-w-0 flex-1 text-ink-2">{m.text}</span>
            <span className={clsx("shrink-0 font-mono text-[10px] uppercase", m.spam ? "text-data-b" : "text-ink-3")}>
              {m.spam ? "spam" : "real"}
            </span>
          </li>
        ))}
      </ul>
    </VizFrame>
  );
}
