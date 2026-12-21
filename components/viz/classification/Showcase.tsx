"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Readout, VizButton, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { BIAS, EXAMPLES, TEST_RESULT, VOCAB, WEIGHTS } from "./showcase-data";

/**
 * The finished spam filter: the project's trained logistic regression reading messages from
 * its test set (or one you type), giving a spam probability and the words that pushed it.
 */

const INDEX = new Map<string, number>(VOCAB.map((w, i) => [w, i]));
const tokens = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** The project's featurise + predict_proba. */
export function analyse(text: string) {
  const counts = new Map<number, number>();
  for (const t of tokens(text)) {
    const i = INDEX.get(t);
    if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1);
  }
  const parts = [...counts].map(([i, n]) => ({ word: VOCAB[i], count: n, push: n * WEIGHTS[i] }));
  parts.sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
  const z = BIAS + parts.reduce((s, p) => s + p.push, 0);
  return { parts, z, p: 1 / (1 + Math.exp(-z)) };
}

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;
/** A probability as a person would say it: never a flat 0% or 100%. */
const pct = (p: number) => (p >= 0.995 ? ">99%" : p < 0.005 ? "<1%" : `${Math.round(p * 100)}%`);

/** The message, with every word the model knows tinted by which way it pushes. */
function Message({ text, big }: { text: string; big?: boolean }) {
  const bits = text.split(/([A-Za-z]+)/);
  return (
    <p
      className={clsx(
        "rounded-2xl rounded-tl-md bg-surface-2 px-3.5 py-2.5 leading-snug text-ink",
        big ? "min-h-[3.6rem] text-[15px]" : "min-h-[3.9rem] text-[13px]",
      )}
    >
      {bits.map((b, k) => {
        const i = INDEX.get(b.toLowerCase());
        if (i === undefined) return <span key={k}>{b}</span>;
        return (
          <span
            key={k}
            className="rounded px-0.5 font-semibold"
            style={{ color: WEIGHTS[i] > 0 ? C.b : C.a, boxShadow: `inset 0 -2px 0 ${WEIGHTS[i] > 0 ? C.b : C.a}` }}
          >
            {b}
          </span>
        );
      })}
    </p>
  );
}

function Meter({ p, cutLabel }: { p: number; cutLabel?: boolean }) {
  const spam = p >= 0.5;
  return (
    <div role="img" aria-label={`Spam probability ${pct(p)}: ${spam ? "goes to the spam folder" : "goes to the inbox"}.`}>
      <div className="flex items-baseline justify-between text-xs text-ink-3">
        <span>chance it&apos;s spam</span>
        <span className="font-mono text-sm font-semibold text-signal tabular-nums">{pct(p)}</span>
      </div>
      <div className="relative mt-1 h-2.5 rounded-full bg-surface-3">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${Math.max(2, p * 100)}%`, background: C.signal }}
        />
        <div className="absolute -inset-y-1 left-1/2 w-0.5 rounded bg-ink" title="threshold: 50%" />
      </div>
      {cutLabel && <p className="mt-1.5 text-center text-[11px] text-ink-3">50% cut-off: above it, the spam folder</p>}
    </div>
  );
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();

  // read the next message every few seconds while on screen (compact always, full until you take over)
  const cycling = inView && !reduced && (compact || !touched);
  useEffect(() => {
    if (!cycling) return;
    const id = setTimeout(() => setIdx((i) => (i + 1) % EXAMPLES.length), 4200);
    return () => clearTimeout(id);
  }, [cycling, idx]);

  const ex = EXAMPLES[idx];
  const text = typed ?? ex.text;
  const { parts, z, p } = analyse(text);
  const spam = p >= 0.5;
  const shown = compact ? parts.slice(0, 3) : parts;
  const step = (d: number) => {
    setTouched(true);
    setTyped(null);
    setIdx((i) => (i + d + EXAMPLES.length) % EXAMPLES.length);
  };

  const verdict = (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="font-semibold" style={{ color: spam ? C.b : C.a }}>
        → {spam ? "Spam folder" : "Inbox"}
      </span>
      {typed === null && (
        <span className="text-xs" style={{ color: spam === ex.spam ? C.good : C.bad }}>
          {spam === ex.spam ? "✓" : "✗"} it {spam === ex.spam ? "is" : "was"} {ex.spam ? "spam" : "a real message"}
        </span>
      )}
    </p>
  );

  const chips = (
    <ul className="flex flex-wrap gap-1.5" aria-label="Words that pushed the decision">
      {shown.map((w) => (
        <li
          key={w.word}
          className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
          style={{ borderColor: w.push > 0 ? C.b : C.a, color: w.push > 0 ? C.b : C.a }}
        >
          {w.word}
          {w.count > 1 ? ` ×${w.count}` : ""} {signed(w.push)}
        </li>
      ))}
      {!parts.length && <li className="text-xs text-ink-3">no words it knows</li>}
    </ul>
  );

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <div className="flex aspect-[16/10] flex-col justify-between gap-2.5 rounded-xl border border-line bg-surface p-3 sm:p-4">
          <Message text={text} />
          <div className="flex flex-col gap-2">
            <Meter p={p} />
            <div className="flex items-center justify-between gap-2">
              {verdict}
              <button
                onClick={() => step(1)}
                className="shrink-0 rounded-full border border-line-strong px-3 py-1 text-xs font-medium text-ink-2 hover:text-ink"
              >
                Next →
              </button>
            </div>
          </div>
          {chips}
        </div>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="flex flex-wrap gap-2">
        <Readout label="chance it's spam" value={pct(p)} color={C.signal} big />
        <Readout label="on 100 new messages" value={`${TEST_RESULT.caught}/${TEST_RESULT.spam} spam caught`} color={C.b} />
        <Readout label="false alarms" value={`${TEST_RESULT.falseAlarms} of ${TEST_RESULT.messages - TEST_RESULT.spam}`} color={C.a} />
      </div>
      <div className="mt-3 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <Message text={text || " "} big />
        <Meter p={p} cutLabel />
        {verdict}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-ink-3">start {signed(BIAS)}</span>
          {chips}
          <span className="font-mono text-[11px] text-ink-2">
            = score {signed(z)} → <span className="font-semibold text-signal">{pct(p)}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <VizButton onClick={() => step(-1)}>←</VizButton>
        <VizButton onClick={() => step(1)}>Next message →</VizButton>
        <input
          type="text"
          value={typed ?? ""}
          maxLength={160}
          onChange={(e) => {
            setTouched(true);
            setTyped(e.target.value === "" ? null : e.target.value);
          }}
          placeholder="…or type your own"
          aria-label="Type a message for the spam filter"
          className="h-9 min-w-0 flex-1 basis-48 rounded-full border border-line-strong bg-surface px-4 text-sm text-ink placeholder:text-ink-3 focus:border-signal focus:outline-none"
        />
      </div>
      <p className="mt-2 text-sm text-ink-3">
        Each of its 24 words has a weight learned from 300 messages. Words it doesn&apos;t know count for nothing.
      </p>
    </div>
  );
}
