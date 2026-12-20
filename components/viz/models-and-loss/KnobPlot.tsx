"use client";

import { useId, useState } from "react";
import { Axes, Legend, Readout, Segmented, Slider, VizFrame, scaleLinear } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { APARTMENTS, predict } from "./apartments";
import { safeId } from "./DraggableLine";

/**
 * What each knob does to the line: w tilts it, b slides it.
 * "Compare" draws a few ghost lines so the difference is easy to see.
 */

const W = 560;
const H = 360;
const M = { l: 62, r: 22, t: 20, b: 50 };

type Ghost = "none" | "w" | "b";

export function KnobPlot({ initialW = 3, initialB = 40, data = true }: { initialW?: number; initialB?: number; data?: boolean }) {
  const [w, setW] = useState(Number(initialW));
  const [b, setB] = useState(Number(initialB));
  const [ghost, setGhost] = useState<Ghost>("none");
  const clip = safeId(useId());

  const x = scaleLinear([0, 130], [M.l, W - M.r]);
  const y = scaleLinear([-50, 500], [H - M.b, M.t]);
  const line = { w, b };

  const ghosts =
    ghost === "w"
      ? [-2, -1, 1, 2].map((d) => ({ w: w + d, b, label: `w ${d > 0 ? "+" : "−"}${Math.abs(d)}` }))
      : ghost === "b"
        ? [-100, -50, 50, 100].map((d) => ({ w, b: b + d, label: `b ${d > 0 ? "+" : "−"}${Math.abs(d)}` }))
        : [];

  // slope triangle: 20 m² to the right, and how much the price rises
  const t0 = 70;
  const t1 = 90;
  const rise = predict(line, t1) - predict(line, t0);

  return (
    <VizFrame
      title="What each knob does"
      hint="Move one knob at a time"
      readouts={
        <Readout
          label="the model"
          value={
            <>
              price = <span style={{ color: C.signal }}>{w.toFixed(1)}</span> × size {b < 0 ? "−" : "+"}{" "}
              <span style={{ color: C.signal }}>{Math.abs(b).toFixed(0)}</span>
            </>
          }
          color={C.ink}
        />
      }
      controls={
        <>
          <Slider label="w (tilts the line)" value={w} min={0} max={6} step={0.1} onChange={setW} format={(v) => v.toFixed(1)} />
          <Slider label="b (slides the line)" value={b} min={-50} max={200} step={5} onChange={setB} format={(v) => v.toFixed(0)} />
          <Segmented
            label="Compare"
            value={ghost}
            onChange={setGhost}
            options={[
              { value: "none", label: "Off" },
              { value: "w", label: "Other w values" },
              { value: "b", label: "Other b values" },
            ]}
          />
        </>
      }
      caption={
        ghost === "w"
          ? "Changing w swings the line around the point where it meets the price axis. Bigger w, steeper line."
          : ghost === "b"
            ? "Changing b moves the whole line up or down without changing its tilt."
            : "w is how much the price goes up for each extra m². b is where the line meets the price axis, the price it would give a flat of 0 m²."
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="A straight line whose tilt and height are set by two knobs">
        <defs>
          <clipPath id={clip}>
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="Size (m²)" yLabel="Price (£k)" yTicks={[0, 100, 200, 300, 400, 500]} />

        {data &&
          APARTMENTS.map((p) => <circle key={p.id} cx={x(p.size)} cy={y(p.price)} r={4.5} fill={C.a} opacity={0.4} />)}

        <g clipPath={`url(#${clip})`}>
          {ghosts.map((g) => (
            <g key={g.label}>
              <line x1={x(0)} x2={x(130)} y1={y(predict(g, 0))} y2={y(predict(g, 130))} stroke={C.signal} strokeOpacity={0.22} strokeWidth={2} />
            </g>
          ))}
          <line x1={x(0)} x2={x(130)} y1={y(predict(line, 0))} y2={y(predict(line, 130))} stroke={C.signal} strokeWidth={3} />

          {/* slope triangle */}
          <path
            d={`M${x(t0)} ${y(predict(line, t0))} H${x(t1)} V${y(predict(line, t1))}`}
            fill="none"
            stroke={C.ink2}
            strokeDasharray="3 3"
            strokeWidth={1.5}
          />
        </g>
        {ghosts.map((g) => {
          const yy = predict(g, 130);
          if (yy < -50 || yy > 500) return null;
          return (
            <text key={`t${g.label}`} x={W - M.r - 4} y={y(yy) - 5} textAnchor="end" fontSize={10} fill={C.signal} opacity={0.6} fontFamily="var(--font-geist-mono)">
              {g.label}
            </text>
          );
        })}
        <text x={(x(t0) + x(t1)) / 2} y={y(predict(line, t0)) + 15} textAnchor="middle" fontSize={11} fill={C.ink2} fontFamily="var(--font-geist-mono)">
          +20 m²
        </text>
        <text x={x(t1) + 6} y={(y(predict(line, t0)) + y(predict(line, t1))) / 2 + 4} fontSize={11} fill={C.ink2} fontFamily="var(--font-geist-mono)">
          +£{rise.toFixed(0)}k
        </text>

        {/* intercept */}
        {b >= -50 && b <= 500 && (
          <g>
            <circle cx={x(0)} cy={y(b)} r={6} fill={C.bg} stroke={C.signal} strokeWidth={2.5} />
            <text x={x(0) + 10} y={y(b) - 9} fontSize={11} fill={C.signal} fontFamily="var(--font-geist-mono)">
              b = {b.toFixed(0)}
            </text>
          </g>
        )}
      </svg>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "the model's line", shape: "line" },
            ...(data ? [{ color: C.a, label: "real apartments (next lesson)" }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}
