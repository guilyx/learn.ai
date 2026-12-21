"use client";

import { useMemo, useState } from "react";
import { Legend, Readout, Slider, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { KarateSvg } from "./KarateSvg";
import { EDGES, N } from "./karate";
import { hopsFrom, neighbourLists } from "./shared";

/**
 * The receptive field of one node in a GCN: after k layers, a node's features depend on
 * every node within k hops. Drawn on Zachary's karate club (the project's graph).
 */
export function GraphReceptiveField({ start = 16, layers: startLayers = 1 }: { start?: number; layers?: number }) {
  const nb = useMemo(() => neighbourLists(N, EDGES), []);
  const [sel, setSel] = useState(Number(start));
  const [k, setK] = useState(Number(startLayers));
  const hops = useMemo(() => hopsFrom(nb, sel), [nb, sel]);
  const reach = hops.filter((h) => h <= k).length;
  const full = Math.max(...hops);

  const fill = (i: number) => {
    const h = hops[i];
    if (h === 0) return C.signal;
    if (h <= k) return mix(C.violet, Math.max(0.3, 0.85 - 0.17 * (h - 1)));
    return C.line;
  };

  return (
    <VizFrame
      title="How far one node can see"
      hint="Tap a member, add layers"
      readouts={
        <>
          <Readout label="layers" value={k} big />
          <Readout label={`member ${sel} hears from`} value={`${reach} of ${N}`} color={C.violet} big />
          <Readout label="layers to reach everyone" value={full} />
        </>
      }
      controls={<Slider label="GCN layers" value={k} min={0} max={5} step={1} onChange={setK} format={(v) => String(v)} color={C.violet} />}
      caption="Each layer mixes every node with its neighbours, so each extra layer reaches one more hop. The darker the violet, the fewer hops away."
    >
      <KarateSvg
        ariaLabel={`The karate club graph, with the nodes within ${k} hops of member ${sel} highlighted`}
        fill={fill}
        onTap={setSel}
        ring={(i) => (i === sel ? { color: C.signal, width: 2.5 } : null)}
        edge={(a, b) => (hops[a] <= k && hops[b] <= k && Math.min(hops[a], hops[b]) < k ? { color: mix(C.violet, 0.75), width: 2 } : null)}
      />
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "the member you picked" },
            { color: C.violet, label: "within reach" },
            { color: C.line, label: "out of reach" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
