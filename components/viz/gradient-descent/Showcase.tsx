"use client";

import { useId, useRef, useState } from "react";
import {
  Axes,
  Readout,
  Segmented,
  VizButton,
  scaleLinear,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useReadableFontSize,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { APARTMENTS } from "../models-and-loss/apartments";
import { RAW_RUN, STANDARD_RUN, STEPS_TO_FIT, TARGET, type Step } from "./showcase-data";

/**
 * The finished project: gradient descent walking the flat-price line from w = 0, b = 0 to the
 * best fit, with its loss curve falling. Replays the project's two runs (learning rate 0.3):
 * sizes as measured (124 steps) and standardised sizes (6 steps), on a loop.
 */

type Mode = "raw" | "standard";
const RUNS: Record<Mode, readonly Step[]> = { raw: RAW_RUN, standard: STANDARD_RUN };
const NAME: Record<Mode, string> = { raw: "sizes as measured", standard: "standardised sizes" };
const lastStep = (m: Mode) => Math.min(RUNS[m].length - 1, STEPS_TO_FIT[m] + 10);
const LOSS_STEPS = lastStep("raw");

/** Early steps play slowly so each jump is visible, later ones quickly. */
const STEP_TIME = Array.from({ length: 200 }, (_, j) => 0.028 + 0.42 * 0.72 ** j);
const START_AT = [0];
for (let j = 1; j < STEP_TIME.length; j++) START_AT.push(START_AT[j - 1] + STEP_TIME[j - 1]);
const HOLD = 2.4;

const XD: [number, number] = [0, 130];
const YD: [number, number] = [-15, 460];
/** w and b are in the project's units (100 m², £100k); price in £k for a size in m². */
const priceAt = (s: Step, size: number) => s[0] * size + 100 * s[1];

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("raw");
  const [alternate, setAlternate] = useState(true);
  const [step, setStep] = useState(0);
  const clock = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [txtRef, fs] = useReadableFontSize<SVGGElement>(11, 20);
  const [axRef, afs] = useReadableFontSize<SVGGElement>(11, 19);
  const clipId = `gd-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const live = useRef({ mode, alternate, step });
  live.current = { mode, alternate, step };

  useAnimationFrame(
    (dt) => {
      const { mode: m, alternate: alt, step: cur } = live.current;
      const last = lastStep(m);
      clock.current += dt;
      if (clock.current > START_AT[last] + HOLD) {
        clock.current = 0;
        if (alt) setMode(m === "raw" ? "standard" : "raw");
        setStep(0);
        return;
      }
      let i = 0;
      while (i < last && START_AT[i + 1] <= clock.current) i++;
      if (i !== cur) setStep(i);
    },
    inView && !reduced,
  );

  const choose = (m: Mode) => {
    setAlternate(false);
    setMode(m);
    clock.current = 0;
    setStep(0);
  };

  const run = RUNS[mode];
  const last = lastStep(mode);
  const shown = reduced ? last : Math.min(step, last);
  const cur = run[shown];
  const fitted = shown >= STEPS_TO_FIT[mode];

  const W = compact ? 340 : 560;
  const H = compact ? 212 : 340;
  // room for the axes, which grow their text on small screens
  const M = compact ? { l: 8, r: 8, t: 8, b: 8 } : { l: 28 + 2.4 * afs, r: 6 + afs, t: 14, b: 14 + 2.6 * afs };
  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);

  // the loss curve, in an inset over the empty top-left corner
  const ins = compact ? { x: 16, y: 16, w: 124, h: 76 } : { x: M.l + 14, y: M.t + 10, w: 200, h: 112 };
  const lx = scaleLinear([0, LOSS_STEPS], [ins.x + 8, ins.x + ins.w - 8]);
  const ly = scaleLinear([Math.log10(0.02), Math.log10(10)], [ins.y + ins.h - 8, ins.y + fs + 8]);
  const curve = (r: readonly Step[], upto: number) =>
    r
      .slice(0, upto + 1)
      .map((s, i) => `${i ? "L" : "M"}${lx(i).toFixed(1)} ${ly(Math.log10(s[2])).toFixed(1)}`)
      .join(" ");
  const other: Mode = mode === "raw" ? "standard" : "raw";

  const line = (s: Step) => ({ x1: x(XD[0]), y1: y(priceAt(s, XD[0])), x2: x(XD[1]), y2: y(priceAt(s, XD[1])) });
  const trail = Array.from({ length: 6 }, (_, k) => shown - 6 + k).filter((i) => i >= 0);

  const drawing = (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full select-none"
      role="img"
      aria-label={`Gradient descent on ${NAME[mode]}: step ${shown}, loss ${cur[2].toFixed(4)}. It reaches the best fit in ${STEPS_TO_FIT[mode]} steps.`}
    >
      <g ref={axRef} />
      <defs>
        <clipPath id={clipId}>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
        </clipPath>
      </defs>
      {!compact && <Axes x={x} y={y} xLabel="Size (m²)" yLabel="Price (£k)" yTicks={[0, 100, 200, 300, 400]} />}
      <g clipPath={`url(#${clipId})`}>
        {compact && <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke={C.lineStrong} />}
        {trail.map((i, k) => (
          <line key={i} {...line(run[i])} stroke={C.signal} strokeOpacity={0.1 + 0.07 * k} strokeWidth={1.5} />
        ))}
        {APARTMENTS.map((a) => (
          <circle key={a.id} cx={x(a.size)} cy={y(a.price)} r={compact ? 4.5 : 5.5} fill={C.a} stroke={C.surface} strokeWidth={1.5} />
        ))}
        <line {...line(cur)} stroke={C.signal} strokeWidth={2.8} strokeLinecap="round" />
      </g>

      <g ref={txtRef} fontFamily="var(--font-geist-mono), monospace">
        <rect x={ins.x} y={ins.y} width={ins.w} height={ins.h} rx={8} fill={C.surface} stroke={C.line} />
        <text x={ins.x + 8} y={ins.y + 6 + fs * 0.8} fontSize={fs * 0.9} fill={C.ink3}>
          loss
        </text>
        <line x1={lx(0)} x2={lx(LOSS_STEPS)} y1={ly(Math.log10(TARGET))} y2={ly(Math.log10(TARGET))} stroke={C.ink3} strokeDasharray="2 3" />
        <path d={curve(RUNS[other], lastStep(other))} fill="none" stroke={C.ink3} strokeOpacity={0.45} strokeWidth={1.3} />
        <path d={curve(run, shown)} fill="none" stroke={C.b} strokeWidth={2} strokeLinejoin="round" />
        <circle cx={lx(shown)} cy={ly(Math.log10(cur[2]))} r={3.2} fill={C.b} />
        {fitted && (
          <text x={ins.x + ins.w - 8} y={ins.y + 6 + fs * 0.8} textAnchor="end" fontSize={fs * 0.9} fill={C.good} fontWeight={600}>
            ✓ {STEPS_TO_FIT[mode]} steps
          </text>
        )}
      </g>
    </svg>
  );

  const status = fitted ? `fitted in ${STEPS_TO_FIT[mode]} steps ✓` : `step ${shown}`;

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface">
          {drawing}
          <p className="pointer-events-none absolute right-2 bottom-2 rounded-full border border-line bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-ink-2">
            {NAME[mode]} · <span className={fitted ? "font-semibold text-good" : "font-semibold text-ink"}>{status}</span>
          </p>
        </div>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="flex flex-wrap gap-2">
        <Readout label="step" value={shown} />
        <Readout label="line" value={`£${cur[0].toFixed(2)}k per m² + £${(100 * cur[1]).toFixed(0)}k`} color={C.signal} />
        <Readout label="loss" value={cur[2].toFixed(4)} color={C.b} />
        <Readout label="fitted after" value={fitted ? `${STEPS_TO_FIT[mode]} steps` : "…"} color={C.good} big />
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">{drawing}</div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Segmented
          options={[
            { value: "raw", label: "Sizes as measured" },
            { value: "standard", label: "Standardised sizes" },
          ]}
          value={mode}
          onChange={choose}
        />
        <VizButton onClick={() => choose(mode)}>↺ Replay</VizButton>
      </div>
      <p className="mt-2 text-sm text-ink-3">
        Both runs start at w = 0, b = 0 with learning rate 0.3. Standardising changes the shape of the valley, not the method.
      </p>
    </div>
  );
}
