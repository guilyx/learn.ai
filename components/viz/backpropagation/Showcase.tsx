"use client";

import { useMemo, useRef, useState } from "react";
import {
  Readout,
  Slider,
  VizButton,
  clamp,
  scaleLinear,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useReadableFontSize,
  useSvgDrag,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { STEPS, XOR_X, XOR_Y, forward, train, type Params } from "./xor";

/**
 * The finished autograd engine at work: it trains a 2-4-1 network on XOR. Training replays
 * step by step; ochre dots are the gradients backward() sends from the loss to every weight,
 * and they shrink as the network learns. Edges are weights (blue positive, vermilion negative,
 * thickness = size). The map shows what the network predicts everywhere; drag the ring to
 * feed it any input and see every neuron's value.
 */

const SNAPS = train();
const G0 = 2.5; // about the largest gradient, at step 0

const W = 560;
const H = 340;
const R = 19;
const IN = [
  { x: 46, y: 118 },
  { x: 46, y: 222 },
];
const HID = [56, 132, 208, 284].map((y) => ({ x: 168, y }));
const OUT = { x: 290, y: 170 };
const MAP = { x: 330, y: 14, s: 214 };
const LOSS = { x0: 330, x1: 544, y0: 320, y1: 262 };
const CELLS = 25;
const STEPS_PER_SECOND = 18;
const PULSE_SECONDS = 1.4;
const HOLD_SECONDS = 2.2;

const mapX = scaleLinear([-1.5, 1.5], [MAP.x, MAP.x + MAP.s]);
const mapY = scaleLinear([-1.5, 1.5], [MAP.y + MAP.s, MAP.y]);
const lossX = scaleLinear([0, STEPS], [LOSS.x0, LOSS.x1]);
const lossY = scaleLinear([Math.log(0.02), Math.log(5)], [LOSS.y0, LOSS.y1]);
const lossPath = (upTo: number) =>
  SNAPS.slice(0, upTo + 1)
    .map((s, k) => `${k ? "L" : "M"}${lossX(k).toFixed(1)},${lossY(Math.log(s.loss)).toFixed(1)}`)
    .join("");
const LOSS_PATH = lossPath(STEPS);

/** Value colour: positive leans blue (class +1), negative vermilion (class −1). */
const tint = (v: number, base = 0.06, k = 0.5) => (v >= 0 ? mix(C.a, base + k * Math.min(1, v)) : mix(C.b, base + k * Math.min(1, -v)));
const signed = (v: number, d = 2) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(d);

type Edge = { from: { x: number; y: number }; to: { x: number; y: number }; w: (p: Params) => number; layer: 0 | 1 };
const EDGES: Edge[] = [
  ...HID.flatMap((h, j) => IN.map((inp, i) => ({ from: inp, to: h, w: (p: Params) => p.hidden[j][i], layer: 0 as const }))),
  ...HID.map((h, j) => ({ from: h, to: OUT, w: (p: Params) => p.out[j], layer: 1 as const })),
];

/** Point along an edge between the two circles' rims (t = 0 at the source rim). */
function along(e: Edge, t: number) {
  const dx = e.to.x - e.from.x;
  const dy = e.to.y - e.from.y;
  const d = Math.hypot(dx, dy);
  const s = R / d;
  const u = s + (1 - 2 * s) * t;
  return { x: e.from.x + dx * u, y: e.from.y + dy * u };
}

/** Easing for the travelling gradient dots. */
const ease = (t: number) => t * t * (3 - 2 * t);

function MapCells({ p }: { p: Params }) {
  const cell = MAP.s / CELLS;
  const rects = [];
  for (let r = 0; r < CELLS; r++)
    for (let c = 0; c < CELLS; c++) {
      const x1 = -1.5 + ((c + 0.5) / CELLS) * 3;
      const x2 = 1.5 - ((r + 0.5) / CELLS) * 3;
      const o = forward(p, [x1, x2]).o;
      rects.push(<rect key={r * CELLS + c} x={MAP.x + c * cell} y={MAP.y + r * cell} width={cell + 0.4} height={cell + 0.4} fill={tint(o, 0.05, 0.45)} />);
    }
  return <g shapeRendering="crispEdges">{rects}</g>;
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const inView = useInView(wrap);
  const [fontRef, fs] = useReadableFontSize<SVGGElement>(11, 22);

  const [step, setStep] = useState(STEPS);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState(0);
  const [corner, setCorner] = useState(2);
  const [probe, setProbe] = useState<[number, number]>([1, -1]);
  const clock = useRef({ step: 0, hold: 0, pulse: 0, started: false });

  useAnimationFrame(
    (dt) => {
      const k = clock.current;
      if (!k.started && !reduced) {
        // start from an untrained network the first time it comes into view
        k.started = true;
        k.step = 0;
        setStep(0);
        setPlaying(true);
        return;
      }
      if (playing) {
        if (k.step < STEPS) {
          k.step = Math.min(STEPS, k.step + dt * STEPS_PER_SECOND);
          setStep(Math.floor(k.step));
        } else if (compact) {
          k.hold += dt;
          if (k.hold > HOLD_SECONDS) {
            k.hold = 0;
            k.step = 0;
            setStep(0);
          }
        } else setPlaying(false);
      }
      if (reduced) return;
      const before = k.pulse;
      k.pulse = (k.pulse + dt / PULSE_SECONDS) % 1;
      if (compact && k.pulse < before) setCorner((c) => (c + 1) % 4);
      setPhase(k.pulse);
    },
    inView && (!reduced || playing),
  );

  const snap = SNAPS[step];
  const p = snap.params;
  const input: [number, number] = compact ? XOR_X[corner] : probe;
  const act = forward(p, input);
  const lossNow = snap.loss;

  const { handlers } = useSvgDrag(svg, ({ x, y }) => {
    setProbe([clamp(mapX.invert(x), -1.5, 1.5), clamp(mapY.invert(y), -1.5, 1.5)]);
  });

  const replay = () => {
    clock.current.step = 0;
    clock.current.hold = 0;
    setStep(0);
    setPlaying(true);
  };
  const toggle = () => {
    if (reduced) return setStep((s) => (s === STEPS ? 0 : STEPS));
    replay();
  };

  const cells = useMemo(() => <MapCells p={p} />, [p]);

  const pulses = EDGES.map((e, i) => {
    const g = e.layer === 0 ? snap.grads.hidden[Math.floor(i / 2)][i % 2] : snap.grads.out[i - 8];
    const r = 1.4 + 7 * Math.sqrt(Math.min(1, Math.abs(g) / G0));
    let t: number | null;
    if (reduced) t = 0.5;
    else {
      // backward: output → hidden first, then hidden → inputs
      const [a, b] = e.layer === 1 ? [0, 0.42] : [0.42, 0.84];
      t = phase < a || phase > b ? null : 1 - ease((phase - a) / (b - a));
    }
    if (t === null) return null;
    const pt = along(e, t);
    return (
      <g key={i}>
        <circle cx={pt.x} cy={pt.y} r={r + 3.5} fill={mix(C.grad, 0.28)} />
        <circle cx={pt.x} cy={pt.y} r={r} fill={C.grad} />
      </g>
    );
  });

  const node = (pos: { x: number; y: number }, v: number, ring: string, key: string) => (
    <g key={key}>
      <circle cx={pos.x} cy={pos.y} r={R} fill={tint(v, 0.08, 0.6)} stroke={ring} strokeWidth={2} />
    </g>
  );

  const label = `A 2-4-1 network trained on XOR by the autograd engine. Step ${step} of ${STEPS}, loss ${lossNow.toFixed(3)}. Output for input (${input[0].toFixed(1)}, ${input[1].toFixed(1)}): ${act.o.toFixed(2)}.`;

  return (
    <div className="w-full" ref={wrap}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          role="img"
          aria-label={label}
          onClick={compact ? toggle : undefined}
          style={{ cursor: compact ? "pointer" : undefined }}
        >
          {/* weights */}
          {EDGES.map((e, i) => {
            const w = e.w(p);
            const a = along(e, 0);
            const b = along(e, 1);
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={w >= 0 ? mix(C.a, 0.75) : mix(C.b, 0.75)}
                strokeWidth={0.7 + 1.7 * Math.min(2.2, Math.abs(w))}
                strokeLinecap="round"
              />
            );
          })}
          {pulses}
          {/* neurons, filled by their value for the current input */}
          {IN.map((pos, i) => node(pos, input[i], C.ink3, `i${i}`))}
          {HID.map((pos, j) => node(pos, act.h[j], C.violet, `h${j}`))}
          {node(OUT, act.o, C.signal, "o")}

          {/* what the network predicts everywhere */}
          {cells}
          <rect x={MAP.x} y={MAP.y} width={MAP.s} height={MAP.s} fill="none" stroke={C.lineStrong} />
          <line x1={mapX(0)} x2={mapX(0)} y1={MAP.y} y2={MAP.y + MAP.s} stroke={C.line} strokeDasharray="3 4" />
          <line y1={mapY(0)} y2={mapY(0)} x1={MAP.x} x2={MAP.x + MAP.s} stroke={C.line} strokeDasharray="3 4" />
          {XOR_X.map(([a, b], n) => (
            <circle key={n} cx={mapX(a)} cy={mapY(b)} r={8} fill={XOR_Y[n] > 0 ? C.a : C.b} stroke={C.surface} strokeWidth={2.5} />
          ))}
          <g
            style={{
              transform: `translate(${mapX(input[0])}px, ${mapY(input[1])}px)`,
              transition: compact && !reduced ? "transform 350ms cubic-bezier(.22,1,.36,1)" : undefined,
            }}
            pointerEvents="none"
          >
            <circle r={14} fill="none" stroke={C.signal} strokeWidth={2.5} />
            <circle r={2.5} fill={C.signal} />
          </g>
          {!compact && <rect x={MAP.x} y={MAP.y} width={MAP.s} height={MAP.s} fill="transparent" {...handlers} />}

          {/* loss over training */}
          <line x1={LOSS.x0} x2={LOSS.x1} y1={LOSS.y0} y2={LOSS.y0} stroke={C.lineStrong} />
          <path d={LOSS_PATH} fill="none" stroke={mix(C.b, 0.25)} strokeWidth={2} />
          <path d={lossPath(step)} fill="none" stroke={C.b} strokeWidth={2.5} strokeLinejoin="round" />
          <circle cx={lossX(step)} cy={lossY(Math.log(lossNow))} r={4.5} fill={C.b} stroke={C.surface} strokeWidth={1.5} />

          <g ref={fontRef} fontFamily="var(--font-geist-mono), monospace" fontSize={fs} fill={C.ink3}>
            {!compact && (
              <>
                <text x={IN[0].x} y={IN[0].y - R - 8} textAnchor="middle" fontFamily="var(--font-geist-sans), sans-serif" fontStyle="italic">
                  x₁
                </text>
                <text x={IN[1].x} y={IN[1].y + R + 8 + fs * 0.8} textAnchor="middle" fontFamily="var(--font-geist-sans), sans-serif" fontStyle="italic">
                  x₂
                </text>
                <text x={OUT.x} y={OUT.y - R - 8} textAnchor="middle" fill={C.signal}>
                  {signed(act.o)}
                </text>
                <text x={LOSS.x1} y={LOSS.y1 - 6} textAnchor="end" fill={C.b}>
                  loss {lossNow.toFixed(3)}
                </text>
              </>
            )}
          </g>
        </svg>

        {compact ? (
          <p className="flex items-center justify-between gap-3 border-t border-line px-3 py-1.5 font-mono text-xs text-ink-3 tabular-nums">
            <span>
              step <span className="text-ink">{String(step).padStart(3, " ")}</span>/{STEPS}
            </span>
            <span>
              loss <span className="font-semibold text-data-b">{lossNow.toFixed(3)}</span>
            </span>
          </p>
        ) : (
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <div className="flex flex-wrap gap-2">
              <Readout label="loss" value={lossNow.toFixed(3)} color={C.b} big />
              <Readout label="input" value={`(${input[0].toFixed(1)}, ${input[1].toFixed(1)})`} color={C.a} />
              <Readout label="network says" value={signed(act.o)} color={C.signal} />
            </div>
            <div className="mt-3 grid items-end gap-x-5 gap-y-3 sm:grid-cols-[auto_1fr]">
              <VizButton variant="primary" onClick={playing ? () => setPlaying(false) : replay} className="w-fit">
                {playing ? "Pause" : step === STEPS ? "Train again" : "Train from scratch"}
              </VizButton>
              <Slider
                label="Training step"
                value={step}
                min={0}
                max={STEPS}
                step={1}
                format={(v) => `${v} / ${STEPS}`}
                onChange={(v) => {
                  setPlaying(false);
                  clock.current.step = v;
                  setStep(v);
                }}
              />
            </div>
            <p className="mt-3 text-sm text-ink-3">
              Ochre dots are gradients from <code className="font-mono text-[13px]">backward()</code>, shrinking as the loss falls. Drag the ring to test any input.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
