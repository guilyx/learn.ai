"use client";

import { useMemo, useRef, useState } from "react";
import { Legend, Readout, Segmented, VizButton, VizFrame, clamp, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { DEFAULTS, KIND_COLOR, NODES, edges, fmt, fmtMul, forward, type NodeId } from "./neuron";

/**
 * The chain rule as a nudge. Nudge one knob; at every step the nudge is
 * multiplied by that step's local slope. Dashed bars multiply the slopes,
 * filled bars re-run the real maths. Shrink the nudge and they agree.
 */

const W = 560;
const H = 300;
const BOX_W = 64;
const BOX_H = 46;
const ROW_Y = 78;
const BASE_Y = 200;
const BAR_MAX = 58;
const SECONDS_PER_LINK = 0.42;

type Knob = "w" | "b" | "x";
const CHAINS: Record<Knob, NodeId[]> = {
  w: ["w", "p", "z", "a", "e", "L"],
  x: ["x", "p", "z", "a", "e", "L"],
  b: ["b", "z", "a", "e", "L"],
};
const SIZES = [0.5, 0.1, 0.01, 0.001];

/** Three significant figures, real minus sign, explicit plus. */
function sig(v: number) {
  if (v === 0) return "0";
  const s = Math.abs(v) >= 1 ? v.toFixed(3) : v.toPrecision(3);
  const out = Number(s) === 0 ? "0" : s;
  return out.startsWith("-") ? `−${out.slice(1)}` : `+${out}`;
}

export function NudgeChain({ knob: knobInit = "w" }: { knob?: Knob }) {
  const [knob, setKnob] = useState<Knob>(CHAINS[knobInit] ? knobInit : "w");
  const [size, setSize] = useState(0.1);
  const [prog, setProg] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();

  const chain = CHAINS[knob];
  const n = chain.length;
  const spacing = (W - 2 * 46) / (n - 1);
  const cx = (i: number) => 46 + i * spacing;

  const es = useMemo(() => edges(false), []);
  const base = useMemo(() => forward(DEFAULTS), []);
  const nudged = useMemo(() => forward({ ...DEFAULTS, [knob]: DEFAULTS[knob] + size }), [knob, size]);

  const links = chain.slice(1).map((to, i) => {
    const from = chain[i];
    const ed = es.find((e) => e.from === from && e.to === to)!;
    return { from, to, slope: ed.local(base), text: ed.localText };
  });
  const measured = chain.map((id) => nudged[id] - base[id]);
  const predicted = chain.map((_, i) => links.slice(0, i).reduce((acc, l) => acc * l.slope, size));
  const product = links.reduce((acc, l) => acc * l.slope, 1);
  const maxAbs = Math.max(...measured.map(Math.abs), ...predicted.map(Math.abs), 1e-12);

  const progRef = useRef(prog);
  progRef.current = prog;
  useAnimationFrame(
    (dt) => {
      const np = progRef.current + dt / SECONDS_PER_LINK;
      if (np >= n) {
        setProg(n);
        setPlaying(false);
      } else setProg(np);
    },
    playing && inView && !reduced,
  );

  const nudge = () => {
    if (reduced) {
      setProg(n);
      return;
    }
    setProg(0);
    setPlaying(true);
  };

  const shown = (i: number) => clamp(prog - i + 1, 0, 1);
  const pulseX = prog >= 0 && prog < n - 1 ? cx(Math.floor(prog)) + BOX_W / 2 + (prog % 1) * (spacing - BOX_W) : null;
  const done = prog >= n;

  return (
    <VizFrame
      title="Follow a nudge through the chain"
      hint="Press Nudge, then shrink it"
      readouts={
        <>
          <Readout label={`nudge Δ${knob}`} value={sig(size)} color={C.a} />
          <Readout label="ΔL measured" value={prog >= 0 ? sig(measured[n - 1]) : "?"} color={C.gradInk} />
          <Readout label={`slopes multiplied × Δ${knob}`} value={prog >= 0 ? sig(predicted[n - 1]) : "?"} />
          <Readout label="product of slopes" value={fmt(product, 3)} color={C.gradInk} big />
        </>
      }
      controls={
        <>
          <Segmented
            label="Nudge which number?"
            value={knob}
            onChange={(k) => {
              setKnob(k);
              setProg(-1);
              setPlaying(false);
            }}
            options={[
              { value: "w", label: "w" },
              { value: "b", label: "b" },
              { value: "x", label: "x" },
            ]}
          />
          <Segmented
            label="Nudge size"
            value={size}
            onChange={setSize}
            options={SIZES.map((s) => ({ value: s, label: String(s) }))}
          />
        </>
      }
      caption="Each arrow multiplies the nudge by that step's local slope. Dashed bars use only those slopes. Filled bars re-run the real maths. Big nudges disagree; small ones agree."
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`A nudge to ${knob} passing through each step to the loss`}>
          {/* links */}
          {links.map((l, i) => {
            const x1 = cx(i) + BOX_W / 2 + 2;
            const x2 = cx(i + 1) - BOX_W / 2 - 4;
            const mid = (cx(i) + cx(i + 1)) / 2;
            const lit = prog >= i + 1;
            return (
              <g key={`${l.from}${l.to}`}>
                <line x1={x1} x2={x2} y1={ROW_Y} y2={ROW_Y} stroke={lit ? C.grad : C.lineStrong} strokeWidth={1.8} />
                <path d={`M${x2 + 4},${ROW_Y} l-6,-4 l0,8 z`} fill={lit ? C.grad : C.lineStrong} />
                <text x={mid} y={22} textAnchor="middle" fontSize={10} fill={C.ink3} fontFamily="var(--font-geist-mono)">
                  {l.text}
                </text>
                <g transform={`translate(${mid} 38)`}>
                  <rect x={-23} y={-9.5} width={46} height={19} rx={9.5} fill={lit ? mix(C.grad, 0.2) : C.surface2} stroke={lit ? C.grad : C.lineStrong} />
                  <text y={4} textAnchor="middle" fontSize={11} fontWeight={600} fill={lit ? C.gradInk : C.ink2} fontFamily="var(--font-geist-mono)">
                    {fmtMul(l.slope)}
                  </text>
                </g>
              </g>
            );
          })}
          {pulseX !== null && (
            <g>
              <circle cx={pulseX} cy={ROW_Y} r={9} fill={C.grad} opacity={0.2} />
              <circle cx={pulseX} cy={ROW_Y} r={4.5} fill={C.grad} />
            </g>
          )}

          {/* stage boxes */}
          {chain.map((id, i) => {
            const col = KIND_COLOR[NODES[id].kind];
            const s = shown(i);
            return (
              <g key={id} transform={`translate(${cx(i)} ${ROW_Y})`}>
                <rect x={-BOX_W / 2} y={-BOX_H / 2} width={BOX_W} height={BOX_H} rx={12} fill={mix(col, 0.12)} stroke={col} strokeWidth={1.5} />
                <text y={-7} textAnchor="middle" fontSize={11} fill={C.ink2} fontFamily="var(--font-geist-mono)">
                  {id}
                </text>
                <text y={12} textAnchor="middle" fontSize={13} fontWeight={600} fill={C.ink} fontFamily="var(--font-geist-mono)">
                  {fmt(base[id])}
                </text>
                <text y={BOX_H / 2 + 16} textAnchor="middle" fontSize={10.5} fill={C.gradInk} opacity={s} fontFamily="var(--font-geist-mono)">
                  → {fmt(nudged[id], 4)}
                </text>
              </g>
            );
          })}

          {/* bars */}
          <line x1={20} x2={W - 20} y1={BASE_Y} y2={BASE_Y} stroke={C.lineStrong} />
          <text x={20} y={BASE_Y - BAR_MAX - 8} fontSize={10} fill={C.ink3}>
            change at each step
          </text>
          {chain.map((id, i) => {
            const s = shown(i);
            const hm = (measured[i] / maxAbs) * BAR_MAX * s;
            const hp = (predicted[i] / maxAbs) * BAR_MAX * s;
            const bar = (h: number) => ({ y: h >= 0 ? BASE_Y - h : BASE_Y, height: Math.max(0.5, Math.abs(h)) });
            return (
              <g key={`bar${id}`}>
                <rect x={cx(i) - 18} width={16} rx={3} {...bar(hm)} fill={C.grad} opacity={s ? 0.9 : 0} />
                <rect x={cx(i) + 2} width={16} rx={3} {...bar(hp)} fill="none" stroke={C.ink2} strokeDasharray="3 2.5" opacity={s ? 0.9 : 0} />
                <text x={cx(i)} y={H - 10} textAnchor="middle" fontSize={10.5} fill={C.gradInk} opacity={s} fontFamily="var(--font-geist-mono)">
                  {sig(measured[i])}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
          <VizButton variant="primary" onClick={nudge} disabled={playing}>
            {done ? "Nudge again" : `Nudge ${knob}`}
          </VizButton>
          <Legend
            items={[
              { color: C.grad, label: "measured change" },
              { color: C.ink2, label: "slopes multiplied (dashed)" },
            ]}
          />
        </div>
      </div>
    </VizFrame>
  );
}
