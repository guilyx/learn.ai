"use client";

import { useMemo, useRef, useState } from "react";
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
import { C, withAlpha } from "@/lib/palette";
import { blobs, circles, xor, type Pt } from "@/lib/data";
import { LinearShade, arrowHead, bce, lineInBox, sigmoid } from "./shared";

/**
 * Logistic regression in 2D. The boundary is where w1·x1 + w2·x2 + b = 0.
 * Drag the line, turn the arrow (the weights), or let gradient descent do it.
 */

const W = 560;
const H = 420;
const PAD = 20;
const XD: [number, number] = [-1.7, 1.7];
const PPU = (W - 2 * PAD) / (XD[1] - XD[0]); // pixels per unit, same on both axes
const YH = (H - 2 * PAD) / PPU / 2;
const YD: [number, number] = [-YH, YH];
const LOGIT90 = Math.log(9); // z where p = 0.9

export type BoundaryDataset = "blobs" | "overlap" | "circles" | "xor";

const DATA: Record<BoundaryDataset, () => Pt[]> = {
  blobs: () => blobs(80, 3, 0.28),
  overlap: () => blobs(80, 4, 0.38, [[-0.4, -0.3], [0.4, 0.3]]),
  circles: () => circles(100, 5, 0.08),
  xor: () => xor(100, 7, 0.06),
};

const LABELS: Record<BoundaryDataset, string> = {
  blobs: "Two groups",
  overlap: "Overlapping",
  circles: "Ring",
  xor: "XOR",
};

const START = { w1: 1.2, w2: -0.8, b: 0.2 };
const LR = 1;
const STEPS_PER_FRAME = 2;
const MAX_STEPS = 500;

// Arrow length saturates so huge weights still fit on screen.
const ARROW_MAX = 0.95;
const ARROW_K = 4;
const arrowLen = (norm: number) => ARROW_MAX * (1 - Math.exp(-norm / ARROW_K));
const normFromLen = (len: number) => -ARROW_K * Math.log(1 - clamp(len, 0.02, ARROW_MAX * 0.985) / ARROW_MAX);

type Params = { w1: number; w2: number; b: number };

export function BoundaryPlayground({
  dataset: initialDataset = "blobs",
  datasets = false,
  train = true,
}: {
  dataset?: BoundaryDataset;
  /** let the learner switch datasets */
  datasets?: boolean;
  /** show the Train button */
  train?: boolean;
}) {
  const [ds, setDs] = useState<BoundaryDataset>(initialDataset);
  const data = useMemo(() => DATA[ds](), [ds]);
  const [prm, setPrm] = useState<Params>(START);
  const [anchor, setAnchor] = useState(() => project({ x: 0, y: 0 }, START));
  const [training, setTraining] = useState(false);
  const [grad, setGrad] = useState<{ g1: number; g2: number } | null>(null);
  const steps = useRef(0);
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);

  const x = scaleLinear(XD, [PAD, W - PAD]);
  const y = scaleLinear(YD, [H - PAD, PAD]);
  const { w1, w2, b } = prm;
  const norm = Math.hypot(w1, w2);

  const ps = data.map((p) => sigmoid(w1 * p.x + w2 * p.y + b));
  const ys = data.map((p) => p.label);
  const loss = bce(ps, ys);
  const wrong = data.map((p, i) => (ps[i] > 0.5 ? 1 : 0) !== p.label);
  const nWrong = wrong.filter(Boolean).length;

  /** set new params and keep the anchor on the (moved) line */
  const update = (next: Params) => {
    setPrm(next);
    setAnchor((a) => project(a, next));
  };

  // drag the anchor: slide the line without turning it
  const anchorDrag = useSvgDrag(svg, (pt) => {
    setTraining(false);
    const a = { x: clamp(x.invert(pt.x), XD[0] + 0.05, XD[1] - 0.05), y: clamp(y.invert(pt.y), YD[0] + 0.05, YD[1] - 0.05) };
    setAnchor(a);
    setPrm((p) => ({ ...p, b: -(p.w1 * a.x + p.w2 * a.y) }));
  });

  // drag the arrow tip: turn the line around the anchor, and set how steep it is
  const tipDrag = useSvgDrag(svg, (pt) => {
    setTraining(false);
    const dx = x.invert(pt.x) - anchor.x;
    const dy = y.invert(pt.y) - anchor.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return;
    const n = normFromLen(len);
    const nw1 = (dx / len) * n;
    const nw2 = (dy / len) * n;
    setPrm({ w1: nw1, w2: nw2, b: -(nw1 * anchor.x + nw2 * anchor.y) });
  });

  useAnimationFrame(() => {
    let { w1: a1, w2: a2, b: bb } = prm;
    let g1 = 0;
    let g2 = 0;
    let gb = 0;
    for (let s = 0; s < STEPS_PER_FRAME; s++) {
      g1 = 0;
      g2 = 0;
      gb = 0;
      for (const p of data) {
        const e = sigmoid(a1 * p.x + a2 * p.y + bb) - p.label;
        g1 += e * p.x;
        g2 += e * p.y;
        gb += e;
      }
      g1 /= data.length;
      g2 /= data.length;
      gb /= data.length;
      a1 -= LR * g1;
      a2 -= LR * g2;
      bb -= LR * gb;
    }
    steps.current += STEPS_PER_FRAME;
    setGrad({ g1, g2 });
    update({ w1: a1, w2: a2, b: bb });
    if (steps.current >= MAX_STEPS || Math.hypot(g1, g2, gb) < 1e-3) {
      setTraining(false);
      setGrad(null);
    }
  }, training && inView);

  const seg = norm > 1e-3 ? lineInBox(w1, w2, b, XD[0], XD[1], YD[0], YD[1]) : null;
  const seg90 = norm > 1e-3 ? lineInBox(w1, w2, b, XD[0], XD[1], YD[0], YD[1], LOGIT90) : null;
  const seg10 = norm > 1e-3 ? lineInBox(w1, w2, b, XD[0], XD[1], YD[0], YD[1], -LOGIT90) : null;

  const L = arrowLen(norm);
  const ux = norm > 1e-6 ? w1 / norm : 1;
  const uy = norm > 1e-6 ? w2 / norm : 0;
  const tip = { x: anchor.x + ux * L, y: anchor.y + uy * L };
  const A = { x: x(anchor.x), y: y(anchor.y) };
  const T = { x: x(tip.x), y: y(tip.y) };

  const reset = () => {
    setTraining(false);
    setGrad(null);
    setPrm(START);
    setAnchor(project({ x: 0, y: 0 }, START));
  };

  return (
    <VizFrame
      title="A straight-line classifier"
      hint="Drag the line or its arrow"
      readouts={
        <>
          <Readout label="accuracy" value={`${Math.round((1 - nWrong / data.length) * 100)}%`} color={C.signal} big />
          <Readout label="wrong" value={nWrong} color={C.bad} />
          <Readout label="loss" value={loss.toFixed(3)} color={C.b} />
        </>
      }
      controls={
        <>
          <Slider label="w₁" value={w1} min={-8} max={8} step={0.05} onChange={(v) => (setTraining(false), update({ ...prm, w1: v }))} />
          <Slider label="w₂" value={w2} min={-8} max={8} step={0.05} onChange={(v) => (setTraining(false), update({ ...prm, w2: v }))} />
          <Slider label="b" value={b} min={-6} max={6} step={0.05} onChange={(v) => (setTraining(false), update({ ...prm, b: v }))} />
          <div className="flex flex-wrap items-end gap-2">
            {train && (
              <VizButton
                variant="primary"
                onClick={() => {
                  if (!training) steps.current = 0;
                  setTraining((t) => !t);
                  setGrad(null);
                }}
              >
                {training ? "Pause" : "Train"}
              </VizButton>
            )}
            <VizButton onClick={reset}>Reset</VizButton>
          </div>
          {datasets && (
            <Segmented
              label="Data"
              value={ds}
              onChange={(v) => {
                setDs(v);
                reset();
              }}
              options={(Object.keys(DATA) as BoundaryDataset[]).map((k) => ({ value: k, label: LABELS[k] }))}
            />
          )}
        </>
      }
      caption="The arrow is the weight vector (w₁, w₂). It points towards the class B side, and a longer arrow means a sharper switch from A to B. Dashed lines mark where the model is 90% sure of each class."
    >
      <div ref={box}>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img" aria-label="Two classes of points with a movable straight decision boundary">
          <LinearShade w1={w1} w2={w2} b={b} x={x} y={y} />
          <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} fill="none" stroke={C.line} />
          {/* faint axes through the origin */}
          <line x1={x(XD[0])} x2={x(XD[1])} y1={y(0)} y2={y(0)} stroke={C.lineStrong} strokeOpacity={0.6} />
          <line x1={x(0)} x2={x(0)} y1={y(YD[0])} y2={y(YD[1])} stroke={C.lineStrong} strokeOpacity={0.6} />
          <text x={x(XD[1]) - 6} y={y(0) - 6} textAnchor="end" fontSize={11} fill={C.ink3}>
            x₁
          </text>
          <text x={x(0) + 6} y={y(YD[1]) + 14} fontSize={11} fill={C.ink3}>
            x₂
          </text>

          {[seg90, seg10].map(
            (s, i) =>
              s && (
                <line key={i} x1={x(s[0][0])} y1={y(s[0][1])} x2={x(s[1][0])} y2={y(s[1][1])} stroke={i ? C.a : C.b} strokeOpacity={0.45} strokeDasharray="4 5" />
              ),
          )}
          {seg && <line x1={x(seg[0][0])} y1={y(seg[0][1])} x2={x(seg[1][0])} y2={y(seg[1][1])} stroke={C.signal} strokeWidth={3} strokeLinecap="round" />}

          {data.map((p, i) => (
            <g key={i}>
              <circle cx={x(p.x)} cy={y(p.y)} r={5.5} fill={p.label ? C.b : C.a} stroke={C.surface} strokeWidth={1.5} />
              {wrong[i] && <circle cx={x(p.x)} cy={y(p.y)} r={9.5} fill="none" stroke={C.bad} strokeWidth={1.5} strokeDasharray="2 3" />}
            </g>
          ))}

          {/* weight arrow */}
          {norm > 1e-3 && (
            <g>
              <line x1={A.x} y1={A.y} x2={T.x} y2={T.y} stroke={C.ink} strokeWidth={2.5} />
              <path d={arrowHead(T.x, T.y, T.x - A.x, T.y - A.y, 11)} fill={C.ink} />
              <text x={T.x + (T.x - A.x) * 0.12} y={T.y + (T.y - A.y) * 0.12 + 4} fontSize={13} fill={C.ink} textAnchor="middle" fontStyle="italic">
                w
              </text>
            </g>
          )}
          {/* gradient arrow while training: where the weights are being pushed */}
          {grad && norm > 1e-3 && (
            <g opacity={0.9}>
              {(() => {
                const s = 0.6;
                const gx = T.x - grad.g1 * s * PPU;
                const gy = T.y + grad.g2 * s * PPU;
                const len = Math.hypot(gx - T.x, gy - T.y);
                return len > 4 ? (
                  <>
                    <line x1={T.x} y1={T.y} x2={gx} y2={gy} stroke={C.grad} strokeWidth={2} />
                    <path d={arrowHead(gx, gy, gx - T.x, gy - T.y, 8)} fill={C.grad} />
                  </>
                ) : null;
              })()}
            </g>
          )}

          {/* handles */}
          {norm > 1e-3 && (
            <g transform={`translate(${T.x} ${T.y})`} {...tipDrag.handlers}>
              <circle r={20} fill="transparent" />
              <circle r={tipDrag.dragging ? 9 : 7} fill={C.surface} stroke={C.ink} strokeWidth={2.5} />
            </g>
          )}
          <g transform={`translate(${A.x} ${A.y})`} {...anchorDrag.handlers}>
            <circle r={22} fill="transparent" />
            <circle r={anchorDrag.dragging ? 13 : 11} fill={withAlpha(C.signal, 0.2)} />
            <circle r={6.5} fill={C.signal} stroke={C.surface} strokeWidth={2} />
          </g>
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "class A (label 0)" },
            { color: C.b, label: "class B (label 1)" },
            { color: C.signal, label: "boundary: p = 50%", shape: "line" },
            { color: C.bad, label: "on the wrong side" },
            ...(train ? [{ color: C.grad, label: "gradient push (while training)", shape: "line" as const }] : []),
          ]}
        />
      </div>
    </VizFrame>
  );
}

/**
 * Closest point on the line w·x + b = 0 to point a, so the handle stays where you
 * left it. If that point is off screen, use the middle of the visible part of the line.
 */
function project(a: { x: number; y: number }, p: Params) {
  const n2 = p.w1 * p.w1 + p.w2 * p.w2;
  if (n2 < 1e-9) return a;
  const d = (p.w1 * a.x + p.w2 * a.y + p.b) / n2;
  const q = { x: a.x - d * p.w1, y: a.y - d * p.w2 };
  const m = 0.08;
  if (q.x > XD[0] + m && q.x < XD[1] - m && q.y > YD[0] + m && q.y < YD[1] - m) return q;
  const seg = lineInBox(p.w1, p.w2, p.b, XD[0] + m, XD[1] - m, YD[0] + m, YD[1] - m);
  return seg ? { x: (seg[0][0] + seg[1][0]) / 2, y: (seg[0][1] + seg[1][1]) / 2 } : q;
}
