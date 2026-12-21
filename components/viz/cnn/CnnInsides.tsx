"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Readout, Segmented, VizButton, VizFrame } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { argmax, digitAt, forward, scale } from "./cnn";
import { CellGrid, Loading, MONO, actFill, inkFill, pct, signedFill, useDigitData } from "./parts";

/**
 * Inside the trained digit reader: a test digit, the 8 learned filters, the 8 feature maps they
 * make (after ReLU), the pooled 3 × 3 maps the dense layer reads, and the 10 probabilities.
 * Tap a filter to see where on the digit it fires. "Its mistakes" steps through the test digits it gets wrong.
 */

const W = 560;
const H = 412;
const F = 8;
const IN = { x: 14, y: 30, cell: 15 };
const PROB = { x0: 196, x1: 546, y0: 150, y1: 44 };
const CARD = { x: 14, y: 212, w: 130, h: 88 };

export function CnnInsides({ start = 0, mistakes = false }: { start?: number; mistakes?: boolean | string }) {
  const data = useDigitData();
  const [mode, setMode] = useState<"all" | "wrong">(mistakes && mistakes !== "false" ? "wrong" : "all");
  const [pos, setPos] = useState(Number(start) || 0);
  const [sel, setSel] = useState<number | null>(null);

  const preds = useMemo(() => (data ? Array.from({ length: 300 }, (_, i) => argmax(forward(data.trained, scale(digitAt(data.test, i))).P)) : []), [data]);
  const wrong = useMemo(() => (data ? preds.map((p, i) => (p !== data.testLabels[i] ? i : -1)).filter((i) => i >= 0) : []), [preds, data]);

  if (!data) return <VizFrame title="Inside the digit reader">{<Loading ratio={`${W} / ${H}`} />}</VizFrame>;

  const list = mode === "wrong" ? wrong : null;
  const count = list ? list.length : 300;
  const k = ((pos % count) + count) % count;
  const idx = list ? list[k] : k;
  const px = digitAt(data.test, idx);
  const x = scale(px);
  const TRAINED = data.trained;
  const kScale = Math.max(...Array.from(TRAINED.K, Math.abs));
  const out = forward(TRAINED, x);
  const truth = data.testLabels[idx];
  const pred = argmax(out.P);
  const ok = pred === truth;
  const aMax = Math.max(1e-6, ...Array.from(out.A));
  const mMax = Math.max(1e-6, ...Array.from(out.M));

  const map = (f: number) => Array.from({ length: 36 }, (_, i) => out.A[i * F + f]);
  const pooled = (f: number) => Array.from({ length: 9 }, (_, i) => out.M[i * F + f]);
  const kernel = (f: number) => Array.from(TRAINED.K).slice(f * 9, f * 9 + 9);

  const bw = (PROB.x1 - PROB.x0) / 10;
  const go = (d: number) => setPos((p) => p + d);

  return (
    <VizFrame
      title="Inside the digit reader"
      hint="Tap a filter"
      readouts={
        <>
          <Readout label={mode === "wrong" ? `mistake ${k + 1} of ${count}` : `test digit`} value={idx} />
          <Readout label="true label" value={truth} />
          <Readout label="network says" value={`${pred} (${pct(out.P[pred])})`} color={ok ? C.signal : C.bad} big />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <VizButton onClick={() => go(-1)}>← Previous</VizButton>
            <VizButton onClick={() => go(1)}>Next →</VizButton>
          </div>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setPos(0);
            }}
            options={[
              { value: "all", label: "All 300 test digits" },
              { value: "wrong", label: `Its ${wrong.length} mistakes` },
            ]}
          />
        </>
      }
      caption="Each filter's 3 × 3 weights (magenta positive, dark negative) slide over the digit to make a 6 × 6 map; ReLU keeps the positive parts and max pooling shrinks it to 3 × 3. The dense layer reads those 72 numbers."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`Test digit ${idx}, a ${truth}. The network says ${pred} with ${pct(out.P[pred])}${ok ? "" : ", which is wrong"}.`}>
        <text x={IN.x} y={IN.y - 12} fontSize={11.5} fill={C.ink2}>
          {sel === null ? "The digit" : `Where filter ${sel + 1} fires`}
        </text>
        <CellGrid x={IN.x} y={IN.y} rows={8} cols={8} cell={IN.cell} values={x.map((v) => (sel === null ? v : v * 0.45))} fill={inkFill} />
        {sel !== null &&
          map(sel).map((v, i) =>
            v > 0 ? (
              <circle
                key={i}
                cx={IN.x + ((i % 6) + 1.5) * IN.cell}
                cy={IN.y + (Math.floor(i / 6) + 1.5) * IN.cell}
                r={1.5 + 5.5 * Math.sqrt(v / aMax)}
                fill={C.violet}
              />
            ) : null,
          )}

        {/* probabilities */}
        <text x={PROB.x0} y={PROB.y1 - 26} fontSize={11.5} fill={C.ink2}>
          Probabilities
        </text>
        <line x1={PROB.x0} x2={PROB.x1} y1={PROB.y0} y2={PROB.y0} stroke={C.lineStrong} />
        {out.P.map((p, d) => {
          const h = p * (PROB.y0 - PROB.y1);
          const cx = PROB.x0 + (d + 0.5) * bw;
          return (
            <g key={d}>
              <rect x={cx - 11} y={PROB.y0 - h} width={22} height={Math.max(0.5, h)} rx={2} fill={d === pred ? (ok ? C.signal : C.bad) : C.signal} opacity={d === pred ? 1 : 0.5} />
              {p >= 0.01 && (
                <text x={cx} y={PROB.y0 - h - 5} fontSize={10.5} textAnchor="middle" fill={C.ink2} fontFamily={MONO}>
                  {pct(p)}
                </text>
              )}
              <text x={cx} y={PROB.y0 + 17} fontSize={13} textAnchor="middle" fontFamily={MONO} fontWeight={d === truth || d === pred ? 700 : 400} fill={d === truth ? C.ink : C.ink3}>
                {d}
              </text>
              {d === truth && <rect x={cx - 10} y={PROB.y0 + 3} width={20} height={20} rx={5} fill="none" stroke={C.ink3} strokeDasharray="3 3" />}
            </g>
          );
        })}
        <text x={PROB.x1} y={PROB.y0 + 38} fontSize={10.5} textAnchor="end" fill={C.ink3}>
          dashed box: the true label
        </text>

        {/* the 8 filters */}
        <text x={CARD.x} y={CARD.y - 14} fontSize={11.5} fill={C.ink2}>
          8 filters → feature maps after ReLU → max-pooled
        </text>
        {Array.from({ length: F }, (_, f) => {
          const cx = CARD.x + (f % 4) * (CARD.w + 4);
          const cy = CARD.y + Math.floor(f / 4) * (CARD.h + 8);
          const on = sel === f;
          return (
            <g key={f} onClick={() => setSel(on ? null : f)} style={{ cursor: "pointer" }} className={clsx("outline-none")}>
              <rect x={cx} y={cy} width={CARD.w} height={CARD.h} rx={10} fill={on ? C.surface2 : C.surface} stroke={on ? C.violet : C.line} strokeWidth={on ? 2 : 1} />
              <text x={cx + 8} y={cy + 15} fontSize={10.5} fill={on ? C.violet : C.ink3}>
                filter {f + 1}
              </text>
              <CellGrid x={cx + 8} y={cy + 30} rows={3} cols={3} cell={11} values={kernel(f)} fill={(v) => signedFill(v, kScale)} rx={1.5} gap={1} outline={null} />
              <CellGrid x={cx + 50} y={cy + 22} rows={6} cols={6} cell={8.5} values={map(f)} fill={(v) => actFill(v, aMax)} />
              <CellGrid x={cx + 107} y={cy + 30} rows={3} cols={3} cell={7} values={pooled(f)} fill={(v) => actFill(v, mMax)} />
              <text x={cx + 44} y={cy + 52} fontSize={10} fill={C.ink3} textAnchor="middle">
                →
              </text>
              <text x={cx + 103} y={cy + 52} fontSize={10} fill={C.ink3} textAnchor="middle">
                →
              </text>
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
