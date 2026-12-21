"use client";

import { useState } from "react";
import { Slider, VizButton, VizFrame, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { mono, sans } from "./board";

/**
 * One Q-learning update, up close. The agent stood on (2,4), moved right, paid 1 point and landed
 * on (2,5). Its guess for "right from (2,4)" moves part of the way towards the target.
 */

const GAMMA = 0.9;
const R = -1;
const Q_S = [0.8, 1.5, -6.2, 0.4]; // ↑ → ↓ ← at (2,4); "→" is the move it just made
const Q_NEXT = [1.2, -0.5, 6.0, 2.1]; // at (2,5); "↓" leads onto the +10
const BEST_NEXT = Math.max(...Q_NEXT);
const TARGET = R + GAMMA * BEST_NEXT;

const W = 560;
const H = 196;
const CELL = 124;
const S_X = 92;
const S_Y = 32;
const N_X = W - S_X - CELL;

function CellQ({ x, y, q, hot, name, fs, hotColor }: { x: number; y: number; q: number[]; hot: number; name: string; fs: number; hotColor: string }) {
  const c = CELL / 2;
  const pos: [number, number][] = [
    [x + c, y + fs * 1.3],
    [x + CELL - 9, y + c + fs * 0.35],
    [x + c, y + CELL - 10],
    [x + 9, y + c + fs * 0.35],
  ];
  const anchor = ["middle", "end", "middle", "start"] as const;
  return (
    <g>
      <rect x={x} y={y} width={CELL} height={CELL} rx={14} fill={C.surface2} stroke={C.lineStrong} />
      <line x1={x + 10} y1={y + 10} x2={x + CELL - 10} y2={y + CELL - 10} stroke={C.line} />
      <line x1={x + CELL - 10} y1={y + 10} x2={x + 10} y2={y + CELL - 10} stroke={C.line} />
      {q.map((v, a) => (
        <text key={a} x={pos[a][0]} y={pos[a][1]} textAnchor={anchor[a]} fontSize={fs * (a === hot ? 1.05 : 0.9)} fontWeight={a === hot ? 700 : 400} fill={a === hot ? hotColor : C.ink3} fontFamily={mono}>
          {v.toFixed(2)}
        </text>
      ))}
      <text x={x + c} y={y - 10} textAnchor="middle" fontSize={fs * 0.95} fill={C.ink2} fontFamily={sans}>
        {name}
      </text>
    </g>
  );
}

export function RlQUpdate({ initialAlpha = 0.5 }: { initialAlpha?: number }) {
  const [alpha, setAlpha] = useState(Number(initialAlpha));
  const [old, setOld] = useState(Q_S[1]);
  const [n, setN] = useState(0);
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(11.5, 20);
  const [lineRef, lfs] = useReadableFontSize<SVGGElement>(11, 19);
  const next = old + alpha * (TARGET - old);

  const q = [...Q_S];
  q[1] = old;
  const x = scaleLinear([-1, 6], [36, W - 36]);
  const LH = 96;
  const ly = 52;
  const f2 = (v: number) => v.toFixed(2);

  return (
    <VizFrame
      title="One update, up close"
      hint="Press apply"
      controls={
        <>
          <Slider label="α, the learning rate" value={alpha} min={0.05} max={1} step={0.05} onChange={setAlpha} color={C.grad} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton
              variant="primary"
              onClick={() => {
                setOld(next);
                setN((k) => k + 1);
              }}
            >
              Apply the update
            </VizButton>
            <VizButton
              onClick={() => {
                setOld(Q_S[1]);
                setN(0);
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption={
        <>
          Each square keeps four guesses, one per move. The agent moved → from (2,4), paid 1 point and landed on (2,5). Only the
          guess for that one move changes. Pressing apply repeats the same experience
          {n ? ` (${n} time${n === 1 ? "" : "s"} so far)` : ""}.
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="The four Q-values of two neighbouring squares, and the move between them">
        <defs>
          <marker id="rl-q-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={C.signal} />
          </marker>
        </defs>
        <g ref={fsRef} fontFamily={sans}>
          <CellQ x={S_X} y={S_Y} q={q} hot={1} name="s = (2,4)" fs={fs} hotColor={C.violet} />
          <CellQ x={N_X} y={S_Y} q={Q_NEXT} hot={2} name="s′ = (2,5)" fs={fs} hotColor={C.ink} />
          <line x1={S_X + CELL + 10} x2={N_X - 12} y1={S_Y + CELL / 2} y2={S_Y + CELL / 2} stroke={C.signal} strokeWidth={3} markerEnd="url(#rl-q-head)" />
          <text x={W / 2} y={S_Y + CELL / 2 - 12} textAnchor="middle" fontSize={fs * 1.1} fill={C.signal} fontFamily={mono}>
            move →
          </text>
          <text x={W / 2} y={S_Y + CELL / 2 + fs * 1.7} textAnchor="middle" fontSize={fs} fill={C.b} fontFamily={mono}>
            reward −1
          </text>
          <text x={N_X + CELL / 2} y={S_Y + CELL + fs * 1.45} textAnchor="middle" fontSize={fs * 0.85} fill={C.ink3}>
            best guess here: {f2(BEST_NEXT)}
          </text>
          <text x={S_X + CELL / 2} y={S_Y + CELL + fs * 1.45} textAnchor="middle" fontSize={fs * 0.85} fill={C.violet}>
            the guess that changes
          </text>
        </g>
      </svg>

      <div className="grid gap-1.5 px-5 py-2 font-mono text-[13px] leading-relaxed tabular-nums sm:text-sm">
        <p>
          <span className="font-sans text-ink-3">target</span> <span className="text-ink-3">= r + γ × best guess at s′ =</span>{" "}
          <span className="text-ink">−1 + 0.9 × {f2(BEST_NEXT)}</span> = <span style={{ color: C.a }} className="font-semibold">{f2(TARGET)}</span>
        </p>
        <p>
          <span className="font-sans text-ink-3">new</span> <span className="text-ink-3">= old + α × (target − old) =</span>{" "}
          <span className="text-ink">
            {f2(old)} + {f2(alpha)} × ({f2(TARGET)} − {f2(old)})
          </span>{" "}
          = <span style={{ color: C.violet }} className="font-semibold">{f2(next)}</span>
        </p>
      </div>

      <svg viewBox={`0 0 ${W} ${LH}`} className="w-full select-none" role="img" aria-label="Number line: the old guess moves towards the target">
        <defs>
          <marker id="rl-q-head-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={C.grad} />
          </marker>
        </defs>
        <g ref={lineRef} fontFamily={sans}>
          <line x1={x(-1)} x2={x(6)} y1={ly} y2={ly} stroke={C.lineStrong} />
          {[-1, 0, 1, 2, 3, 4, 5, 6].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={ly - 4} y2={ly + 4} stroke={C.lineStrong} />
              <text x={x(t)} y={ly + 8 + lfs} textAnchor="middle" fontSize={lfs * 0.9} fill={C.ink3} fontFamily={mono}>
                {t}
              </text>
            </g>
          ))}
          <rect x={Math.min(x(old), x(next))} y={ly - 4} width={Math.abs(x(next) - x(old))} height={8} fill={mix(C.grad, 0.35)} />
          {Math.abs(x(next) - x(old)) > 14 && (
            <line x1={x(old)} x2={x(next)} y1={ly - 20} y2={ly - 20} stroke={C.grad} strokeWidth={2.5} markerEnd="url(#rl-q-head-g)" />
          )}
          <line x1={x(TARGET)} x2={x(TARGET)} y1={ly - 13} y2={ly + 13} stroke={C.a} strokeWidth={3} />
          <text x={x(TARGET)} y={ly - 26} textAnchor="middle" fontSize={lfs * 0.9} fill={C.a} fontWeight={600}>
            target
          </text>
          <circle cx={x(old)} cy={ly} r={6} fill={C.surface} stroke={C.violet} strokeWidth={2.5} />
          <circle cx={x(next)} cy={ly} r={7} fill={C.violet} stroke={C.surface} strokeWidth={2} />
          <text x={x(old)} y={ly - 26} textAnchor="middle" fontSize={lfs * 0.9} fill={C.ink3}>
            {Math.abs(x(TARGET) - x(old)) > 40 ? "old" : ""}
          </text>
        </g>
      </svg>
    </VizFrame>
  );
}
