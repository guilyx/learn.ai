"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Readout, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { NAMES, PAYOUT } from "./bandits";

/** Five slot machines with hidden payout chances. Pull them yourself; your running averages are your estimates. */

const MAX_STREAM = 2000;

export function RlBandits() {
  // a fixed, seeded stream of wins per machine: the j-th pull of a machine always gives the same result
  const streams = useMemo(
    () =>
      PAYOUT.map((p, m) => {
        const r = rng(400 + m * 17);
        return Array.from({ length: MAX_STREAM }, () => (r() < p ? 1 : 0));
      }),
    [],
  );
  const [pulls, setPulls] = useState<number[]>(() => PAYOUT.map(() => 0));
  const [wins, setWins] = useState<number[]>(() => PAYOUT.map(() => 0));
  const [last, setLast] = useState<{ m: number; win: number; k: number } | null>(null);
  const [reveal, setReveal] = useState(false);

  const pull = (m: number) => {
    const j = pulls[m] % MAX_STREAM;
    const win = streams[m][j];
    setPulls((p) => p.map((v, i) => (i === m ? v + 1 : v)));
    setWins((w) => w.map((v, i) => (i === m ? v + win : v)));
    setLast((l) => ({ m, win, k: (l?.k ?? 0) + 1 }));
  };
  const reset = () => {
    setPulls(PAYOUT.map(() => 0));
    setWins(PAYOUT.map(() => 0));
    setLast(null);
    setReveal(false);
  };

  const total = pulls.reduce((a, b) => a + b, 0);
  const coins = wins.reduce((a, b) => a + b, 0);
  const est = pulls.map((n, m) => (n ? wins[m] / n : null));
  const bestGuess = est.reduce<number | null>((b, e, m) => (e !== null && (b === null || e > (est[b] ?? -1)) ? m : b), null);

  return (
    <VizFrame
      title="Five slot machines"
      hint="Tap a machine to pull it"
      readouts={
        <>
          <Readout label="pulls" value={total} />
          <Readout label="coins won" value={coins} color={C.good} />
          <Readout label="coins per pull" value={total ? (coins / total).toFixed(2) : "–"} color={C.signal} big />
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton onClick={() => setReveal((r) => !r)}>{reveal ? "Hide the real chances" : "Reveal the real chances"}</VizButton>
          <VizButton onClick={reset}>Start over</VizButton>
        </div>
      }
      caption={
        <>
          Each machine pays 1 coin with its own hidden chance, or nothing. The magenta bar is your <strong>estimate</strong>: the
          average payout of that machine so far. {reveal && "The blue tick is the real chance."}
        </>
      }
    >
      <div className="grid grid-cols-5 gap-1.5 px-3 py-4 sm:gap-3 sm:px-5">
        {PAYOUT.map((p, m) => {
          const e = est[m];
          const flash = last?.m === m;
          return (
            <button
              key={m}
              onClick={() => pull(m)}
              aria-label={`Pull machine ${NAMES[m]}`}
              className={clsx(
                "group flex flex-col items-center rounded-2xl border px-1 pt-2.5 pb-2 transition active:scale-[0.97]",
                bestGuess === m && total >= 5 ? "border-signal/60" : "border-line-strong",
                "bg-surface hover:border-signal",
              )}
            >
              <span className="font-mono text-lg font-semibold text-ink">{NAMES[m]}</span>
              <span
                key={flash ? last?.k : "idle"}
                className={clsx("mt-1 h-5 font-mono text-[13px] font-semibold", flash ? "animate-fade-up" : "opacity-0")}
                style={{ color: flash && last?.win ? C.good : C.ink3 }}
                aria-live="polite"
              >
                {flash ? (last?.win ? "+1" : "0") : "·"}
              </span>
              {/* estimate bar, 0 to 1 */}
              <span className="relative mt-1.5 h-24 w-7 overflow-hidden rounded-lg sm:w-9" style={{ background: mix(C.ink, 0.06) }}>
                <span
                  className="absolute inset-x-0 bottom-0 rounded-lg transition-[height] duration-300"
                  style={{ height: `${(e ?? 0) * 100}%`, background: mix(C.signal, 0.75) }}
                />
                {reveal && <span className="absolute inset-x-0 h-[3px] -translate-y-1/2" style={{ bottom: `${p * 100}%`, background: C.a }} />}
              </span>
              <span className="mt-1.5 font-mono text-[12px] text-ink tabular-nums">{e === null ? "–" : e.toFixed(2)}</span>
              <span className="font-mono text-[10.5px] text-ink-3 tabular-nums">
                {wins[m]}/{pulls[m]}
              </span>
              {reveal && (
                <span className="font-mono text-[10.5px] tabular-nums" style={{ color: C.a }}>
                  {p.toFixed(2)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </VizFrame>
  );
}
