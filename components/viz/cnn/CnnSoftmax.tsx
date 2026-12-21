"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, VizButton, VizFrame, clamp, svgPoint } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { decodeDigits, softmax } from "./cnn";
import { CellGrid, MONO, fmt, inkFill, pct } from "./parts";

/**
 * Ten scores in, ten probabilities out. The starting scores are what the trained network gives
 * test digit 43, an 8 that looks a little like a 9. Drag any score and watch softmax share out
 * the probability, and the cross-entropy loss for the true label.
 */

const W = 560;
const H = 336;
const DIGIT = decodeDigits("01eggb2000e92ab0005g5e50000cgg50007ee80001e36b0004808b0002dcf200");
const TRUE = 8;
const START = [-3.13, -0.77, -0.57, 2.24, -3.89, -3.91, -5.85, 1.97, 5.69, 5.1];
const LO = -8;
const HI = 10;

const X0 = 178;
const COL = (W - 12 - X0) / 10;
const S_TOP = 34;
const S_BOT = 150;
const P_TOP = 196;
const P_BOT = 288;

const sy = (v: number) => S_BOT - ((v - LO) / (HI - LO)) * (S_BOT - S_TOP);

export function CnnSoftmax() {
  const [scores, setScores] = useState(START);
  const [drag, setDrag] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const probs = softmax(scores);
  const pred = probs.indexOf(Math.max(...probs));
  const loss = -Math.log(Math.max(probs[TRUE], 1e-12));

  const setFrom = (e: { clientX: number; clientY: number }, k: number) => {
    if (!svg.current) return;
    const p = svgPoint(svg.current, e);
    const v = clamp(LO + ((S_BOT - p.y) / (S_BOT - S_TOP)) * (HI - LO), LO, HI);
    setScores((s) => s.map((x, i) => (i === k ? Math.round(v * 10) / 10 : x)));
  };
  const colAt = (e: { clientX: number; clientY: number }) => {
    if (!svg.current) return null;
    const p = svgPoint(svg.current, e);
    const k = Math.floor((p.x - X0) / COL);
    return k >= 0 && k < 10 && p.y > S_TOP - 14 && p.y < S_BOT + 14 ? k : null;
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const k = colAt(e);
    if (k === null) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag(k);
    setFrom(e, k);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (drag !== null) setFrom(e, drag);
  };
  const end = () => setDrag(null);

  return (
    <VizFrame
      title="Scores to probabilities"
      hint="Drag the scores"
      readouts={
        <>
          <Readout label="network says" value={pred} color={C.signal} big />
          <Readout label={`chance of the true label (${TRUE})`} value={pct(probs[TRUE])} color={C.signal} />
          <Readout label="loss = −ln p" value={fmt(loss, 2)} color={C.b} />
        </>
      }
      controls={
        <div className="flex flex-wrap items-center gap-3">
          <VizButton onClick={() => setScores(START)}>Back to the network&apos;s scores</VizButton>
          <VizButton onClick={() => setScores(scores.map((s) => s + 2))}>Add 2 to every score</VizButton>
        </div>
      }
      caption="Softmax raises e to the power of each score, then divides by the total, so the ten numbers are positive and add up to 100%. Only differences between scores matter: adding the same amount to all ten changes nothing."
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        style={{ touchAction: "none" }}
        role="img"
        aria-label={`Ten class scores and their softmax probabilities. The network says ${pred} with ${pct(probs[pred])}; the true label ${TRUE} gets ${pct(probs[TRUE])}, a loss of ${fmt(loss, 2)}.`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <text x={14} y={22} fontSize={11.5} fill={C.ink2}>
          Test digit 43
        </text>
        <CellGrid x={14} y={34} rows={8} cols={8} cell={17} values={Array.from(DIGIT, (v) => v / 16)} fill={inkFill} />
        <text x={14} y={34 + 8 * 17 + 18} fontSize={11.5} fill={C.ink3}>
          true label: <tspan fill={C.ink} fontWeight={600}>{TRUE}</tspan>
        </text>

        {/* scores */}
        <text x={X0} y={S_TOP - 16} fontSize={11.5} fill={C.ink2}>
          Scores from the dense layer <tspan fill={C.ink3}>(drag)</tspan>
        </text>
        <line x1={X0} x2={W - 12} y1={sy(0)} y2={sy(0)} stroke={C.lineStrong} />
        <text x={X0 - 6} y={sy(0) + 3.5} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
          0
        </text>
        {scores.map((s, k) => {
          const cx = X0 + (k + 0.5) * COL;
          const y = sy(s);
          return (
            <g key={k} style={{ cursor: "ns-resize" }}>
              <rect x={X0 + k * COL} y={S_TOP - 10} width={COL} height={S_BOT - S_TOP + 20} fill="transparent" />
              <rect x={cx - 7} y={Math.min(y, sy(0))} width={14} height={Math.abs(y - sy(0))} rx={2} fill={C.violet} opacity={drag === k ? 1 : 0.75} />
              <circle cx={cx} cy={y} r={drag === k ? 8 : 6.5} fill={C.surface} stroke={C.violet} strokeWidth={2.5} />
              <text x={cx} y={s >= 0 ? y - 12 : y + 20} fontSize={10.5} fill={C.ink2} textAnchor="middle" fontFamily={MONO}>
                {fmt(s, 1)}
              </text>
            </g>
          );
        })}

        {/* digits */}
        {scores.map((_, k) => (
          <text
            key={k}
            x={X0 + (k + 0.5) * COL}
            y={(S_BOT + P_TOP) / 2 + 9}
            fontSize={15}
            fontWeight={k === TRUE || k === pred ? 700 : 500}
            fill={k === pred ? C.signal : k === TRUE ? C.ink : C.ink3}
            textAnchor="middle"
            fontFamily={MONO}
          >
            {k}
          </text>
        ))}
        <rect
          x={X0 + TRUE * COL + 3}
          y={(S_BOT + P_TOP) / 2 - 8}
          width={COL - 6}
          height={24}
          rx={6}
          fill="none"
          stroke={C.ink3}
          strokeDasharray="3 3"
        />

        {/* probabilities */}
        <text x={X0} y={P_BOT + 30} fontSize={11.5} fill={C.ink2}>
          Probabilities after softmax <tspan fill={C.ink3}>(add up to 100%)</tspan>
        </text>
        <line x1={X0} x2={W - 12} y1={P_BOT} y2={P_BOT} stroke={C.lineStrong} />
        {probs.map((p, k) => {
          const cx = X0 + (k + 0.5) * COL;
          const h = p * (P_BOT - P_TOP);
          return (
            <g key={k}>
              <rect x={cx - 11} y={P_BOT - h} width={22} height={Math.max(h, 0.5)} rx={2} fill={C.signal} opacity={k === pred ? 1 : 0.55} />
              {p >= 0.005 && (
                <text x={cx} y={P_BOT - h - 5} fontSize={10.5} fill={C.ink2} textAnchor="middle" fontFamily={MONO}>
                  {pct(p)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
