"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Readout, Segmented, Slider, VizFrame } from "@/components/viz/kit";
import { C, CATEGORICAL, mix } from "@/lib/palette";
import { CHAR_VOCAB, CORPUS, WORD_SPLIT, encodeBpe, showBytes, trainBpe, wordVocab, type Bpe } from "./bpe";

/**
 * Type anything and watch it become tokens three ways: whole words, single
 * characters, or subwords from a byte-pair encoder trained on a ~250-word corpus.
 */

type Mode = "words" | "chars" | "subwords";

const PRESETS = [
  "The cat sat on the mat.",
  "The players are learning quickly.",
  "Unbelievably, the tokenizer handled it.",
  "Typos lik thiss brake word lists",
  "I ❤️ 2026 🎉",
];

const TOKEN_COLOURS = [C.a, C.good, C.grad, C.violet, CATEGORICAL[5]];

let cached: { bpe: Bpe; words: string[]; wordIndex: Map<string, number> } | null = null;
function model() {
  if (!cached) {
    const bpe = trainBpe(CORPUS, 400);
    const words = wordVocab(CORPUS);
    cached = { bpe, words, wordIndex: new Map(words.map((w, i) => [w, i])) };
  }
  return cached;
}

interface Tok {
  text: string;
  id: number | null; // null = unknown
}

function tokenize(text: string, mode: Mode, merges: number): Tok[] {
  const m = model();
  if (mode === "words") {
    return (text.match(WORD_SPLIT) ?? []).map((w) => {
      const id = m.wordIndex.get(w.toLowerCase());
      return { text: w.toLowerCase(), id: id ?? null };
    });
  }
  if (mode === "chars") {
    return Array.from(text).map((ch) => {
      const id = CHAR_VOCAB.indexOf(ch);
      return { text: ch === " " ? "␣" : ch, id: id > 0 ? id : null };
    });
  }
  return encodeBpe(m.bpe, text, merges).map((id) => ({ text: showBytes(m.bpe.vocab[id]), id }));
}

export function TokenizerPlayground({ initialMode = "subwords", initialText = PRESETS[2] }: { initialMode?: Mode; initialText?: string }) {
  const { bpe, words } = model();
  const maxMerges = bpe.merges.length;
  const [text, setText] = useState(String(initialText));
  const [mode, setMode] = useState<Mode>(initialMode);
  const [merges, setMerges] = useState(maxMerges);

  const toks = useMemo(() => tokenize(text, mode, merges), [text, mode, merges]);
  const unknown = toks.filter((t) => t.id === null).length;
  const vocabSize = mode === "words" ? words.length : mode === "chars" ? CHAR_VOCAB.length : 256 + merges;
  const chars = Array.from(text).length;

  const recent = mode === "subwords" ? bpe.merges.slice(Math.max(0, merges - 4), merges).map((pair, k) => ({
    n: Math.max(0, merges - 4) + k + 1,
    a: showBytes(bpe.vocab[pair[0]]),
    b: showBytes(bpe.vocab[pair[1]]),
    out: showBytes(bpe.vocab[256 + Math.max(0, merges - 4) + k]),
  })) : [];

  const caption =
    mode === "words"
      ? `A vocabulary of the ${words.length - 1} words in the training text, plus [UNK] for anything else. Any word it never saw, including typos, turns into the same useless [UNK].`
      : mode === "chars"
        ? "Tiny vocabulary and nothing English is ever unknown, but every sentence becomes a long string of tokens that each mean very little. Emoji fall outside it entirely."
        : merges === 0
          ? "With no merges, every byte of the text is its own token: the same as characters, except emoji and accents split into several bytes."
          : "Common words become one token, rare words break into familiar pieces, and nothing is ever unknown. Slide the merges down to watch the pieces come apart.";

  return (
    <VizFrame
      title="Tokeniser playground"
      hint="Type, or pick a sentence"
      readouts={
        <>
          <Readout label="tokens" value={toks.length} color={C.signal} big />
          <Readout label="characters" value={chars} />
          <Readout label="vocabulary" value={vocabSize.toLocaleString("en-GB")} color={C.a} />
          {mode !== "subwords" && <Readout label="unknown" value={unknown} color={unknown ? C.b : C.ink3} />}
        </>
      }
      controls={
        <>
          <Segmented
            label="Split into"
            value={mode}
            onChange={setMode}
            options={[
              { value: "words", label: "Words" },
              { value: "chars", label: "Characters" },
              { value: "subwords", label: "Subwords (BPE)" },
            ]}
          />
          {mode === "subwords" ? (
            <Slider label="Merges learned" value={merges} min={0} max={maxMerges} step={1} onChange={setMerges} format={(v) => String(v)} color={C.a} />
          ) : (
            <p className="self-end text-sm text-ink-3">Switch to subwords to see the merges.</p>
          )}
        </>
      }
      caption={caption}
    >
      <div className="grid gap-3 px-5 pt-4">
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 120))}
          aria-label="Text to tokenise"
          spellCheck={false}
          className="w-full rounded-xl border border-line-strong bg-surface-2 px-3.5 py-2.5 font-mono text-[15px] text-ink outline-none transition focus:border-signal/60"
        />
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setText(p)}
              className={clsx(
                "rounded-full border px-2.5 py-1 text-xs transition",
                p === text ? "border-signal/60 bg-signal/10 text-signal" : "border-line-strong text-ink-3 hover:text-ink",
              )}
            >
              {p.length > 22 ? `${p.slice(0, 21)}…` : p}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-28 flex-wrap content-start gap-x-1 gap-y-2.5 px-5 py-5" aria-live="polite">
        {toks.length === 0 && <p className="text-sm text-ink-3">Type something above.</p>}
        {toks.map((t, i) => {
          const unk = t.id === null;
          const col = unk ? C.b : TOKEN_COLOURS[(t.id! * 7) % TOKEN_COLOURS.length];
          return (
            <span key={i} className="flex flex-col items-center">
              <span
                className={clsx("rounded-md border px-1.5 py-0.5 font-mono text-[14px] leading-tight whitespace-pre text-ink", unk && "line-through decoration-1")}
                style={{ background: mix(col, unk ? 0.16 : 0.2), borderColor: mix(col, 0.55) }}
              >
                {t.text}
              </span>
              <span className="mt-0.5 font-mono text-[10px] tabular-nums" style={{ color: unk ? C.b : C.ink3 }}>
                {unk ? "UNK" : t.id}
              </span>
            </span>
          );
        })}
      </div>

      {mode === "subwords" && (
        <div className="border-t border-line px-5 py-3">
          <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">
            {merges === 0 ? "No merges yet: 256 byte tokens" : `Latest merges (of ${merges})`}
          </p>
          <ol className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <li key={r.n} className="rounded-lg border border-line bg-surface-2 px-2 py-1 font-mono text-[12px] text-ink-2">
                <span className="text-ink-3">#{r.n} </span>
                {r.a} + {r.b} → <span className="text-ink">{r.out}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </VizFrame>
  );
}
