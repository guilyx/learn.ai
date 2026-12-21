"use client";

import { memo, useRef, useState } from "react";
import { Axes, Readout, Slider, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { DT, MAX_STEPS, fallen, probRight, randomStart, rng, step, type State } from "./cartpole";
import { CartPoleScene, mono } from "./Scene";
import { HISTORY, WEIGHTS } from "./trained";

/**
 * The project's real training run, round by round. Pick a round: the cart plays with the
 * weights the policy had then, the map shows its probability of pushing right for every
 * angle and spin, and the curve shows how long that round's episodes lasted.
 */

const ROUNDS = HISTORY.length;
const A_MAX = 12;
const S_MAX = 120;
const N = 36;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function PolicyScrubber({ initialRound = 0 }: { initialRound?: number }) {
  const [round, setRound] = useState(Number(initialRound));
  const [training, setTraining] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const sim = useRef({ s: [0, 0, 0, 0] as State, steps: 0, wait: 0, acc: 0, tAcc: 0, rand: rng(99), lastSteps: null as number | null });
  const [, setFrame] = useState(0);
  const w = WEIGHTS[round];

  useAnimationFrame((dt) => {
    const m = sim.current;
    if (training) {
      m.tAcc += dt;
      if (m.tAcc > 0.18) {
        m.tAcc = 0;
        if (round >= ROUNDS) setTraining(false);
        else setRound(round + 1);
      }
    }
    if (m.wait > 0) {
      m.wait -= dt;
      if (m.wait <= 0) {
        m.s = randomStart(m.rand);
        m.steps = 0;
      }
    } else {
      m.acc += dt;
      while (m.acc >= DT && m.wait <= 0) {
        m.acc -= DT;
        m.s = step(m.s, m.rand() < probRight(w, m.s) ? 1 : 0);
        m.steps++;
        if (fallen(m.s) || m.steps >= MAX_STEPS) {
          m.wait = 0.8;
          m.lastSteps = m.steps;
        }
      }
    }
    setFrame((f) => (f + 1) % 1_000_000);
  }, inView && (!reduced || training));

  const m = sim.current;
  const avg = round > 0 ? HISTORY[round - 1] : null;

  return (
    <VizFrame
      title="One training run, round by round"
      hint="Drag the slider or press play"
      readouts={
        <>
          <Readout label="round" value={`${round} / ${ROUNDS}`} />
          <Readout label="that round's episodes" value={avg === null ? "–" : `${Math.round(avg)} steps on average`} color={C.signal} />
          <Readout label="weights" value={`[${w.map((v) => v.toFixed(1)).join(", ")}]`} />
        </>
      }
      controls={
        <>
          <Slider label="after round" value={round} min={0} max={ROUNDS} step={1} onChange={(v) => { setTraining(false); setRound(v); }} format={(v) => String(v)} />
          <div className="flex items-end gap-2">
            <VizButton
              variant="primary"
              onClick={() => {
                if (round >= ROUNDS) setRound(0);
                setTraining((t) => !t || round >= ROUNDS);
              }}
            >
              {training ? "Pause" : round >= ROUNDS ? "Replay training" : "Play training"}
            </VizButton>
          </div>
        </>
      }
      caption="The real run from the project: 100 rounds of 10 episodes, learning rate 0.03. Position and speed are held at 0 on the map. Round 0 is all-zero weights, a coin flip everywhere."
    >
      <div ref={box}>
        <CartPoleScene
          state={m.s}
          height={210}
          poleColor={C.signal}
          down={m.wait > 0 && (m.lastSteps ?? 0) < MAX_STEPS}
          ticks={false}
          label="A cart-pole driven by the policy from the chosen training round"
        >
          {(fs: number) => (
            <text x={20} y={30 * fs} fontSize={14 * fs} fill={C.ink2} fontFamily={mono}>
              {m.wait > 0 && m.lastSteps !== null ? (m.lastSteps >= MAX_STEPS ? `✓ ${MAX_STEPS} steps` : `✗ fell after ${m.lastSteps}`) : `${m.steps} steps`}
            </text>
          )}
        </CartPoleScene>
        <div className="grid border-t border-line sm:grid-cols-2">
          <PolicyMap w={w} />
          <Curve round={round} />
        </div>
      </div>
    </VizFrame>
  );
}

const MW = 280;
const MH = 250;
const MM = { l: 58, r: 12, t: 26, b: 50 };

const PolicyMap = memo(function PolicyMap({ w }: { w: readonly number[] }) {
  const x = scaleLinear([-A_MAX, A_MAX], [MM.l, MW - MM.r]);
  const y = scaleLinear([-S_MAX, S_MAX], [MH - MM.b, MM.t]);
  const cw = (MW - MM.l - MM.r) / N;
  const ch = (MH - MM.t - MM.b) / N;
  const cells = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = -A_MAX + ((i + 0.5) / N) * 2 * A_MAX;
      const s = -S_MAX + ((j + 0.5) / N) * 2 * S_MAX;
      const p = probRight(w, [0, 0, rad(a), rad(s)]);
      cells.push(<rect key={`${i}-${j}`} x={MM.l + i * cw} y={MH - MM.b - (j + 1) * ch} width={cw + 0.5} height={ch + 0.5} fill={mix(C.signal, 0.04 + 0.5 * p)} shapeRendering="crispEdges" />);
    }
  const flat = Math.abs(w[2]) < 1e-9 && Math.abs(w[3]) < 1e-9;
  const sAt = (a: number) => deg((-w[2] * rad(a)) / w[3]);
  return (
    <svg viewBox={`0 0 ${MW} ${MH}`} className="w-full select-none" role="img" aria-label="The policy's probability of pushing right for each angle and spin">
      <text x={MM.l} y={16} fontSize={12} fill={C.ink2}>
        P(push right)
      </text>
      {cells}
      <Axes x={x} y={y} xLabel="angle (°)" yLabel="spin (°/s)" grid={false} xTicks={[-12, 0, 12]} yTicks={[-120, 0, 120]} />
      {!flat && <line x1={x(-A_MAX)} x2={x(A_MAX)} y1={y(Math.max(-S_MAX, Math.min(S_MAX, sAt(-A_MAX))))} y2={y(Math.max(-S_MAX, Math.min(S_MAX, sAt(A_MAX))))} stroke={C.signal} strokeWidth={1.8} strokeDasharray="5 4" />}
      {flat && (
        <text x={(MM.l + MW - MM.r) / 2} y={(MM.t + MH - MM.b) / 2} textAnchor="middle" fontSize={13} fill={C.ink2} fontFamily={mono}>
          0.5 everywhere
        </text>
      )}
    </svg>
  );
});

function Curve({ round }: { round: number }) {
  const x = scaleLinear([0, ROUNDS], [MM.l, MW - MM.r]);
  const y = scaleLinear([0, 500], [MH - MM.b, MM.t]);
  const d = HISTORY.map((h, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(h).toFixed(1)}`).join(" ");
  const done = HISTORY.slice(0, round)
    .map((h, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(h).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${MW} ${MH}`} className="w-full select-none border-line sm:border-l" role="img" aria-label="Average steps balanced in each training round">
      <text x={MM.l} y={16} fontSize={12} fill={C.ink2}>
        steps balanced, per round
      </text>
      <Axes x={x} y={y} xLabel="round" yTicks={[0, 250, 500]} xTicks={[0, 50, 100]} />
      <path d={d} fill="none" stroke={C.line} strokeWidth={1.5} />
      {round > 0 && <path d={done} fill="none" stroke={C.signal} strokeWidth={2} />}
      {round > 0 && <circle cx={x(round)} cy={y(HISTORY[round - 1])} r={4.5} fill={C.signal} stroke={C.surface} strokeWidth={1.5} />}
    </svg>
  );
}
