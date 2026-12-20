"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { motion } from "motion/react";
import { Slider, VizFrame, clamp, useSvgDrag } from "@/components/viz/kit";
import { C } from "@/lib/palette";

/**
 * A model as a machine: a size goes in, a price comes out, and two knobs
 * (w and b) decide how one becomes the other. Turn the dials or use the sliders.
 */

const W = 560;
const H = 270;
const MID = 122;

const W_RANGE = { min: 0, max: 6, step: 0.1 };
const B_RANGE = { min: -50, max: 200, step: 1 };

const snap = (v: number, step: number) => Math.round(v / step) * step;

function Dial({
  svgRef,
  cx,
  cy,
  value,
  min,
  max,
  step,
  onChange,
  label,
  display,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  cx: number;
  cy: number;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  label: string;
  display: string;
}) {
  const R = 25;
  const t = (value - min) / (max - min);
  const angle = -135 + 270 * t;
  const { handlers, dragging } = useSvgDrag(svgRef, (p) => {
    const a = (Math.atan2(p.x - cx, -(p.y - cy)) * 180) / Math.PI; // 0 at top, clockwise
    const clamped = clamp(a, -135, 135);
    onChange(clamp(snap(min + ((clamped + 135) / 270) * (max - min), step), min, max));
  });
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowUp" || e.key === "ArrowRight" ? step : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -step : 0;
    if (!d) return;
    e.preventDefault();
    onChange(clamp(snap(value + d, step), min, max));
  };
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const arc = (from: number, to: number, r: number) => {
    const a0 = rad(from);
    const a1 = rad(to);
    const large = to - from > 180 ? 1 : 0;
    return `M${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`;
  };
  return (
    <g
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onKeyDown={onKey}
      className="outline-none"
      {...handlers}
    >
      <circle cx={cx} cy={cy} r={R + 14} fill="transparent" />
      <path d={arc(-135, 135, R + 7)} fill="none" stroke={C.lineStrong} strokeWidth={3} strokeLinecap="round" />
      {t > 0.001 && <path d={arc(-135, angle, R + 7)} fill="none" stroke={C.signal} strokeWidth={3} strokeLinecap="round" />}
      <circle cx={cx} cy={cy} r={R} fill={C.surface3} stroke={dragging ? C.signal : C.lineStrong} strokeWidth={1.5} />
      <g transform={`rotate(${angle} ${cx} ${cy})`}>
        <line x1={cx} y1={cy - 6} x2={cx} y2={cy - R + 5} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      </g>
      <circle cx={cx} cy={cy} r={3} fill={C.ink3} />
      <text x={cx} y={cy + R + 26} textAnchor="middle" fontSize={12} fill={C.ink2} fontFamily="var(--font-geist-mono), monospace">
        <tspan fill={C.signal} fontWeight={600}>
          {label}
        </tspan>{" "}
        {display}
      </text>
    </g>
  );
}

function Conveyor({ x1, x2 }: { x1: number; x2: number }) {
  return (
    <g>
      <line x1={x1} x2={x2 - 6} y1={MID} y2={MID} stroke={C.lineStrong} strokeWidth={2} />
      <line
        x1={x1}
        x2={x2 - 6}
        y1={MID}
        y2={MID}
        stroke={C.signal}
        strokeWidth={2}
        strokeDasharray="4 10"
        className="animate-[dash_1s_linear_infinite]"
      />
      <path d={`M${x2 - 9} ${MID - 5} L${x2 - 2} ${MID} L${x2 - 9} ${MID + 5}`} fill="none" stroke={C.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export function FunctionMachine({
  initialW = 3,
  initialB = 40,
  initialSize = 60,
}: {
  initialW?: number;
  initialB?: number;
  initialSize?: number;
}) {
  const [w, setW] = useState(Number(initialW));
  const [b, setB] = useState(Number(initialB));
  const [size, setSize] = useState(Number(initialSize));
  const svg = useRef<SVGSVGElement>(null);
  const price = w * size + b;
  // Only flash the output after the first render, so it never starts dimmed.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const mono = "var(--font-geist-mono), monospace";

  return (
    <VizFrame
      title="A model is a machine with knobs"
      hint="Turn the dials"
      controls={
        <>
          <Slider label="Input: size (m²)" value={size} min={20} max={130} step={1} onChange={setSize} format={(v) => `${v} m²`} color={C.a} />
          <Slider label="Knob w" value={w} min={W_RANGE.min} max={W_RANGE.max} step={W_RANGE.step} onChange={setW} format={(v) => v.toFixed(1)} />
          <Slider label="Knob b" value={b} min={B_RANGE.min} max={B_RANGE.max} step={B_RANGE.step} onChange={setB} format={(v) => v.toFixed(0)} />
        </>
      }
      caption="The machine always does the same sum: multiply the size by w, then add b. Change the knobs and the same size comes out as a different price."
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A function machine turning an apartment size into a price">
        {/* input */}
        <rect x={14} y={MID - 42} width={122} height={84} rx={18} fill={C.surface2} stroke={C.a} strokeOpacity={0.45} />
        <text x={75} y={MID - 14} textAnchor="middle" fontSize={10} fill={C.ink3} letterSpacing="0.1em">
          INPUT · SIZE
        </text>
        <text x={75} y={MID + 18} textAnchor="middle" fontSize={24} fontWeight={600} fill={C.a} fontFamily={mono}>
          {size} m²
        </text>

        <Conveyor x1={136} x2={196} />

        {/* the machine */}
        <rect x={196} y={26} width={168} height={196} rx={24} fill={C.surface2} stroke={C.lineStrong} />
        <text x={280} y={50} textAnchor="middle" fontSize={11} fill={C.ink3} letterSpacing="0.12em">
          MODEL
        </text>
        <text x={280} y={74} textAnchor="middle" fontSize={14} fill={C.ink2} fontFamily={mono}>
          <tspan fill={C.signal}>w</tspan> × <tspan fill={C.a}>size</tspan> + <tspan fill={C.signal}>b</tspan>
        </text>
        <Dial svgRef={svg} cx={240} cy={134} value={w} {...W_RANGE} onChange={setW} label="w" display={w.toFixed(1)} />
        <Dial svgRef={svg} cx={320} cy={134} value={b} {...B_RANGE} onChange={setB} label="b" display={b.toFixed(0)} />

        <Conveyor x1={364} x2={424} />

        {/* output */}
        <rect x={424} y={MID - 42} width={122} height={84} rx={18} fill={C.surface2} stroke={C.signal} strokeOpacity={0.5} />
        <text x={485} y={MID - 14} textAnchor="middle" fontSize={10} fill={C.ink3} letterSpacing="0.1em">
          OUTPUT · PRICE
        </text>
        <motion.text
          key={Math.round(price)}
          x={485}
          y={MID + 18}
          textAnchor="middle"
          fontSize={24}
          fontWeight={600}
          fill={C.signal}
          fontFamily={mono}
          initial={ready ? { opacity: 0.35 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          £{Math.round(price)}k
        </motion.text>

        {/* the sum, spelled out */}
        <text x={W / 2} y={H - 14} textAnchor="middle" fontSize={15} fill={C.ink2} fontFamily={mono}>
          <tspan fill={C.signal}>{w.toFixed(1)}</tspan> × <tspan fill={C.a}>{size}</tspan> + <tspan fill={C.signal}>{b.toFixed(0)}</tspan> ={" "}
          <tspan fill={C.signal} fontWeight={700}>
            {Math.round(price)}
          </tspan>
        </text>
      </svg>
    </VizFrame>
  );
}
