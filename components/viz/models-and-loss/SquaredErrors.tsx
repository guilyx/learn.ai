"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Axes,
  Legend,
  Readout,
  Segmented,
  VizButton,
  VizFrame,
  clamp,
  lerp,
  scaleLinear,
  usePrefersReducedMotion,
  useSvgDrag,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { APARTMENTS, fitMAE, fitMSE, fmtK, fmtSigned, mae, mse, predict, residual, sumResiduals, type Apt, type Line } from "./apartments";
import { DraggableLine, safeId } from "./DraggableLine";

/**
 * Three ways to turn residuals into one number.
 *  sum → signed misses cancel out (a silly line can score 0)
 *  mae → average length of the misses
 *  mse → average area of the squares built on the misses
 * Drag any flat up or down to make an outlier and watch MSE react.
 */

type Measure = "sum" | "mae" | "mse";

const W = 560;
const H = 380;
const M = { l: 62, r: 22, t: 20, b: 50 };
const XD: [number, number] = [20, 125];
const YD: [number, number] = [100, 500];
const XL = 25;
const XR = 120;

const OPTION_LABEL: Record<Measure, string> = { sum: "Add up misses", mae: "MAE", mse: "MSE" };

const CAPTION: Record<Measure, string> = {
  sum: "Misses above the line count as plus, misses below as minus. Added up, they cancel out, so even a silly line can score zero.",
  mae: "Mean absolute error: ignore the signs, add up the lengths of the bars, divide by 12. Drag a flat up or down to make an outlier.",
  mse: "Mean squared error: each miss becomes a square. MSE is the average area of the squares. Drag a flat up or down to make an outlier.",
};

export function SquaredErrors({
  measures = "sum,mae,mse",
  initial = "mse",
  initialW = 3,
  initialB = 40,
  dragPoints = true,
}: {
  measures?: string;
  initial?: Measure;
  initialW?: number;
  initialB?: number;
  dragPoints?: boolean;
}) {
  const allowed = String(measures)
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is Measure => s === "sum" || s === "mae" || s === "mse");
  const init: Line = { w: Number(initialW), b: Number(initialB) };

  const [pts, setPts] = useState<Apt[]>(APARTMENTS);
  const [line, setLine] = useState<Line>(init);
  const [measure, setMeasure] = useState<Measure>(allowed.includes(initial) ? initial : allowed[0] ?? "mse");
  const [selected, setSelected] = useState<number | null>(null);
  const [compare, setCompare] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const clip = safeId(useId());
  const reduced = usePrefersReducedMotion();

  const x = scaleLinear(XD, [M.l, W - M.r]);
  const y = scaleLinear(YD, [H - M.b, M.t]);

  /* ── smooth moves to a fitted line ── */
  const lineRef = useRef(line);
  lineRef.current = line;
  const anim = useRef<number | null>(null);
  const stop = () => {
    if (anim.current !== null) cancelAnimationFrame(anim.current);
    anim.current = null;
  };
  useEffect(() => stop, []);
  const animateTo = (target: Line) => {
    stop();
    if (reduced) return setLine(target);
    const from = lineRef.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 550);
      const e = 1 - Math.pow(1 - t, 3);
      setLine({ w: lerp(from.w, target.w, e), b: lerp(from.b, target.b, e) });
      anim.current = t < 1 ? requestAnimationFrame(tick) : null;
    };
    anim.current = requestAnimationFrame(tick);
  };

  /* ── drag a flat up or down ── */
  const dragId = useRef<number | null>(null);
  const dragStart = useRef<{ py: number; price: number } | null>(null);
  const ptDrag = useSvgDrag(
    svg,
    (p) => {
      const id = dragId.current;
      if (id === null) return;
      if (!dragStart.current) {
        dragStart.current = { py: p.y, price: pts[id].price };
        return;
      }
      const price = clamp(Math.round(dragStart.current.price + y.invert(p.y) - y.invert(dragStart.current.py)), YD[0], YD[1]);
      setPts((ps) => ps.map((q) => (q.id === id ? { ...q, price } : q)));
    },
    () => {
      dragStart.current = null;
    },
  );

  const res = pts.map((p) => residual(line, p));
  const valMAE = mae(line, pts);
  const valMSE = mse(line, pts);
  const valSum = sumResiduals(line, pts);
  const edited = pts.some((p, i) => p.price !== APARTMENTS[i].price);

  const mx = pts.reduce((s, p) => s + p.size, 0) / pts.length;
  const my = pts.reduce((s, p) => s + p.price, 0) / pts.length;
  const bestMSE = fitMSE(pts);
  const bestMAE = fitMAE(pts);

  const midX = (M.l + W - M.r) / 2;
  // Nudge the labels of two flats with almost the same size apart, so they don't overlap.
  const near = (i: number, j: number) => j >= 0 && j < pts.length && Math.abs(pts[i].size - pts[j].size) < 5 && Math.sign(res[i]) === Math.sign(res[j]);
  const labelDx = (i: number) => (near(i, i - 1) ? 11 : near(i, i + 1) ? -11 : 0);

  return (
    <VizFrame
      title="Turning misses into one number"
      hint={dragPoints ? "Drag a flat or the line" : "Drag the line"}
      readouts={
        measure === "sum" ? (
          <>
            <Readout label="sum of misses" value={fmtSigned(valSum, 0)} color={C.b} big />
            <Readout label="average miss (MAE)" value={fmtK(valMAE, 1)} color={C.ink2} />
          </>
        ) : (
          <>
            <Readout label="MAE" value={fmtK(valMAE, 1)} color={measure === "mae" ? C.b : C.ink2} big={measure === "mae"} />
            <Readout label="MSE (£k²)" value={valMSE.toFixed(0)} color={measure === "mse" ? C.b : C.ink2} big={measure === "mse"} />
          </>
        )
      }
      controls={
        <>
          {allowed.length > 1 && (
            <Segmented
              label="Measure"
              value={measure}
              onChange={(m) => {
                setMeasure(m);
                setCompare(false);
              }}
              options={allowed.map((m) => ({ value: m, label: OPTION_LABEL[m] }))}
            />
          )}
          <div className="flex flex-wrap items-end gap-2">
            {measure === "sum" ? (
              <VizButton variant="primary" onClick={() => animateTo({ w: -1.5, b: my + 1.5 * mx })}>
                Find a “perfect” line
              </VizButton>
            ) : (
              <VizButton variant="primary" onClick={() => animateTo(measure === "mse" ? bestMSE : bestMAE)}>
                Fit the best line
              </VizButton>
            )}
            {measure !== "sum" && allowed.includes("mae") && allowed.includes("mse") && (
              <VizButton onClick={() => setCompare((c) => !c)} variant={compare ? "primary" : "ghost"}>
                {compare ? "Hide" : "Compare"} best lines
              </VizButton>
            )}
            <VizButton
              onClick={() => {
                stop();
                setPts(APARTMENTS);
                setLine(init);
                setSelected(null);
                setCompare(false);
              }}
            >
              Reset
            </VizButton>
          </div>
        </>
      }
      caption={CAPTION[measure]}
    >
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Apartments, a line, and the error of each apartment drawn as a bar or a square">
        <defs>
          <clipPath id={clip}>
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xLabel="Size (m²)" yLabel="Price (£k)" xTicks={[20, 40, 60, 80, 100, 120]} />

        <g clipPath={`url(#${clip})`}>
          {measure === "mse" &&
            pts.map((p, i) => {
              const py = y(p.price);
              const ly = y(predict(line, p.size));
              const side = Math.abs(py - ly);
              const px = x(p.size);
              const sx = px < midX ? px : px - side;
              const on = selected === null || selected === p.id;
              return (
                <rect
                  key={`sq${p.id}`}
                  x={sx}
                  y={Math.min(py, ly)}
                  width={side}
                  height={side}
                  fill={C.b}
                  fillOpacity={on ? 0.17 : 0.07}
                  stroke={C.b}
                  strokeOpacity={on ? 0.75 : 0.3}
                  strokeWidth={1.2}
                />
              );
            })}
          {pts.map((p) => (
            <line
              key={`r${p.id}`}
              x1={x(p.size)}
              x2={x(p.size)}
              y1={y(p.price)}
              y2={y(predict(line, p.size))}
              stroke={C.b}
              strokeWidth={measure === "mse" ? 1.5 : p.id === selected ? 3.5 : 2.5}
              strokeLinecap="round"
              opacity={selected === null || selected === p.id ? 0.95 : 0.4}
            />
          ))}

          {compare && (
            <g>
              <line x1={x(XD[0])} x2={x(XD[1])} y1={y(predict(bestMSE, XD[0]))} y2={y(predict(bestMSE, XD[1]))} stroke={C.signal} strokeOpacity={0.7} strokeWidth={2} strokeDasharray="7 5" />
              <line x1={x(XD[0])} x2={x(XD[1])} y1={y(predict(bestMAE, XD[0]))} y2={y(predict(bestMAE, XD[1]))} stroke={C.ink2} strokeOpacity={0.8} strokeWidth={2} strokeDasharray="2 4" strokeLinecap="round" />
            </g>
          )}
        </g>

        <DraggableLine svgRef={svg} x={x} y={y} line={line} onChange={(l) => {
            stop();
            setLine(l);
          }} xL={XL} xR={XR} clipId={clip} />

        {pts.map((p, i) => {
          const moved = p.price !== APARTMENTS[i].price;
          return (
            <g
              key={p.id}
              transform={`translate(${x(p.size)} ${y(p.price)})`}
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelected(p.id);
                if (dragPoints) {
                  dragId.current = p.id;
                  ptDrag.handlers.onPointerDown(e);
                }
              }}
              style={{ cursor: dragPoints ? (ptDrag.dragging ? "grabbing" : "ns-resize") : "pointer", touchAction: "none" }}
            >
              <circle r={15} fill="transparent" />
              {moved && <circle r={11} fill="none" stroke={C.a} strokeOpacity={0.5} strokeDasharray="2 3" />}
              <circle r={p.id === selected ? 8 : 6.5} fill={C.a} stroke={p.id === selected ? C.ink : C.surface} strokeWidth={2} />
              {measure === "sum" && Math.abs(res[i]) >= 0.5 && (
                <text x={labelDx(i)} y={res[i] > 0 ? -12 : 20} textAnchor="middle" fontSize={10} fill={C.b} fontFamily="var(--font-geist-mono)" pointerEvents="none">
                  {fmtSigned(res[i])}
                </text>
              )}
            </g>
          );
        })}

        {compare && (
          <g fontSize={11} fontFamily="var(--font-geist-mono)">
            <text x={W - M.r - 6} y={y(predict(bestMSE, XD[1])) - 8} textAnchor="end" fill={C.signal}>
              best by MSE
            </text>
            <text x={W - M.r - 6} y={y(predict(bestMAE, XD[1])) + 16} textAnchor="end" fill={C.ink2}>
              best by MAE
            </text>
          </g>
        )}
      </svg>

      {measure !== "sum" && <Shares pts={pts} res={res} measure={measure} selected={selected} onSelect={setSelected} />}

      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: edited ? "apartment (dashed ring: you moved it)" : "apartment" },
            { color: C.signal, label: "the line", shape: "line" },
            { color: C.b, label: measure === "mse" ? "squared error" : "miss (residual)", shape: measure === "mse" ? "dot" : "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}

/** One bar split into each flat's share of the total loss. */
function Shares({
  pts,
  res,
  measure,
  selected,
  onSelect,
}: {
  pts: Apt[];
  res: number[];
  measure: "mae" | "mse";
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const SH = 62;
  const vals = res.map((r) => (measure === "mse" ? r * r : Math.abs(r)));
  const total = vals.reduce((a, b) => a + b, 0) || 1;
  const span = W - M.l - M.r;
  let acc = M.l;
  const segs = vals.map((v, i) => {
    const w = (v / total) * span;
    const s = { x: acc, w, share: v / total, p: pts[i] };
    acc += w;
    return s;
  });
  const focus = selected !== null ? segs[selected] : segs.reduce((a, b) => (b.share > a.share ? b : a));
  return (
    <svg viewBox={`0 0 ${W} ${SH}`} className="w-full select-none" role="img" aria-label="Each apartment's share of the total error">
      <text x={clamp(focus.x + focus.w / 2, M.l + 40, W - M.r - 40)} y={14} textAnchor="middle" fontSize={11} fill={C.b} fontFamily="var(--font-geist-mono)">
        {focus.p.size} m² flat: {Math.round(focus.share * 100)}%
      </text>
      {segs.map((s, i) => (
        <rect
          key={i}
          x={s.x}
          y={22}
          width={Math.max(0, s.w - 1.5)}
          height={16}
          rx={2}
          fill={s === focus ? C.b : mix(C.b, i % 2 ? 0.42 : 0.58)}
          onPointerDown={() => onSelect(s.p.id)}
          style={{ cursor: "pointer" }}
        />
      ))}
      <text x={M.l} y={56} fontSize={11} fill={C.ink3}>
        each flat’s share of the {measure.toUpperCase()}
      </text>
    </svg>
  );
}
