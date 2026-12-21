"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Readout, Segmented, VizButton, VizFrame, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { rng } from "@/lib/data";
import { argmax, digitAt, forward, initParams, permutation, scale, trainStep, type Params } from "./cnn";
import { CellGrid, Loading, MONO, fmt, inkFill, pct, useDigitData } from "./parts";

/**
 * The chapter's CNN (8 filters, 810 parameters), trained live on the 1,000 training digits with
 * mini-batch gradient descent. 24 test digits show what it currently reads; the charts track the
 * training loss and accuracy on all 300 test digits.
 */

const W = 560;
const H = 360;
const EPOCHS = 20;
const SHOWN = 24;
const FRAMES_PER_EPOCH = 40;
const LRS = [0.01, 0.1, 1];
const BATCHES = [1, 16, 250];

const GRID_Y = 26;
const CELL = 3.6;
const PITCH = 45.5;
const CH = { y0: 340, y1: 226, w: 226, gap: 62, x: 44 };

type Hist = { t: number; loss: number; acc: number }[];

export function CnnDigitTrainer() {
  const data = useDigitData();
  const [lr, setLr] = useState(0.1);
  const [batch, setBatch] = useState(16);
  const [running, setRunning] = useState(false);
  const [epochF, setEpochF] = useState(0);
  const [hist, setHist] = useState<Hist>([]);
  const [preds, setPreds] = useState<number[]>([]);
  const [acc, setAcc] = useState(0);
  const [diverged, setDiverged] = useState(false);

  const net = useRef<Params>(initParams(8, 0));
  const order = useRef<number[]>([]);
  const pos = useRef(0);
  const steps = useRef(0);
  const lossSum = useRef({ s: 0, n: 0 });
  const rand = useRef(rng(1));

  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();

  const X = useMemo(() => (data ? Float64Array.from(data.train, (v) => v / 16) : null), [data]);
  const testX = useMemo(() => (data ? Array.from({ length: 300 }, (_, i) => scale(digitAt(data.test, i))) : []), [data]);

  const evaluate = useCallback(() => {
    if (!data) return { acc: 0, preds: [] as number[] };
    let ok = 0;
    const p: number[] = [];
    for (let i = 0; i < 300; i++) {
      const k = argmax(forward(net.current, testX[i]).P);
      if (k === data.testLabels[i]) ok++;
      if (i < SHOWN) p.push(k);
    }
    return { acc: ok / 300, preds: p };
  }, [data, testX]);

  const reset = useCallback(() => {
    net.current = initParams(8, 0);
    rand.current = rng(1);
    order.current = permutation(1000, rand.current);
    pos.current = 0;
    steps.current = 0;
    lossSum.current = { s: 0, n: 0 };
    setEpochF(0);
    setHist([]);
    setDiverged(false);
    setRunning(false);
    const e = evaluate();
    setAcc(e.acc);
    setPreds(e.preds);
  }, [evaluate]);

  useEffect(() => {
    if (data) reset();
  }, [data, lr, batch, reset]);

  /** Train for a fraction of an epoch, then measure. */
  const advance = useCallback(
    (fraction: number) => {
      if (!X || !data) return;
      const perEpoch = Math.ceil(1000 / batch);
      let todo = Math.max(1, Math.round(perEpoch * fraction));
      while (todo-- > 0) {
        if (pos.current >= 1000) {
          order.current = permutation(1000, rand.current);
          pos.current = 0;
        }
        const idx = order.current.slice(pos.current, pos.current + batch);
        pos.current += batch;
        const l = trainStep(net.current, X, data.trainLabels, idx, lr);
        steps.current++;
        lossSum.current.s += l;
        lossSum.current.n++;
      }
      const t = steps.current / perEpoch;
      const loss = lossSum.current.s / lossSum.current.n;
      lossSum.current = { s: 0, n: 0 };
      const bad = !Number.isFinite(loss) || !Number.isFinite(net.current.W[0]);
      const e = evaluate();
      setEpochF(t);
      setAcc(e.acc);
      setPreds(e.preds);
      setHist((h) => [...h, { t, loss: bad ? 99 : loss, acc: e.acc }]);
      if (bad) {
        setDiverged(true);
        setRunning(false);
      }
      if (t >= EPOCHS - 1e-9) setRunning(false);
    },
    [X, data, batch, lr, evaluate],
  );

  const frame = useRef(0);
  useAnimationFrame(
    () => {
      frame.current++;
      if (frame.current % 4 === 0) advance(4 / FRAMES_PER_EPOCH);
    },
    running && inView,
  );

  if (!data)
    return (
      <VizFrame title="Train the digit reader">
        <div ref={wrap}>
          <Loading ratio={`${W} / ${H}`} />
        </div>
      </VizFrame>
    );

  const play = () => {
    if (running) return setRunning(false);
    if (epochF >= EPOCHS - 1e-9 || diverged) reset();
    if (reduced) {
      for (let i = 0; i < EPOCHS; i++) advance(1);
      return;
    }
    setRunning(true);
  };

  const last = hist[hist.length - 1];
  const ex = (t: number) => CH.x + (t / EPOCHS) * CH.w;
  const lossY = (v: number) => CH.y0 - (Math.min(v, 2.5) / 2.5) * (CH.y0 - CH.y1);
  const accY = (v: number) => CH.y0 - v * (CH.y0 - CH.y1);
  const lossPath = hist.map((h, i) => `${i ? "L" : "M"}${ex(h.t).toFixed(1)},${lossY(h.loss).toFixed(1)}`).join("");
  const accPath = [{ t: 0, acc: hist.length ? hist[0].acc : acc }, ...hist]
    .map((h, i) => `${i ? "L" : "M"}${(ex(h.t) + CH.w + CH.gap).toFixed(1)},${accY(h.acc).toFixed(1)}`)
    .join("");

  return (
    <VizFrame
      title="Train the digit reader"
      hint="Press Train"
      readouts={
        <>
          <Readout label="epoch" value={fmt(epochF, 1)} />
          <Readout label="training loss" value={last ? (last.loss > 50 ? "∞" : fmt(last.loss, 2)) : "–"} color={C.b} />
          <Readout label="right on 300 test digits" value={pct(acc)} color={C.good} big />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <VizButton variant="primary" onClick={play}>
              {running ? "❚❚ Pause" : epochF >= EPOCHS - 1e-9 || diverged ? "↺ Train again" : epochF > 0 ? "▶ Continue" : "▶ Train"}
            </VizButton>
            <VizButton onClick={reset}>Reset</VizButton>
          </div>
          <Segmented label="Learning rate" value={lr} onChange={setLr} options={LRS.map((v) => ({ value: v, label: String(v) }))} />
          <Segmented label="Batch size" value={batch} onChange={setBatch} options={BATCHES.map((v) => ({ value: v, label: String(v) }))} />
        </>
      }
      caption={
        diverged
          ? "The steps were so big that the weights shot off to infinity. Pick a smaller learning rate."
          : `Every step: take the next ${batch === 1 ? "digit" : `${batch} digits`}, run them forward, measure the loss, backpropagate, nudge all 810 weights. One epoch is ${Math.ceil(1000 / batch)} steps. Changing a setting starts again from the same random weights.`
      }
    >
      <div ref={wrap}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`A CNN training on handwritten digits. After ${fmt(epochF, 1)} epochs it reads ${pct(acc)} of the test digits correctly.`}>
          <text x={14} y={16} fontSize={11.5} fill={C.ink2}>
            What it reads now <tspan fill={C.ink3}>(the first 24 test digits)</tspan>
          </text>
          {Array.from({ length: SHOWN }, (_, i) => {
            const col = i % 12;
            const row = Math.floor(i / 12);
            const x = 14 + col * PITCH;
            const y = GRID_Y + row * 88;
            const truth = data.testLabels[i];
            const p = preds[i];
            const ok = p === truth;
            return (
              <g key={i}>
                <CellGrid x={x} y={y} rows={8} cols={8} cell={CELL} values={scale(digitAt(data.test, i))} fill={inkFill} outline={C.line} />
                <text x={x + 4 * CELL} y={y + 8 * CELL + 18} fontSize={15} fontWeight={700} textAnchor="middle" fontFamily={MONO} fill={ok ? C.signal : C.bad}>
                  {p ?? "?"}
                </text>
                <text x={x + 4 * CELL} y={y + 8 * CELL + 33} fontSize={10.5} textAnchor="middle" fill={ok ? C.good : C.bad}>
                  {ok ? "✓" : `✗ ${truth}`}
                </text>
              </g>
            );
          })}

          {/* charts */}
          {[
            { x: CH.x, label: "Training loss", top: "2.5", color: C.b, path: lossPath },
            { x: CH.x + CH.w + CH.gap, label: "Test accuracy", top: "100%", color: C.good, path: accPath },
          ].map((c) => (
            <g key={c.label}>
              <text x={c.x} y={CH.y1 - 10} fontSize={11.5} fill={C.ink2}>
                {c.label}
              </text>
              <line x1={c.x} x2={c.x + CH.w} y1={CH.y0} y2={CH.y0} stroke={C.lineStrong} />
              <line x1={c.x} x2={c.x} y1={CH.y0} y2={CH.y1} stroke={C.lineStrong} />
              <line x1={c.x} x2={c.x + CH.w} y1={CH.y1} y2={CH.y1} stroke={C.line} strokeDasharray="2 3" />
              <text x={c.x - 5} y={CH.y1 + 4} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
                {c.top}
              </text>
              <text x={c.x - 5} y={CH.y0 + 3} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
                0
              </text>
              <text x={c.x + CH.w} y={CH.y0 + 13} fontSize={10} fill={C.ink3} textAnchor="end" fontFamily={MONO}>
                {EPOCHS} epochs
              </text>
              {c.path && <path d={c.path} fill="none" stroke={c.color} strokeWidth={2} strokeLinejoin="round" />}
            </g>
          ))}
        </svg>
      </div>
    </VizFrame>
  );
}
