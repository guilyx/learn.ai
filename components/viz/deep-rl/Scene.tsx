"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useWidth } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { ANGLE_LIMIT, HALF_LENGTH, X_LIMIT, type State } from "./cartpole";

/**
 * A cart-pole drawn in SVG. Geometry: the track spans the full width (±2.4 m) and sits
 * near the bottom; anything passed as children is drawn on top (readouts, hints).
 * On narrow screens (under 480 px) it zooms in and follows the cart, and grows taller to
 * fit the longer pole. Children can be a function of (font scale, viewBox height).
 */

export const mono = "var(--font-geist-mono), monospace";

/** The full track (±2.4 m, plus room for half a cart at each end). */
export const FULL_SPAN = X_LIMIT + 0.25;

/**
 * `span` is the half-width of the view in metres. A narrower view zooms in and follows the
 * cart, stopping at the ends of the track.
 */
export function sceneGeometry(width: number, height: number, span = FULL_SPAN, cartX = 0) {
  const margin = 34;
  const ppm = (width - 2 * margin) / (2 * span); // pixels per metre
  const centre = span >= FULL_SPAN ? 0 : Math.max(-(FULL_SPAN + 0.1 - span), Math.min(FULL_SPAN + 0.1 - span, cartX));
  const cx = (x: number) => width / 2 + (x - centre) * ppm;
  const trackY = height - 26;
  const wheelR = 0.07 * ppm;
  const cartW = 0.5 * ppm;
  const cartH = 0.26 * ppm;
  const pivotY = trackY - 2 * wheelR - cartH + 2;
  return { ppm, cx, trackY, wheelR, cartW, cartH, pivotY, poleLen: 2 * HALF_LENGTH * ppm };
}

export function CartPoleScene({
  state,
  width = 560,
  height = 250,
  push = 0,
  poleColor = C.ink,
  down = false,
  nudge = 0,
  ticks = true,
  span,
  label = "A cart on a track with a pole balanced on top",
  onPointerDown,
  children,
}: {
  state: State;
  width?: number;
  height?: number;
  /** −1 left, 0 none, +1 right: draws the push arrow */
  push?: number;
  poleColor?: string;
  /** the episode is over: the pole turns red */
  down?: boolean;
  /** −1 / +1 flashes a nudge arrow at the pole tip */
  nudge?: number;
  ticks?: boolean;
  /** half-width of the view in metres; narrower zooms in and follows the cart. Default: full track, zoomed on narrow screens */
  span?: number;
  label?: string;
  onPointerDown?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  children?: ReactNode | ((fontScale: number, height: number) => ReactNode);
}) {
  const [wrap, shown] = useWidth<HTMLDivElement>();
  const narrow = shown > 0 && shown < 480;
  const sp = span ?? (narrow ? 1.6 : FULL_SPAN);
  const [x, , angle] = state;
  const g0 = sceneGeometry(width, height, sp, x);
  const H = Math.max(height, Math.ceil(26 + 2 * g0.wheelR + g0.cartH + g0.poleLen + 84));
  const g = H === height ? g0 : sceneGeometry(width, H, sp, x);
  const zoomed = sp < FULL_SPAN;
  const fs = shown > 0 ? Math.max(1, Math.min(1.8, 440 / shown)) : 1;
  const px = g.cx(Math.max(-X_LIMIT - 0.3, Math.min(X_LIMIT + 0.3, x)));
  const tipX = px + g.poleLen * Math.sin(angle);
  const tipY = g.pivotY - g.poleLen * Math.cos(angle);
  const limL = { x: px - g.poleLen * 0.82 * Math.sin(ANGLE_LIMIT), y: g.pivotY - g.poleLen * 0.82 * Math.cos(ANGLE_LIMIT) };
  const limR = { x: px + g.poleLen * 0.82 * Math.sin(ANGLE_LIMIT), y: limL.y };
  const pole = down ? C.bad : poleColor;
  const arrowY = g.trackY - g.wheelR * 2 - g.cartH / 2;
  const arrowStart = px + push * (g.cartW / 2 + 6);
  const arrowEnd = arrowStart + push * 34;

  return (
    <div ref={wrap} className="w-full">
    <svg
      viewBox={`0 0 ${width} ${H}`}
      className="block w-full select-none"
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      style={onPointerDown ? { touchAction: "manipulation" } : undefined}
    >
      {/* the fail zones past each end of the track */}
      <rect x={Math.min(width, g.cx(-X_LIMIT - 3))} y={g.trackY - 4} width={Math.max(0, g.cx(-X_LIMIT) - g.cx(-X_LIMIT - 3))} height={8} fill={mix(C.b, 0.18)} />
      <rect x={g.cx(X_LIMIT)} y={g.trackY - 4} width={Math.max(0, g.cx(X_LIMIT + 3) - g.cx(X_LIMIT))} height={8} fill={mix(C.b, 0.18)} />
      <line x1={g.cx(-X_LIMIT)} x2={g.cx(X_LIMIT)} y1={g.trackY} y2={g.trackY} stroke={C.lineStrong} strokeWidth={2} />
      {[-X_LIMIT, X_LIMIT].map((e) => (
        <line key={e} x1={g.cx(e)} x2={g.cx(e)} y1={g.trackY - 12} y2={g.trackY + 6} stroke={C.b} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {zoomed &&
        Array.from({ length: 11 }, (_, i) => -2.5 + i * 0.5).map((m) => (
          <line key={m} x1={g.cx(m)} x2={g.cx(m)} y1={g.trackY} y2={g.trackY + (m % 1 === 0 ? 8 : 5)} stroke={C.lineStrong} strokeWidth={1.5} />
        ))}
      {ticks &&
        !zoomed &&
        [-2, -1, 0, 1, 2].map((m) => (
          <g key={m}>
            <line x1={g.cx(m)} x2={g.cx(m)} y1={g.trackY} y2={g.trackY + 5} stroke={C.lineStrong} />
            <text x={g.cx(m)} y={g.trackY + 18} textAnchor="middle" fontSize={11 * fs} fill={C.ink3} fontFamily={mono}>
              {m === 0 ? "0 m" : m}
            </text>
          </g>
        ))}

      {/* the ±12° limit */}
      <line x1={px} y1={g.pivotY} x2={limL.x} y2={limL.y} stroke={C.b} strokeOpacity={0.45} strokeDasharray="3 4" />
      <line x1={px} y1={g.pivotY} x2={limR.x} y2={limR.y} stroke={C.b} strokeOpacity={0.45} strokeDasharray="3 4" />

      {/* cart */}
      <rect
        x={px - g.cartW / 2}
        y={g.trackY - 2 * g.wheelR - g.cartH}
        width={g.cartW}
        height={g.cartH}
        rx={5}
        fill={C.surface3}
        stroke={C.ink2}
        strokeWidth={1.5}
      />
      {[-1, 1].map((s) => (
        <circle key={s} cx={px + s * g.cartW * 0.28} cy={g.trackY - g.wheelR} r={g.wheelR} fill={C.ink2} />
      ))}

      {/* push arrow */}
      {push !== 0 && (
        <g stroke={C.grad} fill={C.grad} strokeWidth={4} strokeLinecap="round">
          <line x1={arrowStart} y1={arrowY} x2={arrowEnd} y2={arrowY} />
          <path d={`M${arrowEnd + push * 8} ${arrowY} L${arrowEnd - push * 2} ${arrowY - 7} L${arrowEnd - push * 2} ${arrowY + 7} Z`} stroke="none" />
        </g>
      )}

      {/* pole */}
      <line x1={px} y1={g.pivotY} x2={tipX} y2={tipY} stroke={pole} strokeWidth={8} strokeLinecap="round" />
      <circle cx={px} cy={g.pivotY} r={5} fill={C.surface} stroke={C.ink2} strokeWidth={2} />

      {/* nudge flash */}
      {nudge !== 0 && (
        <g stroke={C.grad} fill={C.grad} strokeWidth={3.5} strokeLinecap="round">
          <line x1={tipX - nudge * 40} y1={tipY + 6} x2={tipX - nudge * 12} y2={tipY + 6} />
          <path d={`M${tipX - nudge * 4} ${tipY + 6} L${tipX - nudge * 14} ${tipY} L${tipX - nudge * 14} ${tipY + 12} Z`} stroke="none" />
        </g>
      )}
      {typeof children === "function" ? children(fs, H) : children}
    </svg>
    </div>
  );
}
