"use client";

import { useRef, useState } from "react";
import { Readout, Slider, VizButton, VizFrame, useAnimationFrame, useInView, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { Agent, PolicyArrow, Tiles, WORLD_GEOM as G, cellX, cellY } from "./board";
import { LIVE, START, argmax, bestMoves, emptyQ, followPolicy, lookahead, qStep, valueIteration, type QTable } from "./world";

/**
 * Q-learning on the chapter's gridworld. Each square shows its four guesses as four triangles
 * (darker = better) and an arrow for the best one. Each practice run starts on a random square.
 */

const ALPHA = 0.5;
const GAMMA = 0.9;
const MAX_MOVES = 100;
const SEED = 7;

const OPT = (() => {
  const { V } = valueIteration(GAMMA);
  return LIVE.map((s) => bestMoves(lookahead(V, s, GAMMA), 1e-6));
})();

type Sim = { Q: QTable; rand: () => number; s: number; t: number; runs: number; last: number | null; moves: number };

function fresh(): Sim {
  const rand = rng(SEED);
  return { Q: emptyQ(), rand, s: -1, t: 0, runs: 0, last: null, moves: 0 };
}

/** Advance one move; starts a new run (on a random square) when needed. */
function tick(sim: Sim, eps: number) {
  if (sim.s < 0) {
    sim.s = LIVE[Math.floor(sim.rand() * LIVE.length)];
    sim.t = 0;
  }
  const o = qStep(sim.Q, sim.s, eps, ALPHA, GAMMA, sim.rand);
  sim.t++;
  sim.moves++;
  if (o.done || sim.t >= MAX_MOVES) {
    sim.runs++;
    sim.last = sim.t;
    sim.s = -1;
    return { ...o, ended: true };
  }
  sim.s = o.next;
  return { ...o, ended: false };
}

function finishRuns(sim: Sim, eps: number, n: number) {
  const target = sim.runs + n + (sim.s >= 0 ? 1 : 0);
  while (sim.runs < target) tick(sim, eps);
}

export function RlQLearner({ initialEpsilon = 0.2 }: { initialEpsilon?: number }) {
  const [eps, setEps] = useState(Number(initialEpsilon));
  const sim = useRef<Sim>(fresh());
  const [, force] = useState(0);
  const redraw = () => force((k) => k + 1);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduced = usePrefersReducedMotion();
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(12, 22);
  const acc = useRef(0);

  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      const every = 0.12;
      if (acc.current < every) return;
      acc.current = 0;
      tick(sim.current, eps);
      redraw();
    },
    playing && inView,
  );

  const reset = (e = eps) => {
    sim.current = fresh();
    setEps(e);
    setPlaying(false);
    redraw();
  };

  const { Q, runs, last, s } = sim.current;
  const visited = (q: number[]) => q.some((v) => v !== 0);
  const all = LIVE.flatMap((c) => Q[c]);
  const lo = Math.min(...all, 0);
  const hi = Math.max(...all, 0);
  const tint = (v: number) => mix(C.violet, 0.04 + (hi > lo ? (0.5 * (v - lo)) / (hi - lo) : 0));
  const solved = LIVE.filter((c, i) => visited(Q[c]) && OPT[i].includes(argmax(Q[c]))).length;
  const route = followPolicy((c) => argmax(Q[c]));
  const heads =
    route.end === "big" ? `the +10, in ${route.path.length - 1} moves` : route.end === "small" ? `the +2, in ${route.path.length - 1} moves` : route.end === "trap" ? "the trap" : "nowhere yet";

  return (
    <VizFrame
      title="Watch Q-learning learn"
      hint={playing ? "Learning" : "Press play, or jump ahead"}
      readouts={
        <>
          <Readout label="practice runs" value={runs} />
          <Readout label="best move found" value={`${solved} of ${LIVE.length} squares`} color={C.signal} big />
          <Readout label="from the start, it heads for" value={heads} color={route.end === "big" ? C.good : C.ink2} />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap items-end gap-2">
            <VizButton variant="primary" onClick={() => setPlaying((p) => !p)}>
              {playing ? "Pause" : "Play"}
            </VizButton>
            <VizButton
              onClick={() => {
                finishRuns(sim.current, eps, 10);
                redraw();
              }}
            >
              +10 runs
            </VizButton>
            <VizButton
              onClick={() => {
                finishRuns(sim.current, eps, 100);
                redraw();
              }}
            >
              +100 runs
            </VizButton>
            <VizButton onClick={() => reset()}>Reset</VizButton>
          </div>
          <Slider label="ε, the chance of a random move (resets)" value={eps} min={0} max={0.5} step={0.05} onChange={(v) => reset(v)} />
        </>
      }
      caption={
        <>
          Each square holds four guesses, drawn as four triangles: darker means the guess is higher. The arrow is the move with the
          best guess. Each run starts on a random square and ends at a prize, or after {MAX_MOVES} moves. Here α = {ALPHA} and γ ={" "}
          {GAMMA}.{last !== null && ` Last run: ${last} move${last === 1 ? "" : "s"}.`}
        </>
      }
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${G.width} ${G.height}`} className="w-full select-none" role="img" aria-label="Gridworld with four Q-value triangles in every square and arrows for the best moves">
          <g ref={fsRef}>
            <Tiles g={G} fs={fs} fill={() => C.surface2} showStart={false} />
          </g>
          {LIVE.map((c) => {
            const x = cellX(G, c) + 3;
            const y = cellY(G, c) + 3;
            const w = G.cell - 6;
            const mx = x + w / 2;
            const my = y + w / 2;
            const tris = [
              `${x},${y} ${x + w},${y} ${mx},${my}`,
              `${x + w},${y} ${x + w},${y + w} ${mx},${my}`,
              `${x},${y + w} ${x + w},${y + w} ${mx},${my}`,
              `${x},${y} ${x},${y + w} ${mx},${my}`,
            ];
            const q = Q[c];
            const seen = visited(q);
            const best = bestMoves(q, 1e-9);
            return (
              <g key={c}>
                {seen && tris.map((pts, a) => <polygon key={a} points={pts} fill={tint(q[a])} stroke={C.surface} strokeWidth={1} />)}
                {seen && best.length === 1 && <PolicyArrow g={G} s={c} a={best[0]} length={0.34} width={3.2} />}
                {c === START && (
                  <text x={x + 5} y={y + fs * 0.9} fontSize={fs * 0.78} fill={C.ink3}>
                    start
                  </text>
                )}
              </g>
            );
          })}
          {s >= 0 && <Agent g={G} s={s} reduced={reduced} r={0.15} />}
        </svg>
      </div>
    </VizFrame>
  );
}
