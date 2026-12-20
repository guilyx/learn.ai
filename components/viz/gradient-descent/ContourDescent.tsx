"use client";

import { useId, useRef, useState } from "react";
import {
  Legend,
  Readout,
  Segmented,
  Slider,
  VizButton,
  VizFrame,
  clamp,
  scaleLinear,
  useAnimationFrame,
  useInView,
  useSvgDrag,
} from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { RAW, RAW_BOWL, STANDARD, STANDARD_BOWL, grad, loss, type Bowl, type Data } from "./landscape";
import { Arrow, ContourMap, equalAspectB, mono } from "./parts";

/**
 * Gradient descent on the (w, b) map. Tap to choose a start, then step or play.
 * The solid arrow is the gradient (uphill); the dashed arrow is the next step.
 * "Standardised" rescales the sizes, which turns the long valley into a round bowl.
 */

type Space = "raw" | "standard";

const W = 560;
const H = 400;
const M = { l: 56, r: 16, t: 16, b: 46 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;
const MAX_STEPS = 400;

const SPACES: Record<Space, { data: Data; bowl: Bowl; wd: [number, number]; bd: [number, number]; start: { w: number; b: number } }> = {
  raw: { data: RAW, bowl: RAW_BOWL, wd: [0, 6], bd: equalAspectB([0, 6], PW, PH, 0.35), start: { w: 1.2, b: -0.8 } },
  standard: { data: STANDARD, bowl: STANDARD_BOWL, wd: [-1.5, 3], bd: equalAspectB([-1.5, 3], PW, PH, 2.6), start: { w: -1.2, b: 1.4 } },
};

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");
const sig = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;

export function ContourDescent({
  lr: initialLr = 0.5,
  scaling = false,
  parts: initialParts = false,
}: {
  lr?: number;
  scaling?: boolean;
  parts?: boolean;
}) {
  const [space, setSpace] = useState<Space>("raw");
  const [lr, setLr] = useState(Number(initialLr));
  const [path, setPath] = useState([SPACES.raw.start]);
  const [playing, setPlaying] = useState(false);
  const [parts, setParts] = useState(Boolean(initialParts));
  const svg = useRef<SVGSVGElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const inView = useInView(frame);
  const uid = safe(useId());

  const S = SPACES[space];
  const x = scaleLinear(S.wd, [M.l, W - M.r]);
  const y = scaleLinear(S.bd, [H - M.b, M.t]);

  const cur = path[path.length - 1];
  const L = loss(cur.w, cur.b, S.data);
  const [gw, gb] = grad(cur.w, cur.b, S.data);
  const steps = path.length - 1;
  const diverged = !Number.isFinite(L) || Math.hypot(cur.w - S.bowl.opt.w, cur.b - S.bowl.opt.b) > 40;
  const arrived = !diverged && L <= S.bowl.lmin * 1.01;
  const done = diverged || arrived || steps >= MAX_STEPS;

  const step = () =>
    setPath((p) => {
      const c = p[p.length - 1];
      const [dw, db] = grad(c.w, c.b, S.data);
      return [...p, { w: c.w - lr * dw, b: c.b - lr * db }];
    });

  const acc = useRef(0);
  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      if (acc.current < 0.12) return;
      acc.current = 0;
      if (done) setPlaying(false);
      else step();
    },
    playing && inView,
  );

  const { handlers, dragging } = useSvgDrag(svg, (p) => {
    setPlaying(false);
    setPath([{ w: clamp(x.invert(p.x), S.wd[0], S.wd[1]), b: clamp(y.invert(p.y), S.bd[0], S.bd[1]) }]);
  });

  const switchSpace = (s: Space) => {
    setSpace(s);
    setPlaying(false);
    setPath([SPACES[s].start]);
  };

  // gradient arrow, drawn at a readable length (direction is exact)
  const gLen = Math.hypot(gw, gb);
  const arrowPx = gLen < 1e-4 ? 0 : clamp(gLen * 9, 16, 110);
  const ux = gLen ? gw / gLen : 0;
  const uy = gLen ? gb / gLen : 0;
  const cx0 = x(cur.w);
  const cy0 = y(cur.b);
  const inside = cur.w >= S.wd[0] && cur.w <= S.wd[1] && cur.b >= S.bd[0] && cur.b <= S.bd[1];
  const nxt = { w: cur.w - lr * gw, b: cur.b - lr * gb };
  const partScale = arrowPx / (gLen || 1);

  return (
    <VizFrame
      title="Gradient descent with two knobs"
      hint={playing ? "Descending" : "Tap the map to pick a start"}
      readouts={
        <>
          <Readout label="steps" value={String(steps)} color={C.ink} />
          <Readout label="loss" value={Number.isFinite(L) ? L.toFixed(4) : "∞"} color={C.b} big />
          <Readout label="gradient (w, b)" value={Number.isFinite(gLen) && gLen < 1e6 ? `${sig(gw)}, ${sig(gb)}` : "huge"} color={C.gradInk} />
        </>
      }
      controls={
        <>
          <Slider
            label="learning rate"
            value={lr}
            min={0.02}
            max={0.7}
            step={0.01}
            onChange={(v) => {
              setLr(v);
              setPlaying(false);
              setPath((p) => [p[0]]);
            }}
            format={(v) => v.toFixed(2)}
            color={C.grad}
          />
          {scaling ? (
            <Segmented
              label="Sizes"
              value={space}
              onChange={switchSpace}
              options={[
                { value: "raw", label: "As measured" },
                { value: "standard", label: "Standardised" },
              ]}
            />
          ) : (
            <Segmented
              label="Show"
              value={parts ? "parts" : "arrow"}
              onChange={(v) => setParts(v === "parts")}
              options={[
                { value: "arrow", label: "Gradient" },
                { value: "parts", label: "Gradient + its two slopes" },
              ]}
            />
          )}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <VizButton variant="primary" onClick={() => setPlaying((p) => !p)} disabled={done && !playing}>
              {playing ? "Pause" : "Play"}
            </VizButton>
            <VizButton onClick={step} disabled={playing || done}>
              One step
            </VizButton>
            <VizButton
              onClick={() => {
                setPlaying(false);
                setPath([path[0]]);
              }}
            >
              Back to start
            </VizButton>
          </div>
        </>
      }
      caption={
        diverged
          ? "It blew up. The learning rate is too big for the steepest direction of the valley, so every step overshoots further."
          : arrived
            ? `Reached the bottom (within 1% of the lowest loss) in ${steps} steps.`
            : space === "standard"
              ? "With standardised sizes the contours are circles, so the gradient points straight at the bottom."
              : "The solid arrow is the gradient: the steepest way uphill. Each step goes the opposite way, scaled by the learning rate (dashed arrow)."
      }
    >
      <div ref={frame}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          role="img"
          aria-label="Contour map of the loss with the path taken by gradient descent"
          {...handlers}
          style={{ touchAction: "none", cursor: dragging ? "grabbing" : "crosshair" }}
        >
          <defs>
            <clipPath id={uid}>
              <rect x={M.l} y={M.t} width={PW} height={PH} />
            </clipPath>
          </defs>
          <ContourMap key={space} x={x} y={y} bowl={S.bowl} data={S.data} clipId={uid} />

          <g clipPath={`url(#${uid})`} pointerEvents="none">
            <path
              d={path.map((p, i) => `${i ? "L" : "M"}${x(clamp(p.w, -1e3, 1e3)).toFixed(1)} ${y(clamp(p.b, -1e3, 1e3)).toFixed(1)}`).join(" ")}
              fill="none"
              stroke={C.signal}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {path.length < 160 && path.slice(1, -1).map((p, i) => <circle key={i} cx={x(p.w)} cy={y(p.b)} r={2.6} fill={C.signal} />)}
            <circle cx={x(path[0].w)} cy={y(path[0].b)} r={6} fill={C.bg} stroke={C.ink} strokeWidth={2} />

            {inside && !done && (
              <>
                <Arrow x1={cx0} y1={cy0} x2={x(nxt.w)} y2={y(nxt.b)} color={C.signal} width={2} dashed />
                {parts && (
                  <>
                    <Arrow x1={cx0} y1={cy0} x2={cx0 + gw * partScale} y2={cy0} color={C.grad} width={1.8} dashed />
                    <Arrow x1={cx0} y1={cy0} x2={cx0} y2={cy0 - gb * partScale} color={C.grad} width={1.8} dashed />
                    <text x={cx0 + gw * partScale + (gw > 0 ? 6 : -6)} y={cy0 + 4} textAnchor={gw > 0 ? "start" : "end"} fontSize={11} fill={C.gradInk} fontFamily={mono}>
                      w-slope
                    </text>
                    <text x={cx0 + 6} y={cy0 - gb * partScale + (gb > 0 ? -4 : 12)} fontSize={11} fill={C.gradInk} fontFamily={mono}>
                      b-slope
                    </text>
                  </>
                )}
                {arrowPx > 0 && (
                  <>
                    <Arrow x1={cx0} y1={cy0} x2={cx0 + ux * arrowPx} y2={cy0 - uy * arrowPx} color={C.grad} width={2.8} head={10} />
                    {!parts && (
                      <text x={cx0 + ux * (arrowPx + 10)} y={cy0 - uy * (arrowPx + 10) + 4} textAnchor={ux >= 0 ? "start" : "end"} fontSize={11} fill={C.gradInk} fontFamily={mono}>
                        gradient
                      </text>
                    )}
                  </>
                )}
              </>
            )}
            {inside && <circle cx={cx0} cy={cy0} r={6.5} fill={C.signal} stroke={C.bg} strokeWidth={2.5} />}
          </g>
          {!inside && (
            <text x={W / 2} y={M.t + 22} textAnchor="middle" fontSize={12} fill={C.bad} fontFamily={mono}>
              off the map
            </text>
          )}
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.signal, label: "path of (w, b)", shape: "line" },
            { color: C.grad, label: "gradient (uphill)", shape: "line" },
            { color: C.signal, label: "lowest point (ring)" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
