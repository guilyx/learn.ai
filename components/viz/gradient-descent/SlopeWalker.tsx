"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Axes,
  Legend,
  Readout,
  Slider,
  VizButton,
  VizFrame,
  clamp,
  lerp,
  scaleLinear,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useSvgDrag,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { W1_OPT, loss1, slope1 } from "./landscape";
import { Arrow, mono } from "./parts";

/**
 * A ball on the one-knob loss curve. The tangent line is the slope.
 * mode="slope": drag the ball and read the slope.
 * mode="descend": take steps of size −lr × slope, by hand or on autoplay.
 */

const W = 560;
const H = 330;
const M = { l: 54, r: 16, t: 18, b: 44 };
const WD: [number, number] = [0, 6];
const YD: [number, number] = [0, 6];

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

export function SlopeWalker({
  mode = "descend",
  lr: initialLr = 0.3,
  lrControl = false,
  start = 5.5,
}: {
  mode?: "slope" | "descend";
  lr?: number;
  lrControl?: boolean;
  start?: number;
}) {
  const w0 = Number(start);
  const descend = mode !== "slope";
  const [lr, setLr] = useState(Number(initialLr));
  const [trail, setTrail] = useState<number[]>([w0]);
  const [shown, setShown] = useState(w0);
  const [playing, setPlaying] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const inView = useInView(frame);
  const reduced = usePrefersReducedMotion();
  const uid = safe(useId());

  const x = scaleLinear(WD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);

  const w = trail[trail.length - 1];
  const steps = trail.length - 1;
  const s = slope1(w);
  const diverged = Math.abs(w - W1_OPT) > 4.5 || !Number.isFinite(w);
  const settled = !diverged && Math.abs(s) < 0.005;
  const next = w - lr * s;

  /* tween the ball towards the latest w */
  const tween = useRef<number | null>(null);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  useEffect(() => {
    if (tween.current !== null) cancelAnimationFrame(tween.current);
    const target = clamp(w, WD[0] - 0.5, WD[1] + 0.5);
    if (reduced) {
      setShown(target);
      return;
    }
    const from = shownRef.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 380);
      const e = 1 - Math.pow(1 - t, 3);
      setShown(lerp(from, target, e));
      tween.current = t < 1 ? requestAnimationFrame(tick) : null;
    };
    tween.current = requestAnimationFrame(tick);
    return () => {
      if (tween.current !== null) cancelAnimationFrame(tween.current);
    };
  }, [w, reduced]);

  const step = () => setTrail((t) => [...t, t[t.length - 1] - lr * slope1(t[t.length - 1])]);
  const reset = (to = w0) => {
    setPlaying(false);
    setTrail([to]);
  };

  /* autoplay */
  const acc = useRef(0);
  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      if (acc.current < 0.7) return;
      acc.current = 0;
      if (settled || diverged || steps >= 60) {
        setPlaying(false);
        return;
      }
      step();
    },
    playing && inView,
  );

  const { handlers, dragging } = useSvgDrag(svg, (p) => {
    if (playing) return;
    const v = clamp(x.invert(p.x), WD[0] + 0.05, WD[1] - 0.05);
    setTrail([v]);
    setShown(v);
  });

  const curve = Array.from({ length: 121 }, (_, i) => {
    const wv = WD[0] + (i / 120) * (WD[1] - WD[0]);
    return `${i ? "L" : "M"}${x(wv).toFixed(1)} ${y(loss1(wv)).toFixed(1)}`;
  }).join(" ");

  const sw = clamp(shown, WD[0], WD[1]);
  const ss = slope1(sw);
  const off = shown < WD[0] || shown > WD[1];
  const tan = (dw: number) => ({ px: x(sw + dw), py: y(loss1(sw) + ss * dw) });
  const t1 = tan(-0.9);
  const t2 = tan(0.9);
  const baseY = y(0) - 14;

  return (
    <VizFrame
      title={descend ? "Follow the slope downhill" : "The slope at a point"}
      hint={descend ? (playing ? "Watch it settle" : "Take a step") : "Drag the ball"}
      readouts={
        <>
          <Readout label="w" value={w.toFixed(3)} color={C.signal} />
          <Readout label="loss" value={Number.isFinite(loss1(w)) ? loss1(w).toFixed(3) : "∞"} color={C.b} />
          <Readout label="slope" value={`${s >= 0 ? "+" : "−"}${Math.abs(s).toFixed(2)}`} color={C.gradInk} big />
          {descend && <Readout label="steps" value={String(steps)} color={C.ink2} />}
          {descend && !lrControl && <Readout label="learning rate" value={String(lr)} color={C.ink2} />}
        </>
      }
      controls={
        descend ? (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <VizButton variant="primary" onClick={step} disabled={playing || diverged}>
                Take a step
              </VizButton>
              <VizButton onClick={() => setPlaying((p) => !p)} disabled={diverged || settled}>
                {playing ? "Pause" : "Play"}
              </VizButton>
              <VizButton onClick={() => reset()}>Reset</VizButton>
            </div>
            {lrControl && (
              <Slider
                label="learning rate"
                value={lr}
                min={0.05}
                max={2}
                step={0.05}
                onChange={(v) => {
                  setLr(v);
                  reset(trail[0]);
                }}
                format={(v) => v.toFixed(2)}
                color={C.grad}
              />
            )}
          </>
        ) : undefined
      }
      caption={
        descend
          ? diverged
            ? "It flew off. Each step overshot by more than the last, so the loss grew instead of shrinking."
            : settled
              ? `Settled at the bottom after ${steps} steps. The slope there is zero, so the steps have shrunk to nothing.`
              : "Each step moves w by −(learning rate × slope). A steep slope means a big step, a gentle slope a small one. Tap the plot to start somewhere else."
          : "The short straight line touches the curve at the ball. Its steepness is the slope. Positive slope: the loss rises to the right, so downhill is to the left."
      }
    >
      <div ref={frame}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          role="img"
          aria-label="A ball on the loss curve with the slope drawn at its position"
          {...handlers}
          style={{ touchAction: "pan-y", cursor: playing ? "default" : dragging ? "grabbing" : "ew-resize" }}
        >
          <defs>
            <clipPath id={uid}>
              <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
            </clipPath>
          </defs>
          <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="transparent" />
          <Axes x={x} y={y} xLabel="w (slope of the line)" yLabel="loss" yTicks={[0, 2, 4, 6]} />
          <g clipPath={`url(#${uid})`}>
            <path d={curve} fill="none" stroke={C.b} strokeWidth={2.5} />

            {/* where it has been */}
            {descend &&
              trail.slice(0, -1).map((tw, i) => {
                const nw = trail[i + 1];
                const age = trail.length - 1 - i;
                return (
                  <g key={i} opacity={Math.max(0.2, 1 - age * 0.12)}>
                    <line x1={x(tw)} y1={y(loss1(tw))} x2={x(nw)} y2={y(loss1(nw))} stroke={C.signal} strokeOpacity={0.45} strokeDasharray="3 4" />
                    <circle cx={x(tw)} cy={y(loss1(tw))} r={3.5} fill={C.signal} />
                  </g>
                );
              })}

            {/* the slope */}
            {!off && <line x1={t1.px} y1={t1.py} x2={t2.px} y2={t2.py} stroke={C.grad} strokeWidth={2.5} strokeLinecap="round" />}
          </g>

          {/* next step, drawn along the bottom */}
          {descend && !diverged && !settled && !off && Math.abs(next - w) > 0.004 && (
            <g>
              <Arrow x1={x(clamp(w, WD[0], WD[1]))} y1={baseY} x2={x(clamp(next, WD[0], WD[1]))} y2={baseY} color={C.signal} width={2} />
              <text x={(x(clamp(w, WD[0], WD[1])) + x(clamp(next, WD[0], WD[1]))) / 2} y={baseY - 8} textAnchor="middle" fontSize={10.5} fill={C.signal} fontFamily={mono}>
                next step
              </text>
            </g>
          )}
          {!descend && Math.abs(ss) > 0.02 && (
            <g>
              <Arrow x1={x(sw)} y1={baseY} x2={x(sw) + (ss > 0 ? 44 : -44)} y2={baseY} color={C.grad} width={2} />
              <text x={x(sw) + (ss > 0 ? 50 : -50)} y={baseY + 4} textAnchor={ss > 0 ? "start" : "end"} fontSize={10.5} fill={C.gradInk} fontFamily={mono}>
                uphill
              </text>
              <Arrow x1={x(sw)} y1={baseY - 22} x2={x(sw) + (ss > 0 ? -44 : 44)} y2={baseY - 22} color={C.signal} width={2} />
              <text x={x(sw) + (ss > 0 ? -50 : 50)} y={baseY - 18} textAnchor={ss > 0 ? "end" : "start"} fontSize={10.5} fill={C.signal} fontFamily={mono}>
                downhill
              </text>
            </g>
          )}

          {/* the ball */}
          {off ? (
            <text x={shown < WD[0] ? M.l + 8 : W - M.r - 8} y={M.t + 14} textAnchor={shown < WD[0] ? "start" : "end"} fontSize={12} fill={C.bad} fontFamily={mono}>
              {shown < WD[0] ? "← off the chart" : "off the chart →"}
            </text>
          ) : (
            <g transform={`translate(${x(sw)} ${y(loss1(sw))})`} pointerEvents="none">
              <circle r={dragging ? 12 : 10} fill={C.signal} stroke={C.bg} strokeWidth={3} />
            </g>
          )}
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.b, label: "loss for each w", shape: "line" },
            { color: C.grad, label: "slope (tangent)", shape: "line" },
            { color: C.signal, label: "the model's current w" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
