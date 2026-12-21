"use client";

import { useEffect, useRef, useState } from "react";
import { VizButton, VizFrame, useAnimationFrame, useInView, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { Agent, PolicyArrow, Tiles, makeGeom, mono, sans } from "./board";
import { ARROW, COLS, ROWS, START, label, step } from "./world";

/**
 * The agent–environment loop, one beat at a time: the agent sees a state, picks an action,
 * the environment answers with a reward and the next state. Plays one good episode on repeat.
 */

const ROUTE = [1, 2, 2, 1, 2]; // → ↓ ↓ → ↓ : start to the +10

type Beat = { phase: "see" | "act" | "answer"; s: number; a: number; r: number; next: number; done: boolean; total: number; t: number };

const BEATS: Beat[] = (() => {
  const out: Beat[] = [];
  let s = START;
  let total = 0;
  ROUTE.forEach((a, t) => {
    const o = step(s, a);
    out.push({ phase: "see", s, a, r: 0, next: s, done: false, total, t });
    out.push({ phase: "act", s, a, r: 0, next: s, done: false, total, t });
    total += o.reward;
    out.push({ phase: "answer", s, a, r: o.reward, next: o.next, done: o.done, total, t });
    s = o.next;
  });
  return out;
})();

const W = 560;
const H = 306;
const AG = { x: 14, y: 62, w: 196, h: 162 };
const EN = { x: 300, y: 44, w: 246, h: 198 };
const g = makeGeom(ROWS, COLS, 34, 0, 0);
const GX = EN.x + (EN.w - g.width) / 2;
const GY = EN.y + 44;

export function RlLoop() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(12, 18);
  const acc = useRef(0);

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  const n = BEATS.length;
  const b = BEATS[i];
  const hold = b.phase === "answer" && b.done ? 2.6 : 1.15;
  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      if (acc.current < hold) return;
      acc.current = 0;
      setI((k) => (k + 1) % n);
    },
    playing && inView,
  );

  const agentAt = b.phase === "answer" ? b.next : b.s;
  const actHot = b.phase === "act";
  const ansHot = b.phase === "answer";
  const k = fs / 12;

  const agentLine1 = b.phase === "see" ? "I see square" : b.phase === "act" ? "I choose" : b.done ? "Episode over." : "Got it. Now I see";
  const agentLine2 = b.phase === "see" ? label(b.s) : b.phase === "act" ? `${ARROW[b.a]}  (${["up", "right", "down", "left"][b.a]})` : b.done ? `score ${b.total}` : label(b.next);

  return (
    <VizFrame
      title="The loop"
      hint={playing ? "Playing" : "Step through it"}
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton variant="primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? "Pause" : "Play"}
          </VizButton>
          <VizButton
            onClick={() => {
              setPlaying(false);
              setI((k) => (k + 1) % n);
            }}
          >
            Next beat
          </VizButton>
        </div>
      }
      caption="Agent and environment take turns, over and over. The only feedback the agent gets is a number: the reward."
    >
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Diagram: the agent sends an action to the environment; the environment sends back a reward and the next state.">
          <defs>
            <marker id="rl-loop-head-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={actHot ? C.signal : C.lineStrong} />
            </marker>
            <marker id="rl-loop-head-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={ansHot ? C.a : C.lineStrong} />
            </marker>
          </defs>
          <g ref={fsRef} fontFamily={sans}>
            {/* agent */}
            <rect x={AG.x} y={AG.y} width={AG.w} height={AG.h} rx={18} fill={mix(C.signal, 0.07)} stroke={C.signal} strokeWidth={2} />
            <text x={AG.x + 16} y={AG.y + 26 * k} fontSize={fs * 1.1} fontWeight={600} fill={C.signal}>
              Agent
            </text>
            <text x={AG.x + 16} y={AG.y + 26 * k + fs * 1.9} fontSize={fs} fill={C.ink2}>
              {agentLine1}
            </text>
            <text x={AG.x + 16} y={AG.y + 26 * k + fs * 3.5} fontSize={fs * 1.3} fontWeight={600} fill={C.ink} fontFamily={mono}>
              {agentLine2}
            </text>
            <text x={AG.x + 16} y={AG.y + 26 * k + fs * 5.3} fontSize={fs * 0.9} fill={C.ink3} fontFamily={mono}>
              score so far: {b.total}
            </text>

            {/* environment */}
            <rect x={EN.x} y={EN.y} width={EN.w} height={EN.h} rx={18} fill={mix(C.a, 0.05)} stroke={C.a} strokeWidth={2} />
            <text x={EN.x + 16} y={EN.y + 22 * k} fontSize={fs * 1.1} fontWeight={600} fill={C.a}>
              Environment
            </text>
            <g transform={`translate(${GX} ${GY})`}>
              <Tiles g={g} fs={fs * 0.42} showStart={false} rewards={{ small: "+2", big: "+10", trap: "" }} fill={() => mix(C.ink, 0.09)} />
              {b.phase === "act" && <PolicyArrow g={g} s={b.s} a={b.a} width={2.5} length={0.5} offset={0.5} />}
              <Agent g={g} s={agentAt} reduced={reduced} r={0.26} />
            </g>

            {/* action arrow: agent → environment (top) */}
            <path d={`M ${AG.x + AG.w * 0.6} ${AG.y} C ${AG.x + AG.w * 0.7} ${AG.y - 44}, ${EN.x - 40} ${AG.y - 44}, ${EN.x - 4} ${AG.y + 4}`} fill="none" stroke={actHot ? C.signal : C.lineStrong} strokeWidth={actHot ? 3 : 2} markerEnd="url(#rl-loop-head-a)" />
            <text x={(AG.x + AG.w + EN.x) / 2} y={AG.y - 40} textAnchor="middle" fontSize={fs * 0.95} fill={actHot ? C.signal : C.ink3} fontWeight={actHot ? 600 : 400}>
              action{actHot ? ` ${ARROW[b.a]}` : ""}
            </text>

            {/* answer arrow: environment → agent (bottom) */}
            <path d={`M ${EN.x - 4} ${EN.y + EN.h - 30} C ${EN.x - 40} ${AG.y + AG.h + 44}, ${AG.x + AG.w * 0.7} ${AG.y + AG.h + 44}, ${AG.x + AG.w * 0.6} ${AG.y + AG.h}`} fill="none" stroke={ansHot ? C.a : C.lineStrong} strokeWidth={ansHot ? 3 : 2} markerEnd="url(#rl-loop-head-b)" />
            <text x={(AG.x + AG.w + EN.x) / 2} y={AG.y + AG.h + 52} textAnchor="middle" fontSize={fs * 0.95} fill={ansHot ? C.a : C.ink3} fontWeight={ansHot ? 600 : 400}>
              {ansHot ? (
                <>
                  reward{" "}
                  <tspan fill={b.r > 0 ? C.good : b.r <= -10 ? C.bad : C.ink} fontFamily={mono}>
                    {b.r > 0 ? `+${b.r}` : b.r}
                  </tspan>
                </>
              ) : (
                "reward,"
              )}
            </text>
            <text x={(AG.x + AG.w + EN.x) / 2} y={AG.y + AG.h + 52 + fs * 1.2} textAnchor="middle" fontSize={fs * 0.95} fill={ansHot ? C.a : C.ink3} fontWeight={ansHot ? 600 : 400}>
              next state{ansHot && <tspan fontFamily={mono}> {b.done ? "(end)" : label(b.next)}</tspan>}
            </text>
          </g>
        </svg>
      </div>
    </VizFrame>
  );
}
