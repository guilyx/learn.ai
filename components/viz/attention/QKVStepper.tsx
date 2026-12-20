"use client";

import { useState } from "react";
import clsx from "clsx";
import { Legend, Segmented, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { K, Q, QKV_TOKENS, QK_DIMS, V, V_DIMS, attentionRow } from "./data";
import { readableOn } from "./readable";

/**
 * Scaled dot-product attention for one query, one stage at a time:
 * scores → scale by √d → softmax → weighted sum of values. Plus the full
 * attention matrix, where each row is one token's weights.
 */

const STAGES = [
  { label: "1 · Score", title: "Dot the query with every key" },
  { label: "2 · Scale", title: "Divide by √d = √4 = 2" },
  { label: "3 · Softmax", title: "Turn scores into weights" },
  { label: "4 · Mix", title: "Weighted sum of the values" },
] as const;

const fmt = (v: number, dp = 2) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(dp));

function Vec({ v, color, dim, dp = 0, label }: { v: number[]; color: string; dim?: boolean; dp?: number; label?: string }) {
  const theme = useTheme();
  const max = 2;
  return (
    <span className={clsx("inline-flex gap-0.5 transition-opacity", dim && "opacity-25")} aria-label={label}>
      {v.map((x, i) => {
        const bg = mix(color, 0.1 + 0.6 * Math.min(1, Math.abs(x) / max));
        return (
          <span
            key={i}
            className="grid h-6 w-[26px] place-items-center rounded-[5px] font-mono text-[11px] tabular-nums"
            style={{ background: bg, color: readableOn(bg, theme) }}
          >
            {fmt(x, dp)}
          </span>
        );
      })}
    </span>
  );
}

function DimHeader({ dims }: { dims: string[] }) {
  return (
    <span className="inline-flex gap-0.5">
      {dims.map((d) => (
        <span key={d} className="w-[26px] truncate text-center text-[9px] leading-tight text-ink-3" title={d}>
          {d.slice(0, 4)}
        </span>
      ))}
    </span>
  );
}

export function QKVStepper({ initialQuery = 3, initialStage = 0 }: { initialQuery?: number; initialStage?: number }) {
  const theme = useTheme();
  const [qi, setQi] = useState(Number(initialQuery));
  const [stage, setStage] = useState(Number(initialStage));
  const row = attentionRow(qi);
  const all = QKV_TOKENS.map((_, i) => attentionRow(i));
  const best = row.weights.indexOf(Math.max(...row.weights));
  const qTok = QKV_TOKENS[qi];

  const explain = [
    `Multiply “${qTok}”’s query with each key, number by number, and add up. “${QKV_TOKENS[row.scores.indexOf(Math.max(...row.scores))]}” scores highest: its key matches what “${qTok}” is looking for.`,
    `Every score is divided by √4 = 2, the square root of the vector length. With long vectors this stops scores from getting huge.`,
    `Softmax turns the scores into weights between 0 and 1 that add up to 1. “${qTok}” will take ${Math.round(row.weights[best] * 100)}% of its update from “${QKV_TOKENS[best]}”.`,
    `Each value is multiplied by its weight and the results are added. “${qTok}”’s output is mostly “${QKV_TOKENS[best]}”’s value: it has gathered that information.`,
  ][stage];

  // heatmap geometry
  const HW = 560;
  const left = 104;
  const cell = (HW - left - 16) / 4;
  const topPad = 34;
  const ch = 52;
  const HH = topPad + ch * 4 + 10;

  return (
    <VizFrame
      title="Attention, one step at a time"
      hint="Step through, then tap a row"
      controls={
        <>
          <Segmented label="Query token" value={qi} onChange={setQi} options={QKV_TOKENS.map((t, i) => ({ value: i, label: t }))} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-ink-2">Stage</span>
            <div className="flex flex-wrap items-center gap-2">
              <VizButton onClick={() => setStage((s) => Math.max(0, s - 1))} disabled={stage === 0}>
                Back
              </VizButton>
              <VizButton variant="primary" onClick={() => setStage((s) => Math.min(3, s + 1))} disabled={stage === 3}>
                Next: {stage < 3 ? STAGES[stage + 1].label.split(" · ")[1] : "done"}
              </VizButton>
            </div>
          </div>
        </>
      }
    >
      {/* stage tabs */}
      <div className="flex gap-1 overflow-x-auto px-5 pt-4" role="tablist">
        {STAGES.map((s, i) => (
          <button
            key={s.label}
            role="tab"
            aria-selected={i === stage}
            onClick={() => setStage(i)}
            className={clsx(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition",
              i === stage ? "bg-grad/15 text-grad-ink" : i < stage ? "text-ink-2" : "text-ink-3",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="px-5 pt-2 text-[15px] font-medium text-ink">{STAGES[stage].title}</p>

      {/* the query */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-3">
        <span className="text-sm text-ink-2">
          query of <span className="font-semibold text-grad-ink">{qTok}</span>
        </span>
        <Vec v={Q[qi]} color={C.grad} label={`query of ${qTok}`} />
      </div>

      {/* the table */}
      <div className="overflow-x-auto px-5 py-4">
        <table className="w-full border-separate border-spacing-y-1 text-left text-sm">
          <thead>
            <tr className="text-[11px] text-ink-3">
              <th className="font-normal">token</th>
              <th className={clsx("font-normal", stage === 3 && "hidden sm:table-cell")}>
                key <span className="text-data-a">k</span>
                <br />
                <DimHeader dims={QK_DIMS} />
              </th>
              <th className="pr-1 text-right font-normal">q·k</th>
              <th className="pl-2 text-right font-normal">÷√4</th>
              <th className="pl-3 font-normal">weight</th>
              <th className={clsx("font-normal", stage < 3 && "hidden sm:table-cell")}>
                value <span className="text-violet">v</span>
                <br />
                <DimHeader dims={V_DIMS} />
              </th>
            </tr>
          </thead>
          <tbody>
            {QKV_TOKENS.map((t, j) => (
              <tr key={t} className={clsx("transition-colors", stage >= 2 && j === best && "bg-grad/[0.06]")}>
                <td className="pr-2 font-medium text-ink">{t}</td>
                <td className={clsx("pr-2", stage === 3 && "hidden sm:table-cell")}>
                  <Vec v={K[j]} color={C.a} dim={stage === 3} label={`key of ${t}`} />
                </td>
                <td className={clsx("pr-1 text-right font-mono tabular-nums", stage === 0 ? "text-ink" : "text-ink-3")}>{row.scores[j]}</td>
                <td className={clsx("pl-2 text-right font-mono tabular-nums", stage < 1 ? "text-ink-3/30" : stage === 1 ? "text-ink" : "text-ink-3")}>
                  {stage >= 1 ? fmt(row.scaled[j]) : "·"}
                </td>
                <td className="pl-3">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-10 overflow-hidden rounded-full bg-surface-3 sm:w-16">
                      <span
                        className="block h-full rounded-full bg-grad transition-all duration-500"
                        style={{ width: stage >= 2 ? `${row.weights[j] * 100}%` : "0%" }}
                      />
                    </span>
                    <span className={clsx("w-9 font-mono text-xs tabular-nums", stage >= 2 ? "text-grad-ink" : "text-ink-3/30")}>
                      {stage >= 2 ? `${Math.round(row.weights[j] * 100)}%` : "·"}
                    </span>
                  </span>
                </td>
                <td className={clsx(stage < 3 && "hidden sm:table-cell")}>
                  <Vec v={V[j]} color={C.violet} dim={stage < 3} label={`value of ${t}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className={clsx("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 transition-opacity", stage < 3 && "opacity-25")}>
          <span className="text-sm text-ink-2">
            output for <span className="font-semibold text-signal">{qTok}</span> = Σ weight × value
          </span>
          <Vec v={row.out} color={C.signal} dp={2} label={`output for ${qTok}`} />
        </div>
      </div>

      <p className="border-t border-line px-5 py-3 text-sm leading-relaxed text-ink-2">{explain}</p>

      {/* full attention matrix */}
      <div className="border-t border-line">
        <p className="px-5 pt-3 text-xs font-medium tracking-wide text-ink-3 uppercase">
          Every token does this at once. Each row is one token’s weights.
        </p>
        <svg viewBox={`0 0 ${HW} ${HH}`} className="w-full select-none" role="img" aria-label="Attention weights for every query token">
          {QKV_TOKENS.map((t, j) => (
            <text key={`c${t}`} x={left + j * cell + cell / 2} y={topPad - 10} textAnchor="middle" fontSize={17} fill={C.ink2}>
              {t}
            </text>
          ))}
          <text x={left - 12} y={topPad - 10} textAnchor="end" fontSize={12} fill={C.ink3}>
            query ↓ key →
          </text>
          {all.map((r, i) => (
            <g key={`r${i}`} onClick={() => setQi(i)} style={{ cursor: "pointer" }}>
              <text x={left - 12} y={topPad + i * ch + ch / 2 + 6} textAnchor="end" fontSize={17} fontWeight={i === qi ? 700 : 400} fill={i === qi ? C.gradInk : C.ink2}>
                {QKV_TOKENS[i]}
              </text>
              {r.weights.map((w, j) => (
                <g key={j}>
                  <rect x={left + j * cell} y={topPad + i * ch} width={cell} height={ch} fill={mix(C.grad, 0.06 + 0.9 * w)} shapeRendering="crispEdges" />
                  <text
                    x={left + j * cell + cell / 2}
                    y={topPad + i * ch + ch / 2 + 5}
                    textAnchor="middle"
                    fontSize={16}
                    fill={w > 0.3 ? readableOn(mix(C.grad, 0.06 + 0.9 * w), theme) : C.ink2}
                    fontFamily="var(--font-geist-mono), monospace"
                  >
                    {Math.round(w * 100)}%
                  </text>
                </g>
              ))}
            </g>
          ))}
          <rect x={left} y={topPad + qi * ch} width={cell * 4} height={ch} fill="none" stroke={C.signal} strokeWidth={2.5} rx={3} />
        </svg>
        <div className="px-5 pb-3">
          <Legend
            items={[
              { color: C.grad, label: "query / attention weight" },
              { color: C.a, label: "key" },
              { color: C.violet, label: "value" },
              { color: C.signal, label: "output" },
            ]}
          />
        </div>
      </div>
    </VizFrame>
  );
}
