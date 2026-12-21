"use client";

import { useState } from "react";
import { Axes, Legend, Segmented, VizButton, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { NOISE, SHOPPERS, SHOPPER_GROUPS, type Labelled } from "./data";
import { GENRES, SONGS, SONG_GENRE } from "./songs";
import { clusterColour } from "./parts";

/** The same dots with and without their labels. Can you see the groups before they're coloured in? */

const W = 560;
const H = 350;
const M = { l: 64, r: 16, t: 16, b: 58 };

type DataSet = "shoppers" | "songs" | "noise";

const SETS: Record<
  DataSet,
  { points: Labelled[]; names: string[]; x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; xf?: (v: number) => string; yf?: (v: number) => string; note: string }
> = {
  shoppers: {
    points: SHOPPERS,
    names: SHOPPER_GROUPS,
    x: [0, 21],
    y: [0, 120],
    xLabel: "visits per month",
    yLabel: "average spend (£)",
    note: "Three kinds of shopper. Nobody tagged them: the groups are visible in the data itself.",
  },
  songs: {
    points: SONGS.map((s, i) => ({ x: s[0], y: s[1], label: SONG_GENRE[i] })),
    names: [...GENRES],
    x: [40, 170],
    y: [0, 1],
    xLabel: "tempo (beats per minute)",
    yLabel: "energy",
    yf: (v) => v.toFixed(1),
    note: "Four genres. Ballads stand apart, but dance and rock blur together on these two features.",
  },
  noise: {
    points: NOISE,
    names: [],
    x: [0, 1],
    y: [0, 1],
    xLabel: "feature 1",
    yLabel: "feature 2",
    xf: (v) => v.toFixed(1),
    yf: (v) => v.toFixed(1),
    note: "No hidden groups at all: every dot was placed at random. Any clumps you saw were chance.",
  },
};

export function SeeTheGroups({ initial = "shoppers" }: { initial?: DataSet }) {
  const [which, setWhich] = useState<DataSet>(initial in SETS ? initial : "shoppers");
  const [reveal, setReveal] = useState(false);
  const d = SETS[which];
  const x = scaleLinear(d.x, [M.l, W - M.r]);
  const y = scaleLinear(d.y, [H - M.b, M.t]);

  return (
    <VizFrame
      title="Can you see the groups?"
      hint="Look first, then reveal"
      controls={
        <>
          <Segmented
            label="Data"
            value={which}
            onChange={(v) => {
              setWhich(v);
              setReveal(false);
            }}
            options={[
              { value: "shoppers", label: "Shoppers" },
              { value: "songs", label: "Songs" },
              { value: "noise", label: "Random dots" },
            ]}
          />
          <div className="flex items-end">
            <VizButton onClick={() => setReveal((r) => !r)} variant={reveal ? "primary" : "ghost"}>
              {reveal ? "Hide the answers" : "Show the hidden groups"}
            </VizButton>
          </div>
        </>
      }
      caption={reveal ? d.note : "No labels: every dot looks the same. This is all an unsupervised method gets to see."}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Scatter plot of ${which}, ${reveal ? "coloured by hidden group" : "without labels"}`}>
        <Axes x={x} y={y} xLabel={d.xLabel} yLabel={d.yLabel} xFormat={d.xf} yFormat={d.yf} />
        {d.points.map((p, i) => (
          <circle
            key={`${which}-${i}`}
            cx={x(p.x)}
            cy={y(p.y)}
            r={5.5}
            fill={reveal && d.names.length ? clusterColour(p.label) : C.ink3}
            stroke={C.surface}
            strokeWidth={1.5}
            style={{ transition: `fill 400ms ${(i % 12) * 25}ms` }}
          />
        ))}
      </svg>
      <div className="min-h-8 px-5 pb-3">
        {reveal && d.names.length > 0 && <Legend items={d.names.map((n, i) => ({ color: clusterColour(i), label: n }))} />}
      </div>
    </VizFrame>
  );
}
