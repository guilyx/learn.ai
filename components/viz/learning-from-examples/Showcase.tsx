"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  Axes,
  Readout,
  Segmented,
  clamp,
  scaleLinear,
  svgPoint,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useReadableFontSize,
  useSvgDrag,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { FRUIT_COLOR, FRUIT_EMOJI } from "./fruits";
import { K, RESULT, SCALE, TEST, TRAIN } from "./showcase-data";

/**
 * The finished fruit sorter: the project's k-nearest-neighbours model (k = 5, scaled features)
 * labelling a mystery fruit live. Drag it or tap the map. Full mode can switch scaling off.
 */

type Mode = "scaled" | "raw";
type Pos = { w: number; s: number };

const W_DOM: [number, number] = [50, 250];
const S_DOM: [number, number] = [0, 10];
/** Where the mystery fruit starts: close to the line between apples and lemons. */
const START: Pos = { w: 155, s: 4.8 };

const feat = (w: number, s: number, mode: Mode): [number, number] =>
  mode === "scaled" ? [(w - SCALE.wMin) / (SCALE.wMax - SCALE.wMin), (s - SCALE.sMin) / (SCALE.sMax - SCALE.sMin)] : [w, s];

/** The project's predict(): the K nearest training fruits vote. */
export function classify(w: number, s: number, mode: Mode) {
  const [qw, qs] = feat(w, s, mode);
  const ds = TRAIN.map((r, i) => {
    const [fw, fs] = feat(r[0], r[1], mode);
    return { i, d: Math.hypot(fw - qw, fs - qs) };
  });
  ds.sort((a, b) => a.d - b.d);
  const near = ds.slice(0, K);
  const apples = near.filter((n) => TRAIN[n.i][2] === 1).length;
  return { near, apples, apple: apples * 2 > K, radius: near[K - 1].d };
}

const kind = (apple: boolean) => (apple ? "apple" : "lemon");

export function Showcase({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("scaled");
  const [pos, setPos] = useState<Pos>(START);
  const [touched, setTouched] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const clipId = `fs-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [labelRef, fs] = useReadableFontSize<SVGTextElement>(12, 20);
  const [axRef, afs] = useReadableFontSize<SVGGElement>(11, 19);

  const W = compact ? 340 : 560;
  const H = compact ? 212 : 340;
  // room for the axes, which grow their text on small screens
  const M = compact ? { l: 8, r: 8, t: 8, b: 8 } : { l: 24 + 2.2 * afs, r: 6 + afs, t: 14, b: 14 + 2.6 * afs };
  const x = scaleLinear(W_DOM, [M.l, W - M.r]);
  const y = scaleLinear(S_DOM, [H - M.b, M.t]);

  // the mystery fruit wanders across the boundary until someone moves it
  const phase = useRef(0);
  useAnimationFrame(
    (dt) => {
      phase.current += dt;
      const t = phase.current;
      setPos({ w: 150 + 50 * Math.sin(0.45 * t - 0.2), s: 5.1 + 2.5 * Math.sin(0.31 * t + 0.4) });
    },
    inView && !reduced && !touched,
  );

  const place = (p: { x: number; y: number }) => {
    setTouched(true);
    setPos({ w: clamp(x.invert(p.x), W_DOM[0], W_DOM[1]), s: clamp(y.invert(p.y), S_DOM[0], S_DOM[1]) });
  };
  const { handlers, dragging } = useSvgDrag(svg, place);

  const res = classify(pos.w, pos.s, mode);
  const near = new Set(res.near.map((n) => n.i));

  // the whole map, painted with the model's answer (static per mode, so built once)
  const regions = useMemo(() => {
    const GX = compact ? 34 : 56;
    const GY = compact ? 21 : 34;
    const cw = (W - M.l - M.r) / GX;
    const ch = (H - M.t - M.b) / GY;
    const cells = [];
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const w = W_DOM[0] + ((i + 0.5) / GX) * (W_DOM[1] - W_DOM[0]);
        const s = S_DOM[0] + ((j + 0.5) / GY) * (S_DOM[1] - S_DOM[0]);
        const r = classify(w, s, mode);
        const conf = Math.max(r.apples, K - r.apples) / K;
        cells.push(
          <rect
            key={`${i}-${j}`}
            x={M.l + i * cw}
            y={H - M.b - (j + 1) * ch}
            width={cw + 0.6}
            height={ch + 0.6}
            fill={mix(FRUIT_COLOR[kind(r.apple)], 0.1 + 0.2 * ((conf - 0.6) / 0.4))}
            shapeRendering="crispEdges"
          />,
        );
      }
    return <g aria-hidden>{cells}</g>;
  }, [mode, compact, W, H, M.l, M.r, M.t, M.b]);

  // the 30 test fruits and whether the model gets each one right (full mode)
  const test = useMemo(() => TEST.map((r) => ({ r, ok: classify(r[0], r[1], mode).apple === (r[2] === 1) })), [mode]);
  const right = test.filter((t) => t.ok).length;

  // the neighbourhood: a circle in the model's own feature space, drawn in plot units
  const span = (W - M.l - M.r) / (W_DOM[1] - W_DOM[0]);
  const spanY = (H - M.t - M.b) / (S_DOM[1] - S_DOM[0]);
  const rx = res.radius * (mode === "scaled" ? SCALE.wMax - SCALE.wMin : 1) * span;
  const ry = res.radius * (mode === "scaled" ? SCALE.sMax - SCALE.sMin : 1) * spanY;

  const qx = x(pos.w);
  const qy = y(pos.s);
  const label = `${FRUIT_EMOJI[kind(res.apple)]} ${kind(res.apple)}`;
  const labelAbove = qy - 24 - fs > M.t;

  const drawing = (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full select-none"
      role="img"
      aria-label={`Fruit sorter. A mystery fruit of ${Math.round(pos.w)} grams and sweetness ${pos.s.toFixed(1)} is labelled ${kind(res.apple)} by its ${K} nearest neighbours, ${res.apples} of which are apples.`}
      onClick={(e) => place(svgPoint(e.currentTarget, e))}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
        </clipPath>
      </defs>
      <g ref={axRef} />
      {regions}
      {compact ? (
        <g fontSize={fs * 0.85} fill={C.ink3} fontFamily="var(--font-geist-sans), sans-serif">
          <text x={W - M.r - 6} y={H - M.b - 6} textAnchor="end">
            heavier →
          </text>
          <text transform={`translate(${M.l + 6 + fs * 0.7} ${H - M.b - 6}) rotate(-90)`} textAnchor="start">
            sweeter →
          </text>
        </g>
      ) : (
        <Axes x={x} y={y} xLabel="Weight (g)" yLabel="Sweetness" grid={false} />
      )}

      <g clipPath={`url(#${clipId})`}>
        <ellipse cx={qx} cy={qy} rx={rx} ry={ry} fill="none" stroke={C.signal} strokeOpacity={0.45} strokeDasharray="4 5" />
        {res.near.map(({ i }) => (
          <line key={i} x1={qx} y1={qy} x2={x(TRAIN[i][0])} y2={y(TRAIN[i][1])} stroke={FRUIT_COLOR[kind(TRAIN[i][2] === 1)]} strokeWidth={1.6} />
        ))}
      </g>

      {TRAIN.map((r, i) => {
        const isN = near.has(i);
        return (
          <circle
            key={i}
            cx={x(r[0])}
            cy={y(r[1])}
            r={isN ? (compact ? 5.5 : 6.5) : compact ? 3.9 : 4.6}
            fill={FRUIT_COLOR[kind(r[2] === 1)]}
            stroke={isN ? C.ink : C.surface}
            strokeWidth={isN ? 1.6 : 1}
            opacity={isN ? 1 : 0.8}
          />
        );
      })}

      {!compact &&
        test.map(({ r, ok }, i) => (
          <g key={`t${i}`} transform={`translate(${x(r[0])} ${y(r[1])})`}>
            <circle r={5} fill={C.surface} stroke={FRUIT_COLOR[kind(r[2] === 1)]} strokeWidth={2} />
            {!ok && <path d="M5 -13 l7 7 M12 -13 l-7 7" stroke={C.bad} strokeWidth={2.2} strokeLinecap="round" />}
          </g>
        ))}

      {/* the mystery fruit */}
      <g transform={`translate(${qx} ${qy})`} {...handlers} onClick={(e) => e.stopPropagation()}>
        <circle r={22} fill="transparent" />
        <circle r={dragging ? 13 : 11} fill={C.bg} stroke={C.signal} strokeWidth={3} />
        <circle r={5} fill={FRUIT_COLOR[kind(res.apple)]} />
      </g>
      <text
        ref={labelRef}
        x={clamp(qx, M.l + 3 * fs, W - M.r - 3 * fs)}
        y={labelAbove ? qy - 20 : qy + 20 + fs * 0.8}
        textAnchor="middle"
        fontSize={fs}
        fontWeight={600}
        fill={FRUIT_COLOR[kind(res.apple)] === C.grad ? C.gradInk : C.b}
        stroke={C.surface}
        strokeWidth={4}
        paintOrder="stroke"
        strokeLinejoin="round"
        pointerEvents="none"
      >
        {label}
      </text>
    </svg>
  );

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface">
          {drawing}
          <p className="pointer-events-none absolute left-2 top-2 rounded-full border border-line bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-ink-2">
            new fruit: <span className="font-semibold text-signal">{RESULT.scaled}/{RESULT.of}</span> right
          </p>
        </div>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="flex flex-wrap gap-2">
        <Readout label="mystery fruit" value={`${Math.round(pos.w)} g · ${pos.s.toFixed(1)} sweet`} />
        <Readout label="votes" value={`🍎 ${res.apples} · 🍋 ${K - res.apples}`} />
        <Readout label="label" value={label} color={res.apple ? C.b : C.gradInk} big />
        <Readout label="30 new fruits" value={`${right} right`} color={C.signal} />
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">{drawing}</div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: "scaled", label: "Scaled features" },
            { value: "raw", label: "Raw features" },
          ]}
          value={mode}
          onChange={setMode}
        />
        <p className="text-xs text-ink-3">● training fruit · ○ new fruit · ✗ labelled wrong</p>
      </div>
      <p className="mt-2 text-sm text-ink-3">Drag the mystery fruit or tap the map: its {K} nearest training fruits vote on what it is.</p>
    </div>
  );
}
