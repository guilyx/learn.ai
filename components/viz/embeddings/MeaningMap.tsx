"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Legend, Readout, Segmented, VizFrame, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { GROUPS, MAP_WORDS, nearestWords, type Group } from "./words";

/**
 * Forty words, two ways. As one-hot ids every word is equally far from every
 * other. As (hand-placed) embeddings, similar words sit together.
 */

const W = 560;
const H = 440;
const px = (x: number) => 36 + x * 488;
const py = (y: number) => 416 - y * 388;

const SORTED = [...MAP_WORDS].sort((a, b) => a.word.localeCompare(b.word));
const ID = new Map(SORTED.map((w, i) => [w.word, i]));
const grid = (word: string) => {
  const i = ID.get(word)!;
  return { x: 35 + (i % 8) * 70, y: 58 + Math.floor(i / 8) * 84 };
};

type Mode = "onehot" | "embedding";

export function MeaningMap({ initialMode = "onehot", initialWord = "cat" }: { initialMode?: Mode; initialWord?: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [sel, setSel] = useState(String(initialWord));
  const [lineDelay, setLineDelay] = useState(0.15);
  const reduced = usePrefersReducedMotion();
  const emb = mode === "embedding";
  const near = nearestWords(sel, 4);
  const nearSet = new Set(near.map((n) => n.word));
  const selW = MAP_WORDS.find((w) => w.word === sel)!;

  return (
    <VizFrame
      title="A map of meaning"
      hint="Tap a word"
      readouts={
        <>
          <Readout label="word" value={sel} color={C.signal} big />
          <Readout label="id" value={ID.get(sel)!} />
          <Readout label="coordinates" value={emb ? `(${selW.x.toFixed(2)}, ${selW.y.toFixed(2)})` : "40 numbers, one is 1"} color={emb ? C.a : C.ink3} />
        </>
      }
      controls={
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setLineDelay(0.9);
          }}
          options={[
            { value: "onehot", label: "One-hot ids" },
            { value: "embedding", label: "Embeddings" },
          ]}
        />
      }
      caption={
        emb
          ? "Coordinates here are placed by hand so the picture is readable. A real model learns its own, with hundreds of numbers per token, from billions of words."
          : "In alphabetical (id) order. Each word is its own axis, so “cat” is exactly as far from “kitten” as from “london”: 1.41 for every pair."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Words placed on a map. Similar words are close together in embedding mode.">
        {/* neighbour lines */}
        {emb &&
          near.map((n) => (
            <motion.line
              key={`${sel}-${n.word}`}
              x1={px(selW.x)}
              y1={py(selW.y)}
              x2={px(n.x)}
              y2={py(n.y)}
              stroke={C.signal}
              strokeWidth={1.5}
              strokeDasharray="3 4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.7 }}
              transition={{ duration: 0.4, delay: reduced ? 0 : lineDelay }}
            />
          ))}

        {MAP_WORDS.map((w, i) => {
          const pos = emb ? { x: px(w.x), y: py(w.y) } : grid(w.word);
          const isSel = w.word === sel;
          const isNear = emb && nearSet.has(w.word);
          const col = emb ? GROUPS[w.group].color : C.ink3;
          const pick = () => {
            setSel(w.word);
            setLineDelay(0.15);
          };
          return (
            <g
              key={w.word}
              onClick={pick}
              onPointerEnter={(e) => e.pointerType === "mouse" && pick()}
              style={{
                transform: `translate(${pos.x}px, ${pos.y}px)`,
                transition: reduced ? "none" : `transform 900ms cubic-bezier(.22,1,.36,1) ${(i % 13) * 22}ms`,
                cursor: "pointer",
              }}
            >
              <rect x={-32} y={-24} width={64} height={34} fill="transparent" />
              {isSel && <circle r={10} fill="none" stroke={C.signal} strokeWidth={2} />}
              <circle r={isSel || isNear ? 5 : 4} fill={isSel ? C.signal : col} style={{ transition: "fill 400ms" }} />
              <text
                y={isSel ? -15 : -10}
                textAnchor="middle"
                fontSize={14}
                fontWeight={isSel || isNear ? 600 : 400}
                fill={isSel ? C.signal : isNear ? C.ink : emb ? C.ink2 : C.ink2}
              >
                {w.word}
              </text>
              {!emb && (
                <text y={20} textAnchor="middle" fontSize={10} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
                  #{ID.get(w.word)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line px-5 py-3 text-sm">
        {emb ? (
          <>
            <span className="text-ink-3">Nearest to “{sel}”:</span>
            {near.map((n) => (
              <span key={n.word} className="flex items-baseline gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1">
                <span className="size-2 rounded-full" style={{ background: GROUPS[n.group].color }} />
                <span className="text-ink">{n.word}</span>
                <span className="font-mono text-xs text-ink-3">{n.d.toFixed(2)}</span>
              </span>
            ))}
          </>
        ) : (
          <span className="text-ink-3">
            Nearest to “{sel}”: <span className="text-ink-2">all 39 other words, tied at 1.41.</span> No word is closer than any other.
          </span>
        )}
      </div>
      {emb && (
        <div className="px-5 pb-3">
          <Legend items={(Object.keys(GROUPS) as Group[]).map((g) => ({ color: GROUPS[g].color, label: GROUPS[g].label }))} />
        </div>
      )}
    </VizFrame>
  );
}
