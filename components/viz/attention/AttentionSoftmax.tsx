"use client";

import { useRef, useState } from "react";
import { Readout, Slider, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { softmax } from "./data";

/**
 * Softmax with a temperature dial. Drag the scores, then turn the temperature
 * up (flatter, more even) or down (sharper, winner takes all).
 */

const W = 560;
const ROW = 50;
const TOP = 34;
const TOKENS = ["the", "cat", "sat", "on", "mat"];
const START = [0.5, 2, 1, -0.5, 1.5];

export function AttentionSoftmax({ initialT = 1 }: { initialT?: number }) {
  const [scores, setScores] = useState(START);
  const [T, setT] = useState(Number(initialT));
  const active = useRef(0);
  const svg = useRef<SVGSVGElement>(null);

  const H = TOP + ROW * TOKENS.length + 8;
  const sx = scaleLinear([-4, 4], [86, 296]);
  const wx = scaleLinear([0, 1], [364, 540]);
  const { handlers, dragging } = useSvgDrag(svg, (p) => {
    const v = Math.round(clamp(sx.invert(p.x), -4, 4) * 10) / 10;
    setScores((s) => s.map((x, i) => (i === active.current ? v : x)));
  });

  const w = softmax(scores, T);
  const top = w.indexOf(Math.max(...w));

  return (
    <VizFrame
      title="Softmax and temperature"
      hint="Drag the scores"
      readouts={
        <>
          <Readout label="biggest weight" value={`${TOKENS[top]} ${Math.round(w[top] * 100)}%`} color={C.gradInk} big />
          <Readout label="weights add up to" value={w.reduce((a, b) => a + b, 0).toFixed(2)} />
          <Readout label="temperature" value={T.toFixed(2)} color={C.ink2} />
        </>
      }
      controls={
        <>
          <Slider label="Temperature T" value={T} min={0.1} max={5} step={0.05} onChange={setT} color={C.grad} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton onClick={() => setT(0.2)}>Sharp (T = 0.2)</VizButton>
            <VizButton onClick={() => setT(5)}>Flat (T = 5)</VizButton>
            <VizButton
              onClick={() => {
                setScores(START);
                setT(1);
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption={
        <>
          Each weight is e<sup>score / T</sup> divided by the total of all of them, so the weights are always positive and add up to 1. Dividing the
          scores by √d, as attention does, is the same as setting T = √d.
        </>
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Scores on the left become softmax weights on the right">
        <g fontSize={11} fill={C.ink3}>
          <text x={sx(0)} y={18} textAnchor="middle">
            scores (any number)
          </text>
          <text x={wx(0.5)} y={18} textAnchor="middle">
            weights (0 to 1, sum to 1)
          </text>
        </g>
        <line x1={sx(0)} x2={sx(0)} y1={TOP - 4} y2={H - 6} stroke={C.lineStrong} />
        {[-4, -2, 2, 4].map((t) => (
          <line key={t} x1={sx(t)} x2={sx(t)} y1={TOP - 4} y2={H - 6} stroke={C.surface3} />
        ))}
        <line x1={wx(0)} x2={wx(0)} y1={TOP - 4} y2={H - 6} stroke={C.lineStrong} />

        {TOKENS.map((t, i) => {
          const y = TOP + i * ROW + ROW / 2;
          const v = scores[i];
          return (
            <g key={t}>
              <text x={14} y={y + 5} fontSize={15} fill={i === top ? C.ink : C.ink2} fontWeight={i === top ? 600 : 400}>
                {t}
              </text>
              <rect
                x={Math.min(sx(0), sx(v))}
                y={y - 9}
                width={Math.abs(sx(v) - sx(0))}
                height={18}
                rx={4}
                fill={C.a}
                opacity={0.85}
              />
              <text x={v >= 0 ? sx(v) + 16 : sx(v) - 16} y={y + 4} fontSize={11} textAnchor={v >= 0 ? "start" : "end"} fill={C.ink2} fontFamily="var(--font-geist-mono), monospace">
                {v.toFixed(1)}
              </text>
              <g
                transform={`translate(${sx(v)} ${y})`}
                {...handlers}
                onPointerDown={(e) => {
                  active.current = i;
                  handlers.onPointerDown(e);
                }}
              >
                <circle r={20} fill="transparent" />
                <circle r={dragging && active.current === i ? 10 : 8} fill={C.bg} stroke={C.a} strokeWidth={2.5} />
              </g>

              <path d={`M318,${y} L340,${y}`} stroke={C.ink3} strokeWidth={1.5} />
              <path d={`M336,${y - 4} L341,${y} L336,${y + 4}`} fill="none" stroke={C.ink3} strokeWidth={1.5} />

              <rect x={wx(0)} y={y - 9} width={Math.max(1, wx(w[i]) - wx(0))} height={18} rx={4} fill={C.grad} style={{ transition: "width 120ms" }} />
              <text x={Math.min(wx(w[i]) + 6, W - 34)} y={y + 4} fontSize={11} fill={C.gradInk} fontFamily="var(--font-geist-mono), monospace">
                {Math.round(w[i] * 100)}%
              </text>
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
