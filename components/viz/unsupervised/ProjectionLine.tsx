"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView, usePrefersReducedMotion, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { SCORES } from "./scores";
import { pct } from "./parts";

/**
 * Drop every point onto a line through the middle of the cloud. Turn the line
 * and watch how spread out the shadows are. The best line is the first principal component.
 */

const W = 560;
const H = 390;
const M = { l: 60, r: 16, t: 14, b: 56 };
const SH = 52; // the 1D strip underneath
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;
const XD: [number, number] = [10, 100];
const K = PW / (XD[1] - XD[0]);
const YD: [number, number] = [50 - PH / K / 2, 50 + PH / K / 2];

const n = SCORES.length;
const MEAN = { x: SCORES.reduce((s, p) => s + p[0], 0) / n, y: SCORES.reduce((s, p) => s + p[1], 0) / n };
const CEN = SCORES.map(([a, b]) => ({ x: a - MEAN.x, y: b - MEAN.y }));
const VX = CEN.reduce((s, p) => s + p.x * p.x, 0) / n;
const VY = CEN.reduce((s, p) => s + p.y * p.y, 0) / n;
const CXY = CEN.reduce((s, p) => s + p.x * p.y, 0) / n;
const TOTAL = VX + VY;
/** angle of the first principal component, in degrees in [0, 180) */
const BEST = ((((0.5 * Math.atan2(2 * CXY, VX - VY)) * 180) / Math.PI) + 180) % 180;

const spreadAt = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return VX * c * c + 2 * CXY * c * s + VY * s * s;
};

export function ProjectionLine({ initialAngle = 0, showBest = true }: { initialAngle?: number; showBest?: boolean }) {
  const [angle, setAngle] = useState(Number(initialAngle));
  const [goal, setGoal] = useState<number | null>(null);
  const [second, setSecond] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();
  const clip = `proj-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);

  const { handlers, dragging } = useSvgDrag(svg, (p) => {
    setGoal(null);
    const dx = x.invert(p.x) - MEAN.x;
    const dy = y.invert(p.y) - MEAN.y;
    if (Math.hypot(dx, dy) < 2) return;
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    setAngle(((a % 180) + 180) % 180);
  });

  useAnimationFrame(
    (dt) => {
      if (goal === null) return;
      let diff = goal - angle;
      if (diff > 90) diff -= 180;
      if (diff < -90) diff += 180;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 90);
      if (Math.abs(diff) < 0.05) {
        setAngle(goal);
        setGoal(null);
      } else setAngle((((angle + step) % 180) + 180) % 180);
    },
    goal !== null && inView,
  );

  const findBest = () => {
    if (reduced) setAngle(BEST);
    else setGoal(BEST);
  };

  const rad = (angle * Math.PI) / 180;
  const d = { x: Math.cos(rad), y: Math.sin(rad) };
  const ts = useMemo(() => CEN.map((p) => p.x * d.x + p.y * d.y), [d.x, d.y]);
  const spread = ts.reduce((s, t) => s + t * t, 0) / n;
  const share = spread / TOTAL;
  const atBest = Math.abs(((angle - BEST + 270) % 180) - 90) < 0.5;

  const end = (r: number, dir = d) => ({ x: x(MEAN.x + dir.x * r), y: y(MEAN.y + dir.y * r) });
  const a0 = end(-75);
  const a1 = end(75);
  // handles sit just inside the plot, wherever the line leaves it
  const reach = (sign: 1 | -1) => {
    const lim = (v: number, dv: number, lo: number, hi: number) => (dv === 0 ? Infinity : dv * sign > 0 ? (hi - v) / Math.abs(dv) : (v - lo) / Math.abs(dv));
    return Math.min(lim(MEAN.x, d.x, XD[0], XD[1]), lim(MEAN.y, d.y, YD[0], YD[1]), 60) - 5;
  };
  const h1 = end(reach(1));
  const h0 = end(-reach(-1));
  const perp = { x: -d.y, y: d.x };

  // the strip: shadows laid out flat
  const sx = scaleLinear([-50, 50], [M.l, W - M.r]);
  const sd = Math.sqrt(spread);

  return (
    <VizFrame
      title="Squash two numbers into one"
      hint="Drag a handle to turn the line"
      readouts={
        <>
          <Readout label="angle" value={`${Math.round(angle)}°`} />
          <Readout label="spread along the line" value={spread.toFixed(0)} color={C.signal} />
          <Readout label="share of the total spread kept" value={pct(share)} color={atBest ? C.good : C.signal} big />
          {second && <Readout label="perpendicular keeps" value={pct(1 - share)} color={C.violet} />}
        </>
      }
      controls={
        <div className="flex flex-wrap items-center gap-2">
          {showBest && (
            <VizButton variant="primary" onClick={findBest} disabled={atBest}>
              Find the best direction
            </VizButton>
          )}
          <VizButton onClick={() => setSecond((s) => !s)} variant={second ? "primary" : "ghost"}>
            {second ? "Hide" : "Show"} the perpendicular direction
          </VizButton>
        </div>
      }
      caption={`Total spread of the marks: ${TOTAL.toFixed(0)} (maths ${VX.toFixed(0)} + physics ${VY.toFixed(0)}). Spread here is the average squared distance from the middle.`}
    >
      <div ref={wrap}>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Points projected onto a line you can rotate">
          <Axes x={x} y={y} xLabel="maths mark" yLabel="physics mark" />
          <clipPath id={clip}>
            <rect x={M.l} y={M.t} width={PW} height={PH} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {second && (
              <line x1={end(-75, perp).x} y1={end(-75, perp).y} x2={end(75, perp).x} y2={end(75, perp).y} stroke={C.violet} strokeWidth={2} strokeDasharray="6 5" />
            )}
            {CEN.map((p, i) => {
              const s = end(ts[i]);
              return <line key={`c${i}`} x1={x(SCORES[i][0])} y1={y(SCORES[i][1])} x2={s.x} y2={s.y} stroke={C.ink3} strokeOpacity={0.45} strokeWidth={1} />;
            })}
            <line x1={a0.x} y1={a0.y} x2={a1.x} y2={a1.y} stroke={C.signal} strokeWidth={2.5} />
            {SCORES.map(([a, b], i) => (
              <circle key={i} cx={x(a)} cy={y(b)} r={5} fill={C.a} stroke={C.surface} strokeWidth={1.4} />
            ))}
            {ts.map((t, i) => {
              const s = end(t);
              return <circle key={`s${i}`} cx={s.x} cy={s.y} r={3.2} fill={C.signal} />;
            })}
          </g>
          {[h0, h1].map((h, i) => (
            <g key={`h${i}`} transform={`translate(${h.x} ${h.y})`} {...handlers}>
              <circle r={20} fill="transparent" />
              <circle r={dragging ? 11 : 9} fill={C.bg} stroke={C.signal} strokeWidth={3} />
            </g>
          ))}

        </svg>
        <p className="px-5 text-xs text-ink-2">The shadows, laid out flat. Band: one standard deviation each side of the middle.</p>
        <svg viewBox={`0 0 ${W} ${SH}`} className="w-full" role="img" aria-label={`The projected values on a number line, with spread ${spread.toFixed(0)}`}>
          <rect x={sx(-sd)} y={8} width={sx(sd) - sx(-sd)} height={36} fill={mix(C.grad, 0.25)} rx={4} />
          <line x1={M.l} x2={W - M.r} y1={26} y2={26} stroke={C.lineStrong} />
          <line x1={sx(0)} x2={sx(0)} y1={12} y2={40} stroke={C.ink3} />
          {ts.map((t, i) => (
            <circle key={i} cx={sx(Math.max(-50, Math.min(50, t)))} cy={26} r={5} fill={C.signal} fillOpacity={0.7} />
          ))}
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "a student" },
            { color: C.signal, label: "their shadow on the line" },
            ...(second ? [{ color: C.violet, label: "perpendicular direction", shape: "line" as const }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}

/** For checking the lesson text: the best angle and the share of spread it keeps. */
export const PROJECTION_FACTS = { best: BEST, bestShare: spreadAt(BEST) / TOTAL, total: TOTAL, maths: spreadAt(0) / TOTAL, diagonal: spreadAt(45) / TOTAL };
