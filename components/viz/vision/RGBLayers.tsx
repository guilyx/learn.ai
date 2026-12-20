"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, Slider, VizButton, VizFrame, clamp, svgPoint, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { landscape } from "./images";

/**
 * A colour picture is three greyscale grids: red, green and blue.
 * The three layers are blended with "screen", which adds light, so when they
 * sit on top of each other you see the full-colour picture. Pull them apart.
 */

const W = 560;
const H = 248;
const N = 16;
const CELL = 10.5;
const SIZE = N * CELL;
const TOP = 26;
const CENTRE_X = (W - SIZE) / 2;
const SPLIT_X = [12, CENTRE_X, W - 12 - SIZE];
const CHANNELS = [
  // pure channel light: these are the data, not theme colours
  { name: "Red", rgb: (v: number) => `rgb(${v},0,0)` },
  { name: "Green", rgb: (v: number) => `rgb(0,${v},0)` },
  { name: "Blue", rgb: (v: number) => `rgb(0,0,${v})` },
];

export function RGBLayers() {
  const img = useMemo(() => landscape(), []);
  const [t, setT] = useState(0);
  const [goal, setGoal] = useState<number | null>(null);
  const [picked, setPicked] = useState({ r: 6, c: 5 });
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();

  useAnimationFrame(
    (dt) => {
      if (goal === null) return;
      const dir = Math.sign(goal - t);
      const next = t + dir * dt * 1.4;
      if (dir === 0 || (dir > 0 && next >= goal) || (dir < 0 && next <= goal)) {
        setT(goal);
        setGoal(null);
      } else setT(next);
    },
    goal !== null && inView,
  );

  // ease for the layer positions, so the slider feels smooth too
  const e = t * t * (3 - 2 * t);
  const layerX = (i: number) => CENTRE_X + (SPLIT_X[i] - CENTRE_X) * e;
  const layerY = (i: number) => TOP - (i === 1 ? 0 : Math.sin(Math.PI * e) * 14);

  const onDown = (ev: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    const p = svgPoint(svg.current, ev);
    for (let i = 0; i < 3; i++) {
      const c = Math.floor((p.x - layerX(i)) / CELL);
      const r = Math.floor((p.y - layerY(i)) / CELL);
      if (r >= 0 && r < N && c >= 0 && c < N) {
        setPicked({ r, c });
        return;
      }
    }
  };

  const px = img[picked.r][picked.c];
  const split = e > 0.5;

  return (
    <VizFrame
      title="Colour is three grids"
      hint="Pull the layers apart, tap a pixel"
      readouts={
        <>
          <Readout label="pixel" value={<span className="inline-block size-3 rounded-sm align-middle" style={{ background: `rgb(${px.join(",")})` }} />} />
          {CHANNELS.map((ch, i) => (
            <Readout
              key={ch.name}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-sm" style={{ background: ch.rgb(255) }} />
                  {ch.name}
                </span>
              }
              value={px[i]}
            />
          ))}
        </>
      }
      controls={
        <div className="flex items-end gap-3">
          <Slider
            className="flex-1"
            label="Pull apart"
            value={t}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) => {
              setGoal(null);
              setT(v);
            }}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <VizButton
            variant="primary"
            onClick={() => {
              const g = t > 0.5 ? 0 : 1;
              if (reduced) setT(g);
              else setGoal(g);
            }}
          >
            {t > 0.5 ? "Stack them" : "Split into channels"}
          </VizButton>
        </div>
      }
      caption="Screens make every colour by mixing red, green and blue light. So a colour picture stores three numbers per pixel, each 0 to 255: three greyscale grids stacked on top of each other."
    >
      <div ref={wrap}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          style={{ touchAction: "manipulation" }}
          role="img"
          aria-label="A small colour picture of a house, split into red, green and blue layers"
          onPointerDown={onDown}
        >
          <g style={{ isolation: "isolate" }}>
            {CHANNELS.map((ch, i) => (
              <g key={ch.name} transform={`translate(${layerX(i)} ${layerY(i)})`} style={{ mixBlendMode: "screen" }}>
                {img.map((row, r) =>
                  row.map((rgb, c) => (
                    <rect key={`${r}-${c}`} x={c * CELL} y={r * CELL} width={CELL} height={CELL} fill={ch.rgb(rgb[i])} shapeRendering="crispEdges" />
                  )),
                )}
              </g>
            ))}
          </g>
          {CHANNELS.map((ch, i) => (
            <rect
              key={`sel${ch.name}`}
              x={layerX(i) + picked.c * CELL - 1}
              y={layerY(i) + picked.r * CELL - 1}
              width={CELL + 2}
              height={CELL + 2}
              fill="none"
              stroke={C.ink}
              strokeWidth={1.6}
              opacity={i === 1 || split ? 1 : 0}
            />
          ))}
          {CHANNELS.map((ch, i) => (
            <g key={`lab${ch.name}`} opacity={clamp((e - 0.55) / 0.35, 0, 1)}>
              <rect x={layerX(i) + SIZE / 2 - 52} y={TOP + SIZE + 16} width={11} height={11} rx={2} fill={ch.rgb(255)} />
              <text
                x={layerX(i) + SIZE / 2 - 34}
                y={TOP + SIZE + 26}
                fontSize={12.5}
                fill={C.ink2}
                fontFamily="var(--font-geist-mono), monospace"
              >
                {ch.name} = {px[i]}
              </text>
            </g>
          ))}
          <text
            x={W / 2}
            y={TOP + SIZE + 26}
            textAnchor="middle"
            fontSize={12.5}
            fill={C.ink2}
            opacity={clamp(1 - e / 0.4, 0, 1)}
            fontFamily="var(--font-geist-mono), monospace"
          >
            ({px.join(", ")})
          </text>
        </svg>
      </div>
    </VizFrame>
  );
}
