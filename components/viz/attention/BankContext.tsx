"use client";

import { useState } from "react";
import { Legend, Readout, Segmented, Slider, VizFrame, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";
import { BANK_LANDMARKS, BANK_MAP, BANK_SENTENCES, softmax } from "./data";

/**
 * "bank" gathers context: it looks at every word in its sentence (line
 * thickness = attention weight), and its meaning moves towards what it looked at.
 */

const W = 560;
const H = 470;
const ROW_Y = 92;
const MAP = { l: 24, r: 536, t: 140, b: 452 };
const mx = (x: number) => MAP.l + x * (MAP.r - MAP.l);
const my = (y: number) => MAP.b - y * (MAP.b - MAP.t);

type SentenceId = (typeof BANK_SENTENCES)[number]["id"];

export function BankContext({ initial = "river" }: { initial?: SentenceId }) {
  const [sid, setSid] = useState<SentenceId>(initial);
  const [mixAmt, setMixAmt] = useState(1);
  const reduced = usePrefersReducedMotion();

  const s = BANK_SENTENCES.find((x) => x.id === sid)!;
  const words = s.words as readonly string[];
  const weights = softmax([...s.scores]);
  const bankAt = words.indexOf("bank");
  const n = words.length;
  const xs = words.map((_, i) => 34 + ((i + 0.5) * (W - 68)) / n);

  const ctx = words.reduce(
    (p, w, i) => ({ x: p.x + weights[i] * BANK_MAP[w].x, y: p.y + weights[i] * BANK_MAP[w].y }),
    { x: 0, y: 0 },
  );
  const home = BANK_MAP.bank;
  const now = { x: home.x + mixAmt * (ctx.x - home.x), y: home.y + mixAmt * (ctx.y - home.y) };
  const sense = now.x < 0.38 ? "river bank" : now.x > 0.62 ? "money bank" : "not sure yet";
  const top = weights
    .map((w, i) => ({ w, word: words[i], i }))
    .filter((t) => t.i !== bankAt)
    .sort((a, b) => b.w - a.w)[0];

  const ease = reduced ? "none" : "transform 700ms cubic-bezier(.22,1,.36,1)";
  const unique = [...new Set(words)];

  return (
    <VizFrame
      title="One word, gathering context"
      hint="Switch sentences"
      readouts={
        <>
          <Readout label="bank looks most at" value={`${top.word} ${Math.round(top.w * 100)}%`} color={C.gradInk} />
          <Readout label="bank now means" value={sense} color={C.signal} big />
        </>
      }
      controls={
        <>
          <Segmented label="Sentence" value={sid} onChange={setSid} options={BANK_SENTENCES.map((x) => ({ value: x.id, label: x.label }))} />
          <Slider label="Context mixed in" value={mixAmt} min={0} max={1} step={0.01} onChange={setMixAmt} format={(v) => `${Math.round(v * 100)}%`} color={C.signal} />
        </>
      }
      caption="Top: how much attention “bank” pays to each word (line thickness), including itself. Bottom: bank’s new meaning is the weighted average of what it looked at. Every number here is hand-set; a real model learns them."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`In "${words.join(" ")}", bank attends most to ${top.word} and comes to mean ${sense}.`}>
        {/* ── sentence with attention arcs ── */}
        {words.map((w, i) => {
          const wt = weights[i];
          const x0 = xs[bankAt];
          const x1 = xs[i];
          const width = 1 + wt * 14;
          if (i === bankAt) {
            return (
              <path
                key={`arc${i}`}
                d={`M${x0 - 7},${ROW_Y - 16} C${x0 - 22},${ROW_Y - 52} ${x0 + 22},${ROW_Y - 52} ${x0 + 7},${ROW_Y - 16}`}
                fill="none"
                stroke={C.grad}
                strokeOpacity={0.85}
                strokeWidth={width}
                strokeLinecap="round"
              />
            );
          }
          const h = Math.min(66, 16 + Math.abs(x1 - x0) * 0.16);
          return (
            <path
              key={`arc${i}`}
              d={`M${x0},${ROW_Y - 16} Q${(x0 + x1) / 2},${ROW_Y - 16 - h * 2} ${x1},${ROW_Y - 16}`}
              fill="none"
              stroke={C.grad}
              strokeOpacity={0.25 + wt * 0.75}
              strokeWidth={width}
              strokeLinecap="round"
            />
          );
        })}
        {words.map((w, i) => (
          <g key={`w${i}`} transform={`translate(${xs[i]} ${ROW_Y})`}>
            <text textAnchor="middle" fontSize={16} fontWeight={i === bankAt ? 700 : 500} fill={i === bankAt ? C.signal : C.ink}>
              {w}
            </text>
            <text y={21} textAnchor="middle" fontSize={13} fill={C.gradInk} fontFamily="var(--font-geist-mono), monospace">
              {Math.round(weights[i] * 100)}%
            </text>
          </g>
        ))}

        {/* ── meaning map ── */}
        <rect x={MAP.l} y={MAP.t - 8} width={MAP.r - MAP.l} height={MAP.b - MAP.t + 16} rx={16} fill={C.surface2} />
        <ellipse cx={mx(0.15)} cy={my(0.8)} rx={92} ry={62} fill={withAlpha(C.a, 0.08)} />
        <ellipse cx={mx(0.85)} cy={my(0.8)} rx={92} ry={62} fill={withAlpha(C.good, 0.08)} />
        <text x={mx(0.03)} y={my(0.98)} fontSize={11} fill={C.a} fontWeight={600} letterSpacing={1}>
          RIVERS &amp; NATURE
        </text>
        <text x={mx(0.97)} y={my(0.98)} fontSize={11} fill={C.good} fontWeight={600} letterSpacing={1} textAnchor="end">
          MONEY &amp; FINANCE
        </text>
        {Object.entries(BANK_LANDMARKS).map(([w, p]) => (
          <g key={w} transform={`translate(${mx(p.x)} ${my(p.y)})`} opacity={0.5}>
            <circle r={3} fill={C.ink3} />
            <text y={-7} textAnchor="middle" fontSize={11} fill={C.ink3}>
              {w}
            </text>
          </g>
        ))}

        {/* lines from bank to what it attends to */}
        {words.map((w, i) =>
          i === bankAt ? null : (
            <line
              key={`l${i}`}
              x1={mx(home.x)}
              y1={my(home.y)}
              x2={mx(BANK_MAP[w].x)}
              y2={my(BANK_MAP[w].y)}
              stroke={C.grad}
              strokeOpacity={0.15 + weights[i] * 0.85}
              strokeWidth={0.75 + weights[i] * 7}
              strokeLinecap="round"
            />
          ),
        )}

        {unique
          .filter((w) => w !== "bank")
          .map((w) => (
            <g key={`p${w}`} transform={`translate(${mx(BANK_MAP[w].x)} ${my(BANK_MAP[w].y)})`}>
              <circle r={5} fill={C.a} />
              <text y={-10} textAnchor="middle" fontSize={14} fill={C.ink2}>
                {w}
              </text>
            </g>
          ))}

        {/* bank before and after */}
        <g transform={`translate(${mx(home.x)} ${my(home.y)})`}>
          <circle r={8} fill={C.surface2} stroke={C.ink3} strokeWidth={2} strokeDasharray="3 3" />
          <text y={24} textAnchor="middle" fontSize={11} fill={C.ink3}>
            bank on its own
          </text>
        </g>
        <line x1={mx(home.x)} y1={my(home.y)} x2={mx(now.x)} y2={my(now.y)} stroke={C.signal} strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="2 4" />
        <g style={{ transform: `translate(${mx(now.x)}px, ${my(now.y)}px)`, transition: ease }}>
          <circle r={14} fill={withAlpha(C.signal, 0.18)} />
          <circle r={7.5} fill={C.signal} />
          <text y={-16} textAnchor="middle" fontSize={14} fontWeight={700} fill={C.signal}>
            bank
          </text>
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.grad, label: "attention weight", shape: "line" },
            { color: C.a, label: "words in the sentence" },
            { color: C.signal, label: "bank, after mixing in context" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
