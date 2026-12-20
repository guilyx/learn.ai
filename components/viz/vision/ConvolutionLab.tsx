"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Legend,
  Readout,
  Segmented,
  Slider,
  VizButton,
  VizFrame,
  clamp,
  svgPoint,
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
} from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { brightSquare, conv2d, fmtNum, grey, inkOn, maxAbs, noisySquare, readableOn, smiley, type Grid } from "./images";

/**
 * Convolution, one position at a time. A 3×3 kernel slides over a 16×16
 * image; at each stop the 9 pixels under it are multiplied by the 9 weights
 * and added up into one output number. Play, step, scrub, or tap anywhere.
 */

const W = 560;
const H = 398;
const N = 16;
const K = 3;
const ON = N - K + 1; // 14
const CELL = 13;
const IN_X = 12;
const OUT_X = W - 12 - ON * CELL;
const TOP = 30;
const KCELL = 32;
const K_X = (W - K * KCELL) / 2 + 3;
const K_Y = TOP + (N * CELL - K * KCELL) / 2;
const STRIP_Y = 284;
const SCELL = 32;
const WIN_X = 24;
const PROD_X = 186;
const MONO = "var(--font-geist-mono), monospace";

type KernelId = "blur" | "sharpen" | "vertical" | "horizontal" | "custom";
type ImageId = "square" | "smiley" | "noisy";

const PRESETS: Record<Exclude<KernelId, "custom">, Grid> = {
  blur: [
    [1 / 9, 1 / 9, 1 / 9],
    [1 / 9, 1 / 9, 1 / 9],
    [1 / 9, 1 / 9, 1 / 9],
  ],
  sharpen: [
    [0, -1, 0],
    [-1, 5, -1],
    [0, -1, 0],
  ],
  vertical: [
    [-1, 0, 1],
    [-1, 0, 1],
    [-1, 0, 1],
  ],
  horizontal: [
    [-1, -1, -1],
    [0, 0, 0],
    [1, 1, 1],
  ],
};
const IDENTITY: Grid = [
  [0, 0, 0],
  [0, 1, 0],
  [0, 0, 0],
];

const CAPTIONS: Record<KernelId, string> = {
  blur: "Blur: every weight is 1/9, so each output is the average of the 9 pixels under the window. Edges go soft and noise gets smoothed out.",
  sharpen: "Sharpen: 5 × the centre minus its 4 neighbours. Flat areas come out unchanged; any difference from the neighbours is exaggerated.",
  vertical: "Vertical edges: right column minus left column. Positive where it gets brighter going right, negative where it gets darker, zero on flat areas.",
  horizontal: "Horizontal edges: bottom row minus top row. Lights up where brightness changes as you go down.",
  custom: "Your own kernel. Tap a weight in the kernel to change it and watch the feature map update.",
};

const IMAGES: Record<ImageId, () => Grid> = {
  square: () => brightSquare(N),
  smiley: () => smiley(N),
  noisy: () => noisySquare(N),
};

const w2s = (w: number) => (Math.abs(w - 1 / 9) < 1e-9 ? "1/9" : fmtNum(w, 2));

/** Opaque diverging colour: the model colour for positive, ink for negative (far apart in lightness and hue). */
const NEG = C.ink;
function signed(v: number, scale: number) {
  if (scale === 0 || Math.abs(v) < 1e-9) return C.surface2;
  const a = 0.12 + 0.78 * Math.min(1, Math.abs(v) / scale);
  return mix(v > 0 ? C.signal : NEG, v > 0 ? a : a * 0.85, C.surface2);
}

export function ConvolutionLab({ kernel: kernelInit = "vertical", image: imageInit = "square" }: { kernel?: KernelId; image?: ImageId }) {
  const theme = useTheme();
  const [kid, setKid] = useState<KernelId>(kernelInit in CAPTIONS ? kernelInit : "vertical");
  const [kernel, setKernel] = useState<Grid>(kid === "custom" ? IDENTITY : PRESETS[kid as Exclude<KernelId, "custom">]);
  const [imgId, setImgId] = useState<ImageId>(imageInit in IMAGES ? imageInit : "square");
  const [pos, setPos] = useState(5 * ON + 3);
  const [playing, setPlaying] = useState(false);
  const [fast, setFast] = useState(false);
  const [sel, setSel] = useState<{ i: number; j: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();

  const img = useMemo(() => IMAGES[imgId]().map((row) => row.map((v) => Math.round((v / 255) * 100) / 100)), [imgId]);
  const out = useMemo(() => conv2d(img, kernel), [img, kernel]);
  const scale = useMemo(() => maxAbs(out), [out]);
  const kScale = Math.max(...kernel.flat().map(Math.abs), 1e-9);

  const r0 = Math.floor(pos / ON);
  const c0 = pos % ON;
  const win = kernel.map((row, i) => row.map((_, j) => img[r0 + i][c0 + j]));
  const prods = kernel.map((row, i) => row.map((w, j) => w * img[r0 + i][c0 + j]));
  const total = out[r0][c0];

  const acc = useRef(0);
  const posRef = useRef(pos);
  posRef.current = pos;
  useAnimationFrame(
    (dt) => {
      acc.current += dt * (fast ? 14 : 2.2);
      if (acc.current < 1) return;
      const steps = Math.floor(acc.current);
      acc.current -= steps;
      const next = posRef.current + steps;
      if (next >= ON * ON - 1) {
        setPos(ON * ON - 1);
        setPlaying(false);
      } else setPos(next);
    },
    playing && inView,
  );

  const play = () => {
    if (playing) return setPlaying(false);
    if (reduced) return setPos(ON * ON - 1);
    if (pos >= ON * ON - 1) setPos(0);
    acc.current = 0;
    setPlaying(true);
  };

  const pickPreset = (id: KernelId) => {
    setKid(id);
    setSel(null);
    setKernel(id === "custom" ? IDENTITY : PRESETS[id]);
  };
  const setWeight = (v: number) => {
    if (!sel) return;
    setKid("custom");
    setKernel((k) => k.map((row, i) => row.map((w, j) => (i === sel.i && j === sel.j ? v : w))));
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    const p = svgPoint(svg.current, e);
    const ic = Math.floor((p.x - IN_X) / CELL);
    const ir = Math.floor((p.y - TOP) / CELL);
    if (ic >= 0 && ic < N && ir >= 0 && ir < N) {
      setPlaying(false);
      setPos(clamp(ir - 1, 0, ON - 1) * ON + clamp(ic - 1, 0, ON - 1));
      return;
    }
    const oc = Math.floor((p.x - OUT_X) / CELL);
    const or = Math.floor((p.y - TOP) / CELL);
    if (oc >= 0 && oc < ON && or >= 0 && or < ON) {
      setPlaying(false);
      setPos(or * ON + oc);
      return;
    }
    const kc = Math.floor((p.x - K_X) / KCELL);
    const kr = Math.floor((p.y - K_Y) / KCELL);
    if (kc >= 0 && kc < K && kr >= 0 && kr < K) setSel((s) => (s && s.i === kr && s.j === kc ? null : { i: kr, j: kc }));
  };

  const winCx = IN_X + (c0 + 1.5) * CELL;
  const winCy = TOP + (r0 + 1.5) * CELL;
  const outCx = OUT_X + (c0 + 0.5) * CELL;
  const outCy = TOP + (r0 + 0.5) * CELL;

  return (
    <VizFrame
      title="Slide a kernel over an image"
      hint="Play, scrub, or tap the image"
      readouts={
        <>
          <Readout label="window at" value={`row ${r0}, col ${c0}`} color={C.a} />
          <Readout label="output" value={fmtNum(total, 2)} color={total < -1e-9 ? NEG : C.signal} big />
          <Readout label="feature map" value={`${ON} × ${ON}`} />
        </>
      }
      controls={
        <>
          <div className="sm:col-span-2">
            <Segmented
              label="Kernel"
              value={kid}
              onChange={pickPreset}
              options={[
                { value: "vertical", label: "Vertical edge" },
                { value: "horizontal", label: "Horizontal edge" },
                { value: "blur", label: "Blur" },
                { value: "sharpen", label: "Sharpen" },
                { value: "custom", label: "Custom" },
              ]}
            />
          </div>
          <Segmented
            label="Image"
            value={imgId}
            onChange={setImgId}
            options={[
              { value: "square", label: "Square" },
              { value: "smiley", label: "Smiley" },
              { value: "noisy", label: "Noisy square" },
            ]}
          />
          <Slider
            label="Window position"
            value={pos}
            min={0}
            max={ON * ON - 1}
            step={1}
            onChange={(v) => {
              setPlaying(false);
              setPos(v);
            }}
            color={C.a}
            format={(v) => `${v + 1} / ${ON * ON}`}
          />
          {sel ? (
            <Slider
              label={`Weight at row ${sel.i}, col ${sel.j}`}
              value={kernel[sel.i][sel.j]}
              min={-5}
              max={5}
              step={0.25}
              onChange={setWeight}
              format={(v) => w2s(v)}
            />
          ) : (
            <p className="self-end text-sm text-ink-3">Tap a weight in the kernel to edit it.</p>
          )}
        </>
      }
      caption={CAPTIONS[kid]}
    >
      <div ref={wrap}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full select-none"
          style={{ touchAction: "manipulation" }}
          role="img"
          aria-label="A 3 by 3 kernel sliding over a 16 by 16 image, producing a 14 by 14 feature map"
          onPointerDown={onDown}
        >
          <style>{`@keyframes convlab-pop { from { opacity: 0 } to { opacity: 1 } }`}</style>
          {/* labels */}
          <text x={IN_X} y={TOP - 10} fontSize={11.5} fill={C.ink2}>
            Image <tspan fill={C.ink3}>16 × 16</tspan>
          </text>
          <text x={K_X + (K * KCELL) / 2} y={K_Y - 10} fontSize={11.5} fill={C.ink2} textAnchor="middle">
            Kernel
          </text>
          <text x={OUT_X} y={TOP - 10} fontSize={11.5} fill={C.ink2}>
            Feature map <tspan fill={C.ink3}>14 × 14</tspan>
          </text>

          {/* input image */}
          {img.map((row, r) =>
            row.map((v, c) => (
              <rect key={`i${r}-${c}`} x={IN_X + c * CELL} y={TOP + r * CELL} width={CELL} height={CELL} fill={grey(v * 255)} shapeRendering="crispEdges" />
            )),
          )}
          <rect x={IN_X} y={TOP} width={N * CELL} height={N * CELL} fill="none" stroke={C.lineStrong} />

          {/* output map, filled up to the current position */}
          {out.map((row, r) =>
            row.map((v, c) => (
              <rect
                key={`o${r}-${c}`}
                x={OUT_X + c * CELL}
                y={TOP + r * CELL}
                width={CELL}
                height={CELL}
                fill={r * ON + c <= pos ? signed(v, scale) : C.bg}
                shapeRendering="crispEdges"
              />
            )),
          )}
          <rect x={OUT_X} y={TOP} width={ON * CELL} height={ON * CELL} fill="none" stroke={C.lineStrong} />

          {/* connector from window to output cell */}
          <line x1={winCx} y1={winCy} x2={outCx} y2={outCy} stroke={C.ink3} strokeDasharray="3 4" />
          <rect x={IN_X + c0 * CELL} y={TOP + r0 * CELL} width={K * CELL} height={K * CELL} fill={C.a} fillOpacity={0.12} stroke={C.a} strokeWidth={2.5} rx={2} />
          <rect x={OUT_X + c0 * CELL} y={TOP + r0 * CELL} width={CELL} height={CELL} fill="none" stroke={C.signal} strokeWidth={2.5} rx={1.5} />

          {/* kernel */}
          {kernel.map((row, i) =>
            row.map((w, j) => {
              const on = sel && sel.i === i && sel.j === j;
              return (
                <g key={`k${i}-${j}`} style={{ cursor: "pointer" }}>
                  <rect
                    x={K_X + j * KCELL + 1}
                    y={K_Y + i * KCELL + 1}
                    width={KCELL - 2}
                    height={KCELL - 2}
                    rx={6}
                    fill={signed(w, kScale)}
                    stroke={on ? C.ink : C.line}
                    strokeWidth={on ? 2 : 1}
                  />
                  <text x={K_X + (j + 0.5) * KCELL} y={K_Y + (i + 0.5) * KCELL + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={readableOn(signed(w, kScale), theme)} fontFamily={MONO}>
                    {w2s(w)}
                  </text>
                </g>
              );
            }),
          )}

          {/* the multiply-and-add strip */}
          <text x={WIN_X} y={STRIP_Y - 12} fontSize={11.5} fill={C.a}>
            Pixels under the window
          </text>
          <text x={PROD_X} y={STRIP_Y - 12} fontSize={11.5} fill={C.ink2}>
            × matching weight
          </text>
          {win.map((row, i) =>
            row.map((v, j) => (
              <g key={`w${i}-${j}`}>
                <rect x={WIN_X + j * SCELL + 1} y={STRIP_Y + i * SCELL + 1} width={SCELL - 2} height={SCELL - 2} rx={5} fill={grey(v * 255)} />
                <text x={WIN_X + (j + 0.5) * SCELL} y={STRIP_Y + (i + 0.5) * SCELL + 4} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={inkOn(v * 255)} fontFamily={MONO}>
                  {fmtNum(v, 2)}
                </text>
              </g>
            )),
          )}
          <text x={WIN_X + K * SCELL + 30} y={STRIP_Y + (K * SCELL) / 2 + 6} textAnchor="middle" fontSize={18} fill={C.ink3}>
            →
          </text>
          {prods.map((row, i) =>
            row.map((v, j) => (
              <g
                key={`p${pos}-${i}-${j}-${kid}`}
                style={playing && fast ? undefined : { animation: "convlab-pop 260ms both", animationDelay: `${(i * 3 + j) * 35}ms` }}
              >
                <rect x={PROD_X + j * SCELL + 1} y={STRIP_Y + i * SCELL + 1} width={SCELL - 2} height={SCELL - 2} rx={5} fill={signed(v, kScale)} />
                <text x={PROD_X + (j + 0.5) * SCELL} y={STRIP_Y + (i + 0.5) * SCELL + 4} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={readableOn(signed(v, kScale), theme)} fontFamily={MONO}>
                  {fmtNum(v, 2)}
                </text>
              </g>
            )),
          )}
          <text x={PROD_X + K * SCELL + 26} y={STRIP_Y + (K * SCELL) / 2 + 6} textAnchor="middle" fontSize={18} fill={C.ink3}>
            Σ
          </text>
          <g transform={`translate(${PROD_X + K * SCELL + 50} ${STRIP_Y})`}>
            <rect width={W - (PROD_X + K * SCELL + 50) - 14} height={K * SCELL} rx={14} fill={C.surface2} stroke={C.line} />
            <text x={14} y={22} fontSize={11} fill={C.ink3}>
              add all 9 up
            </text>
            <text x={14} y={62} fontSize={30} fontWeight={600} fill={total < -1e-9 ? NEG : C.signal} fontFamily={MONO}>
              {fmtNum(total, 2)}
            </text>
            <text x={14} y={84} fontSize={10.5} fill={C.ink3}>
              → feature map, row {r0}, col {c0}
            </text>
          </g>
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
          <div className="flex flex-wrap gap-2">
            <VizButton variant="primary" onClick={play}>
              {playing ? "❚❚ Pause" : pos >= ON * ON - 1 ? "↺ Replay" : "▶ Play"}
            </VizButton>
            <VizButton
              onClick={() => {
                setPlaying(false);
                setPos((p) => Math.min(ON * ON - 1, p + 1));
              }}
              disabled={pos >= ON * ON - 1}
            >
              Step
            </VizButton>
            <VizButton onClick={() => setFast((f) => !f)}>Speed: {fast ? "fast" : "slow"}</VizButton>
            <VizButton
              onClick={() => {
                setPlaying(false);
                setPos(ON * ON - 1);
              }}
            >
              Fill all
            </VizButton>
          </div>
          <Legend
            items={[
              { color: C.signal, label: "positive" },
              { color: NEG, label: "negative" },
            ]}
          />
        </div>
      </div>
    </VizFrame>
  );
}
