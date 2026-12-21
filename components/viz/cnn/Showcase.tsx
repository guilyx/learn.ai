"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { VizButton, useInView, usePrefersReducedMotion, useWidth } from "@/components/viz/kit";
import { C, hexOf, mix } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { argmax, decodeDigits, digitAt, forward, scale, strokesToDigit, type Stroke } from "./cnn";
import { SAMPLE_LABELS, SAMPLE_PIXELS, TEST_RESULT, TRAINED } from "./trained";

/**
 * The finished handwriting reader: the project's trained CNN (810 parameters). Draw a digit and it
 * reads it live; your drawing is scaled and centred and shrunk to 8 × 8 the way the dataset was made.
 * Until you draw (and always in compact mode) it reads real test digits, one after another.
 */

const SAMPLES = decodeDigits(SAMPLE_PIXELS);
const LABELS = Array.from(SAMPLE_LABELS, Number);
const N = LABELS.length;

const pct = (p: number) => `${Math.round(p * 100)}%`;

/** The 8 × 8 input as ink on paper. */
function DigitGrid({ px, label, className }: { px: number[]; label: string; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} role="img" aria-label={label}>
      {px.map((v, i) => (
        <rect
          key={i}
          x={(i % 8) * 10}
          y={Math.floor(i / 8) * 10}
          width={10}
          height={10}
          fill={mix(C.ink, 0.03 + 0.92 * (v / 16), C.surface)}
          shapeRendering="crispEdges"
        />
      ))}
      <rect x={0} y={0} width={80} height={80} fill="none" stroke={C.lineStrong} />
    </svg>
  );
}

/** Ten probability bars, the winner in magenta. */
function Bars({ P, truth }: { P: number[] | null; truth?: number }) {
  const pred = P ? argmax(P) : -1;
  return (
    <ul className="flex flex-col gap-1" aria-label="Probability for each digit">
      {Array.from({ length: 10 }, (_, d) => {
        const p = P ? P[d] : 0;
        const top = d === pred;
        const wrong = top && truth !== undefined && truth !== pred;
        return (
          <li key={d} className="flex items-center gap-2">
            <span className={`w-3 text-right font-mono text-[13px] tabular-nums ${top ? "font-bold text-ink" : "text-ink-3"}`}>{d}</span>
            <span className="relative h-2.5 flex-1 rounded-full bg-surface-2">
              <span
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${Math.max(p > 0.005 ? 2 : 0, p * 100)}%`, background: wrong ? C.bad : C.signal, opacity: top ? 1 : 0.55 }}
              />
            </span>
            <span className="w-9 text-right font-mono text-[12px] text-ink-3 tabular-nums">{P && p >= 0.005 ? pct(p) : ""}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Ten vertical probability bars with the digits underneath (compact cards). */
function ColumnBars({ P, truth }: { P: number[] | null; truth?: number }) {
  const pred = P ? argmax(P) : -1;
  return (
    <div className="flex h-[62%] flex-col" role="img" aria-label={P ? `Probabilities: ${pct(P[pred])} for ${pred}` : "Reading the digit"}>
      <div className="flex flex-1 items-end gap-[3px] border-b border-line-strong">
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className="relative h-full flex-1">
            <span
              className="absolute inset-x-0 bottom-0 rounded-t-[2px] transition-[height] duration-500 ease-out motion-reduce:transition-none"
              style={{
                height: `${P ? Math.max(P[d] > 0.005 ? 3 : 0, P[d] * 100) : 0}%`,
                background: d === pred && truth !== undefined && truth !== pred ? C.bad : C.signal,
                opacity: d === pred ? 1 : 0.5,
              }}
            />
          </span>
        ))}
      </div>
      <div className="mt-1 flex gap-[3px]">
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className={`flex-1 text-center font-mono text-[10.5px] leading-none ${d === pred ? "font-bold text-ink" : "text-ink-3"}`}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Cycle through test digits while on screen. Returns the index and a "revealed" flag for the animation. */
function useCycle(active: boolean, period = 2600) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!active) {
      setShown(true);
      return;
    }
    const a = setTimeout(() => setShown(true), 450);
    const b = setTimeout(() => {
      setShown(false);
      setI((v) => (v + 1) % N);
    }, period);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [active, i, period]);
  return { i, shown, next: () => setI((v) => (v + 1) % N) };
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawn, setDrawn] = useState<number[] | null>(null);
  const drawing = strokes.length > 0;
  const cycle = useCycle(inView && !reduced && !drawing);

  const samplePx = useMemo(() => digitAt(SAMPLES, cycle.i), [cycle.i]);
  const px = drawing && drawn ? drawn : samplePx;
  const P = useMemo(() => forward(TRAINED, scale(px)).P, [px]);
  const truth = drawing ? undefined : LABELS[cycle.i];
  const pred = argmax(P);
  const showP = drawing || cycle.shown || reduced;

  if (compact)
    return (
      <div className="w-full" ref={box}>
        <button
          type="button"
          onClick={cycle.next}
          className="flex aspect-[16/10] w-full items-stretch gap-3 overflow-hidden rounded-xl border border-line bg-surface p-3 text-left sm:gap-4 sm:p-4"
          aria-label="Next test digit"
        >
          <div className="flex h-full shrink-0 flex-col items-center justify-center gap-1">
            <DigitGrid px={samplePx} label={`Test digit, a handwritten ${truth}`} className="aspect-square h-[78%]" />
            <span className="text-[10.5px] leading-none text-ink-3">8 × 8 test digit</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <p className="flex items-baseline gap-2 transition-opacity duration-300" style={{ opacity: showP ? 1 : 0 }}>
              <span className="font-mono text-3xl leading-none font-bold" style={{ color: pred === truth ? C.signal : C.bad }}>
                {pred}
              </span>
              <span className="text-xs" style={{ color: pred === truth ? C.good : C.bad }}>
                {pred === truth ? `✓ ${pct(P[pred])} sure` : `✗ it was ${truth}`}
              </span>
            </p>
            <ColumnBars P={showP ? P : null} truth={truth} />
          </div>
        </button>
      </div>
    );

  return (
    <div className="w-full" ref={box}>
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-start">
        <DrawPad strokes={strokes} setStrokes={setStrokes} onDigit={setDrawn} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center gap-4">
            <DigitGrid px={px} label={drawing ? "Your drawing at 8 by 8" : `Test digit, a handwritten ${truth}`} className="w-20 shrink-0 sm:w-24" />
            <div>
              <p className="text-xs text-ink-3">{drawing ? "your drawing, as the network sees it" : `test digit ${cycle.i + 1} of ${N} · true label ${truth}`}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold" style={{ color: truth !== undefined && pred !== truth ? C.bad : C.signal, opacity: showP ? 1 : 0.15 }}>
                  {pred}
                </span>
                <span className="text-sm text-ink-2">{showP ? `${pct(P[pred])} sure` : ""}</span>
              </p>
            </div>
          </div>
          <Bars P={showP ? P : null} truth={truth} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <VizButton onClick={() => setStrokes([])} disabled={!drawing}>
          Clear
        </VizButton>
        <p className="text-sm text-ink-3">
          Trained on 1,000 digits of 8 × 8 pixels; {TEST_RESULT.correct} of {TEST_RESULT.total} test digits right. Your drawing is scaled to fill a 32 × 32 box and each 4 × 4
          block is counted, the way the dataset was made.
        </p>
      </div>
    </div>
  );
}

/** A smooth drawing canvas (mouse, pen or finger). Reports the 8 × 8 digit as you draw. */
function DrawPad({
  strokes,
  setStrokes,
  onDigit,
}: {
  strokes: Stroke[];
  setStrokes: (s: Stroke[] | ((s: Stroke[]) => Stroke[])) => void;
  onDigit: (px: number[] | null) => void;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Stroke | null>(null);
  const theme = useTheme();
  const size = Math.max(160, Math.min(320, width || 260));

  const paint = useCallback(
    (all: Stroke[]) => {
      const cv = canvas.current;
      const ctx = cv?.getContext("2d");
      if (!cv || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.strokeStyle = hexOf(C.ink, theme);
      ctx.fillStyle = hexOf(C.ink, theme);
      ctx.lineWidth = size * 0.065;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const st of all) {
        if (st.length === 1) {
          ctx.beginPath();
          ctx.arc(st[0].x * size, st[0].y * size, ctx.lineWidth / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(st[0].x * size, st[0].y * size);
        for (let i = 1; i < st.length - 1; i++) {
          const mx = ((st[i].x + st[i + 1].x) / 2) * size;
          const my = ((st[i].y + st[i + 1].y) / 2) * size;
          ctx.quadraticCurveTo(st[i].x * size, st[i].y * size, mx, my);
        }
        const l = st[st.length - 1];
        ctx.lineTo(l.x * size, l.y * size);
        ctx.stroke();
      }
    },
    [size, theme],
  );

  // size the canvas for the screen
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    paint(strokes);
  }, [size, paint, strokes]);

  // recompute the 8 × 8 digit, at most once a frame
  const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => onDigit(strokes.length ? strokesToDigit(strokes) : null));
    return () => cancelAnimationFrame(raf.current);
  }, [strokes, onDigit]);

  const point = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current = [point(e)];
    setStrokes((s) => [...s, live.current!]);
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!live.current) return;
    const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const st = live.current;
    for (const ev of evs.length ? evs : [e.nativeEvent]) {
      const p = point(ev);
      const q = st[st.length - 1];
      if (Math.hypot(p.x - q.x, p.y - q.y) > 0.004) st.push(p);
    }
    setStrokes((s) => [...s.slice(0, -1), [...st]]);
  };
  const onUp = () => {
    live.current = null;
  };

  return (
    <div ref={wrapRef} className="w-full sm:w-[min(320px,48%)] sm:shrink-0">
      <div className="relative mx-auto" style={{ width: size, height: size }}>
        <canvas
          ref={canvas}
          className="absolute inset-0 rounded-lg border border-line-strong bg-bg"
          style={{ width: size, height: size, touchAction: "none", cursor: "crosshair" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label="Drawing pad: draw a digit from 0 to 9"
        />
        {!strokes.length && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-ink-3">Draw a digit, 0 to 9</p>
        )}
      </div>
    </div>
  );
}
