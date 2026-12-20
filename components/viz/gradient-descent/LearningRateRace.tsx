"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Axes, Legend, Readout, VizButton, VizFrame, scaleLinear, useAnimationFrame, useInView } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { L1_MIN, loss1, slope1 } from "./landscape";
import { mono } from "./parts";

/**
 * Three balls, one curve, three learning rates. They all start at the same w
 * and take steps together. Below: the loss after each step, on a log scale.
 */

const LANES = [
  { lr: 0.1, name: "too small", color: C.violet },
  { lr: 0.6, name: "about right", color: C.signal },
  { lr: 1.7, name: "too big", color: C.b },
];

const W = 560;
const LH = 200;
const LW = 168;
const GAP = 14;
const PAD = 12;
const TOP = 8;
const SH = LH + TOP * 2;
const LM = { l: 8, r: 8, t: 30 + TOP, b: 30 + TOP };
const WD: [number, number] = [-0.5, 6.5];
const YD: [number, number] = [0, 7.6];

const CH = 210;
const CM = { l: 54, r: 16, t: 16, b: 40 };
const LOG_LO = Math.log10(0.02);
const LOG_HI = Math.log10(20);

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

export function LearningRateRace({ start = 1, maxSteps = 20 }: { start?: number; maxSteps?: number }) {
  const n = Number(maxSteps);
  const w0 = Number(start);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const inView = useInView(frame);
  const uid = safe(useId());

  const trajs = useMemo(
    () =>
      LANES.map(({ lr }) => {
        const out = [w0];
        for (let i = 0; i < n; i++) out.push(out[i] - lr * slope1(out[i]));
        return out;
      }),
    [w0, n],
  );

  const acc = useRef(0);
  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      if (acc.current < 0.6) return;
      acc.current = 0;
      if (k >= n) setPlaying(false);
      else setK(k + 1);
    },
    playing && inView,
  );
  const play = () => {
    if (k >= n) {
      setK(0);
      setPlaying(true);
    } else setPlaying((p) => !p);
  };

  const laneX = (i: number) => PAD + i * (LW + GAP);
  const lx = (i: number) => scaleLinear(WD, [laneX(i) + LM.l, laneX(i) + LW - LM.r]);
  const ly = scaleLinear(YD, [SH - LM.b, LM.t]);
  const curvePts = Array.from({ length: 71 }, (_, i) => WD[0] + (i / 70) * (WD[1] - WD[0]));

  const cx = scaleLinear([0, n], [CM.l, W - CM.r]);
  const cy = scaleLinear([LOG_LO, LOG_HI], [CH - CM.b, CM.t]);
  const ly10 = (v: number) => cy(Math.min(LOG_HI + 0.5, Math.max(LOG_LO, Math.log10(v))));

  return (
    <VizFrame
      title="Three learning rates, one race"
      hint={playing ? "Racing" : "Press play"}
      readouts={<Readout label="step" value={`${k} / ${n}`} color={C.ink} />}
      controls={
        <div className="flex flex-wrap gap-2">
          <VizButton variant="primary" onClick={play}>
            {playing ? "Pause" : k >= n ? "Replay" : "Play"}
          </VizButton>
          <VizButton onClick={() => setK((v) => Math.min(n, v + 1))} disabled={playing || k >= n}>
            One step
          </VizButton>
          <VizButton
            onClick={() => {
              setPlaying(false);
              setK(0);
            }}
          >
            Reset
          </VizButton>
        </div>
      }
      caption="Same curve, same starting point, same rule. Only the learning rate differs. The lower chart tracks each ball's loss after every step."
    >
      <div ref={frame}>
        <svg viewBox={`0 0 ${W} ${SH}`} className="w-full select-none" role="img" aria-label="Three balls rolling on the same loss curve with different learning rates">
          {LANES.map((lane, i) => {
            const x = lx(i);
            const traj = trajs[i].slice(0, k + 1);
            const cur = traj[traj.length - 1];
            const off = cur < WD[0] || cur > WD[1];
            const clipId = `${uid}l${i}`;
            return (
              <g key={i}>
                <defs>
                  <clipPath id={clipId}>
                    <rect x={x(WD[0])} y={LM.t - 6} width={x(WD[1]) - x(WD[0])} height={SH - LM.t - LM.b + 6} />
                  </clipPath>
                </defs>
                <rect x={laneX(i)} y={TOP} width={LW} height={LH} rx={14} fill={C.surface2} />
                <text x={laneX(i) + LW / 2} y={TOP + 19} textAnchor="middle" fontSize={11.5} fill={lane.color} fontFamily={mono}>
                  lr {lane.lr} · {lane.name}
                </text>
                <g clipPath={`url(#${clipId})`}>
                  <path
                    d={curvePts.map((wv, j) => `${j ? "L" : "M"}${x(wv).toFixed(1)} ${ly(loss1(wv)).toFixed(1)}`).join(" ")}
                    fill="none"
                    stroke={C.b}
                    strokeOpacity={0.55}
                    strokeWidth={1.8}
                  />
                  {traj.slice(0, -1).map((tw, j) => (
                    <g key={j}>
                      <line x1={x(tw)} y1={ly(loss1(tw))} x2={x(traj[j + 1])} y2={ly(loss1(traj[j + 1]))} stroke={lane.color} strokeOpacity={0.5} strokeDasharray="2 3" />
                      <circle cx={x(tw)} cy={ly(loss1(tw))} r={2.5} fill={lane.color} opacity={0.6} />
                    </g>
                  ))}
                  {!off && <circle cx={x(cur)} cy={ly(loss1(cur))} r={7} fill={lane.color} stroke={C.bg} strokeWidth={2.5} />}
                </g>
                <text x={laneX(i) + LW / 2} y={TOP + LH - 10} textAnchor="middle" fontSize={11} fill={off ? C.bad : C.ink3} fontFamily={mono}>
                  {off ? "flew off the chart" : `loss ${loss1(cur).toFixed(3)}`}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="border-t border-line">
          <svg viewBox={`0 0 ${W} ${CH}`} className="w-full select-none" role="img" aria-label="Loss after each step for the three learning rates">
            <defs>
              <clipPath id={`${uid}c`}>
                <rect x={CM.l} y={CM.t} width={W - CM.l - CM.r} height={CH - CM.t - CM.b} />
              </clipPath>
            </defs>
            <Axes
              x={cx}
              y={cy}
              xLabel="step"
              yLabel="loss (log scale)"
              yTicks={[-1, 0, 1]}
              yFormat={(v) => String(Math.pow(10, v))}
              xTicks={Array.from({ length: Math.floor(n / 5) + 1 }, (_, i) => i * 5)}
            />
            <line x1={CM.l} x2={W - CM.r} y1={cy(Math.log10(L1_MIN))} y2={cy(Math.log10(L1_MIN))} stroke={C.ink} strokeOpacity={0.35} strokeDasharray="4 4" />
            <text x={W - CM.r - 4} y={cy(Math.log10(L1_MIN)) - 6} textAnchor="end" fontSize={10.5} fill={C.ink3} fontFamily={mono}>
              lowest possible
            </text>
            <g clipPath={`url(#${uid}c)`}>
              {LANES.map((lane, i) => {
                const pts = trajs[i].slice(0, k + 1).map((tw, j) => ({ x: cx(j), y: ly10(loss1(tw)) }));
                return (
                  <g key={i}>
                    <path d={pts.map((p, j) => `${j ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")} fill="none" stroke={lane.color} strokeWidth={2.2} />
                    <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={3.5} fill={lane.color} />
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>
      <div className="px-5 pb-3">
        <Legend items={LANES.map((l) => ({ color: l.color, label: `learning rate ${l.lr}`, shape: "line" as const }))} />
      </div>
    </VizFrame>
  );
}
