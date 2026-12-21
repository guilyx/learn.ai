"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Legend, Readout, Slider, VizButton, VizFrame, useInView, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C, readableOn } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { MONO, classColour, neighbourLists, shortValue } from "./shared";

/**
 * Rounds of message passing on a small graph with two friend groups.
 * Every round, each node replaces its value with the mean of its neighbours' values.
 *
 * mode "spread": two known nodes (0 → blue, 1 → vermilion) stay fixed; everyone else starts
 *   at 0.5 and colours spread outwards one hop per round. This is label propagation.
 * mode "smooth": every node starts with its group's colour and nobody is fixed;
 *   repeated averaging blurs the groups together (over-smoothing).
 */

/** Exported so the lesson's Python can use the very same graph. */
export const TOY_POS = [
  { x: 50, y: 165 },
  { x: 110, y: 90 },
  { x: 110, y: 240 },
  { x: 175, y: 150 },
  { x: 185, y: 250 },
  { x: 200, y: 60 },
  { x: 250, y: 170 },
  { x: 310, y: 150 },
  { x: 330, y: 260 },
  { x: 370, y: 70 },
  { x: 390, y: 180 },
  { x: 445, y: 255 },
  { x: 455, y: 105 },
  { x: 510, y: 175 },
];
export const TOY_EDGES: [number, number][] = [
  [0, 1], [0, 2], [1, 3], [2, 3], [1, 5], [3, 6], [2, 4], [4, 6], [5, 6], [3, 5], [6, 7],
  [4, 8], [7, 9], [7, 10], [8, 10], [9, 12], [10, 12], [10, 11], [11, 13], [12, 13], [8, 11],
];
const N = TOY_POS.length;
const KNOWN: Record<number, number> = { 0: 0, 13: 1 };
const LEFT = 7; // nodes 0..6 are one group, 7..13 the other

const W = 560;
const H = 300;

function simulate(mode: "spread" | "smooth", rounds: number) {
  const nb = neighbourLists(N, TOY_EDGES);
  let x = Array.from({ length: N }, (_, i) => (mode === "spread" ? (i in KNOWN ? KNOWN[i] : 0.5) : i < LEFT ? 0 : 1));
  const out = [x];
  for (let r = 0; r < rounds; r++) {
    const next = x.map((_, i) => nb[i].reduce((s, j) => s + x[j], 0) / nb[i].length);
    if (mode === "spread") for (const k in KNOWN) next[Number(k)] = KNOWN[Number(k)];
    out.push(next);
    x = next;
  }
  return out;
}

export function MessageRounds({ mode = "spread", rounds }: { mode?: "spread" | "smooth"; rounds?: number }) {
  const m = mode === "smooth" ? "smooth" : "spread";
  const maxR = Number(rounds ?? (m === "spread" ? 12 : 30));
  const states = useMemo(() => simulate(m, maxR), [m, maxR]);
  const nb = useMemo(() => neighbourLists(N, TOY_EDGES), []);
  const [round, setRound] = useState(0);
  const [sel, setSel] = useState<number | null>(m === "spread" ? 6 : null);
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const theme = useTheme();
  const [ref, fs] = useReadableFontSize<SVGGElement>(9.5, 15);

  useEffect(() => {
    if (!playing || !inView) return;
    const id = setInterval(
      () =>
        setRound((r) => {
          if (r >= maxR) {
            setPlaying(false);
            return r;
          }
          return r + 1;
        }),
      reduced ? 1200 : m === "spread" ? 700 : 260,
    );
    return () => clearInterval(id);
  }, [playing, inView, maxR, reduced, m]);

  const x = states[round];
  const r = Math.max(18, fs * 1.35);
  const coloured = x.filter((v) => Math.abs(v - 0.5) > 0.004).length;
  const leftMean = x.slice(0, LEFT).reduce((a, b) => a + b, 0) / LEFT;
  const rightMean = x.slice(LEFT).reduce((a, b) => a + b, 0) / (N - LEFT);
  const heard = sel !== null ? nb[sel].map((j) => x[j]) : [];
  const nextVal = heard.length ? heard.reduce((a, b) => a + b, 0) / heard.length : 0;
  const fixed = sel !== null && m === "spread" && sel in KNOWN;

  return (
    <div ref={box}>
      <VizFrame
        title={m === "spread" ? "Rounds of message passing" : "Averaging, again and again"}
        hint="Tap a node to see what it hears"
        readouts={
          <>
            <Readout label="round" value={round} big />
            {m === "spread" ? (
              <Readout label="nodes with a colour" value={`${coloured} of ${N}`} color={C.signal} />
            ) : (
              <Readout label="gap between the groups" value={(rightMean - leftMean).toFixed(2)} color={C.signal} />
            )}
            {sel !== null && (
              <Readout
                label={`node ${sel} hears`}
                value={
                  fixed
                    ? `${heard.map(shortValue).join(" · ")} (stays ${x[sel]})`
                    : `${heard.map(shortValue).join(" · ")} → ${shortValue(nextVal)}`
                }
              />
            )}
          </>
        }
        controls={
          <>
            <Slider label="round" value={round} min={0} max={maxR} step={1} onChange={(v) => (setRound(v), setPlaying(false))} format={(v) => String(v)} />
            <div className="flex flex-wrap items-end gap-2">
              <VizButton variant="primary" onClick={() => setRound((v) => Math.min(maxR, v + 1))} disabled={round >= maxR}>
                Next round
              </VizButton>
              <VizButton
                onClick={() => {
                  if (round >= maxR) setRound(0);
                  setPlaying((p) => !p);
                }}
              >
                {playing ? "Pause" : "Play"}
              </VizButton>
              <VizButton onClick={() => (setRound(0), setPlaying(false))}>Reset</VizButton>
            </div>
          </>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A graph whose node colours change with each round of message passing">
          <g ref={ref}>
            <rect x={0} y={0} width={W} height={H} fill="transparent" onClick={() => setSel(null)} />
            {TOY_EDGES.map(([a, b]) => {
              const hot = sel !== null && (a === sel || b === sel);
              return (
                <line
                  key={`${a}-${b}`}
                  x1={TOY_POS[a].x}
                  y1={TOY_POS[a].y}
                  x2={TOY_POS[b].x}
                  y2={TOY_POS[b].y}
                  stroke={hot ? C.signal : C.lineStrong}
                  strokeWidth={hot ? 3 : 1.8}
                  strokeDasharray={hot && !fixed ? "6 5" : undefined}
                  className={hot && !fixed && !reduced ? "mr-flow" : undefined}
                  style={{ ["--dir" as string]: a === sel ? "11" : "-11" }}
                />
              );
            })}
            {TOY_POS.map((p, i) => {
              const fill = classColour(x[i]);
              const known = m === "spread" && i in KNOWN;
              return (
                <g key={i} onClick={() => setSel(sel === i ? null : i)} style={{ cursor: "pointer" }}>
                  <circle cx={p.x} cy={p.y} r={r + 6} fill="transparent" />
                  {known && <circle cx={p.x} cy={p.y} r={r + 5} fill="none" stroke={C.ink} strokeWidth={2} />}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={r}
                    fill={fill}
                    stroke={sel === i ? C.signal : C.surface}
                    strokeWidth={sel === i ? 3.5 : 2}
                    style={{ transition: reduced ? undefined : "fill 320ms ease" }}
                  />
                  <text x={p.x} y={p.y + fs * 0.36} textAnchor="middle" fontSize={fs} fontFamily={MONO} fontWeight={600} fill={readableOn(fill, theme)} style={{ pointerEvents: "none" }}>
                    {shortValue(x[i])}
                  </text>
                  <text x={p.x - r * 0.75} y={p.y - r - 4} textAnchor="end" fontSize={fs * 0.8} fill={C.ink3} style={{ pointerEvents: "none" }}>
                    {i}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
        <style>{`.mr-flow { animation: mr-flow 0.9s linear infinite; } @keyframes mr-flow { to { stroke-dashoffset: var(--dir); } }`}</style>
        <div className="px-5 pb-3">
          <Legend
            items={[
              { color: classColour(0), label: "0: blue side" },
              { color: classColour(0.5), label: m === "spread" ? "0.5: no idea yet" : "0.5: halfway" },
              { color: classColour(1), label: "1: red side" },
              ...(m === "spread" ? [{ color: C.ink, label: "ringed: known for sure" }] : []),
            ]}
          />
        </div>
      </VizFrame>
    </div>
  );
}
