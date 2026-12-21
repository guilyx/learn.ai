"use client";

import { useId, useRef, useState } from "react";
import {
  Axes,
  Readout,
  Slider,
  clamp,
  scaleLinear,
  svgPoint,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useReadableFontSize,
  useSvgDrag,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { APARTMENTS } from "./apartments";
import { DATA_RANGE, FIT, RMSE } from "./showcase-data";

/**
 * The finished price predictor: the line the project's grid search chose (w = 3, b = 40),
 * pricing any size you pick, with its typical error as a band. Outside the sizes it was
 * fitted on, it says so.
 */

const XD: [number, number] = [20, 150];
const YD: [number, number] = [100, 500];
const price = (size: number) => FIT.w * size + FIT.b;
const ERR = Math.round(RMSE);

export function Showcase({ compact = false }: { compact?: boolean }) {
  const [size, setSize] = useState(80);
  const [touched, setTouched] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [txtRef, fs] = useReadableFontSize<SVGGElement>(11, 18);
  const [axRef, afs] = useReadableFontSize<SVGGElement>(11, 19);
  const clipId = `pp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const W = compact ? 340 : 560;
  const H = compact ? 212 : 340;
  // room for the axes, which grow their text on small screens
  const M = compact ? { l: 8, r: 8, t: 8, b: 8 } : { l: 28 + 2.4 * afs, r: 6 + afs, t: 14, b: 14 + 2.6 * afs };
  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);

  // sweep slowly through the sizes until someone takes over
  const phase = useRef(0);
  useAnimationFrame(
    (dt) => {
      phase.current += dt;
      setSize(Math.round(85 + 52 * Math.sin(0.5 * phase.current - 0.1)));
    },
    inView && !reduced && !touched,
  );

  const pick = (px: number) => {
    setTouched(true);
    setSize(Math.round(clamp(x.invert(px), XD[0], XD[1])));
  };
  const { handlers, dragging } = useSvgDrag(svg, (p) => pick(p.x));

  const p = price(size);
  const outside = size < DATA_RANGE[0] || size > DATA_RANGE[1];
  const band = [
    ...[XD[0], XD[1]].map((s) => `${x(s)},${y(price(s) + RMSE)}`),
    ...[XD[1], XD[0]].map((s) => `${x(s)},${y(price(s) - RMSE)}`),
  ].join(" ");

  const px = x(size);
  const py = y(p);
  const labelLeft = px > (W + M.l) / 2;

  const drawing = (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full select-none"
      role="img"
      aria-label={`Price predictor. A ${size} square metre flat is priced at £${p}k, give or take £${ERR}k.${outside ? " That size is outside the flats the line was fitted on." : ""}`}
      onClick={(e) => pick(svgPoint(e.currentTarget, e).x)}
    >
      <g ref={axRef} />
      <defs>
        <clipPath id={clipId}>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
        </clipPath>
      </defs>
      {!compact && <Axes x={x} y={y} xLabel="Size (m²)" yLabel="Price (£k)" />}

      <g clipPath={`url(#${clipId})`}>
        {/* beyond the data: shaded, the line goes dashed */}
        {[
          [XD[0], DATA_RANGE[0]],
          [DATA_RANGE[1], XD[1]],
        ].map(([a, b]) => (
          <rect key={a} x={x(a)} y={M.t} width={x(b) - x(a)} height={H - M.t - M.b} fill={mix(C.ink3, 0.07)} />
        ))}
        <polygon points={band} fill={mix(C.signal, 0.13)} />
        <line x1={x(XD[0])} y1={y(price(XD[0]))} x2={x(XD[1])} y2={y(price(XD[1]))} stroke={C.signal} strokeWidth={2.5} strokeDasharray="6 6" />
        <line
          x1={x(DATA_RANGE[0])}
          y1={y(price(DATA_RANGE[0]))}
          x2={x(DATA_RANGE[1])}
          y2={y(price(DATA_RANGE[1]))}
          stroke={C.signal}
          strokeWidth={2.5}
        />

        {/* guides from the chosen size to its price */}
        <line x1={px} x2={px} y1={H - M.b} y2={py} stroke={C.ink3} strokeDasharray="3 4" />
        <line x1={M.l} x2={px} y1={py} y2={py} stroke={C.ink3} strokeDasharray="3 4" />

        {APARTMENTS.map((a) => (
          <circle key={a.id} cx={x(a.size)} cy={y(a.price)} r={compact ? 4.5 : 5.5} fill={C.a} stroke={C.surface} strokeWidth={1.5} />
        ))}

        {/* the typical error, as a whisker */}
        <line x1={px} x2={px} y1={y(p + RMSE)} y2={y(p - RMSE)} stroke={C.signal} strokeWidth={2} />
        {[p + RMSE, p - RMSE].map((v) => (
          <line key={v} x1={px - 5} x2={px + 5} y1={y(v)} y2={y(v)} stroke={C.signal} strokeWidth={2} />
        ))}
      </g>

      <g ref={txtRef} fontFamily="var(--font-geist-mono), monospace" pointerEvents="none">
        {compact && (
          <>
            <text x={W - M.r - 6} y={H - M.b - 6} textAnchor="end" fontSize={fs * 0.9} fill={C.ink3} fontFamily="var(--font-geist-sans), sans-serif">
              size →
            </text>
            <text
              x={px > W - M.r - 90 ? px - 5 : px + 5}
              y={H - M.b - 6}
              textAnchor={px > W - M.r - 90 ? "end" : "start"}
              fontSize={fs * 0.9}
              fill={C.ink2}
              stroke={C.surface}
              strokeWidth={3}
              paintOrder="stroke"
            >
              {size}&nbsp;m²
            </text>
          </>
        )}
        <text
          x={labelLeft ? px - 12 : px + 12}
          y={py + fs * 0.35}
          textAnchor={labelLeft ? "end" : "start"}
          fontSize={fs * 1.15}
          fontWeight={600}
          fill={C.signal}
          stroke={C.surface}
          strokeWidth={4}
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          £{p}k
        </text>
        {compact && outside && (
          <text
            x={x(size < DATA_RANGE[0] ? XD[0] : XD[1]) + (size < DATA_RANGE[0] ? 6 : -6)}
            y={M.t + fs * 1.1}
            textAnchor={size < DATA_RANGE[0] ? "start" : "end"}
            fontSize={fs * 0.9}
            fill={C.ink2}
            fontFamily="var(--font-geist-sans), sans-serif"
            stroke={C.surface}
            strokeWidth={3}
            paintOrder="stroke"
          >
            no flats this {size < DATA_RANGE[0] ? "small" : "big"}: a guess
          </text>
        )}
      </g>

      {/* drag handle on the line */}
      <g transform={`translate(${px} ${py})`} {...handlers} onClick={(e) => e.stopPropagation()}>
        <circle r={22} fill="transparent" />
        <circle r={dragging ? 9 : 7.5} fill={C.signal} stroke={C.surface} strokeWidth={2.5} />
      </g>
    </svg>
  );

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface">
          {drawing}
          <p className="pointer-events-none absolute left-2 top-2 rounded-full border border-line bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-ink-2">
            typical error <span className="font-semibold text-signal">±£{ERR}k</span>
          </p>
        </div>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="flex flex-wrap gap-2">
        <Readout label="size" value={`${size} m²`} color={C.a} />
        <Readout label="predicted price" value={`£${p}k`} color={C.signal} big />
        <Readout label="typical range" value={`£${Math.round(p - RMSE)}k–£${Math.round(p + RMSE)}k`} />
        {outside && <Readout label="careful" value="outside the data" color={C.b} />}
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">{drawing}</div>
      <Slider
        className="mt-3"
        label="Flat size"
        value={size}
        min={XD[0]}
        max={XD[1]}
        step={1}
        onChange={(v) => {
          setTouched(true);
          setSize(v);
        }}
        format={(v) => `${v} m²`}
        color={C.signal}
      />
      <p className="mt-2 text-sm text-ink-3">
        Price in £k = 3 × size in m² + 40: the line the grid search picked. The band is its typical error on the twelve flats.
      </p>
    </div>
  );
}
