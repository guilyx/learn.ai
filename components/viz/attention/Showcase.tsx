"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Readout,
  Segmented,
  VizButton,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useReadableFontSize,
  useWidth,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { SENTENCE, WEIGHTS } from "./showcase-data";

/**
 * The finished attention layer on the project's sentence. Tap a word to see where it looks:
 * arc thickness and the number under each word are its attention weights (each row sums to 1).
 * "Identity" uses the words' own vectors as queries and keys; Head 1 and Head 2 are the two
 * heads of the project's multi-head attention. The causal mask stops words looking ahead.
 */

type Mode = keyof typeof WEIGHTS;
const MODES: { value: Mode; label: string }[] = [
  { value: "identity", label: "Identity" },
  { value: "head1", label: "Head 1" },
  { value: "head2", label: "Head 2" },
];
const NOTE: Record<Mode, string> = {
  identity: "Queries and keys are the words' own vectors, so similar words find each other: the two “the”s.",
  head1: "Head 1 of the project's two heads. Its projections are random, not trained, so its attention is spread out.",
  head2: "Head 2 of the project's two heads. Its projections are random, not trained, so its attention is spread out.",
};
const N = SENTENCE.length;
const CYCLE_SECONDS = 1.9;
const PAUSE_AFTER_TAP = 6;

const two = (v: number) => v.toFixed(2);

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const [mode, setMode] = useState<Mode>("identity");
  const [masked, setMasked] = useState(false);
  const [sel, setSel] = useState(0);
  const clock = useRef({ t: 0, pause: 0 });
  const [fontRef, fs] = useReadableFontSize<SVGGElement>(12, 20);
  const [boxRef, boxW] = useWidth<HTMLDivElement>();

  useAnimationFrame(
    (dt) => {
      const k = clock.current;
      if (k.pause > 0) {
        k.pause -= dt;
        return;
      }
      k.t += dt;
      if (k.t > CYCLE_SECONDS) {
        k.t = 0;
        setSel((s) => (s + 1) % N);
      }
    },
    compact && inView && !reduced,
  );

  const pick = (i: number) => {
    setSel(i);
    clock.current = { t: 0, pause: PAUSE_AFTER_TAP };
  };

  // narrow layout for the compact card and for phones, wide one otherwise
  const small = compact || (boxW > 0 && boxW < 480);
  const W = small ? 400 : 560;
  const H = small ? 250 : 262;
  const pad = small ? 10 : 16;
  const slot = (W - 2 * pad) / N;
  const chipW = slot - (small ? 8 : 10);
  const chipH = 40;
  const chipY = small ? 164 : 186; // top of the chips
  const x = (i: number) => pad + (i + 0.5) * slot;
  const wordSize = small ? 18 : Math.max(15, fs * 1.15);
  const numSize = small ? 15 : fs;

  const row = WEIGHTS[mode][masked ? "masked" : "open"][sel];
  const maxW = Math.max(...row);
  const best = row.map((w, j) => ({ w, j })).sort((a, b) => b.w - a.w)[0];

  const arc = (j: number) => {
    const y = chipY - 3;
    if (j === sel) {
      const r = small ? 18 : 20;
      return `M${x(j) - 9},${y} C${x(j) - r - 8},${y - 2.4 * r} ${x(j) + r + 8},${y - 2.4 * r} ${x(j) + 9},${y}`;
    }
    const d = Math.abs(j - sel);
    const h = (small ? 16 : 18) + (small ? 25 : 30) * d;
    const x0 = x(sel) + (j > sel ? 6 : -6);
    const x1 = x(j);
    return `M${x0},${y} Q${(x0 + x1) / 2},${y - 2 * h} ${x1},${y}`;
  };

  const label = `Attention in "${SENTENCE.join(" ")}"${masked ? " with the causal mask" : ""}, ${MODES.find((m) => m.value === mode)!.label}: word ${sel + 1}, "${SENTENCE[sel]}", gives ${row
    .map((w, j) => `${two(w)} to "${SENTENCE[j]}"${j === sel ? " (itself)" : ""}`)
    .join(", ")}.`;

  const svg = (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={label}>
      {/* arcs from the selected word to every word it may see */}
      <g key={`${mode}-${masked}-${sel}`}>
        {row.map((w, j) =>
          masked && j > sel ? null : (
            <motion.path
              key={j}
              d={arc(j)}
              fill="none"
              stroke={C.signal}
              strokeOpacity={0.3 + 0.7 * (w / maxW)}
              strokeWidth={1.2 + (small ? 13 : 15) * w}
              strokeLinecap="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : 0.03 * Math.abs(j - sel) }}
            />
          ),
        )}
      </g>
      <g ref={fontRef}>
        {SENTENCE.map((word, j) => {
          const hidden = masked && j > sel;
          const me = j === sel;
          const w = row[j];
          return (
            <g
              key={j}
              onClick={() => pick(j)}
              onPointerEnter={(e) => !compact && e.pointerType === "mouse" && pick(j)}
              style={{ cursor: "pointer" }}
            >
              <rect x={x(j) - slot / 2} y={chipY - 40} width={slot} height={H - chipY + 40} fill="transparent" />
              <rect
                x={x(j) - chipW / 2}
                y={chipY}
                width={chipW}
                height={chipH}
                rx={10}
                fill={me ? C.signal : hidden ? C.surface2 : mix(C.signal, 0.06 + 0.5 * (w / maxW))}
                stroke={me ? C.signal : hidden ? C.lineStrong : mix(C.signal, 0.45)}
                strokeDasharray={hidden ? "4 4" : undefined}
                style={{ transition: "fill 250ms" }}
              />
              <text
                x={x(j)}
                y={chipY + chipH / 2 + wordSize * 0.35}
                textAnchor="middle"
                fontSize={wordSize}
                fontWeight={me ? 600 : 500}
                fontFamily="var(--font-geist-sans), sans-serif"
                fill={me ? C.signalInk : hidden ? C.ink3 : C.ink}
              >
                {word}
              </text>
              <text
                x={x(j)}
                y={chipY + chipH + 8 + numSize}
                textAnchor="middle"
                fontSize={numSize}
                fontFamily="var(--font-geist-mono), monospace"
                fontWeight={j === best.j ? 600 : 400}
                fill={hidden ? C.ink3 : j === best.j ? C.signal : C.ink2}
              >
                {hidden ? "–" : two(w)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );

  if (compact) {
    return (
      <div className="w-full" ref={wrap}>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">{svg}</div>
      </div>
    );
  }

  return (
    <div className="w-full" ref={wrap}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div ref={boxRef} className="px-2 pt-2 sm:px-4 sm:pt-3">
          {svg}
        </div>
        <div className="border-t border-line px-4 py-3 sm:px-5">
          <div className="flex flex-wrap gap-2">
            <Readout
              label={`“${SENTENCE[sel]}” looks most at`}
              value={`${SENTENCE[best.j]}${best.j === sel ? " (itself)" : ""} · ${two(best.w)}`}
              color={C.signal}
              big
            />
            <Readout label="weights add up to" value={two(row.reduce((s, v) => s + v, 0))} color={C.ink2} />
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
            <Segmented label="Queries and keys" options={MODES} value={mode} onChange={setMode} />
            <VizButton variant={masked ? "primary" : "ghost"} onClick={() => setMasked((m) => !m)}>
              {masked ? "✓ Causal mask" : "Causal mask"}
            </VizButton>
          </div>
          <p className="mt-3 text-sm text-ink-3">
            Tap a word to see where it looks. {masked ? "With the mask, no word can look ahead." : NOTE[mode]}
          </p>
        </div>
      </div>
    </div>
  );
}
