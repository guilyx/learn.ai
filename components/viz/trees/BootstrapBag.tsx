"use client";

import { useState } from "react";
import { Readout, VizButton, VizFrame, useWidth } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { SPECIES_COLOR, TRAIN } from "./penguins";

/**
 * A bootstrap sample: draw as many penguins as there are, at random, putting each one back.
 * Some get picked twice or more, about a third never get picked.
 */

const N = 20;
// 20 training penguins, a mix of all three species
const pick = (s: number, k: number) => TRAIN.filter((p) => p.species === s).slice(0, k);
const BAG = (() => {
  const [a, c, g] = [pick(0, 8), pick(1, 5), pick(2, 7)];
  const out: typeof TRAIN = [];
  for (let i = 0; i < 8; i++) out.push(...[a[i], g[i], c[i]].filter(Boolean));
  return out.slice(0, N);
})();

function sample(k: number) {
  const r = rng(1000 + k);
  const counts = new Array(N).fill(0);
  for (let i = 0; i < N; i++) counts[Math.floor(r() * N)]++;
  return counts;
}

export function BootstrapBag() {
  const [k, setK] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const counts = k > 0 ? sample(k) : null;
  const unique = counts ? counts.filter((c) => c > 0).length : 0;
  const avg = history.length ? history.reduce((a, b) => a + b, 0) / history.length : 0;

  const draw = (times: number) => {
    const next: number[] = [];
    for (let i = 1; i <= times; i++) next.push(sample(k + i).filter((c) => c > 0).length / N);
    setHistory((h) => [...h, ...next]);
    setK((v) => v + times);
  };

  // ten across on wide screens, five across on phones
  const [box, width] = useWidth<HTMLDivElement>();
  const narrow = width > 0 && width < 480;
  const cols = narrow ? 5 : 10;
  const cell = 52;
  const W = narrow ? 300 : 560;
  const H = (N / cols) * cell + 40;

  return (
    <VizFrame
      title="A bootstrap sample"
      hint="Draw a sample"
      readouts={
        <>
          <Readout label="in this sample" value={counts ? `${unique} of ${N} penguins (${Math.round((unique / N) * 100)}%)` : "—"} color={C.signal} big />
          <Readout label="average so far" value={history.length ? `${(avg * 100).toFixed(1)}% over ${history.length} sample${history.length === 1 ? "" : "s"}` : "—"} />
        </>
      }
      controls={
        <div className="flex flex-wrap items-end gap-2">
          <VizButton onClick={() => draw(1)} variant="primary">
            Draw a bootstrap sample
          </VizButton>
          <VizButton onClick={() => draw(100)}>Draw 100 more</VizButton>
        </div>
      }
      caption="Twenty penguins go in the bag. Draw one, note it, put it back, and repeat twenty times. The badge says how often each penguin was drawn. Faded ones weren't drawn at all."
    >
      <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={counts ? `Bootstrap sample containing ${unique} of ${N} penguins` : "Twenty penguins before sampling"}>
        {BAG.map((p, i) => {
          const c = counts ? counts[i] : 1;
          const cx = (W - cols * cell) / 2 + (i % cols) * cell + cell / 2;
          const cy = 22 + Math.floor(i / cols) * cell + cell / 2;
          const out = counts !== null && c === 0;
          return (
            <g key={i} style={{ transition: "opacity 200ms" }} opacity={out ? 0.28 : 1}>
              <circle cx={cx} cy={cy} r={17} fill={out ? C.surface : mix(SPECIES_COLOR[p.species], 0.85)} stroke={SPECIES_COLOR[p.species]} strokeWidth={2} strokeDasharray={out ? "3 3" : undefined} />
              <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize={12} fontWeight={600} fill={out ? C.ink3 : C.surface} fontFamily="var(--font-geist-mono), monospace">
                {i + 1}
              </text>
              {counts && c > 1 && (
                <g>
                  <circle cx={cx + 15} cy={cy - 14} r={10} fill={C.signal} stroke={C.surface} strokeWidth={1.5} />
                  <text x={cx + 15} y={cy - 10} textAnchor="middle" fontSize={11} fontWeight={700} fill={C.signalInk}>
                    ×{c}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      </div>
    </VizFrame>
  );
}
