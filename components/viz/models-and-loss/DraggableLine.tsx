"use client";

import { useRef, type KeyboardEvent, type RefObject } from "react";
import { clamp, useSvgDrag, type Scale } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { predict, type Line } from "./apartments";

/**
 * A line you can grab. Two round handles (at fixed sizes xL and xR) tilt it,
 * dragging the line itself slides it up and down. Arrow keys work too.
 * Render inside an <svg>; pass the svg ref and the plot scales.
 */
export function DraggableLine({
  svgRef,
  x,
  y,
  line,
  onChange,
  xL,
  xR,
  clipId,
  color = C.signal,
  keyStep = 5,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  x: Scale;
  y: Scale;
  line: Line;
  onChange: (l: Line) => void;
  xL: number;
  xR: number;
  clipId: string;
  color?: string;
  keyStep?: number;
}) {
  const lo = Math.min(...y.domain);
  const hi = Math.max(...y.domain);
  const setEnds = (yl: number, yr: number) => {
    const w = (yr - yl) / (xR - xL);
    onChange({ w, b: yl - w * xL });
  };

  const left = useSvgDrag(svgRef, (p) => setEnds(clamp(y.invert(p.y), lo, hi), predict(line, xR)));
  const right = useSvgDrag(svgRef, (p) => setEnds(predict(line, xL), clamp(y.invert(p.y), lo, hi)));

  const start = useRef<{ py: number; line: Line } | null>(null);
  const body = useSvgDrag(
    svgRef,
    (p) => {
      if (!start.current) {
        start.current = { py: p.y, line };
        return;
      }
      const s = start.current.line;
      const yl = predict(s, xL);
      const yr = predict(s, xR);
      const dy = y.invert(p.y) - y.invert(start.current.py);
      const shift = clamp(dy, Math.min(0, lo - Math.min(yl, yr)), Math.max(0, hi - Math.max(yl, yr)));
      onChange({ w: s.w, b: s.b + shift });
    },
    () => {
      start.current = null;
    },
  );

  const nudge = (which: "l" | "r" | "body") => (e: KeyboardEvent) => {
    const d = e.key === "ArrowUp" ? keyStep : e.key === "ArrowDown" ? -keyStep : 0;
    if (!d) return;
    e.preventDefault();
    const yl = predict(line, xL);
    const yr = predict(line, xR);
    if (which === "l") setEnds(clamp(yl + d, lo, hi), yr);
    else if (which === "r") setEnds(yl, clamp(yr + d, lo, hi));
    else onChange({ w: line.w, b: line.b + d });
  };

  const [d0, d1] = x.domain;
  const ends = [
    { key: "l" as const, xv: xL, drag: left },
    { key: "r" as const, xv: xR, drag: right },
  ];

  return (
    <g>
      <g clipPath={`url(#${clipId})`}>
        <line
          x1={x(d0)}
          x2={x(d1)}
          y1={y(predict(line, d0))}
          y2={y(predict(line, d1))}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <line
          x1={x(d0)}
          x2={x(d1)}
          y1={y(predict(line, d0))}
          y2={y(predict(line, d1))}
          stroke="transparent"
          strokeWidth={24}
          tabIndex={0}
          role="slider"
          aria-label="Slide the line up or down"
          aria-valuenow={Math.round(line.b)}
          onKeyDown={nudge("body")}
          className="outline-none"
          {...body.handlers}
          style={{ ...body.handlers.style, cursor: body.dragging ? "grabbing" : "ns-resize" }}
        />
      </g>
      {ends.map(({ key, xv, drag }) => {
        const cx = x(xv);
        const cy = y(clamp(predict(line, xv), lo, hi));
        return (
          <g
            key={key}
            transform={`translate(${cx} ${cy})`}
            tabIndex={0}
            role="slider"
            aria-label={key === "l" ? "Left end of the line" : "Right end of the line"}
            aria-valuenow={Math.round(predict(line, xv))}
            onKeyDown={nudge(key)}
            className="outline-none [&:focus-visible>circle:nth-child(2)]:stroke-ink"
            {...drag.handlers}
          >
            <circle r={22} fill="transparent" />
            <circle r={drag.dragging ? 12 : 10} fill={C.bg} stroke={color} strokeWidth={3} style={{ transition: "r 120ms" }} />
            <path d="M-3 -1.5 L0 -4.5 L3 -1.5 M-3 1.5 L0 4.5 L3 1.5" fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </g>
  );
}

/** A clip-path id that is safe to put inside url(#…). */
export const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "");
