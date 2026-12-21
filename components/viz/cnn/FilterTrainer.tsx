"use client";

import { useCallback, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Readout,
  Segmented,
  VizButton,
  VizFrame,
  clamp,
  svgPoint,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { readableOn } from "@/lib/palette";
import { rng } from "@/lib/data";
import { CellGrid, MONO, actFill, fmt, inkFill, pct, signedFill } from "./parts";
import { drawBar, newModel, toyAccuracy, toyImage, toyPredict, toyStep, type Bar, type ToyImage, type ToyModel } from "./toy";

/**
 * A 3 × 3 filter whose 9 weights are learned. The task: say whether an 8 × 8 image holds a vertical bar
 * or a horizontal one. Score = the filter's strongest response anywhere. Gradient descent changes the
 * weights batch by batch; the test image on the left is yours to drag around.
 */

const W = 560;
const H = 414;
const BATCH = 8;
const LR = 0.05;
const MAX_STEPS = 600;
const PRETRAIN = 400;
/** Starting points, in the order "New start" visits them. All reach 100% within 400 steps. */
const SEEDS = [2, 11, 3, 14, 8, 6, 16, 5];

const THUMB = 5;
const THUMB_Y = 28;
const PROBE = { x: 14, y: 132, cell: 19 };
const KER = { x: 214, y: 150, cell: 40 };
const FMAP = { x: 392, y: 142, cell: 22 };
const CHART = { x0: 44, x1: 546, y0: 392, y1: 338 };

export function CnnFilterTrainer({ pretrained = false }: { pretrained?: boolean | string }) {
  const theme = useTheme();
  const [seedIdx, setSeedIdx] = useState(0);
  // with `pretrained`, start from the filter after 400 steps (same seed, same batches as pressing Train)
  const [start] = useState(() => {
    const m = newModel(SEEDS[0]);
    const r = rng(SEEDS[0] * 7919 + 1);
    const ls: number[] = [];
    const r0 = rng(99);
    let last: ToyImage[] = Array.from({ length: BATCH }, () => toyImage(r0));
    const n = pretrained && pretrained !== "false" ? PRETRAIN : 0;
    for (let k = 0; k < n; k++) {
      last = Array.from({ length: BATCH }, () => toyImage(r));
      ls.push(toyStep(m, last, LR));
    }
    return { m, r, ls, last, n };
  });
  const model = useRef<ToyModel>(start.m);
  const rand = useRef(start.r);
  const [batch, setBatch] = useState<ToyImage[]>(start.last);
  const [step, setStep] = useState(start.n);
  const [losses, setLosses] = useState<number[]>(start.ls);
  const [acc, setAcc] = useState(() => toyAccuracy(model.current));
  const [running, setRunning] = useState(false);
  const [fast, setFast] = useState(false);
  const [bar, setBar] = useState<Bar>({ vertical: true, r: 2, c: 3, len: 4 });
  const [, force] = useState(0);

  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();

  const doSteps = useCallback((n: number) => {
    const m = model.current;
    let last: ToyImage[] = [];
    const ls: number[] = [];
    for (let k = 0; k < n; k++) {
      last = Array.from({ length: BATCH }, () => toyImage(rand.current));
      ls.push(toyStep(m, last, LR));
    }
    setBatch(last);
    setLosses((prev) => [...prev, ...ls]);
    setStep((s) => {
      const next = s + n;
      if (next >= MAX_STEPS) setRunning(false);
      return next;
    });
    setAcc(toyAccuracy(m));
  }, []);

  const tick = useRef(0);
  useAnimationFrame(
    (dt) => {
      tick.current += dt;
      if (fast) {
        doSteps(4);
      } else if (tick.current > 1 / 12) {
        tick.current = 0;
        doSteps(1);
      }
    },
    running && inView,
  );

  const reset = (next = true) => {
    const i = next ? (seedIdx + 1) % SEEDS.length : seedIdx;
    setSeedIdx(i);
    model.current = newModel(SEEDS[i]);
    rand.current = rng(SEEDS[i] * 7919 + 1);
    setStep(0);
    setLosses([]);
    setRunning(false);
    setAcc(toyAccuracy(model.current));
    force((v) => v + 1);
  };

  const play = () => {
    if (running) return setRunning(false);
    if (step >= MAX_STEPS) reset(false);
    if (reduced) return doSteps(MAX_STEPS - (step >= MAX_STEPS ? 0 : step));
    setRunning(true);
  };

  // the test image and what the filter makes of it
  const probe = useMemo(() => drawBar(bar), [bar]);
  const m = model.current;
  const out = toyPredict(m, probe);
  const kScale = Math.max(...m.K.map(Math.abs), 1e-6);
  const fScale = Math.max(2.5, out.top);

  // drag the bar: its middle follows the pointer, kept where training bars can be
  const dragging = useRef(false);
  const moveTo = (e: { clientX: number; clientY: number }) => {
    if (!svg.current) return false;
    const p = svgPoint(svg.current, e);
    const c = Math.floor((p.x - PROBE.x) / PROBE.cell);
    const r = Math.floor((p.y - PROBE.y) / PROBE.cell);
    if (r < -1 || r > 8 || c < -1 || c > 8) return false;
    setBar((b) => {
      const half = Math.floor((b.len - 1) / 2);
      const along = clamp((b.vertical ? r : c) - half, 1, 7 - b.len);
      const across = clamp(b.vertical ? c : r, 2, 5);
      return b.vertical ? { ...b, r: along, c: across } : { ...b, r: across, c: along };
    });
    return true;
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (moveTo(e)) {
      dragging.current = true;
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragging.current) moveTo(e);
  };
  const onUp = () => (dragging.current = false);

  const setOrientation = (vertical: boolean) =>
    setBar((b) => {
      if (b.vertical === vertical) return b;
      // keep the bar's middle where it was
      const mid = b.vertical ? { r: b.r + 1, c: b.c } : { r: b.r, c: b.c + 1 };
      return vertical
        ? { vertical, len: b.len, r: clamp(mid.r - 1, 1, 7 - b.len), c: clamp(mid.c, 2, 5) }
        : { vertical, len: b.len, r: clamp(mid.r, 2, 5), c: clamp(mid.c - 1, 1, 7 - b.len) };
    });

  // loss curve, smoothed over 20 steps
  const smooth = useMemo(() => {
    const out: number[] = [];
    let s = 0;
    for (let i = 0; i < losses.length; i++) {
      s += losses[i];
      if (i >= 20) s -= losses[i - 20];
      out.push(s / Math.min(i + 1, 20));
    }
    return out;
  }, [losses]);
  const lossMax = 1;
  const cx = (i: number) => CHART.x0 + (i / MAX_STEPS) * (CHART.x1 - CHART.x0);
  const cy = (v: number) => CHART.y0 - (Math.min(v, lossMax) / lossMax) * (CHART.y0 - CHART.y1);
  const path = smooth.map((v, i) => `${i ? "L" : "M"}${cx(i + 1).toFixed(1)},${cy(v).toFixed(1)}`).join("");

  const bestR = Math.floor(out.best / 6);
  const bestC = out.best % 6;

  return (
    <VizFrame
      title="A filter that learns"
      hint="Train it, then drag the bar"
      readouts={
        <>
          <Readout label="steps" value={step} />
          <Readout label="right on 200 new images" value={pct(acc)} color={C.good} />
          <Readout label="your image: vertical?" value={pct(out.p)} color={C.signal} big />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <VizButton variant="primary" onClick={play}>
              {running ? "❚❚ Pause" : step >= MAX_STEPS ? "↺ Train again" : step ? "▶ Continue" : "▶ Train"}
            </VizButton>
            <VizButton onClick={() => doSteps(1)} disabled={running || step >= MAX_STEPS}>
              Step
            </VizButton>
            <VizButton onClick={() => setFast((f) => !f)}>Speed: {fast ? "fast" : "slow"}</VizButton>
            <VizButton onClick={() => reset(true)}>New start</VizButton>
          </div>
          <Segmented
            label="Your test image"
            value={bar.vertical ? "v" : "h"}
            onChange={(v) => setOrientation(v === "v")}
            options={[
              { value: "v", label: "Vertical bar" },
              { value: "h", label: "Horizontal bar" },
            ]}
          />
        </>
      }
      caption="Each step shows the network 8 labelled images and nudges all 9 weights downhill. Nobody tells the filter what to look for; it only gets the score. New start begins again from different random weights."
    >
      <div ref={wrap}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          style={{ touchAction: "none" }}
          role="img"
          aria-label={`A 3 by 3 filter learning to detect vertical bars. After ${step} steps it gets ${pct(acc)} of new images right. Your test image holds a ${bar.vertical ? "vertical" : "horizontal"} bar; the network says ${pct(out.p)} vertical.`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {/* the batch it's learning from */}
          <text x={14} y={18} fontSize={11.5} fill={C.ink2}>
            Training batch <tspan fill={C.ink3}>(changes every step)</tspan>
          </text>
          {batch.map((t, k) => {
            const x0 = 14 + k * 69;
            const right = toyPredict(m, t.x).p > 0.5 === t.vertical;
            return (
              <g key={k}>
                <CellGrid x={x0} y={THUMB_Y} rows={8} cols={8} cell={THUMB} values={t.x} fill={inkFill} outline={C.line} />
                <text x={x0 + 20} y={THUMB_Y + 54} fontSize={10.5} fill={C.ink3} textAnchor="middle">
                  {t.vertical ? "vert." : "horiz."} <tspan fill={right ? C.good : C.bad}>{right ? "✓" : "✗"}</tspan>
                </text>
              </g>
            );
          })}
          <line x1={14} x2={W - 14} y1={100} y2={100} stroke={C.line} />

          {/* probe → filter → feature map */}
          <text x={PROBE.x} y={PROBE.y - 12} fontSize={11.5} fill={C.ink2}>
            Your test image <tspan fill={C.ink3}>(drag)</tspan>
          </text>
          <CellGrid x={PROBE.x} y={PROBE.y} rows={8} cols={8} cell={PROBE.cell} values={probe} fill={inkFill} />
          <rect
            x={PROBE.x + bestC * PROBE.cell}
            y={PROBE.y + bestR * PROBE.cell}
            width={3 * PROBE.cell}
            height={3 * PROBE.cell}
            fill="none"
            stroke={C.violet}
            strokeWidth={2}
            strokeDasharray="4 3"
            rx={2}
            opacity={out.top > 0 ? 1 : 0}
          />

          <text x={KER.x + (3 * KER.cell) / 2} y={KER.y - 12} fontSize={11.5} fill={C.ink2} textAnchor="middle">
            The filter&apos;s 9 weights
          </text>
          {m.K.map((w, i) => {
            const r = Math.floor(i / 3);
            const c = i % 3;
            const fill = signedFill(w, kScale);
            return (
              <g key={i}>
                <rect x={KER.x + c * KER.cell + 1} y={KER.y + r * KER.cell + 1} width={KER.cell - 2} height={KER.cell - 2} rx={6} fill={fill} />
                <text
                  x={KER.x + (c + 0.5) * KER.cell}
                  y={KER.y + (r + 0.5) * KER.cell + 4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={600}
                  fontFamily={MONO}
                  fill={readableOn(fill, theme)}
                >
                  {fmt(w, 1)}
                </text>
              </g>
            );
          })}
          <text x={KER.x + (3 * KER.cell) / 2} y={KER.y + 3 * KER.cell + 18} fontSize={10.5} fill={C.ink3} textAnchor="middle" fontFamily={MONO}>
            bias {fmt(m.b, 2)}
          </text>
          <text x={(PROBE.x + 8 * PROBE.cell + KER.x) / 2} y={KER.y + 1.5 * KER.cell + 6} fontSize={18} fill={C.ink3} textAnchor="middle">
            ∗
          </text>
          <text x={(KER.x + 3 * KER.cell + FMAP.x) / 2} y={KER.y + 1.5 * KER.cell + 6} fontSize={18} fill={C.ink3} textAnchor="middle">
            →
          </text>

          <text x={FMAP.x} y={FMAP.y - 12} fontSize={11.5} fill={C.ink2}>
            Feature map <tspan fill={C.ink3}>after ReLU</tspan>
          </text>
          <CellGrid x={FMAP.x} y={FMAP.y} rows={6} cols={6} cell={FMAP.cell} values={out.relu} fill={(v) => actFill(v, fScale)} />
          {out.top > 0 && (
            <rect x={FMAP.x + bestC * FMAP.cell} y={FMAP.y + bestR * FMAP.cell} width={FMAP.cell} height={FMAP.cell} fill="none" stroke={C.ink} strokeWidth={2} />
          )}
          <text x={FMAP.x} y={FMAP.y + 6 * FMAP.cell + 18} fontSize={11} fill={C.ink3}>
            strongest: <tspan fill={C.violet} fontFamily={MONO} fontWeight={600}>{fmt(out.top, 2)}</tspan>
          </text>
          <g transform={`translate(${FMAP.x} ${FMAP.y + 6 * FMAP.cell + 28})`}>
            <rect width={6 * FMAP.cell} height={8} rx={4} fill={C.surface3} />
            <rect width={Math.max(4, out.p * 6 * FMAP.cell)} height={8} rx={4} fill={C.signal} />
            <text y={24} fontSize={11} fill={C.ink3}>
              → vertical? <tspan fill={C.signal} fontFamily={MONO} fontWeight={600}>{pct(out.p)}</tspan>
            </text>
          </g>

          {/* loss curve */}
          <text x={CHART.x0} y={CHART.y1 - 10} fontSize={11} fill={C.ink2}>
            Loss <tspan fill={C.ink3}>(average of the last 20 steps)</tspan>
          </text>
          <line x1={CHART.x0} x2={CHART.x1} y1={CHART.y0} y2={CHART.y0} stroke={C.lineStrong} />
          <line x1={CHART.x0} x2={CHART.x0} y1={CHART.y0} y2={CHART.y1} stroke={C.lineStrong} />
          <text x={CHART.x0 - 6} y={CHART.y1 + 4} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
            1
          </text>
          <text x={CHART.x0 - 6} y={CHART.y0 + 3} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
            0
          </text>
          <text x={CHART.x1} y={CHART.y0 + 12} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
            {MAX_STEPS} steps
          </text>
          {path && <path d={path} fill="none" stroke={C.b} strokeWidth={2} strokeLinejoin="round" />}
        </svg>
      </div>
    </VizFrame>
  );
}
