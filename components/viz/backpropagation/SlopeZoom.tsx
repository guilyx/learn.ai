"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Axes, Readout, Segmented, Slider, VizFrame, clamp, scaleLinear, svgPoint, ticks } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { fmt } from "./neuron";

/**
 * Zoom in on a curve until it looks straight. The steepness of that line is
 * the local slope: for a small nudge, change out ≈ slope × change in.
 */

const W = 560;
const H = 300;
const M = { l: 56, r: 16, t: 16, b: 40 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;

type FnId = "tanh" | "square" | "relu";

const FNS: Record<FnId, { f: (v: number) => number; df: (v: number) => number | null; inName: string; outName: string; start: number; label: string }> = {
  tanh: {
    f: Math.tanh,
    df: (v) => 1 - Math.tanh(v) ** 2,
    inName: "z",
    outName: "a",
    start: 0.5,
    label: "a = tanh(z)",
  },
  square: { f: (v) => v * v, df: (v) => 2 * v, inName: "e", outName: "L", start: -0.54, label: "L = e²" },
  relu: { f: (v) => Math.max(0, v), df: (v) => (Math.abs(v) < 1e-9 ? null : v > 0 ? 1 : 0), inName: "z", outName: "r", start: 0.5, label: "r = ReLU(z)" },
};

function tickFormat(ts: number[]) {
  const step = ts.length > 1 ? Math.abs(ts[1] - ts[0]) : 1;
  const d = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
  return (v: number) => fmt(v, d);
}

export function SlopeZoom({ fn: fnInit = "tanh" }: { fn?: FnId }) {
  const [fnId, setFnId] = useState<FnId>(FNS[fnInit] ? fnInit : "tanh");
  const F = FNS[fnId];
  const [x0, setX0] = useState(F.start);
  const [zoomLog, setZoomLog] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ px: number; x0: number } | null>(null);

  const zoom = Math.pow(10, zoomLog);
  const halfX = 2.5 / zoom;
  const halfY = (halfX * PH) / PW;
  const y0 = F.f(x0);
  const xs = scaleLinear([x0 - halfX, x0 + halfX], [M.l, W - M.r]);
  const ys = scaleLinear([y0 - halfY, y0 + halfY], [H - M.b, M.t]);

  const curve = useMemo(() => {
    const n = 240;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const xv = x0 - halfX + (2 * halfX * i) / n;
      d += `${i ? "L" : "M"}${xs(xv).toFixed(2)},${ys(F.f(xv)).toFixed(2)}`;
    }
    return d;
  }, [x0, halfX, F, xs, ys]);

  const slope = F.df(x0);
  const dx = halfX * 0.42;
  const rise = F.f(x0 + dx) - y0;
  const ratio = rise / dx;

  const tangent = (m: number) => {
    const a = x0 - halfX;
    const b = x0 + halfX;
    return { x1: xs(a), y1: ys(y0 + m * (a - x0)), x2: xs(b), y2: ys(y0 + m * (b - x0)) };
  };

  const xt = ticks(x0 - halfX, x0 + halfX, 5);
  const yt = ticks(y0 - halfY, y0 + halfY, 4);

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { px: svgPoint(svg.current, e).x, x0 };
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag.current || !svg.current) return;
    const px = svgPoint(svg.current, e).x;
    const unitsPerPx = (2 * halfX) / PW;
    setX0(clamp(drag.current.x0 - (px - drag.current.px) * unitsPerPx, -2.5, 2.5));
  };
  const onUp = () => {
    drag.current = null;
  };

  const kink = slope === null;

  return (
    <VizFrame
      title="Zoom in until it's straight"
      hint="Drag the curve or zoom"
      readouts={
        <>
          <Readout label={`nudge Δ${F.inName}`} value={fmt(dx, 4)} color={C.a} />
          <Readout label={`change Δ${F.outName}`} value={fmt(rise, 4)} color={C.gradInk} />
          <Readout label={`Δ${F.outName} ÷ Δ${F.inName}`} value={fmt(ratio, 3)} />
          <Readout label="slope here" value={kink ? "kink" : fmt(slope, 3)} color={C.gradInk} big />
        </>
      }
      controls={
        <>
          <Slider
            label="Zoom"
            value={zoomLog}
            min={0}
            max={2}
            step={0.01}
            onChange={setZoomLog}
            format={() => `×${zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}`}
          />
          <Slider
            label={`Point (${F.inName})`}
            value={x0}
            min={-2.5}
            max={2.5}
            step={0.01}
            onChange={setX0}
            color={C.a}
            format={(n) => fmt(n, 2)}
          />
          <Segmented
            label="Curve"
            value={fnId}
            onChange={(id) => {
              setFnId(id);
              setX0(FNS[id].start);
            }}
            options={[
              { value: "tanh", label: "tanh" },
              { value: "square", label: "square" },
              { value: "relu", label: "ReLU" },
            ]}
          />
        </>
      }
      caption={
        kink
          ? "This is ReLU's corner. Zoom as far as you like: it never straightens out, because the slope is 0 on the left and 1 on the right. Frameworks just pick one."
          : "The dashed line has the curve's slope at the point. Zoom in and the curve hugs it: for a small nudge, the change out is the slope times the change in."
      }
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        style={{ touchAction: "none", cursor: "ew-resize" }}
        role="img"
        aria-label={`Graph of ${F.label}, zoomed ${zoom.toFixed(1)} times around ${F.inName} = ${x0.toFixed(2)}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id="slopezoom-clip">
            <rect x={M.l} y={M.t} width={PW} height={PH} />
          </clipPath>
        </defs>
        <Axes x={xs} y={ys} xTicks={xt} yTicks={yt} xFormat={tickFormat(xt)} yFormat={tickFormat(yt)} xLabel={F.inName} yLabel={F.outName} />
        <g clipPath="url(#slopezoom-clip)">
          {kink ? (
            <>
              <line {...tangent(0)} stroke={C.grad} strokeWidth={1.6} strokeDasharray="6 5" opacity={0.8} />
              <line {...tangent(1)} stroke={C.grad} strokeWidth={1.6} strokeDasharray="6 5" opacity={0.8} />
            </>
          ) : (
            <line {...tangent(slope)} stroke={C.grad} strokeWidth={1.8} strokeDasharray="6 5" />
          )}
          <path d={curve} fill="none" stroke={C.ink} strokeWidth={2.6} />
          {/* the nudge triangle */}
          <line x1={xs(x0)} y1={ys(y0)} x2={xs(x0 + dx)} y2={ys(y0)} stroke={C.a} strokeWidth={2.5} />
          <line x1={xs(x0 + dx)} y1={ys(y0)} x2={xs(x0 + dx)} y2={ys(y0 + rise)} stroke={C.grad} strokeWidth={2.5} />
          <circle cx={xs(x0 + dx)} cy={ys(y0 + rise)} r={4} fill={C.grad} />
          <text x={(xs(x0) + xs(x0 + dx)) / 2} y={ys(y0) + (rise >= 0 ? 16 : -8)} textAnchor="middle" fontSize={11} fill={C.a} fontFamily="var(--font-geist-mono)">
            Δ{F.inName}
          </text>
          <text x={xs(x0 + dx) + 6} y={(ys(y0) + ys(y0 + rise)) / 2 + 4} fontSize={11} fill={C.gradInk} fontFamily="var(--font-geist-mono)">
            Δ{F.outName}
          </text>
          <circle cx={xs(x0)} cy={ys(y0)} r={7} fill={C.bg} stroke={C.ink} strokeWidth={2.5} />
        </g>
        <text x={W - M.r - 6} y={M.t + 16} textAnchor="end" fontSize={12} fill={C.ink2} fontFamily="var(--font-geist-mono)">
          {F.label}
        </text>
      </svg>
    </VizFrame>
  );
}
