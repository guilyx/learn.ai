"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Segmented, VizButton, clamp, svgPoint, useInView, usePrefersReducedMotion, useSvgDrag } from "@/components/viz/kit";
import { C, hexOf, rgbOf } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { FINAL, RESULT, SNAPSHOTS, TEST_POINTS, TRAIN_POINTS, type Params, type Point } from "./showcase-data";

/**
 * The finished project: the 16-unit network trained in NumPy, here in JavaScript with the
 * project's own weights. It replays its training (snapshots every 100 epochs), then you can
 * tap anywhere to ask it which spiral a point belongs to.
 */

const DOM = 1.15;
const RES = 72;
const EPOCHS = 3000;
const REPLAY_SECONDS = 5;
const HOLD_SECONDS = 5;
const V = 300; // overlay viewBox size

/** The project's forward(): tanh hidden layer, sigmoid output. */
export function prob(P: Params, x: number, y: number) {
  let z = P.b2;
  for (let j = 0; j < P.b1.length; j++) z += P.W2[j] * Math.tanh(P.W1[0][j] * x + P.W1[1][j] * y + P.b1[j]);
  return 1 / (1 + Math.exp(-z));
}

export function rightOf(P: Params, pts: readonly Point[]) {
  return pts.filter((p) => (prob(P, p[0], p[1]) > 0.5) === (p[2] === 1)).length;
}

function lerpParams(a: Params, b: Params, t: number): Params {
  const l = (u: number, v: number) => u + (v - u) * t;
  return {
    W1: a.W1.map((row, i) => row.map((v, j) => l(v, b.W1[i][j]))),
    b1: a.b1.map((v, j) => l(v, b.b1[j])),
    W2: a.W2.map((v, j) => l(v, b.W2[j])),
    b2: l(a.b2, b.b2),
  };
}

/** Weights at any point of training: between snapshots, a straight blend (for the picture only). */
function paramsAt(epoch: number): Params {
  if (epoch >= EPOCHS) return FINAL;
  const k = Math.floor(epoch / 100);
  return lerpParams(SNAPSHOTS[k], k + 1 < SNAPSHOTS.length - 1 ? SNAPSHOTS[k + 1] : FINAL, (epoch - k * 100) / 100);
}

const fmt = (n: number) => n.toLocaleString("en-GB");

export function Showcase({ compact = false }: { compact?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const theme = useTheme();
  const [which, setWhich] = useState<"test" | "train">("test");
  const [rawEpoch, setEpoch] = useState(0);
  const [probe, setProbe] = useState<{ x: number; y: number }>({ x: 0.9, y: 0.55 });
  const [playKey, setPlayKey] = useState(0);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const inView = useInView(box);
  const epoch = reduced ? EPOCHS : rawEpoch;

  const points = which === "test" ? TEST_POINTS : TRAIN_POINTS;
  const P = useMemo(() => paramsAt(epoch), [epoch]);
  const snap = Math.min(SNAPSHOTS.length - 1, Math.floor(epoch / 100));
  /** Readouts use the real snapshot (or the final weights), never a blend. */
  const exact = epoch >= EPOCHS ? FINAL : SNAPSHOTS[snap];
  const right = useMemo(() => rightOf(exact, points), [exact, points]);

  // replay training when it first comes into view (compact: on a loop until someone taps)
  const elapsed = useRef(0);
  const done = useRef(false);
  const looping = useRef(false);
  looping.current = compact && !touched;
  useEffect(() => {
    if (reduced || !inView || done.current) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (done.current) return;
      elapsed.current += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const t = elapsed.current;
      if (t < REPLAY_SECONDS) setEpoch((t / REPLAY_SECONDS) * EPOCHS);
      else {
        setEpoch(EPOCHS);
        if (!looping.current) {
          done.current = true;
          return;
        }
        if (t > REPLAY_SECONDS + HOLD_SECONDS) elapsed.current = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, playKey]);

  // draw the field, the boundary and the points
  const [size, setSize] = useState(0);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ro = new ResizeObserver(() => setSize(cv.clientWidth));
    ro.observe(cv);
    setSize(cv.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx || !size) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(size * dpr)) {
      cv.width = Math.round(size * dpr);
      cv.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const A = rgbOf(C.a, theme);
    const B = rgbOf(C.b, theme);
    const S = rgbOf(C.surface, theme);

    const probs = new Float32Array((RES + 1) * (RES + 1));
    for (let j = 0; j <= RES; j++)
      for (let i = 0; i <= RES; i++) probs[j * (RES + 1) + i] = prob(P, (i / RES) * 2 * DOM - DOM, DOM - (j / RES) * 2 * DOM);
    const field = document.createElement("canvas");
    field.width = RES;
    field.height = RES;
    const fctx = field.getContext("2d")!;
    const img = fctx.createImageData(RES, RES);
    for (let j = 0; j < RES; j++)
      for (let i = 0; i < RES; i++) {
        const p = (probs[j * (RES + 1) + i] + probs[j * (RES + 1) + i + 1] + probs[(j + 1) * (RES + 1) + i] + probs[(j + 1) * (RES + 1) + i + 1]) / 4;
        const a = 0.07 + 0.22 * Math.abs(p - 0.5) * 2;
        const k = (j * RES + i) * 4;
        for (let c = 0; c < 3; c++) img.data[k + c] = S[c] + ((p > 0.5 ? B[c] : A[c]) - S[c]) * a;
        img.data[k + 3] = 255;
      }
    fctx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(field, 0, 0, size, size);

    // boundary: marching squares on p = 0.5
    const cell = size / RES;
    ctx.strokeStyle = hexOf(C.signal, theme);
    ctx.lineWidth = compact ? 2 : 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let j = 0; j < RES; j++)
      for (let i = 0; i < RES; i++) {
        const v = [probs[j * (RES + 1) + i], probs[j * (RES + 1) + i + 1], probs[(j + 1) * (RES + 1) + i + 1], probs[(j + 1) * (RES + 1) + i]].map((q) => q - 0.5);
        const c = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ];
        const pts: [number, number][] = [];
        for (let e = 0; e < 4; e++) {
          const a = v[e];
          const b = v[(e + 1) % 4];
          if (a > 0 !== b > 0) {
            const t = a / (a - b);
            pts.push([(c[e][0] + (c[(e + 1) % 4][0] - c[e][0]) * t) * cell, (c[e][1] + (c[(e + 1) % 4][1] - c[e][1]) * t) * cell]);
          }
        }
        for (let q = 0; q + 1 < pts.length; q += 2) {
          ctx.moveTo(pts[q][0], pts[q][1]);
          ctx.lineTo(pts[q + 1][0], pts[q + 1][1]);
        }
      }
    ctx.stroke();

    const toPx = (v: number) => ((v + DOM) / (2 * DOM)) * size;
    const r = Math.max(2.4, size / (compact ? 95 : 110));
    const surface = hexOf(C.surface, theme);
    const bad = hexOf(C.bad, theme);
    const wrong: Point[] = [];
    for (const p of points) {
      if (!compact && prob(P, p[0], p[1]) > 0.5 !== (p[2] === 1)) wrong.push(p);
      ctx.beginPath();
      ctx.arc(toPx(p[0]), toPx(-p[1]), r, 0, Math.PI * 2);
      ctx.fillStyle = hexOf(p[2] ? C.b : C.a, theme);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = surface;
      ctx.stroke();
    }
    // a ✗ beside every point it gets wrong (full size only)
    ctx.lineCap = "round";
    for (const p of wrong) {
      const x = toPx(p[0]) + r + 1.5;
      const y = toPx(-p[1]) - r - 1.5 - r * 1.3;
      const d = r * 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d, y + d);
      ctx.moveTo(x + d, y);
      ctx.lineTo(x, y + d);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = surface;
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = bad;
      ctx.stroke();
    }
  }, [P, points, size, theme, compact]);

  const place = (q: { x: number; y: number }) => {
    setTouched(true);
    done.current = true;
    setEpoch(EPOCHS);
    setProbe({ x: clamp((q.x / V) * 2 * DOM - DOM, -DOM, DOM), y: clamp(DOM - (q.y / V) * 2 * DOM, -DOM, DOM) });
  };
  const { handlers, dragging } = useSvgDrag(overlay, place);

  const pp = prob(P, probe.x, probe.y);
  const cls = pp > 0.5 ? 1 : 0;
  const conf = Math.max(pp, 1 - pp);
  const sure = conf >= 0.995 ? ">99" : String(Math.round(conf * 100));
  const px = ((probe.x + DOM) / (2 * DOM)) * V;
  const py = ((DOM - probe.y) / (2 * DOM)) * V;
  const training = epoch < EPOCHS;

  const map = (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-line bg-surface">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <svg
        ref={overlay}
        viewBox={`0 0 ${V} ${V}`}
        className="absolute inset-0 h-full w-full select-none"
        role="img"
        aria-label={`Two interleaved spirals, blue and vermilion. The network's regions follow them. ${right} of ${points.length} ${which === "test" ? "new" : "training"} points are on the right side. The probe point is classed ${cls ? "vermilion" : "blue"}, ${sure}% sure.`}
        onClick={(e) => place(svgPoint(e.currentTarget, e))}
      >
        <g transform={`translate(${px} ${py})`} {...handlers} onClick={(e) => e.stopPropagation()}>
          <circle r={26} fill="transparent" />
          <circle r={(compact ? 10 : 7) * (dragging ? 1.2 : 1)} fill={C.surface} stroke={C.signal} strokeWidth={compact ? 3.5 : 2.5} />
          <circle r={compact ? 5 : 3.5} fill={cls ? C.b : C.a} />
        </g>
      </svg>
    </div>
  );

  const stat = (label: string, value: ReactNode, color: string = C.ink) => (
    <div>
      <p className={compact ? "text-[11px] leading-tight text-ink-3 sm:text-xs" : "text-xs text-ink-3"}>{label}</p>
      <p className={compact ? "font-mono text-[15px] font-semibold tabular-nums sm:text-lg" : "font-mono text-lg font-semibold tabular-nums"} style={{ color }}>
        {value}
      </p>
    </div>
  );

  const panel = (
    <div className={compact ? "flex min-w-0 flex-col justify-between gap-2 py-1" : "grid grid-cols-2 gap-4 sm:flex sm:flex-col"}>
      {stat(training ? "training…" : "trained", `epoch ${fmt(Math.floor(epoch / 100) * 100)}`, C.ink2)}
      {stat(which === "test" ? "new points right" : "training points right", `${right}/${points.length}`, C.signal)}
      {!compact && stat("best straight line", `${Math.round(RESULT.lineAccuracy * 100)}%`, C.ink3)}
      <div>
        <p className={compact ? "text-[11px] leading-tight text-ink-3 sm:text-xs" : "text-xs text-ink-3"}>{touched ? "your point" : "tap the map"}</p>
        <p className={compact ? "text-[13px] font-semibold sm:text-base" : "text-base font-semibold"} style={{ color: cls ? C.b : C.a }}>
          {cls ? "vermilion" : "blue"}
          {compact ? "" : " arm"} · {sure}%
        </p>
      </div>
    </div>
  );

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <div className="grid grid-cols-[10fr_6fr] items-stretch gap-3">
          {map}
          {panel}
        </div>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        {map}
        {panel}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Segmented
          options={[
            { value: "test", label: "New points" },
            { value: "train", label: "Training points" },
          ]}
          value={which}
          onChange={setWhich}
        />
        <VizButton
          onClick={() => {
            done.current = false;
            elapsed.current = 0;
            setPlayKey((n) => n + 1);
          }}
          disabled={reduced}
        >
          ↺ Replay training
        </VizButton>
      </div>
      <p className="mt-2 text-sm text-ink-3">
        Tap the map to ask which spiral a point belongs to. ✗ marks a point it gets wrong.
      </p>
    </div>
  );
}
