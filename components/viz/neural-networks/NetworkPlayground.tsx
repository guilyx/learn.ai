"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Readout, Segmented, Slider, VizButton, VizFrame } from "@/components/viz/kit";
import { C, mix, hexOf, rgbOf, rgbaOf } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { accuracy, createMLP, predict, trainEpoch, type Activation, type MLP } from "@/lib/nn";
import { circles, moons, spiral, xor, type Pt } from "@/lib/data";

/**
 * A real neural network, trained live in the browser with lib/nn.ts.
 * Background = the network's probability of class B everywhere, plus its decision boundary.
 */

export type PlaygroundDataset = "circles" | "xor" | "moons" | "spiral";

export const PLAYGROUND_DATA: Record<PlaygroundDataset, { train: () => Pt[]; test: () => Pt[]; label: string }> = {
  circles: { train: () => circles(160, 5, 0.08), test: () => circles(80, 105, 0.08), label: "Ring" },
  xor: { train: () => xor(160, 7, 0.06), test: () => xor(80, 107, 0.06), label: "XOR" },
  moons: { train: () => moons(160, 13, 0.07), test: () => moons(80, 113, 0.07), label: "Moons" },
  spiral: { train: () => spiral(200, 11, 0.04, 1.25), test: () => spiral(100, 111, 0.04, 1.25), label: "Spiral" },
};

export const PLAYGROUND_BATCH = 16;
export const PLAYGROUND_SEED = 1;
const LRS = [0.01, 0.03, 0.1, 0.3, 1, 3];
const DOM = 1.25;
const RES = 50;
const EPOCHS_PER_FRAME = 2;

// Field colours for the active theme, refreshed at every draw (canvas can't read CSS variables).
let RA = [0, 0, 0];
let RB = [0, 0, 0];
let RS = [0, 0, 0];

function meanLoss(net: MLP, data: Pt[]) {
  let s = 0;
  for (const p of data) {
    const q = predict(net, p.x, p.y);
    s += -(p.label * Math.log(q + 1e-9) + (1 - p.label) * Math.log(1 - q + 1e-9));
  }
  return s / data.length;
}

type Snap = {
  epoch: number;
  loss: number;
  testLoss: number;
  acc: number;
  testAcc: number;
  W: number[][][];
  hist: number[];
  testHist: number[];
  diverged: boolean;
};

export function NetworkPlayground({
  dataset = "circles",
  layers = 1,
  units = 4,
  activation = "tanh",
  lr = 0.3,
}: {
  dataset?: PlaygroundDataset;
  layers?: number;
  units?: number;
  activation?: Activation;
  lr?: number;
}) {
  const [ds, setDs] = useState<PlaygroundDataset>(dataset);
  const [nLayers, setNLayers] = useState(Number(layers));
  const [nUnits, setNUnits] = useState(Number(units));
  const [act, setAct] = useState<Activation>(activation);
  const [rate, setRate] = useState(Number(lr));
  const [running, setRunning] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [snap, setSnap] = useState<Snap | null>(null);

  const data = useMemo(() => ({ train: PLAYGROUND_DATA[ds].train(), test: PLAYGROUND_DATA[ds].test() }), [ds]);
  const sizes = useMemo(() => [2, ...Array.from({ length: nLayers }, () => nUnits), 1], [nLayers, nUnits]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const net = useRef<MLP | null>(null);
  const epoch = useRef(0);
  const hist = useRef<number[]>([]);
  const testHist = useRef<number[]>([]);
  const dirty = useRef(true);
  const theme = useTheme();
  useEffect(() => {
    dirty.current = true;
  }, [theme]);
  const diverged = useRef(false);
  const live = useRef({ running, rate, data, showTest });
  live.current = { running, rate, data, showTest };

  const publish = useCallback(() => {
    const n = net.current;
    if (!n) return;
    const d = live.current.data;
    setSnap({
      epoch: epoch.current,
      loss: hist.current.length ? hist.current[hist.current.length - 1] : meanLoss(n, d.train),
      testLoss: testHist.current.length ? testHist.current[testHist.current.length - 1] : meanLoss(n, d.test),
      acc: accuracy(n, d.train),
      testAcc: accuracy(n, d.test),
      W: n.W.map((l) => l.map((r) => r.slice())),
      hist: hist.current.slice(),
      testHist: testHist.current.slice(),
      diverged: diverged.current,
    });
  }, []);

  const trainOnce = useCallback(() => {
    const n = net.current;
    if (!n || diverged.current) return;
    const { rate: r, data: d } = live.current;
    const l = trainEpoch(n, d.train, r, PLAYGROUND_BATCH);
    epoch.current++;
    if (!Number.isFinite(l) || n.W.some((L) => L.some((row) => row.some((w) => !Number.isFinite(w))))) {
      diverged.current = true;
      setRunning(false);
      return;
    }
    hist.current.push(l);
    testHist.current.push(meanLoss(n, d.test));
    dirty.current = true;
  }, []);

  const reset = useCallback(() => {
    net.current = createMLP(sizes, act, PLAYGROUND_SEED);
    epoch.current = 0;
    hist.current = [];
    testHist.current = [];
    diverged.current = false;
    dirty.current = true;
    publish();
  }, [sizes, act, publish]);

  // a new architecture, activation or dataset starts a fresh network
  useEffect(() => {
    reset();
  }, [reset, data]);

  useEffect(() => {
    dirty.current = true;
  }, [showTest]);

  // render + training loop
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const field = document.createElement("canvas");
    field.width = RES;
    field.height = RES;
    const fctx = field.getContext("2d")!;
    const img = fctx.createImageData(RES, RES);
    const probs = new Float32Array((RES + 1) * (RES + 1));
    let size = 0;
    let visible = false;
    let raf = 0;
    let frame = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size = cv.clientWidth;
      cv.width = Math.round(size * dpr);
      cv.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty.current = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(cv);

    const toPx = (v: number) => ((v + DOM) / (2 * DOM)) * size;

    const draw = () => {
      const n = net.current;
      if (!n || !size) return;
      RA = rgbOf(C.a);
      RB = rgbOf(C.b);
      RS = rgbOf(C.surface);
      for (let j = 0; j <= RES; j++)
        for (let i = 0; i <= RES; i++) probs[j * (RES + 1) + i] = predict(n, (i / RES) * 2 * DOM - DOM, DOM - (j / RES) * 2 * DOM);
      for (let j = 0; j < RES; j++)
        for (let i = 0; i < RES; i++) {
          const p = probs[j * (RES + 1) + i];
          const a = 0.06 + 0.3 * Math.abs(p - 0.5) * 2;
          const k = (j * RES + i) * 4;
          // blend over the surface colour so the field is opaque (no seams)
          for (let c = 0; c < 3; c++) img.data[k + c] = RS[c] + (RA[c] + (RB[c] - RA[c]) * p - RS[c]) * a;
          img.data[k + 3] = 255;
        }
      fctx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(field, 0, 0, size, size);

      // light grid
      ctx.strokeStyle = hexOf(C.line);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let g = -1; g <= 1; g += 0.5) {
        ctx.moveTo(toPx(g), 0);
        ctx.lineTo(toPx(g), size);
        ctx.moveTo(0, toPx(g));
        ctx.lineTo(size, toPx(g));
      }
      ctx.stroke();

      // boundary: marching squares on p = 0.5
      ctx.strokeStyle = hexOf(C.signal);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const cell = size / RES;
      for (let j = 0; j < RES; j++)
        for (let i = 0; i < RES; i++) {
          const v0 = probs[j * (RES + 1) + i] - 0.5;
          const v1 = probs[j * (RES + 1) + i + 1] - 0.5;
          const v2 = probs[(j + 1) * (RES + 1) + i + 1] - 0.5;
          const v3 = probs[(j + 1) * (RES + 1) + i] - 0.5;
          const pts: [number, number][] = [];
          const edge = (a: number, b: number, ax: number, ay: number, bx: number, by: number) => {
            if (a > 0 !== b > 0) {
              const t = a / (a - b);
              pts.push([(ax + (bx - ax) * t) * cell, (ay + (by - ay) * t) * cell]);
            }
          };
          edge(v0, v1, i, j, i + 1, j);
          edge(v1, v2, i + 1, j, i + 1, j + 1);
          edge(v2, v3, i + 1, j + 1, i, j + 1);
          edge(v3, v0, i, j + 1, i, j);
          if (pts.length >= 2) {
            ctx.moveTo(pts[0][0], pts[0][1]);
            ctx.lineTo(pts[1][0], pts[1][1]);
          }
          if (pts.length === 4) {
            ctx.moveTo(pts[2][0], pts[2][1]);
            ctx.lineTo(pts[3][0], pts[3][1]);
          }
        }
      ctx.stroke();

      const { data: d, showTest: st } = live.current;
      for (const p of d.train) {
        ctx.beginPath();
        ctx.arc(toPx(p.x), toPx(-p.y), 3.6, 0, Math.PI * 2);
        ctx.fillStyle = hexOf(p.label ? C.b : C.a);
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = hexOf(C.surface);
        ctx.stroke();
      }
      if (st)
        for (const p of d.test) {
          ctx.beginPath();
          ctx.arc(toPx(p.x), toPx(-p.y), 3.8, 0, Math.PI * 2);
          ctx.fillStyle = hexOf(C.surface);
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = hexOf(p.label ? C.b : C.a);
          ctx.stroke();
        }
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      if (live.current.running) {
        for (let k = 0; k < EPOCHS_PER_FRAME; k++) trainOnce();
        if (frame++ % 5 === 0) publish();
      }
      if (dirty.current) {
        dirty.current = false;
        draw();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [trainOnce, publish]);

  // when training pauses, publish the final numbers
  useEffect(() => {
    if (!running) publish();
  }, [running, publish]);

  const s = snap;
  const fmtL = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(3));

  return (
    <VizFrame
      title="Neural network playground"
      hint={running ? "Training…" : "Press play"}
      readouts={
        <>
          <Readout label="epoch" value={s ? s.epoch : 0} color={C.ink} />
          <Readout label="loss" value={fmtL(s?.loss)} color={C.b} />
          <Readout label="accuracy" value={s ? `${Math.round(s.acc * 100)}%` : "—"} color={C.signal} big />
          <Readout label="on test data" value={s ? `${Math.round(s.testAcc * 100)}%` : "—"} color={C.ink2} />
        </>
      }
      controls={
        <>
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
            <VizButton variant="primary" onClick={() => setRunning((r) => !r)} disabled={s?.diverged} className="min-w-24">
              {running ? "❚❚ Pause" : "▶ Play"}
            </VizButton>
            <VizButton
              onClick={() => {
                setRunning(false);
                trainOnce();
                publish();
              }}
              disabled={s?.diverged}
            >
              Step
            </VizButton>
            <VizButton
              onClick={() => {
                setRunning(false);
                reset();
              }}
            >
              Reset
            </VizButton>
            <VizButton onClick={() => setShowTest((v) => !v)} variant={showTest ? "primary" : "ghost"}>
              {showTest ? "Hide" : "Show"} test data
            </VizButton>
          </div>
          <Segmented
            label="Data"
            value={ds}
            onChange={(v) => {
              setRunning(false);
              setDs(v);
            }}
            options={(Object.keys(PLAYGROUND_DATA) as PlaygroundDataset[]).map((k) => ({ value: k, label: PLAYGROUND_DATA[k].label }))}
          />
          <Segmented
            label="Activation"
            value={act}
            onChange={(v) => {
              setRunning(false);
              setAct(v);
            }}
            options={[
              { value: "tanh", label: "Tanh" },
              { value: "relu", label: "ReLU" },
              { value: "sigmoid", label: "Sigmoid" },
              { value: "linear", label: "None" },
            ]}
          />
          <Segmented
            label="Hidden layers"
            value={nLayers}
            onChange={(v) => {
              setRunning(false);
              setNLayers(v);
            }}
            options={[1, 2, 3].map((v) => ({ value: v, label: String(v) }))}
          />
          <Slider
            label="units per hidden layer"
            value={nUnits}
            min={1}
            max={12}
            step={1}
            color={C.violet}
            onChange={(v) => {
              setRunning(false);
              setNUnits(v);
            }}
            format={(v) => String(v)}
          />
          <Segmented label="Learning rate" value={rate} onChange={setRate} options={LRS.map((v) => ({ value: v, label: String(v) }))} />
        </>
      }
    >
      <div className="grid gap-4 px-5 pt-4 pb-2 md:grid-cols-[minmax(0,1fr)_230px]">
        <div className="relative">
          <canvas
            ref={canvas}
            className="aspect-square w-full rounded-2xl border border-line"
            role="img"
            aria-label="The network's prediction across the plane, with the training points and its decision boundary"
          />
          {s?.diverged && (
            <div className="absolute inset-0 grid place-items-center rounded-2xl bg-bg/70 p-6 text-center text-sm text-ink-2 backdrop-blur-sm">
              <p>
                The weights blew up. That learning rate is too big for this network.
                <br />
                Lower it and press Reset.
              </p>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 content-start gap-4 md:grid-cols-1">
          <NetDiagram sizes={sizes} W={s?.W ?? []} />
          <LossChart hist={s?.hist ?? []} testHist={s?.testHist ?? []} showTest={showTest} />
        </div>
      </div>
    </VizFrame>
  );
}

/* ───────────── network diagram ───────────── */

function NetDiagram({ sizes, W }: { sizes: number[]; W: number[][][] }) {
  const w = 230;
  const h = 170;
  const L = sizes.length;
  const xs = sizes.map((_, l) => 20 + (l * (w - 40)) / (L - 1));
  const ys = (n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? h / 2 : 16 + (i * (h - 32)) / (n - 1)));
  const pos = sizes.map((n, l) => ys(n).map((y) => ({ x: xs[l], y })));
  let maxW = 1e-6;
  for (const layer of W) for (const row of layer) for (const v of row) maxW = Math.max(maxW, Math.abs(v));
  const r = (n: number) => Math.max(3, Math.min(7, 70 / n));

  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Network diagram with weights">
        {W.length === L - 1 &&
          W.map((layer, l) =>
            layer.map((row, j) =>
              row.map((v, i) => {
                const a = pos[l][i];
                const b = pos[l + 1][j];
                if (!a || !b) return null;
                const m = Math.abs(v) / maxW;
                return (
                  <line
                    key={`${l}-${j}-${i}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={v >= 0 ? C.signal : C.a}
                    strokeOpacity={0.12 + 0.75 * m}
                    strokeWidth={0.5 + 2.5 * m}
                  />
                );
              }),
            ),
          )}
        {pos.map((layer, l) =>
          layer.map((p, i) => (
            <circle
              key={`${l}-${i}`}
              cx={p.x}
              cy={p.y}
              r={r(layer.length)}
              fill={l === 0 ? C.a : l === L - 1 ? C.signal : mix(C.violet, 0.85)}
              stroke={C.surface}
              strokeWidth={1.5}
            />
          )),
        )}
        <text x={xs[0]} y={h - 1} textAnchor="middle" fontSize={9.5} fill={C.ink3}>
          in
        </text>
        <text x={xs[L - 1]} y={h - 1} textAnchor="middle" fontSize={9.5} fill={C.ink3}>
          out
        </text>
      </svg>
      <figcaption className="mt-1 text-[11px] text-ink-3">
        <span style={{ color: C.signal }}>positive</span> and <span style={{ color: C.a }}>negative</span> weights, thicker = bigger
      </figcaption>
    </figure>
  );
}

/* ───────────── loss chart ───────────── */

function LossChart({ hist, testHist, showTest }: { hist: number[]; testHist: number[]; showTest: boolean }) {
  const w = 230;
  const h = 120;
  const m = { l: 34, r: 6, t: 8, b: 22 };
  const n = Math.max(hist.length, 2);
  const top = Math.min(2, Math.max(0.75, ...hist.slice(0, 50)));
  const px = (i: number) => m.l + (i / (n - 1)) * (w - m.l - m.r);
  const py = (v: number) => m.t + (1 - Math.min(top, v) / top) * (h - m.t - m.b);
  const line = (arr: number[]) => {
    if (arr.length < 2) return "";
    const step = Math.max(1, Math.floor(arr.length / 200));
    let d = "";
    for (let i = 0; i < arr.length; i += step) d += `${d ? "L" : "M"}${px(i).toFixed(1)},${py(arr[i]).toFixed(1)}`;
    d += `L${px(arr.length - 1).toFixed(1)},${py(arr[arr.length - 1]).toFixed(1)}`;
    return d;
  };
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Loss over training">
        <line x1={m.l} x2={w - m.r} y1={h - m.b} y2={h - m.b} stroke={C.lineStrong} />
        <line x1={m.l} x2={m.l} y1={m.t} y2={h - m.b} stroke={C.lineStrong} />
        {[0, top / 2, top].map((v) => (
          <text key={v} x={m.l - 5} y={py(v) + 4} textAnchor="end" fontSize={11} fill={C.ink3} fontFamily="var(--font-geist-mono), monospace">
            {v.toFixed(v === 0 ? 0 : 2)}
          </text>
        ))}
        <text x={w - m.r} y={h - 4} textAnchor="end" fontSize={11} fill={C.ink3}>
          epochs →
        </text>
        {showTest && <path d={line(testHist)} fill="none" stroke={C.ink2} strokeWidth={1.4} strokeDasharray="4 3" />}
        <path d={line(hist)} fill="none" stroke={C.b} strokeWidth={2} />
        {hist.length < 2 && (
          <text x={(m.l + w - m.r) / 2} y={h / 2} textAnchor="middle" fontSize={12} fill={C.ink3}>
            loss will appear here
          </text>
        )}
      </svg>
      <figcaption className="mt-1 text-[11px] text-ink-3">
        <span style={{ color: C.b }}>training loss</span>
        {showTest && (
          <>
            {" "}
            · <span className="text-ink-2">test loss (dashed)</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
