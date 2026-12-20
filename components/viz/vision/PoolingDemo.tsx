"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, Segmented, VizFrame, svgPoint } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { fmtNum, makeGrid } from "./images";

/**
 * 2×2 pooling on an 8×8 feature map. One strong response (the 9) can be
 * dragged around. With max pooling the small grid only changes when the 9
 * crosses into a different 2×2 block.
 */

const W = 560;
const H = 318;
const N = 8;
const P = N / 2;
const CELL = 34;
const IN_X = 16;
const TOP = 32;
const PCELL = 44;
const OUT_X = W - 18 - P * PCELL;
const OUT_Y = TOP + (N * CELL - P * PCELL) / 2;
const MONO = "var(--font-geist-mono), monospace";

type Mode = "max" | "avg";

export function PoolingDemo() {
  const base = useMemo(() => {
    const r = rng(5);
    return makeGrid(N, N, () => Math.floor(r() * 4));
  }, []);
  const [hot, setHot] = useState({ r: 2, c: 5 });
  const [mode, setMode] = useState<Mode>("max");
  const [sel, setSel] = useState<{ r: number; c: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const fmap = base.map((row, r) => row.map((v, c) => (r === hot.r && c === hot.c ? 9 : v)));
  const pooled = makeGrid(P, P, (r, c) => {
    const vals = [fmap[2 * r][2 * c], fmap[2 * r][2 * c + 1], fmap[2 * r + 1][2 * c], fmap[2 * r + 1][2 * c + 1]];
    return mode === "max" ? Math.max(...vals) : vals.reduce((a, b) => a + b, 0) / 4;
  });
  const block = sel ?? { r: Math.floor(hot.r / 2), c: Math.floor(hot.c / 2) };
  const blockVals = [0, 1].flatMap((i) => [0, 1].map((j) => ({ r: 2 * block.r + i, c: 2 * block.c + j, v: fmap[2 * block.r + i][2 * block.c + j] })));
  const winner = blockVals.reduce((a, b) => (b.v > a.v ? b : a));

  const cellIn = (e: { clientX: number; clientY: number }) => {
    if (!svg.current) return null;
    const p = svgPoint(svg.current, e);
    const c = Math.floor((p.x - IN_X) / CELL);
    const r = Math.floor((p.y - TOP) / CELL);
    if (r >= 0 && r < N && c >= 0 && c < N) return { r, c };
    const pc = Math.floor((p.x - OUT_X) / PCELL);
    const pr = Math.floor((p.y - OUT_Y) / PCELL);
    if (pr >= 0 && pr < P && pc >= 0 && pc < P) setSel({ r: pr, c: pc });
    return null;
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const cell = cellIn(e);
    if (!cell) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragging.current = true;
    setSel(null);
    setHot(cell);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging.current || !svg.current) return;
    const p = svgPoint(svg.current, e);
    const c = Math.floor((p.x - IN_X) / CELL);
    const r = Math.floor((p.y - TOP) / CELL);
    if (r >= 0 && r < N && c >= 0 && c < N && (r !== hot.r || c !== hot.c)) setHot({ r, c });
  };
  const onUp = () => {
    dragging.current = false;
  };

  const shade = (v: number) => mix(C.violet, 0.1 + 0.85 * (v / 9), C.surface2);
  const bx = IN_X + block.c * 2 * CELL;
  const by = TOP + block.r * 2 * CELL;
  const ox = OUT_X + block.c * PCELL;
  const oy = OUT_Y + block.r * PCELL;

  return (
    <VizFrame
      title="2 × 2 pooling"
      hint="Drag the 9 around"
      readouts={
        <>
          <Readout label="numbers" value={`${N * N} → ${P * P}`} />
          <Readout label={`block (${block.r}, ${block.c}) → `} value={fmtNum(pooled[block.r][block.c], 2)} color={C.violet} big />
        </>
      }
      controls={
        <Segmented
          label="Pooling"
          value={mode}
          onChange={setMode}
          options={[
            { value: "max", label: "Max" },
            { value: "avg", label: "Average" },
          ]}
        />
      }
      caption={
        mode === "max"
          ? "Max pooling keeps the strongest response in each 2 × 2 block and throws the rest away. Move the 9 within its block and the small grid stays exactly the same. It only changes when the 9 crosses into a neighbouring block."
          : "Average pooling keeps the mean of each block. The strong 9 gets diluted by its weaker neighbours, so the small grid is smoother but the peak is fainter."
      }
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        style={{ touchAction: "none" }}
        role="img"
        aria-label="An 8 by 8 feature map pooled into a 4 by 4 grid"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <text x={IN_X} y={TOP - 12} fontSize={11.5} fill={C.ink2}>
          Feature map <tspan fill={C.ink3}>8 × 8</tspan>
        </text>
        <text x={OUT_X} y={OUT_Y - 12} fontSize={11.5} fill={C.ink2}>
          Pooled <tspan fill={C.ink3}>4 × 4</tspan>
        </text>

        {/* connector */}
        <path
          d={`M${bx + 2 * CELL},${by} L${ox},${oy} M${bx + 2 * CELL},${by + 2 * CELL} L${ox},${oy + PCELL}`}
          stroke={C.violet}
          strokeOpacity={0.45}
          strokeDasharray="3 4"
          fill="none"
        />

        {fmap.map((row, r) =>
          row.map((v, c) => {
            const isHot = r === hot.r && c === hot.c;
            return (
              <g key={`i${r}-${c}`} style={{ cursor: "grab" }}>
                <rect x={IN_X + c * CELL} y={TOP + r * CELL} width={CELL} height={CELL} fill={shade(v)} stroke={C.surface} strokeWidth={1} />
                <text
                  x={IN_X + (c + 0.5) * CELL}
                  y={TOP + (r + 0.5) * CELL + 5}
                  textAnchor="middle"
                  fontSize={isHot ? 15 : 13}
                  fontWeight={isHot ? 700 : 500}
                  fill={isHot ? C.ink : C.ink2}
                  fontFamily={MONO}
                >
                  {v}
                </text>
              </g>
            );
          }),
        )}
        {/* 2×2 block grid */}
        {Array.from({ length: P + 1 }, (_, i) => (
          <g key={`gl${i}`}>
            <line x1={IN_X + i * 2 * CELL} x2={IN_X + i * 2 * CELL} y1={TOP} y2={TOP + N * CELL} stroke={C.ink3} strokeWidth={1.5} />
            <line y1={TOP + i * 2 * CELL} y2={TOP + i * 2 * CELL} x1={IN_X} x2={IN_X + N * CELL} stroke={C.ink3} strokeWidth={1.5} />
          </g>
        ))}
        <rect x={bx} y={by} width={2 * CELL} height={2 * CELL} fill="none" stroke={C.violet} strokeWidth={3} rx={3} />
        {mode === "max" && (
          <circle cx={IN_X + (winner.c + 0.5) * CELL} cy={TOP + (winner.r + 0.5) * CELL} r={13} fill="none" stroke={C.ink} strokeWidth={1.6} />
        )}

        {pooled.map((row, r) =>
          row.map((v, c) => {
            return (
              <g key={`p${r}-${c}`} style={{ cursor: "pointer" }}>
                <rect
                  x={OUT_X + c * PCELL}
                  y={OUT_Y + r * PCELL}
                  width={PCELL}
                  height={PCELL}
                  fill={shade(v)}
                  stroke={C.surface}
                  strokeWidth={1}
                />
                <text
                  x={OUT_X + (c + 0.5) * PCELL}
                  y={OUT_Y + (r + 0.5) * PCELL + 5}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={600}
                  fill={C.ink}
                  fontFamily={MONO}
                >
                  {fmtNum(v, 2)}
                </text>
              </g>
            );
          }),
        )}
        <rect x={ox} y={oy} width={PCELL} height={PCELL} fill="none" stroke={C.violet} strokeWidth={3} rx={3} />
      </svg>
    </VizFrame>
  );
}
