"use client";

import { useRef, useState } from "react";
import { Readout, Segmented, VizButton, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { DT, MAX_STEPS, fallen, probRight, randomStart, rng, step, type State } from "./cartpole";
import { CartPoleScene, mono } from "./Scene";
import { TEST, TRAINED_W } from "./trained";

/**
 * The finished project: the trained one-neuron policy balancing the pole in real time.
 * Toggle to a random policy for comparison; nudge the pole and watch it recover.
 * Compact: the trained policy plays on a loop; tap to nudge.
 */

type Mode = "trained" | "random";
const ZERO = [0, 0, 0, 0] as const;
/** The spin added by a nudge, in radians per second. The trained policy recovers from about 98% of these. */
const NUDGE = 0.8;
const PAUSE = 1.3; // seconds to show the result before the next episode

interface Sim {
  s: State;
  steps: number;
  push: number;
  over: false | "fell" | "full";
  wait: number;
  nudge: number;
  nudgeT: number;
  acc: number;
  rand: () => number;
  episodes: number;
  total: number;
  full: number;
}

function freshSim(seed: number): Sim {
  const rand = rng(seed);
  return { s: randomStart(rand), steps: 0, push: 0, over: false, wait: 0, nudge: 0, nudgeT: 0, acc: 0, rand, episodes: 0, total: 0, full: 0 };
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("trained");
  const sim = useRef<Sim>(freshSim(7));
  const [, setFrame] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [started, setStarted] = useState(false);
  const running = inView && (!reduced || started);
  const w = mode === "trained" ? TRAINED_W : ZERO;

  useAnimationFrame((dt) => {
    const m = sim.current;
    if (m.nudgeT > 0) m.nudgeT = Math.max(0, m.nudgeT - dt);
    if (m.over) {
      m.wait -= dt;
      if (m.wait <= 0) {
        m.s = randomStart(m.rand);
        m.steps = 0;
        m.over = false;
        m.acc = 0;
        m.push = 0;
      }
    } else {
      m.acc += dt;
      while (m.acc >= DT && !m.over) {
        m.acc -= DT;
        const a = m.rand() < probRight(w, m.s) ? 1 : 0;
        m.push = a ? 1 : -1;
        m.s = step(m.s, a);
        m.steps++;
        const done = fallen(m.s) ? "fell" : m.steps >= MAX_STEPS ? "full" : false;
        if (done) {
          m.over = done;
          m.wait = PAUSE;
          m.episodes++;
          m.total += m.steps;
          if (done === "full") m.full++;
        }
      }
    }
    setFrame((f) => (f + 1) % 1_000_000);
  }, running);

  const nudge = () => {
    const m = sim.current;
    if (reduced && !started) {
      setStarted(true);
      return;
    }
    if (m.over) return;
    const dir = m.rand() < 0.5 ? -1 : 1;
    m.s = [m.s[0], m.s[1], m.s[2], m.s[3] + dir * NUDGE];
    m.nudge = dir;
    m.nudgeT = 0.45;
  };
  const switchMode = (v: Mode) => {
    setMode(v);
    sim.current = freshSim(v === "trained" ? 7 : 11);
  };

  const m = sim.current;
  const p = probRight(w, m.s);
  const poleColor = mode === "trained" ? C.signal : C.ink2;
  const status =
    m.over === "full" ? `✓ ${MAX_STEPS} steps: a full episode` : m.over === "fell" ? `✗ fell after ${m.steps} steps` : null;

  if (compact) {
    return (
      <div ref={box} className="w-full">
        <CartPoleScene
          state={m.s}
          width={560}
          height={350}
          span={1.5}
          push={m.over ? 0 : m.push}
          poleColor={poleColor}
          down={m.over === "fell"}
          nudge={m.nudgeT > 0 ? m.nudge : 0}
          ticks={false}
          label="A trained policy balancing a pole on a moving cart. Tap to nudge the pole."
          onPointerDown={nudge}
        >
          <text x={28} y={56} fontSize={38} fontWeight={600} fill={C.ink} fontFamily={mono}>
            {m.steps}
            <tspan fontSize={22} fill={C.ink3} fontWeight={400}>
              {" "}/ {MAX_STEPS} steps
            </tspan>
          </text>
          <text x={28} y={92} fontSize={21} fill={status ? (m.over === "full" ? C.good : C.bad) : C.ink3} fontFamily={mono}>
            {status ?? (reduced && !started ? "tap to start" : "tap to nudge")}
          </text>
          <PBar x={532} y={50} p={p} />
        </CartPoleScene>
      </div>
    );
  }

  return (
    <div ref={box} className="w-full">
      <div className="flex flex-wrap gap-2 pb-3">
        <Readout label="steps" value={`${m.steps} / ${MAX_STEPS}`} big />
        <Readout label="P(push right)" value={p.toFixed(2)} color={mode === "trained" ? C.signal : C.ink} />
        <Readout
          label={`${m.episodes} episode${m.episodes === 1 ? "" : "s"}`}
          value={m.episodes ? `avg ${Math.round(m.total / m.episodes)} steps` : "–"}
        />
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <CartPoleScene
          state={m.s}
          width={560}
          height={215}
          push={m.over ? 0 : m.push}
          poleColor={poleColor}
          down={m.over === "fell"}
          nudge={m.nudgeT > 0 ? m.nudge : 0}
          label={`${mode === "trained" ? "The trained" : "A random"} policy pushing a cart to balance a pole`}
        >
          {(fs: number) =>
            status && (
              <text x={280} y={34 * fs} textAnchor="middle" fontSize={16 * fs} fontWeight={600} fill={m.over === "full" ? C.good : C.bad} fontFamily={mono}>
                {status}
              </text>
            )
          }
        </CartPoleScene>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-4">
        <Segmented<Mode>
          options={[
            { value: "trained", label: "Trained policy" },
            { value: "random", label: "Random pushes" },
          ]}
          value={mode}
          onChange={switchMode}
        />
        <VizButton variant="primary" onClick={nudge} disabled={!!m.over}>
          Nudge the pole
        </VizButton>
        {reduced && !started && <VizButton onClick={() => setStarted(true)}>Play</VizButton>}
      </div>
      <p className="pt-3 text-sm leading-relaxed text-ink-3">
        Four weights, sampled fifty times a second. In testing, the trained policy lasted all {TEST.maxSteps} steps in{" "}
        {TEST.trainedFull} of {TEST.runs} runs; random pushing lasted {Math.round(TEST.randomMean)} steps on average.
      </p>
    </div>
  );
}

/** A small vertical gauge: the policy's probability of pushing right. */
function PBar({ x, y, p }: { x: number; y: number; p: number }) {
  const H = 100;
  return (
    <g>
      <text x={x} y={y - 12} textAnchor="end" fontSize={19} fill={C.signal} fontFamily={mono}>
        P(right) {p.toFixed(2)}
      </text>
      <rect x={x - 18} y={y} width={18} height={H} rx={5} fill={C.surface2} stroke={C.line} />
      <rect x={x - 18} y={y + H * (1 - p)} width={18} height={H * p} rx={5} fill={C.signal} />
    </g>
  );
}
