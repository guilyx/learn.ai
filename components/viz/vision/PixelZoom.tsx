"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Readout,
  Segmented,
  Slider,
  VizButton,
  VizFrame,
  clamp,
  svgPoint,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { grey, inkOn, smiley, type Grid } from "./images";

/**
 * A 16×16 greyscale picture. Zoom in until every pixel shows its number,
 * drag to look around, or switch to Paint and change the numbers yourself.
 */

const W = 560;
const H = 340;
const N = 16;
const S_MIN = 13;
const S_MAX = 78;
const cellSize = (t: number) => S_MIN * Math.pow(S_MAX / S_MIN, t);

type Mode = "look" | "paint";

export function PixelZoom({ startZoom = 0 }: { startZoom?: number }) {
  const original = useMemo(() => smiley(N), []);
  const [img, setImg] = useState<Grid>(original);
  const [t, setT] = useState(clamp(Number(startZoom), 0, 1));
  const [focus, setFocus] = useState({ x: 5.2, y: 5.6 });
  const [mode, setMode] = useState<Mode>("look");
  const [brush, setBrush] = useState(255);
  const [picked, setPicked] = useState<{ r: number; c: number } | null>({ r: 5, c: 4 });
  const [tween, setTween] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();
  const gesture = useRef<{ x: number; y: number; fx: number; fy: number; moved: boolean } | null>(null);

  const s = cellSize(t);
  // keep the picture on screen: centre it when it fits, otherwise clamp the view
  const fit = (f: number, half: number) => (N * s <= 2 * half ? N / 2 : clamp(f, half / s, N - half / s));
  const fx = fit(focus.x, W / 2);
  const fy = fit(focus.y, H / 2);
  const X = (c: number) => W / 2 + (c - fx) * s;
  const Y = (r: number) => H / 2 + (r - fy) * s;

  useAnimationFrame(
    (dt) => {
      if (tween === null) return;
      const dir = Math.sign(tween - t);
      const next = t + dir * dt * 0.7;
      if ((dir > 0 && next >= tween) || (dir < 0 && next <= tween) || dir === 0) {
        setT(tween);
        setTween(null);
      } else setT(next);
    },
    tween !== null && inView,
  );

  const zoomTo = (goal: number) => {
    if (reduced) setT(goal);
    else setTween(goal);
  };

  const cellAt = (e: { clientX: number; clientY: number }) => {
    if (!svg.current) return null;
    const p = svgPoint(svg.current, e);
    const c = Math.floor(fx + (p.x - W / 2) / s);
    const r = Math.floor(fy + (p.y - H / 2) / s);
    if (r < 0 || r >= N || c < 0 || c >= N) return null;
    return { r, c };
  };

  const paint = (e: { clientX: number; clientY: number }) => {
    const cell = cellAt(e);
    if (!cell) return;
    setPicked(cell);
    setImg((g) => {
      if (g[cell.r][cell.c] === brush) return g;
      const next = g.map((row) => row.slice());
      next[cell.r][cell.c] = brush;
      return next;
    });
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setTween(null);
    if (mode === "paint") {
      gesture.current = { x: 0, y: 0, fx, fy, moved: true };
      paint(e);
      return;
    }
    const p = svgPoint(svg.current, e);
    gesture.current = { x: p.x, y: p.y, fx, fy, moved: false };
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || !svg.current) return;
    if (mode === "paint") {
      paint(e);
      return;
    }
    const p = svgPoint(svg.current, e);
    if (Math.hypot(p.x - g.x, p.y - g.y) > 4) g.moved = true;
    setFocus({ x: g.fx - (p.x - g.x) / s, y: g.fy - (p.y - g.y) / s });
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (g && !g.moved && mode === "look") {
      const cell = cellAt(e);
      if (cell) setPicked(cell);
    }
  };

  const gap = clamp((s - 22) / 22, 0, 1) * 2.5;
  const numOpacity = clamp((s - 28) / 14, 0, 1);
  const fontSize = Math.min(19, s * 0.3);
  const pickedVal = picked ? img[picked.r][picked.c] : null;

  return (
    <VizFrame
      title="Zoom into a picture"
      hint={mode === "look" ? "Zoom, drag, tap a pixel" : "Drag to paint"}
      readouts={
        <>
          <Readout label="size" value={`${N} × ${N} = ${N * N} numbers`} color={C.a} />
          {picked && (
            <Readout label={`pixel at row ${picked.r}, column ${picked.c}`} value={pickedVal} color={C.ink} big />
          )}
        </>
      }
      controls={
        <>
          <div className="flex items-end gap-3">
            <Slider
              className="flex-1"
              label="Zoom"
              value={t}
              min={0}
              max={1}
              step={0.005}
              onChange={(v) => {
                setTween(null);
                setT(v);
              }}
              color={C.a}
              format={(v) => `×${(cellSize(v) / S_MIN).toFixed(1)}`}
            />
            <VizButton onClick={() => zoomTo(t > 0.5 ? 0 : 1)}>{t > 0.5 ? "Zoom out" : "Zoom in"}</VizButton>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Segmented
              label="Mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "look", label: "Look" },
                { value: "paint", label: "Paint" },
              ]}
            />
            {mode === "paint" && (
              <Segmented
                label="Brush"
                value={brush}
                onChange={setBrush}
                options={[
                  { value: 255, label: "255" },
                  { value: 128, label: "128" },
                  { value: 0, label: "0" },
                ]}
              />
            )}
            <VizButton onClick={() => setImg(original)} disabled={img === original}>
              Reset
            </VizButton>
          </div>
        </>
      }
      caption="Each little square is a pixel, and each pixel is one number: 0 is black, 255 is white, everything in between is a shade of grey."
    >
      <div ref={wrap}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          style={{ touchAction: "none", cursor: mode === "paint" ? "crosshair" : "grab", background: C.bg }}
          role="img"
          aria-label="A 16 by 16 pixel smiley face; zoom in to see each pixel's number"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => (gesture.current = null)}
        >
          {img.map((row, r) =>
            row.map((v, c) => {
              const x = X(c);
              const y = Y(r);
              if (x + s < 0 || x > W || y + s < 0 || y > H) return null;
              return (
                <g key={`${r}-${c}`}>
                  <rect x={x + gap / 2} y={y + gap / 2} width={s - gap} height={s - gap} rx={gap} fill={grey(v)} shapeRendering={gap ? undefined : "crispEdges"} />
                  {numOpacity > 0 && (
                    <text
                      x={x + s / 2}
                      y={y + s / 2 + fontSize * 0.35}
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontFamily="var(--font-geist-mono), monospace"
                      fontWeight={600}
                      fill={inkOn(v)}
                      opacity={numOpacity}
                    >
                      {v}
                    </text>
                  )}
                </g>
              );
            }),
          )}
          {picked && (
            <rect
              x={X(picked.c) + 1}
              y={Y(picked.r) + 1}
              width={s - 2}
              height={s - 2}
              rx={Math.max(1, gap)}
              fill="none"
              stroke={C.a}
              strokeWidth={s > 20 ? 2.5 : 1.5}
            />
          )}
        </svg>
      </div>
    </VizFrame>
  );
}
