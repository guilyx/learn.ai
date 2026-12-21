"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Readout, VizButton, VizFrame, svgPoint, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { Agent, Tiles, WORLD_GEOM as G, centre } from "./board";
import { ARROW, MOVE_NAME, START, label, step, type Event } from "./world";

/** Be the agent: move with the arrows, collect rewards, see each (state, action, reward, next state). */

type Turn = { s: number; a: number; r: number; next: number; event: Event };

const EVENT_TEXT: Record<Event, string> = {
  move: "",
  bump: "bumped",
  trap: "trap! back to start",
  small: "prize, episode over",
  big: "big prize, episode over",
};

const BEST = 6;

export function RlGridPlay() {
  const [s, setS] = useState(START);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [over, setOver] = useState<Event | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [flash, setFlash] = useState<{ s: number; event: Event; k: number } | null>(null);
  const reduced = usePrefersReducedMotion();
  const [fsRef, fs] = useReadableFontSize<SVGGElement>(12, 22);
  const box = useRef<HTMLDivElement>(null);

  const score = turns.reduce((t, x) => t + x.r, 0);

  const act = useCallback(
    (a: number) => {
      if (over) return;
      const o = step(s, a);
      const t: Turn = { s, a, r: o.reward, next: o.next, event: o.event };
      setTurns((ts) => [...ts, t]);
      setS(o.next);
      setFlash((f) => ({ s: o.event === "trap" ? s : o.next, event: o.event, k: (f?.k ?? 0) + 1 }));
      if (o.done) {
        setOver(o.event);
        setHistory((h) => [...h, score + o.reward]);
      }
    },
    [s, over, score],
  );

  const reset = () => {
    setS(START);
    setTurns([]);
    setOver(null);
    setFlash(null);
  };

  // arrow keys while the visual has focus
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const keys: Record<string, number> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
    const onKey = (e: KeyboardEvent) => {
      if (e.key in keys) {
        e.preventDefault();
        act(keys[e.key]);
      }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [act]);

  const last = turns.slice(-4).reverse();
  const best = history.length ? Math.max(...history) : null;
  const [fx, fy] = flash ? centre(G, flash.s) : [0, 0];

  return (
    <VizFrame
      title="You are the agent"
      hint="Tap where you want to go"
      readouts={
        <>
          <Readout label="score" value={score} color={score < 0 ? C.b : C.ink} big />
          <Readout label="moves" value={turns.length} />
          <Readout label="best episode" value={best ?? "–"} color={C.signal} />
        </>
      }
      caption={
        <>
          Every move costs 1 point. A prize pays its points and ends the episode. The ✗ trap costs 10 and sends you back to the
          start. Walls just make you bump. Tap the grid on the side you want to move, or use the buttons or arrow keys.
        </>
      }
    >
      <div ref={box} tabIndex={0} className="outline-none focus-visible:ring-2 focus-visible:ring-signal/40">
        <svg
          viewBox={`0 0 ${G.width} ${G.height}`}
          className="w-full cursor-pointer select-none"
          role="img"
          aria-label="A 4 by 6 gridworld with a small prize, a big prize, a trap and walls. The magenta disc is you."
          onPointerDown={(e) => {
            // tap anywhere: move one square in the direction of the tap
            const p = svgPoint(e.currentTarget, e);
            const [ax, ay] = centre(G, s);
            const dx = p.x - ax;
            const dy = p.y - ay;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < G.cell * 0.3) return;
            act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
          }}
        >
          <g ref={fsRef}>
            <Tiles g={G} fs={fs} />
          </g>
          {flash && flash.event !== "move" && (
            <circle
              key={flash.k}
              cx={fx}
              cy={fy}
              r={G.cell * 0.42}
              fill="none"
              stroke={flash.event === "trap" ? C.bad : flash.event === "bump" ? C.ink3 : C.good}
              strokeWidth={3}
              opacity={reduced ? 0.8 : 0}
            >
              {!reduced && (
                <>
                  <animate attributeName="r" from={G.cell * 0.22} to={G.cell * 0.5} dur="0.6s" fill="freeze" />
                  <animate attributeName="opacity" from="0.9" to="0" dur="0.6s" fill="freeze" />
                </>
              )}
            </circle>
          )}
          <Agent g={G} s={s} reduced={reduced} />
        </svg>

        <div className="grid gap-4 px-5 pt-2 pb-4 sm:grid-cols-[auto_1fr] sm:items-start">
          <div className="mx-auto grid w-fit grid-cols-3 gap-1.5" role="group" aria-label="Moves">
            {[
              { a: 0, col: "col-start-2" },
              { a: 3, col: "col-start-1" },
              { a: 1, col: "col-start-3" },
              { a: 2, col: "col-start-2" },
            ].map(({ a, col }) => (
              <button
                key={a}
                onClick={() => act(a)}
                disabled={!!over}
                aria-label={`Move ${MOVE_NAME[a]}`}
                className={clsx(
                  col,
                  a === 3 || a === 1 ? "row-start-2" : a === 2 ? "row-start-3" : "row-start-1",
                  "grid size-11 place-items-center rounded-2xl border border-line-strong bg-surface text-xl text-ink transition hover:border-signal hover:text-signal active:scale-95 disabled:opacity-40",
                )}
              >
                {ARROW[a]}
              </button>
            ))}
          </div>

          <div className="min-w-0">
            {over ? (
              <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3">
                <p className="text-sm text-ink">
                  Episode over: you scored <span className="font-mono font-semibold">{score}</span>.{" "}
                  {score >= BEST ? "That's the best possible score." : `The best possible score is ${BEST}.`}
                </p>
                <VizButton variant="primary" onClick={reset} className="mt-2">
                  Play again
                </VizButton>
              </div>
            ) : (
              <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">
                {turns.length ? "Last moves, newest first" : "Make a move to see what the world sends back"}
              </p>
            )}
            {last.length > 0 && (
              <table className="mt-2 w-full font-mono text-[12.5px] tabular-nums">
                <thead>
                  <tr className="text-left text-[11px] text-ink-3">
                    <th className="pr-2 font-normal">state</th>
                    <th className="pr-2 font-normal">action</th>
                    <th className="pr-2 font-normal">reward</th>
                    <th className="font-normal">next state</th>
                  </tr>
                </thead>
                <tbody>
                  {last.map((t, i) => (
                    <tr key={turns.length - i} className={i === 0 ? "text-ink" : "text-ink-3"}>
                      <td className="pr-2">{label(t.s)}</td>
                      <td className="pr-2">{ARROW[t.a]}</td>
                      <td className="pr-2" style={{ color: t.r > 0 ? C.good : t.r <= -10 ? C.bad : undefined }}>
                        {t.r > 0 ? `+${t.r}` : t.r}
                      </td>
                      <td>
                        {label(t.next)}
                        {EVENT_TEXT[t.event] && (
                          <span className="ml-1.5 font-sans text-[11px]" style={{ color: t.event === "trap" ? C.bad : t.event === "bump" ? C.ink3 : C.good }}>
                            {EVENT_TEXT[t.event]}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {history.length > 0 && (
              <p className="mt-2 text-xs text-ink-3">
                Episodes so far:{" "}
                {history.map((h, i) => (
                  <span key={i} className="mr-1.5 inline-block rounded-full px-2 py-0.5 font-mono" style={{ background: mix(C.signal, h >= BEST ? 0.16 : 0.07) }}>
                    {h}
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
    </VizFrame>
  );
}
