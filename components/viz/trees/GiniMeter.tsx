"use client";

import { useState } from "react";
import { Readout, Slider, VizButton, VizFrame, clamp, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { giniOf } from "./cart";
import { SPECIES, SPECIES_COLOR } from "./penguins";

/**
 * Gini impurity of one group of penguins. Set how many of each species are in the group.
 * Then draw pairs at random (the first goes back before the second is picked): the share of
 * pairs that don't match settles on the Gini impurity.
 */

const W = 560;
const H = 210;
const MAX_GINI = 2 / 3;

export function GiniMeter({ counts: initial = [6, 3, 1] }: { counts?: number[] }) {
  const [counts, setCounts] = useState(() => initial.map(Number));
  const [tally, setTally] = useState({ pairs: 0, diff: 0, seed: 1, last: null as null | [number, number] });

  const [txt, fs] = useReadableFontSize<SVGGElement>(12, 19);
  const n = counts.reduce((a, b) => a + b, 0);
  const g = giniOf(counts);
  const members: number[] = counts.flatMap((c, s) => Array.from({ length: c }, () => s));

  const setCount = (s: number, v: number) => {
    const next = counts.slice();
    next[s] = v;
    setCounts(next);
    setTally((t) => ({ pairs: 0, diff: 0, seed: t.seed, last: null }));
  };

  const draw = (k: number) => {
    if (n === 0) return;
    setTally((t) => {
      const r = rng(t.seed * 7919 + t.pairs);
      let diff = t.diff;
      let last: [number, number] = [0, 0];
      for (let i = 0; i < k; i++) {
        const a = Math.floor(r() * n);
        const b = Math.floor(r() * n);
        if (members[a] !== members[b]) diff++;
        last = [a, b];
      }
      return { pairs: t.pairs + k, diff, seed: t.seed, last };
    });
  };

  // the group, as a row of dots
  const cols = Math.max(10, Math.ceil(n / 2));
  const dot = Math.min(22, (W - 40) / cols);
  const gx = scaleLinear([0, MAX_GINI], [40, W - 40]);
  const share = tally.pairs ? tally.diff / tally.pairs : 0;
  const p = counts.map((c) => (n ? c / n : 0));

  return (
    <VizFrame
      title="Gini impurity: how mixed is a group?"
      hint="Change the group, then draw pairs"
      readouts={
        <>
          <Readout label="Gini impurity" value={g.toFixed(3)} color={C.signal} big />
          <Readout
            label="pairs that don't match"
            value={tally.pairs ? `${tally.diff} of ${tally.pairs} = ${share.toFixed(3)}` : "none drawn yet"}
          />
        </>
      }
      controls={
        <>
          {SPECIES.map((s, i) => (
            <Slider key={s} label={s} value={counts[i]} min={0} max={12} step={1} onChange={(v) => setCount(i, v)} format={(v) => String(v)} color={SPECIES_COLOR[i]} />
          ))}
          <div className="flex flex-wrap items-end gap-2">
            <VizButton onClick={() => draw(1)} disabled={n === 0}>
              Draw a pair
            </VizButton>
            <VizButton onClick={() => draw(200)} disabled={n === 0} variant="primary">
              Draw 200 pairs
            </VizButton>
          </div>
        </>
      }
      caption="Pick a penguin from the group, put it back, pick again. Gini impurity is the chance the two picks are different species. A pure group scores 0. Three species in equal numbers score 0.667, the most a three-species group can."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`A group of ${n} penguins with Gini impurity ${g.toFixed(2)}`}>
        <g ref={txt} />
        {members.map((s, i) => {
          const row = Math.floor(i / cols);
          const col = i % cols;
          const picked = tally.last && (tally.last[0] === i || tally.last[1] === i);
          const cx = W / 2 - ((Math.min(n, cols) - 1) * dot) / 2 + col * dot;
          const cy = 30 + row * dot;
          return (
            <g key={i}>
              {picked && <circle cx={cx} cy={cy} r={dot * 0.5} fill="none" stroke={C.signal} strokeWidth={2.5} />}
              <circle cx={cx} cy={cy} r={dot * 0.36} fill={SPECIES_COLOR[s]} stroke={C.surface} strokeWidth={1} />
            </g>
          );
        })}
        {n === 0 && (
          <text x={W / 2} y={40} textAnchor="middle" fontSize={fs} fill={C.ink3}>
            An empty group. Add some penguins.
          </text>
        )}

        {/* the formula, with this group's numbers */}
        <text x={W / 2} y={100} textAnchor="middle" fontSize={Math.min(fs * 1.05, 17)} fill={C.ink2} fontFamily="var(--font-geist-mono), monospace">
          {n ? `1 − (${p.map((v) => `${v.toFixed(2)}²`).join(" + ")}) = ${g.toFixed(3)}` : "—"}
        </text>

        {/* the meter */}
        <rect x={gx(0)} y={128} width={gx(MAX_GINI) - gx(0)} height={14} rx={7} fill={mix(C.ink3, 0.15)} />
        <rect x={gx(0)} y={128} width={Math.max(0, gx(g) - gx(0))} height={14} rx={7} fill={C.signal} style={{ transition: "width 250ms" }} />
        {tally.pairs > 0 && <line x1={gx(share)} x2={gx(share)} y1={122} y2={148} stroke={C.ink} strokeWidth={2} strokeDasharray="3 2" />}
        <text x={gx(0)} y={150 + fs * 1.3} fontSize={fs} fill={C.ink3}>
          0 · pure
        </text>
        <text x={gx(MAX_GINI)} y={150 + fs * 1.3} fontSize={fs} fill={C.ink3} textAnchor="end">
          0.667 · evenly mixed
        </text>
        {tally.pairs > 0 && (
          <text x={clamp(gx(share), 40 + fs * 7, W - 40 - fs * 7)} y={150 + fs * 2.6} fontSize={fs * 0.92} fill={C.ink2} textAnchor="middle">
            share of pairs that don&apos;t match
          </text>
        )}
      </svg>
    </VizFrame>
  );
}
