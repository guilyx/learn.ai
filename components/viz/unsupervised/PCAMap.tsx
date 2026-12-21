"use client";

import { useState } from "react";
import { Axes, Legend, Readout, Segmented, VizButton, VizFrame, scaleLinear, useReadableFontSize } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { GENRES, SONGS, SONG_GENRE, SONG_PCS, SONG_VAR_SHARE } from "./songs";
import { clusterColour, pct } from "./parts";

/**
 * 80 songs with six features each, seen through two raw features at a time
 * or through the first two principal components.
 */

const W = 560;
const H = 340;
const M = { l: 64, r: 16, t: 16, b: 58 };
const BH = 150;
const BM = { l: 40, r: 16, t: 30, b: 40 };

type View = "tempo-energy" | "dance-mood" | "pca";

const VIEWS: Record<View, { label: string; x: (i: number) => number; y: (i: number) => number; xd: [number, number]; yd: [number, number]; xl: string; yl: string }> = {
  "tempo-energy": { label: "Tempo, energy", x: (i) => SONGS[i][0], y: (i) => SONGS[i][1], xd: [40, 170], yd: [0, 1], xl: "tempo (BPM)", yl: "energy" },
  "dance-mood": { label: "Dance, mood", x: (i) => SONGS[i][2], y: (i) => SONGS[i][5], xd: [0.1, 1.05], yd: [0, 1], xl: "danceability", yl: "mood" },
  pca: { label: "PCA", x: (i) => SONG_PCS[i][0], y: (i) => SONG_PCS[i][1], xd: [-4.5, 3.5], yd: [-2.6, 2.6], xl: "first component (PC1)", yl: "PC2" },
};

export function PCAMap({ initial = "pca" }: { initial?: View }) {
  const [view, setView] = useState<View>(initial in VIEWS ? initial : "pca");
  const [genres, setGenres] = useState(false);
  const v = VIEWS[view];
  const x = scaleLinear(v.xd, [M.l, W - M.r]);
  const y = scaleLinear(v.yd, [H - M.b, M.t]);
  const kept = SONG_VAR_SHARE[0] + SONG_VAR_SHARE[1];

  const bx = (i: number) => BM.l + (i + 0.5) * ((W - BM.l - BM.r) / 6);
  const by = scaleLinear([0, 0.8], [BH - BM.b, BM.t]);
  const bw = ((W - BM.l - BM.r) / 6) * 0.6;

  return (
    <VizFrame
      title="Six features, one map"
      hint="Switch the view"
      readouts={
        <>
          <Readout label="songs" value={SONGS.length} />
          <Readout label="features each" value={6} />
          <Readout label="PC1 + PC2 keep" value={pct(kept)} color={C.signal} big />
        </>
      }
      controls={
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Segmented label="Axes" value={view} onChange={setView} options={(Object.keys(VIEWS) as View[]).map((k) => ({ value: k, label: VIEWS[k].label }))} />
          <VizButton onClick={() => setGenres((g) => !g)} variant={genres ? "primary" : "ghost"}>
            {genres ? "Hide genres" : "Colour by genre"}
          </VizButton>
        </div>
      }
      caption="The PCA map uses all six features at once (each rescaled first). The bars show how much of the total spread each component keeps."
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`80 songs plotted by ${v.label}`}>
        <Axes x={x} y={y} xLabel={v.xl} yLabel={v.yl} xFormat={(t) => (Math.abs(t) < 10 && t % 1 ? t.toFixed(1) : String(t))} yFormat={(t) => (t % 1 ? t.toFixed(1) : String(t))} />
        {SONGS.map((_, i) => (
          <circle
            key={i}
            r={5.5}
            fill={genres ? clusterColour(SONG_GENRE[i]) : C.ink3}
            stroke={C.surface}
            strokeWidth={1.4}
            style={{
              transform: `translate(${x(v.x(i))}px, ${y(v.y(i))}px)`,
              transition: `transform 700ms cubic-bezier(.22,1,.36,1) ${(i % 10) * 12}ms, fill 300ms`,
            }}
          />
        ))}
      </svg>
      {genres && (
        <div className="px-5 pb-2">
          <Legend items={GENRES.map((g, i) => ({ color: clusterColour(i), label: g }))} />
        </div>
      )}
      <p className="border-t border-line px-5 pt-3 text-xs text-ink-2">Share of the spread along each component</p>
      <svg viewBox={`0 0 ${W} ${BH}`} className="w-full" role="img" aria-label="Share of the spread kept by each principal component">
        <line x1={BM.l} x2={W - BM.r} y1={BH - BM.b} y2={BH - BM.b} stroke={C.lineStrong} />
        {SONG_VAR_SHARE.map((s, i) => (
          <g key={i}>
            <rect x={bx(i) - bw / 2} y={by(s)} width={bw} height={by(0) - by(s)} fill={i < 2 ? C.signal : C.lineStrong} rx={3} />

          </g>
        ))}
        <BarLabels bx={bx} by={by} />
      </svg>
    </VizFrame>
  );
}

/** Percent and component labels for the bars, at a size that stays readable on phones. */
function BarLabels({ bx, by }: { bx: (i: number) => number; by: (v: number) => number }) {
  const [ref, fs] = useReadableFontSize<SVGGElement>(11, 16);
  return (
    <g ref={ref} fontSize={fs} textAnchor="middle" fontFamily="var(--font-geist-mono), monospace">
      {SONG_VAR_SHARE.map((s, i) => (
        <g key={i}>
          <text x={bx(i)} y={by(s) - 6} fill={i < 2 ? C.ink : C.ink3}>
            {pct(s)}
          </text>
          <text x={bx(i)} y={BH - BM.b + 6 + fs} fill={C.ink3}>
            PC{i + 1}
          </text>
        </g>
      ))}
    </g>
  );
}
