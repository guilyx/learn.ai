"use client";

import { useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { FEATURES, FRUIT_COLOR, FRUIT_EMOJI, makeFruits, nearest, toUnit, vote } from "./fruits";

/**
 * k-nearest neighbours, hands on. Drag the mystery fruit, change k,
 * optionally paint the whole map with what the model would predict.
 */

const W = 560;
const H = 400;
const M = { l: 58, r: 18, t: 18, b: 50 };
const GX = 56;
const GY = 38;

export function KNNPlayground({
  initialK = 1,
  showRegions: initialRegions = false,
  allowRegions = true,
  maxK = 15,
}: {
  initialK?: number;
  showRegions?: boolean;
  allowRegions?: boolean;
  maxK?: number;
}) {
  const fruits = useMemo(() => makeFruits(36, 21, 1.15), []);
  const [k, setK] = useState(Number(initialK));
  const [regions, setRegions] = useState(Boolean(initialRegions));
  const [q, setQ] = useState({ x: 0.5, y: 0.47 });
  const svg = useRef<SVGSVGElement>(null);

  const ux = scaleLinear([0, 1], [M.l, W - M.r]);
  const uy = scaleLinear([0, 1], [H - M.b, M.t]);
  const fx = scaleLinear([FEATURES.weight.min, FEATURES.weight.max], [M.l, W - M.r]);
  const fy = scaleLinear([FEATURES.sweetness.min, FEATURES.sweetness.max], [H - M.b, M.t]);

  const { handlers, dragging } = useSvgDrag(svg, (p) => setQ({ x: clamp(ux.invert(p.x), 0, 1), y: clamp(uy.invert(p.y), 0, 1) }));

  const ns = nearest(q, fruits, k);
  const v = vote(ns);
  const radius = ns[ns.length - 1].d;

  const cells = useMemo(() => {
    if (!regions) return [];
    const out: { x: number; y: number; kind: "apple" | "lemon"; conf: number }[] = [];
    for (let j = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const p = { x: (i + 0.5) / GX, y: (j + 0.5) / GY };
        const vv = vote(nearest(p, fruits, k));
        out.push({ x: i, y: j, kind: vv.winner, conf: Math.max(vv.apple, vv.lemon) / k });
      }
    return out;
  }, [regions, k, fruits]);

  const cw = (W - M.l - M.r) / GX;
  const ch = (H - M.t - M.b) / GY;
  const qWeight = FEATURES.weight.min + q.x * (FEATURES.weight.max - FEATURES.weight.min);
  const qSweet = FEATURES.sweetness.min + q.y * (FEATURES.sweetness.max - FEATURES.sweetness.min);

  return (
    <VizFrame
      title="k-nearest neighbours"
      hint="Drag the mystery fruit"
      readouts={
        <>
          <Readout label="mystery fruit" value={`${Math.round(qWeight)} g · ${qSweet.toFixed(1)} sweet`} />
          <Readout label="votes" value={`🍎 ${v.apple} · 🍋 ${v.lemon}`} />
          <Readout label="prediction" value={`${FRUIT_EMOJI[v.winner]} ${v.winner}`} color={FRUIT_COLOR[v.winner]} big />
        </>
      }
      controls={
        <>
          <Slider label="k (neighbours that vote)" value={k} min={1} max={maxK} step={1} onChange={setK} format={(n) => String(n)} />
          {allowRegions && (
            <div className="flex items-end gap-2">
              <VizButton onClick={() => setRegions((r) => !r)} variant={regions ? "primary" : "ghost"}>
                {regions ? "Hide" : "Paint"} the whole map
              </VizButton>
            </div>
          )}
        </>
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Nearest neighbour classifier">
        {cells.map((c) => (
          <rect
            key={`${c.x}-${c.y}`}
            x={M.l + c.x * cw}
            y={H - M.b - (c.y + 1) * ch}
            width={cw + 0.5}
            height={ch + 0.5}
            fill={mix(FRUIT_COLOR[c.kind], 0.07 + 0.13 * c.conf)}
            shapeRendering="crispEdges"
          />
        ))}
        <Axes x={fx} y={fy} xLabel="Weight (g)" yLabel="Sweetness" grid={!regions} />

        {/* neighbourhood circle */}
        <ellipse
          cx={ux(q.x)}
          cy={uy(q.y)}
          rx={radius * (W - M.l - M.r)}
          ry={radius * (H - M.t - M.b)}
          fill="none"
          stroke={C.signal}
          strokeOpacity={0.35}
          strokeDasharray="4 5"
        />
        {/* lines to neighbours */}
        {ns.map(({ fruit }) => {
          const u = toUnit(fruit, "weight", "sweetness");
          return <line key={fruit.id} x1={ux(q.x)} y1={uy(q.y)} x2={ux(u.x)} y2={uy(u.y)} stroke={FRUIT_COLOR[fruit.kind]} strokeOpacity={0.7} strokeWidth={1.5} />;
        })}

        {fruits.map((f) => {
          const u = toUnit(f, "weight", "sweetness");
          const isN = ns.some((n) => n.fruit.id === f.id);
          return (
            <circle
              key={f.id}
              cx={ux(u.x)}
              cy={uy(u.y)}
              r={isN ? 8 : 6}
              fill={FRUIT_COLOR[f.kind]}
              opacity={isN ? 1 : 0.55}
              stroke={isN ? C.ink : C.surface}
              strokeWidth={isN ? 2 : 1.5}
            />
          );
        })}

        {/* the mystery fruit */}
        <g transform={`translate(${ux(q.x)} ${uy(q.y)})`} {...handlers}>
          <circle r={22} fill="transparent" />
          <circle r={dragging ? 15 : 13} fill={C.bg} stroke={C.signal} strokeWidth={3} style={{ transition: "r 120ms" }} />
          <circle r={6} fill={FRUIT_COLOR[v.winner]} />
          <text y={-22} textAnchor="middle" fontSize={11} fill={C.signal} fontFamily="var(--font-geist-mono)">
            ?
          </text>
        </g>
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: FRUIT_COLOR.apple, label: "apple" },
            { color: FRUIT_COLOR.lemon, label: "lemon" },
            { color: C.signal, label: "mystery fruit (to classify)" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
