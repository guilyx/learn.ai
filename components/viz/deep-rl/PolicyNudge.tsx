"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Segmented, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { gaussian, rng } from "./cartpole";
import { mono } from "./Scene";

/**
 * REINFORCE on the smallest possible problem: three moves, one step per episode.
 * The policy is a softmax over three scores. Each round, every learner picks a move,
 * gets a noisy reward, and nudges that move's score by lr × (reward − baseline).
 * Twenty learners run side by side so the spread is visible.
 */

const MOVES = ["A", "B", "C"];
const MEANS = [4, 5, 6];
const LR = 0.1;
const ROUNDS = 200;
const LEARNERS = 20;

type Mode = "plain" | "baseline";

interface Run {
  /** probs[t][l] = the learner's probabilities before round t + 1 */
  probs: number[][][];
  action: number[][];
  reward: number[][];
  base: number[][];
}

function simulate(useBaseline: boolean): Run {
  const rand = rng(2024);
  const z = Array.from({ length: LEARNERS }, () => [0, 0, 0]);
  const total = new Array(LEARNERS).fill(0);
  const run: Run = { probs: [], action: [], reward: [], base: [] };
  for (let t = 0; t <= ROUNDS; t++) {
    const ps = z.map((zl) => {
      const e = zl.map(Math.exp);
      const s = e[0] + e[1] + e[2];
      return e.map((v) => v / s);
    });
    run.probs.push(ps);
    if (t === ROUNDS) break;
    const acts: number[] = [];
    const rews: number[] = [];
    const bases: number[] = [];
    for (let l = 0; l < LEARNERS; l++) {
      const u = rand();
      const a = u < ps[l][0] ? 0 : u < ps[l][0] + ps[l][1] ? 1 : 2;
      const r = MEANS[a] + gaussian(rand);
      const b = useBaseline ? (t === 0 ? r : total[l] / t) : 0;
      for (let k = 0; k < 3; k++) z[l][k] += LR * (r - b) * ((k === a ? 1 : 0) - ps[l][k]);
      total[l] += r;
      acts.push(a);
      rews.push(r);
      bases.push(b);
    }
    run.action.push(acts);
    run.reward.push(rews);
    run.base.push(bases);
  }
  return run;
}

const W = 560;
const CH = 220;
const CM = { l: 64, r: 16, t: 36, b: 50 };

export function PolicyNudge({ initialBaseline = false }: { initialBaseline?: boolean }) {
  const runs = useMemo(() => ({ plain: simulate(false), baseline: simulate(true) }), []);
  const [mode, setMode] = useState<Mode>(initialBaseline ? "baseline" : "plain");
  const [k, setK] = useState(0); // rounds played
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const inView = useInView(frame);
  const acc = useRef(0);

  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      const n = Math.floor(acc.current / 0.04);
      if (!n) return;
      acc.current -= n * 0.04;
      const next = Math.min(ROUNDS, k + n);
      setK(next);
      if (next >= ROUNDS) setPlaying(false);
    },
    playing && inView,
  );

  const run = runs[mode];
  const p = run.probs[k][0];
  const last = k > 0 ? { a: run.action[k - 1][0], r: run.reward[k - 1][0], b: run.base[k - 1][0] } : null;
  const adv = last ? last.r - last.b : 0;

  const colX = (i: number) => 110 + i * 170;
  const [barRef, f1] = useReadableFontSize<SVGGElement>(11, 20);
  const [chartRef, f2] = useReadableFontSize<SVGGElement>(11, 20);
  const ks = f1 / 11; // text scale for the bars, bigger on small screens
  const k2 = f2 / 11;
  const barTop = 8 + 38 * ks;
  const barH = 104;
  const BH = barTop + barH + 30 * ks;

  const cx = scaleLinear([0, ROUNDS], [CM.l, W - CM.r]);
  const cy = scaleLinear([0, 1], [CH - CM.b, CM.t]);
  const path = (l: number) =>
    run.probs
      .slice(0, k + 1)
      .map((ps, t) => `${t ? "L" : "M"}${cx(t).toFixed(1)} ${cy(ps[l][2]).toFixed(1)}`)
      .join(" ");
  const stuck = run.probs[k].filter((ps) => ps[2] < 0.1).length;

  return (
    <VizFrame
      title="Three moves, one policy"
      hint={playing ? "Playing" : "Press play"}
      readouts={
        <>
          <Readout label="round" value={`${k} / ${ROUNDS}`} />
          <Readout label="last move" value={last ? `${MOVES[last.a]} → reward ${last.r.toFixed(1)}` : "–"} />
          <Readout label="baseline" value={mode === "baseline" ? (last ? last.b.toFixed(1) : "average so far") : "none (0)"} color={C.violet} />
          <Readout label="push" value={last ? (adv >= 0 ? "+" : "−") + Math.abs(adv).toFixed(1) : "–"} color={C.gradInk} />
        </>
      }
      controls={
        <>
          <Segmented<Mode>
            options={[
              { value: "plain", label: "No baseline" },
              { value: "baseline", label: "With a baseline" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <div className="flex flex-wrap gap-2">
            <VizButton
              variant="primary"
              onClick={() => {
                if (k >= ROUNDS) setK(0);
                setPlaying((v) => !v || k >= ROUNDS);
              }}
            >
              {playing ? "Pause" : k >= ROUNDS ? "Replay" : "Play"}
            </VizButton>
            <VizButton onClick={() => setK((v) => Math.min(ROUNDS, v + 1))} disabled={playing || k >= ROUNDS}>
              One round
            </VizButton>
            <VizButton
              onClick={() => {
                setPlaying(false);
                setK(0);
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption="A, B and C pay about 4, 5 and 6 points, give or take 1. The bars are one learner's probabilities. The chart below tracks how likely each of 20 learners is to pick C, the best move. Switch modes at any round to compare: the dice rolls are the same, only the update differs."
    >
      <div ref={frame}>
        <svg viewBox={`0 0 ${W} ${BH}`} className="w-full select-none" role="img" aria-label="Probabilities of three moves for one learner">
          <g ref={barRef} />
          {MOVES.map((name, i) => {
            const h = barH * p[i];
            const chosen = last?.a === i;
            return (
              <g key={name}>
                <rect x={colX(i) - 32} y={barTop} width={64} height={barH} rx={8} fill={C.surface2} stroke={chosen ? C.ink2 : C.line} strokeWidth={chosen ? 1.5 : 1} />
                <rect x={colX(i) - 32} y={barTop + barH - h} width={64} height={h} rx={8} fill={mix(C.signal, 0.85)} />
                <text x={colX(i)} y={barTop - 21 * ks} textAnchor="middle" fontSize={14 * ks} fontWeight={600} fill={C.ink}>
                  Move {name}
                </text>
                <text x={colX(i)} y={barTop - 6 * ks} textAnchor="middle" fontSize={11 * ks} fill={C.ink3} fontFamily={mono}>
                  pays ≈ {MEANS[i]}
                </text>
                <text x={colX(i)} y={barTop + barH + 18 * ks} textAnchor="middle" fontSize={13 * ks} fill={C.signal} fontFamily={mono}>
                  {(p[i] * 100).toFixed(0)}%
                </text>
                {chosen && Math.abs(adv) > 0.05 && (
                  <g stroke={C.grad} fill={C.grad} strokeWidth={3.5} strokeLinecap="round">
                    {(() => {
                      const len = Math.min(44, 8 + Math.abs(adv) * 9);
                      const dir = adv > 0 ? -1 : 1;
                      const ax = colX(i) + 48;
                      const y0 = barTop + barH / 2 - (dir * len) / 2;
                      const y1 = y0 + dir * len;
                      return (
                        <>
                          <line x1={ax} x2={ax} y1={y0} y2={y1} />
                          <path d={`M${ax} ${y1 + dir * 7} L${ax - 6} ${y1 - dir * 1} L${ax + 6} ${y1 - dir * 1} Z`} stroke="none" />
                        </>
                      );
                    })()}
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <div className="border-t border-line">
          <svg viewBox={`0 0 ${W} ${CH}`} className="w-full select-none" role="img" aria-label="Probability of the best move over rounds, for 20 learners">
            <Axes x={cx} y={cy} xLabel="round" yLabel="P(pick C)" yTicks={[0, 0.5, 1]} xTicks={[0, 50, 100, 150, 200]} />
            {Array.from({ length: LEARNERS }, (_, l) => l)
              .reverse()
              .map((l) => (
                <path
                  key={l}
                  d={path(l)}
                  fill="none"
                  stroke={l === 0 ? C.signal : mix(C.signal, 0.35)}
                  strokeWidth={l === 0 ? 2.5 : 1.2}
                />
              ))}
            <g ref={chartRef} />
            <text x={CM.l} y={18} fontSize={11 * k2} fill={C.ink2}>
              P(pick C), 20 learners
            </text>
            {k > 0 && (
              <text x={W - CM.r} y={18} textAnchor="end" fontSize={11 * k2} fill={stuck ? C.bad : C.ink3} fontFamily={mono}>
                {stuck} stuck below 10%
              </text>
            )}
          </svg>
        </div>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "the learner shown in the bars", shape: "line" },
            { color: mix(C.signal, 0.35), label: "19 more learners", shape: "line" },
            { color: C.grad, label: "the nudge to the chosen move" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
