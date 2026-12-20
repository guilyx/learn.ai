"use client";

import { useId, useState } from "react";
import { Readout, Segmented, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { HEADS, HEAD_TOKENS, headWeights } from "./data";
import { readableOn } from "./readable";

/**
 * Three attention heads on the same sentence, each with its own pattern.
 * Toggle the causal mask to see what a text-writing model is allowed to look at.
 */

const W = 560;
const LEFT = 92;
const TOP = 40;
const N = HEAD_TOKENS.length;
const CW = (W - LEFT - 12) / N;
const CH = 46;
const ARC_Y = TOP + N * CH + 112;
const H = ARC_Y + 34;

type HeadId = (typeof HEADS)[number]["id"];

export function AttentionHeads({ initialHead = "prev", initialCausal = false }: { initialHead?: HeadId; initialCausal?: boolean }) {
  const theme = useTheme();
  const [hid, setHid] = useState<HeadId>(initialHead);
  const [causal, setCausal] = useState(Boolean(initialCausal));
  const [qi, setQi] = useState(4); // "it"
  const hatch = `mask-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const head = HEADS.find((h) => h.id === hid)!;
  const W8 = headWeights(head.scores, causal);
  const row = W8[qi];
  const best = row.indexOf(Math.max(...row));
  const xs = HEAD_TOKENS.map((_, j) => LEFT + j * CW + CW / 2);

  return (
    <VizFrame
      title="Different heads, different questions"
      hint="Tap a row"
      readouts={
        <>
          <Readout label="query" value={HEAD_TOKENS[qi]} color={C.ink} />
          <Readout label="looks most at" value={`${HEAD_TOKENS[best]} ${Math.round(row[best] * 100)}%`} color={C.gradInk} big />
        </>
      }
      controls={
        <>
          <Segmented label="Head" value={hid} onChange={setHid} options={HEADS.map((h) => ({ value: h.id, label: h.label }))} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-ink-2">Causal mask (no peeking ahead)</span>
            <VizButton variant={causal ? "primary" : "ghost"} onClick={() => setCausal((c) => !c)} className="w-fit">
              {causal ? "On: only earlier words" : "Off: see every word"}
            </VizButton>
          </div>
        </>
      }
      caption={
        <>
          {head.blurb} {causal && "With the mask on, the greyed squares above the diagonal are forbidden: each word can only use itself and earlier words."} The
          patterns are hand-made, modelled on kinds of heads found in trained models.
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`${head.label} head: ${HEAD_TOKENS[qi]} attends most to ${HEAD_TOKENS[best]}`}>
        <defs>
          <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill={C.surface2} />
            <line x1="0" y1="0" x2="0" y2="7" stroke={C.lineStrong} strokeWidth="2" />
          </pattern>
        </defs>

        <text x={LEFT - 6} y={TOP - 12} textAnchor="end" fontSize={11} fill={C.ink3}>
          query ↓ key →
        </text>
        {HEAD_TOKENS.map((t, j) => (
          <text key={`c${j}`} x={xs[j]} y={TOP - 12} textAnchor="middle" fontSize={15} fill={C.ink2}>
            {t}
          </text>
        ))}

        {W8.map((r, i) => (
          <g key={`r${i}`} onClick={() => setQi(i)} style={{ cursor: "pointer" }}>
            <text x={LEFT - 10} y={TOP + i * CH + CH / 2 + 6} textAnchor="end" fontSize={16} fontWeight={i === qi ? 700 : 400} fill={i === qi ? C.gradInk : C.ink2}>
              {HEAD_TOKENS[i]}
            </text>
            {r.map((w, j) => {
              const masked = causal && j > i;
              return (
                <g key={j}>
                  <rect
                    x={LEFT + j * CW}
                    y={TOP + i * CH}
                    width={CW}
                    height={CH}
                    fill={masked ? `url(#${hatch})` : mix(C.grad, 0.05 + 0.9 * w)}
                    shapeRendering="crispEdges"
                  />
                  {!masked && w >= 0.05 && (
                    <text
                      x={LEFT + j * CW + CW / 2}
                      y={TOP + i * CH + CH / 2 + 5}
                      textAnchor="middle"
                      fontSize={15}
                      fill={w > 0.3 ? readableOn(mix(C.grad, 0.05 + 0.9 * w), theme) : C.ink2}
                      fontFamily="var(--font-geist-mono), monospace"
                    >
                      {Math.round(w * 100)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
        <rect x={LEFT} y={TOP + qi * CH} width={CW * N} height={CH} fill="none" stroke={C.signal} strokeWidth={2.5} rx={3} />

        {/* the same row, as lines over the sentence */}
        <text x={14} y={TOP + N * CH + 30} fontSize={13} fill={C.ink3}>
          “{HEAD_TOKENS[qi]}” gathers from:
        </text>
        {row.map((w, j) => {
          if (w < 0.005) return null;
          const x0 = xs[qi];
          const x1 = xs[j];
          if (j === qi) {
            return (
              <path
                key={`a${j}`}
                d={`M${x0 - 6},${ARC_Y - 16} C${x0 - 20},${ARC_Y - 50} ${x0 + 20},${ARC_Y - 50} ${x0 + 6},${ARC_Y - 16}`}
                fill="none"
                stroke={C.grad}
                strokeWidth={1 + w * 12}
                strokeOpacity={0.3 + 0.7 * w}
                strokeLinecap="round"
              />
            );
          }
          const h = Math.min(64, 14 + Math.abs(x1 - x0) * 0.17);
          return (
            <path
              key={`a${j}`}
              d={`M${x0},${ARC_Y - 16} Q${(x0 + x1) / 2},${ARC_Y - 16 - 2 * h} ${x1},${ARC_Y - 16}`}
              fill="none"
              stroke={C.grad}
              strokeWidth={1 + w * 12}
              strokeOpacity={0.3 + 0.7 * w}
              strokeLinecap="round"
            />
          );
        })}
        {HEAD_TOKENS.map((t, j) => (
          <text
            key={`s${j}`}
            x={xs[j]}
            y={ARC_Y}
            textAnchor="middle"
            fontSize={17}
            fontWeight={j === qi ? 700 : 400}
            fill={j === qi ? C.gradInk : causal && j > qi ? C.ink3 : C.ink}
            onClick={() => setQi(j)}
            style={{ cursor: "pointer" }}
          >
            {t}
          </text>
        ))}
      </svg>
    </VizFrame>
  );
}
