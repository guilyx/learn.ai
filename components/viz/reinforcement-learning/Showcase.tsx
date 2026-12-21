"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Readout, Slider, scaleLinear, useAnimationFrame, useInView, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { PolicyArrow, Tiles, centre, makeGeom, mono } from "./board";
import type { Kind } from "./world";
import { MAZE, SNAPSHOTS, STEPS } from "./trained";

/**
 * The finished project: the agent trained with Q-learning walks out of the maze along its
 * learned route. Bright arrows lead to the exit; faint ones don't yet. In full mode, a slider
 * shows the arrows and the route after more and more practice runs.
 */

const ROWS = MAZE.length;
const COLS = MAZE[0].length;
const KIND: Record<string, Kind> = { ".": "open", "#": "wall", T: "trap", E: "big", S: "start" };
const KINDS: Kind[] = MAZE.join("").split("").map((ch) => KIND[ch]);
const G = makeGeom(ROWS, COLS, 52, 0, 8, 560);
const LAST = SNAPSHOTS.length - 1;
const MOVE_SECONDS = 0.2;

function Maze({ snap, compact }: { snap: (typeof SNAPSHOTS)[number]; compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref);
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(9, 13);
  const [t, setT] = useState(0);
  const { path, end } = snap;
  const escapes = end === "exit";
  // moves, then a pause at the end; loops replay a few bounces
  const total = path.length - 1;
  const hold = escapes ? 6 : 3;
  const cycle = total + hold;

  useEffect(() => setT(0), [snap]);
  useAnimationFrame(
    (dt) => setT((v) => (v + dt / MOVE_SECONDS) % cycle),
    inView && !reduced,
  );

  const k = reduced ? total : Math.max(0, Math.min(total, t));
  const i = Math.floor(k);
  const f = k - i;
  const a = centre(G, path[i]);
  const b = centre(G, path[Math.min(i + 1, total)]);
  const ax = a[0] + (b[0] - a[0]) * f;
  const ay = a[1] + (b[1] - a[1]) * f;
  const trail = path.slice(0, i + 1).map((c) => centre(G, c));
  trail.push([ax, ay]);
  const arrived = escapes && k >= total;

  return (
    <svg ref={ref} viewBox={`0 0 ${G.width} ${G.height}`} className="w-full select-none" role="img" aria-label={escapes ? `A maze. The trained agent walks from the top-left start to the exit in ${total} moves, between two traps.` : "A maze. The agent hasn't found a way out yet."}>
      <g ref={fsRef}>
        <Tiles g={G} kinds={KINDS} fs={fs} rewards={{ big: "+10", trap: "−10" }} subs={{ big: "exit" }} showStart={!compact} />
      </g>
      {KINDS.map((kind, c) => {
        const p = snap.policy[c];
        if (kind !== "open" && kind !== "start") return null;
        if (p === "-" || p === ".") return null;
        const solved = snap.solved[c] === "1";
        return <PolicyArrow key={c} g={G} s={c} a={Number(p)} length={0.34} width={solved ? 2.8 : 2} color={solved ? C.signal : C.ink3} opacity={solved ? 0.85 : 0.35} />;
      })}
      <polyline points={trail.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke={C.signal} strokeOpacity={0.35} strokeWidth={G.cell * 0.22} strokeLinecap="round" strokeLinejoin="round" />
      {arrived && (
        <circle cx={b[0]} cy={b[1]} r={G.cell * 0.42} fill="none" stroke={C.good} strokeWidth={3} opacity={reduced ? 0.9 : Math.max(0, 1 - (t - total) / hold)} />
      )}
      <circle cx={ax} cy={ay} r={G.cell * 0.2} fill={C.signal} stroke={C.surface} strokeWidth={2.5} />
      {!escapes && (
        <text x={centre(G, path[0])[0] + G.cell * 0.45} y={centre(G, path[0])[1] - G.cell * 0.3} fontSize={fs * 1.05} fill={C.b} fontFamily={mono}>
          ?
        </text>
      )}
    </svg>
  );
}

function StepsChart({ runs }: { runs: number }) {
  const W = 560;
  const H = 164;
  const M = { l: 46, r: 14, t: 12, b: 46 };
  const x = scaleLinear([1, STEPS.length], [M.l, W - M.r]);
  const y = scaleLinear([1, 3], [H - M.b, M.t]); // log10 of moves
  const ly = (v: number) => y(Math.log10(v));
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(10, 16);
  const d = STEPS.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${ly(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Moves needed to escape in each of the 200 practice runs, falling from 800 to about 17">
      <g ref={fsRef} fontSize={fs} fill={C.ink3} fontFamily={mono}>
        {[10, 100, 1000].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ly(v)} y2={ly(v)} stroke={C.line} />
            <text x={M.l - 6} y={ly(v) + fs * 0.35} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[1, 50, 100, 150, 200].map((v) => (
          <text key={v} x={x(v)} y={H - M.b + fs + 4} textAnchor="middle">
            {v}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 2} textAnchor="middle" fill={C.ink2} fontFamily="var(--font-geist-sans), sans-serif">
          practice run (moves to escape, log scale)
        </text>
      </g>
      {runs > 0 && <rect x={M.l} y={M.t} width={Math.max(0, x(runs) - M.l)} height={H - M.t - M.b} fill={mix(C.ink, 0.05)} />}
      <line x1={M.l} x2={W - M.r} y1={ly(17)} y2={ly(17)} stroke={C.ink3} strokeDasharray="4 4" />
      <path d={d} fill="none" stroke={C.b} strokeWidth={1.8} />
      <line x1={x(Math.max(1, runs))} x2={x(Math.max(1, runs))} y1={M.t} y2={H - M.b} stroke={C.ink} strokeOpacity={0.6} strokeDasharray="3 3" />
    </svg>
  );
}

export function Showcase({ compact }: { compact?: boolean }) {
  const [idx, setIdx] = useState(LAST);
  const snap = SNAPSHOTS[compact ? LAST : idx];
  const solved = useMemo(() => snap.solved.split("").filter((c) => c === "1").length, [snap]);
  const open = useMemo(() => snap.solved.split("").filter((c) => c === "0" || c === "1").length, [snap]);
  const escapes = snap.end === "exit";

  if (compact) return <div className="w-full">{<Maze snap={snap} compact />}</div>;

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap gap-2">
        <Readout label="route from the start" value={escapes ? `${snap.path.length - 1} moves` : "none yet"} color={escapes ? C.signal : C.b} big />
        <Readout label="squares whose arrows lead out" value={`${solved} of ${open}`} color={C.ink} />
      </div>
      <Maze snap={snap} />
      <div className="mt-3 grid gap-3">
        <Slider
          label="Practice runs so far"
          value={idx}
          min={0}
          max={LAST}
          step={1}
          onChange={setIdx}
          format={(i) => String(SNAPSHOTS[i].runs)}
        />
        <StepsChart runs={snap.runs} />
        <p className="text-sm leading-relaxed text-ink-3">
          Bright arrows lead to the exit; faint ones don&apos;t yet. Routes spread back from the exit and reach the start after 35 runs.
        </p>
      </div>
    </div>
  );
}
