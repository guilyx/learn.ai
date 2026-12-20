"use client";

import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Readout, Segmented, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, mix, withAlpha } from "@/lib/palette";
import { BINS, binOf, confusion, makeScores, roc, type ScoreSet } from "./scores";

/**
 * Every message gets a spam probability from the model. You choose the cut-off.
 * Watch the four kinds of outcome, and the scores built from them, trade off.
 */

const W = 560;
const M = { l: 24, r: 24 };
const DOT = 5.2;
const GAP = 11.4;

const pct = (v: number) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : "—");

export function ThresholdLab({
  set: initialSet = "balanced",
  allowRare = true,
  showRoc = false,
  initialThreshold = 0.5,
}: {
  set?: ScoreSet;
  allowRare?: boolean;
  showRoc?: boolean;
  initialThreshold?: number;
}) {
  const [set, setSet] = useState<ScoreSet>(initialSet);
  const items = useMemo(() => makeScores(set), [set]);
  const curve = useMemo(() => roc(items), [items]);
  const [k, setK] = useState(Math.round(Number(initialThreshold) * BINS));
  const svg = useRef<SVGSVGElement>(null);

  // stack dots into bins: spam stacks up from the axis, real messages stack down
  const { dots, upH, downH } = useMemo(() => {
    const cnt = { 0: new Array(BINS).fill(0), 1: new Array(BINS).fill(0) };
    const d = items
      .slice()
      .sort((a, b) => a.score - b.score)
      .map((it) => {
        const bin = binOf(it.score);
        const level = cnt[it.label][bin]++;
        return { ...it, bin, level };
      });
    const up = Math.max(...cnt[1]);
    const down = Math.max(...cnt[0]);
    return { dots: d, upH: Math.max(4, up) * GAP + 14, downH: Math.max(4, down) * GAP + 14 };
  }, [items]);

  const top = 40;
  const axisY = top + upH + 4;
  const axisGap = 34;
  const downY = axisY + axisGap;
  const H = downY + downH + 6;

  const x = scaleLinear([0, 1], [M.l, W - M.r]);
  const t = k / BINS;
  const c = confusion(items, k);

  const { handlers, dragging } = useSvgDrag(svg, (pt) => setK(clamp(Math.round(x.invert(pt.x) * BINS), 0, BINS)));

  const cx = (bin: number) => x((bin + 0.5) / BINS);

  return (
    <VizFrame
      title="Where do you draw the line?"
      hint="Drag the threshold"
      readouts={
        <>
          <Readout label="accuracy" value={pct(c.accuracy)} color={C.ink} big />
          <Readout label="precision" value={pct(c.precision)} color={C.signal} big />
          <Readout label="recall" value={pct(c.recall)} color={C.signal} big />
          {showRoc && (
            <Readout
              label="F1"
              value={Number.isFinite(c.precision) && c.precision + c.recall > 0 ? ((2 * c.precision * c.recall) / (c.precision + c.recall)).toFixed(2) : "—"}
              color={C.ink2}
            />
          )}
        </>
      }
      controls={
        <>
          <Slider
            label="threshold: flag as spam if P(spam) ≥"
            value={t}
            min={0}
            max={1}
            step={1 / BINS}
            onChange={(v) => setK(Math.round(v * BINS))}
            format={(v) => v.toFixed(3).replace(/0+$/, "").replace(/\.$/, ".0")}
          />
          <div className="flex flex-wrap items-end gap-2">
            {allowRare && (
              <Segmented
                label="Messages"
                value={set}
                onChange={setSet}
                options={[
                  { value: "balanced", label: "Half spam" },
                  { value: "rare", label: "Rare spam (5%)" },
                ]}
              />
            )}
            <VizButton onClick={() => setK(BINS)} variant={k === BINS ? "primary" : "ghost"}>
              Always say “not spam”
            </VizButton>
          </div>
        </>
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img" aria-label="Messages placed by spam probability, with a movable threshold">
        {/* flagged region */}
        <rect x={x(t)} y={top - 28} width={x(1) - x(t)} height={H - top + 22} fill={withAlpha(C.b, 0.07)} />
        <text x={x(1) - 4} y={top - 12} textAnchor="end" fontSize={13} fill={C.b} opacity={k < BINS ? 1 : 0.4}>
          flagged as spam →
        </text>
        <text x={x(0) + 4} y={top - 12} fontSize={13} fill={C.a} opacity={k > 0 ? 1 : 0.4}>
          ← let through
        </text>

        {/* lane labels */}
        <text x={x(0) + 4} y={top + 8} fontSize={13} fill={C.ink3}>
          actually spam
        </text>
        <text x={x(0) + 4} y={H - 8} fontSize={13} fill={C.ink3}>
          actually not spam
        </text>

        {/* axis */}
        <line x1={x(0)} x2={x(1)} y1={axisY} y2={axisY} stroke={C.lineStrong} />
        <line x1={x(0)} x2={x(1)} y1={downY - 6} y2={downY - 6} stroke={C.lineStrong} />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <text key={v} x={x(v)} y={axisY + 20} textAnchor="middle" fontSize={12.5} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
            {v}
          </text>
        ))}

        {dots.map((d, i) => {
          const flagged = d.bin >= k;
          const right = flagged === (d.label === 1);
          const cy = d.label === 1 ? axisY - 8 - d.level * GAP : downY + 2 + d.level * GAP;
          const col = d.label === 1 ? C.b : C.a;
          return (
            <g key={i}>
              <circle cx={cx(d.bin)} cy={cy} r={DOT} fill={right ? col : C.surface} stroke={col} strokeWidth={right ? 0 : 1.6} />
              {!right && <circle cx={cx(d.bin)} cy={cy} r={DOT + 2.6} fill="none" stroke={C.bad} strokeWidth={1} strokeOpacity={0.8} />}
            </g>
          );
        })}

        {/* threshold */}
        <rect x={x(t) - 24} y={0} width={48} height={H} fill="transparent" {...handlers} />
        <g pointerEvents="none">
          <line x1={x(t)} x2={x(t)} y1={top - 28} y2={H - 2} stroke={C.signal} strokeWidth={2.5} />
          <circle cx={x(t)} cy={top - 28} r={dragging ? 10 : 8.5} fill={C.signal} stroke={C.surface} strokeWidth={2} />
        </g>
      </svg>

      <div className={clsx("grid gap-4 border-t border-line px-5 py-4", showRoc && "md:grid-cols-[1fr_210px]")}>
        <Matrix c={c} />
        {showRoc && <RocPlot pts={curve.pts} auc={curve.auc} k={k} />}
      </div>
    </VizFrame>
  );
}

function Matrix({ c }: { c: ReturnType<typeof confusion> }) {
  const cell = (n: number, label: string, good: boolean) => (
    <div
      className="rounded-xl border px-3 py-2.5"
      style={{ borderColor: mix(good ? C.good : C.bad, 0.35), background: mix(good ? C.good : C.bad, n ? 0.1 : 0.03) }}
    >
      <p className="font-mono text-2xl font-semibold text-ink tabular-nums">{n}</p>
      <p className="text-xs leading-tight" style={{ color: good ? C.good : C.bad }}>
        {label}
      </p>
    </div>
  );
  return (
    <div>
      <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-xs text-ink-3">
        <span />
        <span className="text-center">model says spam</span>
        <span className="text-center">model says not spam</span>
        <span className="pr-1 text-right">
          is <span style={{ color: C.b }}>spam</span>
        </span>
        {cell(c.tp, "caught (true positive)", true)}
        {cell(c.fn, "missed (false negative)", false)}
        <span className="pr-1 text-right">
          is <span style={{ color: C.a }}>not spam</span>
        </span>
        {cell(c.fp, "false alarm (false positive)", false)}
        {cell(c.tn, "let through (true negative)", true)}
      </div>
    </div>
  );
}

function RocPlot({ pts, auc, k }: { pts: { fpr: number; tpr: number; k: number }[]; auc: number; k: number }) {
  const S = 210;
  const m = { l: 30, r: 8, t: 8, b: 30 };
  const x = scaleLinear([0, 1], [m.l, S - m.r]);
  const y = scaleLinear([0, 1], [S - m.b, m.t]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(p.fpr).toFixed(1)},${y(p.tpr).toFixed(1)}`).join(" ");
  const cur = pts.find((p) => p.k === k) ?? pts[0];
  return (
    <div>
      <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-[240px]" role="img" aria-label="ROC curve">
        <rect x={m.l} y={m.t} width={S - m.l - m.r} height={S - m.t - m.b} fill="none" stroke={C.lineStrong} />
        <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke={C.ink3} strokeDasharray="3 4" />
        <path d={`${d} L${x(0)},${y(0)} L${x(1)},${y(0)} Z`} fill={withAlpha(C.signal, 0.08)} />
        <path d={d} fill="none" stroke={C.signal} strokeWidth={2} />
        <circle cx={x(cur.fpr)} cy={y(cur.tpr)} r={5} fill={C.signal} stroke={C.surface} strokeWidth={2} />
        <text x={(m.l + S - m.r) / 2} y={S - 4} textAnchor="middle" fontSize={10} fill={C.ink2}>
          false alarm rate
        </text>
        <text transform={`translate(9 ${(m.t + S - m.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize={10} fill={C.ink2}>
          recall
        </text>
        {[0, 1].map((v) => (
          <g key={v} fontSize={9} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
            <text x={x(v)} y={S - m.b + 11} textAnchor="middle">
              {v}
            </text>
            <text x={m.l - 4} y={y(v) + 3} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={x(0.95)} y={y(0.06)} textAnchor="end" fontSize={11} fill={C.signal} fontFamily="var(--font-geist-mono), monospace">
          AUC {auc.toFixed(2)}
        </text>
      </svg>
    </div>
  );
}
