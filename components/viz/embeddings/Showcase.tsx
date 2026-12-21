"use client";

import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { motion } from "motion/react";
import { useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { DOCS, known, search, sharedWords, tokenize } from "./search";

/**
 * The finished semantic search engine: type or pick a query and the ten help articles re-rank
 * by cosine similarity with it. The queries share no words with the articles they find; the
 * match comes from word vectors learned from 46 sentences. Compact mode types queries itself.
 */

const EXAMPLES = ["dog", "umbrella", "dinner", "stadium", "computer", "a walk in the park"];
const TYPE_SECONDS = 0.07;
const SHOW_SECONDS = 2.6;
const COMPACT_ROWS = 4;

const score = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : (v < 0 ? "−" : "") + Math.abs(v).toFixed(2));

function Results({ query, rows, compact, reduced }: { query: string; rows: number; compact: boolean; reduced: boolean }) {
  const ranked = useMemo(() => search(query), [query]);
  const order = ranked.length ? ranked : DOCS.map((doc, i) => ({ doc, i, score: 0 }));
  return (
    <ol className={clsx("relative flex flex-col", compact ? "gap-1" : "gap-1.5")}>
      {order.slice(0, rows).map((r, rank) => {
        const top = rank === 0 && ranked.length > 0;
        const shared = sharedWords(query, r.doc);
        return (
          <motion.li
            key={r.doc}
            layout={!reduced}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={clsx(
              "relative flex items-center gap-2 overflow-hidden rounded-lg border px-2.5",
              compact ? "h-[30px] text-[13px]" : "h-9 text-sm",
              top ? "border-signal" : "border-line",
              !ranked.length && "opacity-50",
            )}
          >
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0"
              initial={false}
              animate={{ width: `${Math.max(0, r.score) * 100}%` }}
              transition={reduced ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              style={{ background: mix(C.signal, top ? 0.2 : 0.1) }}
            />
            <span className={clsx("relative min-w-0 flex-1 truncate", top ? "font-medium text-ink" : "text-ink-2")}>{r.doc}</span>
            {!compact && shared > 0 && (
              <span className="relative shrink-0 rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-3">
                {shared} shared word{shared > 1 ? "s" : ""}
              </span>
            )}
            <span className={clsx("relative shrink-0 font-mono text-xs tabular-nums", top ? "font-semibold text-signal" : "text-ink-3")}>
              {ranked.length ? score(r.score) : "–"}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

function QueryWords({ query }: { query: string }) {
  const words = query.toLowerCase().match(/[a-z]+/g) ?? [];
  const kept = new Set(tokenize(query));
  if (!words.length) return null;
  return (
    <p className="flex flex-wrap items-center gap-1 text-xs text-ink-3">
      <span className="mr-0.5">reads</span>
      {words.map((w, i) => {
        const filler = !kept.has(w);
        const ok = !filler && known(w);
        return (
          <span
            key={i}
            className={clsx(
              "rounded px-1.5 py-0.5 font-mono",
              ok ? "bg-signal/10 text-signal" : filler ? "text-ink-3 line-through decoration-ink-3/60" : "bg-surface-2 text-ink-3 italic",
            )}
            title={ok ? "known word" : filler ? "filler word, ignored" : "never seen in the 46 sentences, ignored"}
          >
            {w}
          </span>
        );
      })}
    </p>
  );
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const [query, setQuery] = useState(EXAMPLES[0]);
  // compact: the query being typed, and the one whose results are shown
  const [typed, setTyped] = useState(EXAMPLES[0]);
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
        if (n === target.length && k.t > target.length * TYPE_SECONDS + 0.25) {
          k.phase = "show";
          k.t = 0;
          setQuery(target);
        }
      }
    },
    compact && inView && !reduced,
  );

  const nextExample = () => {
    const k = clock.current;
    k.i = (k.i + 1) % EXAMPLES.length;
    k.phase = "show";
    k.t = 0;
    setTyped(EXAMPLES[k.i]);
    setQuery(EXAMPLES[k.i]);
  };

  const ranked = useMemo(() => search(query), [query]);
  const keywordHits = DOCS.filter((d) => sharedWords(query, d) > 0).length;
  const typing = compact && typed !== query;
  const aria = ranked.length
    ? `Semantic search for "${query}": top result "${ranked[0].doc}" with cosine similarity ${ranked[0].score.toFixed(2)}. ${keywordHits ? `${keywordHits} article${keywordHits > 1 ? "s share" : " shares"} a word with the query.` : "No article shares a word with the query."}`
    : `Semantic search for "${query}": no known words, so nothing to rank.`;

  if (compact) {
    return (
      <div className="w-full" ref={wrap}>
        <div
          className="cursor-pointer overflow-hidden rounded-2xl border border-line bg-surface p-3"
          role="img"
          aria-label={aria}
          onClick={nextExample}
        >
          <div className="mb-2 flex h-8 items-center gap-2 rounded-full border border-line-strong bg-bg px-3 text-[13px]">
            <SearchIcon />
            <span className="min-w-0 flex-1 truncate font-mono text-ink">
              {typed}
              {!reduced && <span className="ml-px inline-block h-3.5 w-px translate-y-0.5 animate-pulse bg-signal" />}
            </span>
          </div>
          <div className={clsx("transition-opacity duration-300", typing && "opacity-40")}>
            <Results query={query} rows={COMPACT_ROWS} compact reduced={reduced} />
          </div>
          <p className="mt-2 flex justify-between gap-2 text-xs text-ink-3">
            <span>by meaning: cosine similarity</span>
            <span className="font-mono">keywords: {keywordHits ? `${keywordHits} match${keywordHits > 1 ? "es" : ""}` : <span className="text-data-b">nothing</span>}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full" ref={wrap}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="p-3 sm:p-5">
          <label className="flex h-10 items-center gap-2 rounded-full border border-line-strong bg-bg px-4 focus-within:border-signal">
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the help centre"
              aria-label="Search query"
              className="min-w-0 flex-1 bg-transparent font-mono text-sm text-ink outline-none placeholder:text-ink-3"
              spellCheck={false}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((q) => (
              <button
                key={q}
                onClick={() => setQuery(q)}
                className={clsx(
                  "rounded-full border px-2.5 py-1 text-xs transition",
                  q === query ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink-3 hover:text-ink",
                )}
              >
                {q}
              </button>
            ))}
          </div>
          <div className="mt-3 min-h-6">
            <QueryWords query={query} />
          </div>
          <div className="mt-2" role="img" aria-label={aria}>
            <Results query={query} rows={DOCS.length} compact={false} reduced={reduced} />
          </div>
        </div>
        <div className="border-t border-line px-4 py-3 text-sm text-ink-3 sm:px-5">
          {!ranked.length ? (
            <>It only knows the 111 words in its 46 sentences, and none of them is in this query.</>
          ) : keywordHits === 0 ? (
            <>
              No article shares a word with “{query}”. <span className="text-ink-2">Keyword search finds nothing; this ranks by meaning.</span>
            </>
          ) : (
            <>Ranked by cosine similarity between averaged word vectors, learned from 46 sentences.</>
          )}
        </div>
      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden fill="none" stroke={C.ink3} strokeWidth={1.8} strokeLinecap="round">
      <circle cx={7} cy={7} r={4.8} />
      <path d="M10.6 10.6 14 14" />
    </svg>
  );
}
