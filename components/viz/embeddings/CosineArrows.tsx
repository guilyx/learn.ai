"use client";

import { useRef, useState } from "react";
import { Legend, Readout, VizButton, VizFrame, clamp, scaleLinear, useSvgDrag } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";

/**
 * Two arrows from the origin. Drag their tips and watch the angle, cosine
 * similarity, dot product and distance between the tips update live.
 */

const W = 560;
const H = 400;
const UNIT = 62; // px per unit, same on both axes so angles look right
const OX = W / 2;
const OY = H / 2;
const XMAX = (W / 2 - 14) / UNIT;
const YMAX = (H / 2 - 14) / UNIT;

type V = { x: number; y: number };

const snap = (v: number) => Math.round(v * 10) / 10;
const len = (v: V) => Math.hypot(v.x, v.y);
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y;

const PRESETS: { label: string; a: V; b: V }[] = [
  { label: "Same direction", a: { x: 2, y: 1 }, b: { x: 2.4, y: 1.2 } },
  { label: "Twice as long", a: { x: 1.5, y: 1 }, b: { x: 3, y: 2 } },
  { label: "Right angle", a: { x: 2, y: 1 }, b: { x: -1, y: 2 } },
  { label: "Opposite", a: { x: 2, y: 1 }, b: { x: -2, y: -1 } },
];

function Arrow({ v, color, label }: { v: V; color: string; label: string }) {
  const x = OX + v.x * UNIT;
  const y = OY - v.y * UNIT;
  const L = Math.hypot(x - OX, y - OY);
  const ux = L ? (x - OX) / L : 0;
  const uy = L ? (y - OY) / L : 0;
  const head = 12;
  const bx = x - ux * head;
  const by = y - uy * head;
  return (
    <g>
      <line x1={OX} y1={OY} x2={bx} y2={by} stroke={color} strokeWidth={3.5} strokeLinecap="round" />
      {L > 4 && <polygon points={`${x},${y} ${bx - uy * 6},${by + ux * 6} ${bx + uy * 6},${by - ux * 6}`} fill={color} />}
      <text x={x + ux * 20} y={y + uy * 20 + 5} textAnchor="middle" fontSize={15} fontWeight={600} fill={color}>
        {label}
      </text>
    </g>
  );
}

export function CosineArrows() {
  const [a, setA] = useState<V>({ x: 2.5, y: 0.8 });
  const [b, setB] = useState<V>({ x: 1.2, y: 2.2 });
  const svg = useRef<SVGSVGElement>(null);

  const toV = (p: { x: number; y: number }): V => {
    const v = { x: snap(clamp((p.x - OX) / UNIT, -XMAX, XMAX)), y: snap(clamp((OY - p.y) / UNIT, -YMAX, YMAX)) };
    return len(v) < 0.3 ? { x: 0.3, y: 0 } : v; // keep arrows from vanishing into the origin
  };
  const dragA = useSvgDrag(svg, (p) => setA(toV(p)));
  const dragB = useSvgDrag(svg, (p) => setB(toV(p)));

  const cos = dot(a, b) / (len(a) * len(b));
  const angle = (Math.acos(clamp(cos, -1, 1)) * 180) / Math.PI;
  const distance = Math.hypot(a.x - b.x, a.y - b.y);

  // angle arc
  const ta = Math.atan2(a.y, a.x);
  const tb = Math.atan2(b.y, b.x);
  let d = tb - ta;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const r = 38;
  const arcEnd = ta + d;
  const p0 = { x: OX + r * Math.cos(ta), y: OY - r * Math.sin(ta) };
  const p1 = { x: OX + r * Math.cos(arcEnd), y: OY - r * Math.sin(arcEnd) };
  const arc = `M${p0.x},${p0.y} A${r},${r} 0 0 ${d > 0 ? 0 : 1} ${p1.x},${p1.y}`;
  const mid = ta + d / 2;

  const gx = scaleLinear([-1, 1], [0, 100]);
  const gridX = Array.from({ length: Math.floor(XMAX) * 2 + 1 }, (_, i) => i - Math.floor(XMAX));
  const gridY = Array.from({ length: Math.floor(YMAX) * 2 + 1 }, (_, i) => i - Math.floor(YMAX));

  return (
    <VizFrame
      title="Angle, cosine and distance"
      hint="Drag the arrow tips"
      readouts={
        <>
          <Readout label="cosine similarity" value={cos.toFixed(2)} color={C.signal} big />
          <Readout label="angle" value={`${Math.round(angle)}°`} color={C.gradInk} />
          <Readout label="dot product" value={dot(a, b).toFixed(2)} />
          <Readout label="distance between tips" value={distance.toFixed(2)} color={C.ink2} />
        </>
      }
      controls={
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <VizButton
              key={p.label}
              onClick={() => {
                setA(p.a);
                setB(p.b);
              }}
            >
              {p.label}
            </VizButton>
          ))}
        </div>
      }
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Two arrows from the origin with the angle between them">
        <g stroke={C.surface3}>
          {gridX.map((g) => (
            <line key={`x${g}`} x1={OX + g * UNIT} x2={OX + g * UNIT} y1={0} y2={H} />
          ))}
          {gridY.map((g) => (
            <line key={`y${g}`} y1={OY - g * UNIT} y2={OY - g * UNIT} x1={0} x2={W} />
          ))}
        </g>
        <line x1={0} x2={W} y1={OY} y2={OY} stroke={C.lineStrong} />
        <line y1={0} y2={H} x1={OX} x2={OX} stroke={C.lineStrong} />

        {/* distance between tips */}
        <line x1={OX + a.x * UNIT} y1={OY - a.y * UNIT} x2={OX + b.x * UNIT} y2={OY - b.y * UNIT} stroke={C.ink3} strokeWidth={1.5} strokeDasharray="4 5" />

        {/* angle */}
        <path d={arc} fill="none" stroke={C.grad} strokeWidth={2.5} />
        <text x={OX + (r + 22) * Math.cos(mid)} y={OY - (r + 22) * Math.sin(mid) + 4} textAnchor="middle" fontSize={13} fill={C.gradInk} fontFamily="var(--font-geist-mono), monospace">
          {Math.round(angle)}°
        </text>

        <Arrow v={a} color={C.a} label="A" />
        <Arrow v={b} color={C.b} label="B" />
        <circle cx={OX} cy={OY} r={4} fill={C.ink} />

        {[
          { v: a, drag: dragA, color: C.a },
          { v: b, drag: dragB, color: C.b },
        ].map(({ v, drag, color }, i) => (
          <g key={i} transform={`translate(${OX + v.x * UNIT} ${OY - v.y * UNIT})`} {...drag.handlers}>
            <circle r={24} fill="transparent" />
            <circle r={drag.dragging ? 11 : 9} fill={withAlpha(color, 0.25)} stroke={color} strokeWidth={2} />
          </g>
        ))}

        <text x={12} y={H - 12} fontSize={12} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
          <tspan fill={C.a}>A = ({a.x.toFixed(1)}, {a.y.toFixed(1)})</tspan>
          <tspan dx={16} fill={C.b}>
            B = ({b.x.toFixed(1)}, {b.y.toFixed(1)})
          </tspan>
        </text>
      </svg>

      {/* cosine gauge */}
      <div className="border-t border-line px-5 pt-4 pb-3">
        <div className="relative h-2.5 rounded-full" style={{ background: `linear-gradient(90deg, ${withAlpha(C.b, 0.5)}, ${C.surface3} 50%, ${withAlpha(C.signal, 0.6)})` }}>
          <div
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-signal shadow transition-[left] duration-150"
            style={{ left: `${gx(cos)}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between font-mono text-[11px] text-ink-3">
          <span>−1 opposite</span>
          <span>0 unrelated</span>
          <span>1 same direction</span>
        </div>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.grad, label: "angle between the arrows", shape: "line" },
            { color: C.ink3, label: "distance between the tips", shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
