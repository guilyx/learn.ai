"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Legend, Readout, Segmented, Slider, VizButton, VizFrame, clamp, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, withAlpha, hexOf, rgbOf, rgbaOf, type Theme } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { blobs, circles, moons, type Pt } from "@/lib/data";
import { lineInBox } from "@/components/viz/classification/shared";

/**
 * What a hidden layer does to space. A 2-unit tanh layer moves every point in
 * three stages: weights (stretch and turn), bias (shift), tanh (squash). Slide
 * from input space to hidden space and watch a straight line become enough.
 */

type DS = "xor" | "moons" | "ring";

/**
 * 2 → 2 (tanh) → 1 (sigmoid). Weights from training lib/nn.ts on each dataset
 * (1500 epochs, lr 0.3, seeds 1 / 5 / 1, light weight decay so tanh isn't fully saturated).
 */
const NETS: Record<DS, { W: number[][]; b: number[]; v: number[]; c: number }> = {
  xor: { W: [[2.631, 2.259], [2.469, 2.536]], b: [1.635, -1.387], v: [4.172, -4.127], c: -4.093 },
  moons: { W: [[0.755, -0.811], [-4.826, -2.274]], b: [0.266, 0.064], v: [9.935, 5.494], c: -0.912 },
  ring: { W: [[2.237, 2.446], [3.6, 1.472]], b: [-1.432, 1.365], v: [3.152, -3.426], c: 4.099 },
};

const DATA: Record<DS, () => Pt[]> = {
  xor: () =>
    blobs(120, 9, 0.17, [
      [-0.55, -0.55],
      [0.55, -0.55],
      [0.55, 0.55],
      [-0.55, 0.55],
    ]).map((p) => ({ ...p, label: p.label % 2 })),
  moons: () => moons(120, 13, 0.07),
  ring: () => circles(120, 5, 0.08),
};

const LABEL: Record<DS, string> = { xor: "XOR", moons: "Moons", ring: "Ring" };

const W = 560;
const H = 440;
const PAD = 18;
const GRID = 44;
const MS = 56; // marching-squares resolution for the boundary

/** Opaque colour for probability p of class B: class A → class B colour, stronger when confident. */
function blend(p: number, theme: Theme) {
  const HA = rgbOf(C.a, theme);
  const HB = rgbOf(C.b, theme);
  const HS = rgbOf(C.surface, theme);
  const a = 0.08 + 0.24 * Math.abs(2 * p - 1);
  const ch = (k: number) => Math.round(HS[k] + (HA[k] + (HB[k] - HA[k]) * p - HS[k]) * a);
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`;
}

const ease = (s: number) => (s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2);
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

type V2 = [number, number];

export function SpaceFolding({ dataset: initial = "xor", datasets = true }: { dataset?: DS; datasets?: boolean }) {
  const [ds, setDs] = useState<DS>(initial);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();

  const net = NETS[ds];
  const theme = useTheme();
  const pre = useMemo(() => {
    const data = DATA[ds]();
    const hidden = (x: number, y: number): V2 => [
      net.W[0][0] * x + net.W[0][1] * y + net.b[0],
      net.W[1][0] * x + net.W[1][1] * y + net.b[1],
    ];
    const prob = (x: number, y: number) => {
      const [a, b] = hidden(x, y);
      return sigmoid(net.v[0] * Math.tanh(a) + net.v[1] * Math.tanh(b) + net.c);
    };
    // input domain: data extent plus a margin, made square
    const xs = data.map((p) => p.x);
    const ys = data.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    // cover the whole first view (same fit as the camera below), plus a margin
    const aspect = (H - 2 * PAD) / (W - 2 * PAD);
    const spanX = Math.max(0.6, (Math.max(...xs) - Math.min(...xs)) * 1.18, ((Math.max(...ys) - Math.min(...ys)) * 1.18) / aspect) * 1.06;
    const D = { x0: cx - spanX / 2, x1: cx + spanX / 2, y0: cy - (spanX * aspect) / 2, y1: cy + (spanX * aspect) / 2 };
    const gx = (i: number) => D.x0 + (i / GRID) * (D.x1 - D.x0);
    const gy = (j: number) => D.y0 + (j / GRID) * (D.y1 - D.y0);

    // colour of each grid cell, from the network's prediction (averaged so edges are smooth)
    const cells: string[] = [];
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        let p = 0;
        for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) p += prob(gx(i + (u + 0.5) / 2), gy(j + (v + 0.5) / 2));
        cells.push(blend(p / 4, theme));
      }

    // decision boundary p = 0.5 in input space (marching squares), as segments
    const segs: [V2, V2][] = [];
    const mx = (i: number) => D.x0 + (i / MS) * (D.x1 - D.x0);
    const my = (j: number) => D.y0 + (j / MS) * (D.y1 - D.y0);
    const val: number[] = [];
    for (let j = 0; j <= MS; j++) for (let i = 0; i <= MS; i++) val.push(prob(mx(i), my(j)) - 0.5);
    const V = (i: number, j: number) => val[j * (MS + 1) + i];
    for (let j = 0; j < MS; j++)
      for (let i = 0; i < MS; i++) {
        const corners: [number, number, number][] = [
          [i, j, V(i, j)],
          [i + 1, j, V(i + 1, j)],
          [i + 1, j + 1, V(i + 1, j + 1)],
          [i, j + 1, V(i, j + 1)],
        ];
        const pts: V2[] = [];
        for (let k = 0; k < 4; k++) {
          const [ai, aj, av] = corners[k];
          const [bi, bj, bv] = corners[(k + 1) % 4];
          if (av > 0 !== bv > 0) {
            const s = av / (av - bv);
            pts.push([mx(ai + (bi - ai) * s), my(aj + (bj - aj) * s)]);
          }
        }
        if (pts.length >= 2) segs.push([pts[0], pts[1]]);
        if (pts.length === 4) segs.push([pts[2], pts[3]]);
      }

    // each hidden unit's own line, w_j·x + b_j = 0, sampled so it can bend
    const unitLines = [0, 1].map((j) => {
      const s = lineInBox(net.W[j][0], net.W[j][1], net.b[j], D.x0, D.x1, D.y0, D.y1);
      if (!s) return [] as V2[];
      return Array.from({ length: 41 }, (_, k): V2 => [s[0][0] + ((s[1][0] - s[0][0]) * k) / 40, s[0][1] + ((s[1][1] - s[0][1]) * k) / 40]);
    });

    const correct = data.filter((p) => (prob(p.x, p.y) > 0.5 ? 1 : 0) === p.label).length;
    return { data, D, gx, gy, cells, segs, unitLines, acc: correct / data.length };
  }, [ds, net, theme]);

  // the three-stage map from input space to hidden space
  const s = t * 3;
  const s1 = ease(clamp(s, 0, 1));
  const s2 = ease(clamp(s - 1, 0, 1));
  const s3 = ease(clamp(s - 2, 0, 1));
  const phi = (x: number, y: number): V2 => {
    const lx = net.W[0][0] * x + net.W[0][1] * y;
    const ly = net.W[1][0] * x + net.W[1][1] * y;
    if (s < 1) return [x + (lx - x) * s1, y + (ly - y) * s1];
    const ax = lx + net.b[0] * s2;
    const ay = ly + net.b[1] * s2;
    if (s < 2) return [ax, ay];
    return [ax + (Math.tanh(ax) - ax) * s3, ay + (Math.tanh(ay) - ay) * s3];
  };

  // camera: fit the moved data points
  const moved = pre.data.map((p) => phi(p.x, p.y));
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [a, b] of moved) {
    x0 = Math.min(x0, a);
    x1 = Math.max(x1, a);
    y0 = Math.min(y0, b);
    y1 = Math.max(y1, b);
  }
  const span = Math.max(0.6, (x1 - x0) * 1.18, ((y1 - y0) * 1.18 * (W - 2 * PAD)) / (H - 2 * PAD));
  const k = (W - 2 * PAD) / span;
  const mxc = (x0 + x1) / 2;
  const myc = (y0 + y1) / 2;
  const sx = (v: number) => W / 2 + (v - mxc) * k;
  const sy = (v: number) => H / 2 - (v - myc) * k;
  const P = (v: V2) => `${sx(v[0]).toFixed(1)},${sy(v[1]).toFixed(1)}`;

  // grid corners, mapped once per frame
  const corner: V2[][] = [];
  for (let j = 0; j <= GRID; j++) {
    const row: V2[] = [];
    for (let i = 0; i <= GRID; i++) row.push(phi(pre.gx(i), pre.gy(j)));
    corner.push(row);
  }

  // warped field + grid on a canvas underneath the SVG (thousands of quads, no seams)
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cssW, setCssW] = useState(0);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ro = new ResizeObserver(([e]) => setCssW(e.contentRect.width));
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);
  const drawRef = useRef<() => void>(() => {});
  drawRef.current = () => {
    const cv = canvas.current;
    if (!cv || !cssW) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = cssW / W;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(((cssW * H) / W) * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD, 10);
    else ctx.rect(PAD, PAD, W - 2 * PAD, H - 2 * PAD);
    ctx.clip();
    ctx.fillStyle = hexOf(C.surface);
    ctx.fillRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD);
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.9;
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const a = corner[j][i];
        const b = corner[j][i + 1];
        const c = corner[j + 1][i + 1];
        const d = corner[j + 1][i];
        const col = pre.cells[j * GRID + i];
        ctx.beginPath();
        ctx.moveTo(sx(a[0]), sy(a[1]));
        ctx.lineTo(sx(b[0]), sy(b[1]));
        ctx.lineTo(sx(c[0]), sy(c[1]));
        ctx.lineTo(sx(d[0]), sy(d[1]));
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        ctx.fill();
        ctx.stroke();
      }
    // grid lines every 4 cells
    ctx.strokeStyle = rgbaOf(C.ink3, 0.3);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let j = 0; j <= GRID; j += 4)
      for (let i = 0; i <= GRID; i++) {
        const p = corner[j][i];
        if (i === 0) ctx.moveTo(sx(p[0]), sy(p[1]));
        else ctx.lineTo(sx(p[0]), sy(p[1]));
      }
    for (let i = 0; i <= GRID; i += 4)
      for (let j = 0; j <= GRID; j++) {
        const p = corner[j][i];
        if (j === 0) ctx.moveTo(sx(p[0]), sy(p[1]));
        else ctx.lineTo(sx(p[0]), sy(p[1]));
      }
    ctx.stroke();
    ctx.restore();
  };
  useEffect(() => drawRef.current());

  useAnimationFrame(
    (dt) => {
      const n = Math.min(1, t + dt / 4.5);
      setT(n);
      if (n >= 1) setPlaying(false);
    },
    playing && inView,
  );

  const stage =
    t === 0 ? "input space" : t < 1 / 3 ? "1 · weights: stretch and turn" : t < 2 / 3 ? "2 · bias: shift" : t < 1 ? "3 · tanh: squash" : "hidden space";

  // the output neuron's straight line in hidden space
  const outLine = s3 > 0.75 ? lineInBox(net.v[0], net.v[1], net.c, -1.2, 1.2, -1.2, 1.2) : null;

  return (
    <VizFrame
      title="A hidden layer reshapes space"
      hint="Slide from input to hidden space"
      readouts={
        <>
          <Readout label="stage" value={stage} color={t === 1 ? C.violet : C.ink} />
          <Readout label="network accuracy" value={`${Math.round(pre.acc * 100)}%`} color={C.signal} />
        </>
      }
      controls={
        <>
          <Slider label="input space → hidden space" value={t} min={0} max={1} step={0.005} onChange={(v) => (setPlaying(false), setT(v))} format={(v) => `${Math.round(v * 100)}%`} color={C.violet} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton
              variant="primary"
              onClick={() => {
                if (reduced) {
                  setT((v) => (v >= 1 ? 0 : 1));
                  return;
                }
                if (t >= 1) setT(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? "Pause" : t >= 1 ? "Replay" : "Play"}
            </VizButton>
            <VizButton onClick={() => (setPlaying(false), setT(0))}>Back to start</VizButton>
          </div>
          {datasets && (
            <Segmented
              label="Data"
              value={ds}
              onChange={(v) => {
                setDs(v);
                setPlaying(false);
                setT(0);
              }}
              options={(Object.keys(DATA) as DS[]).map((d) => ({ value: d, label: LABEL[d] }))}
            />
          )}
        </>
      }
      caption={
        ds === "ring"
          ? "With only two hidden units, the ring can't be pulled off the disc without tearing the sheet. Some points stay trapped on the wrong side of any line. A third hidden unit (a third dimension) fixes it."
          : "Grid lines show how the sheet moves. Violet lines are the two hidden units: each is a neuron with its own straight line. In hidden space they become the axes, and the curved decision boundary becomes a straight line."
      }
    >
      <div ref={box} className="relative">
        <canvas ref={canvas} className="absolute inset-0 h-auto w-full" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden />
        <svg viewBox={`0 0 ${W} ${H}`} className="relative w-full" role="img" aria-label="Data points and grid being transformed by a hidden layer">
          <defs>
            <clipPath id="sf-clip">
              <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} rx={10} />
            </clipPath>
          </defs>
          <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} rx={10} fill="none" stroke={C.line} />
          <g clipPath="url(#sf-clip)">
            {/* hidden units' lines */}
            {pre.unitLines.map((ln, j) =>
              ln.length ? (
                <g key={j}>
                  <polyline points={ln.map((p) => P(phi(p[0], p[1]))).join(" ")} fill="none" stroke={C.violet} strokeWidth={1.8} strokeDasharray="6 4" strokeOpacity={0.85} />
                  {(() => {
                    const end = phi(ln[ln.length - 1][0], ln[ln.length - 1][1]);
                    return (
                      <text x={clamp(sx(end[0]), PAD + 12, W - PAD - 12)} y={clamp(sy(end[1]), PAD + 14, H - PAD - 6)} fontSize={12} fill={C.violet} textAnchor="middle">
                        h{j === 0 ? "₁" : "₂"}
                      </text>
                    );
                  })()}
                </g>
              ) : null,
            )}

            {/* the decision boundary, carried along with the space */}
            <path
              d={pre.segs.map(([a, b]) => `M${P(phi(a[0], a[1]))}L${P(phi(b[0], b[1]))}`).join("")}
              fill="none"
              stroke={C.signal}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {outLine && (
              <line
                x1={sx(outLine[0][0])}
                y1={sy(outLine[0][1])}
                x2={sx(outLine[1][0])}
                y2={sy(outLine[1][1])}
                stroke={C.signal}
                strokeWidth={1.5}
                strokeDasharray="5 5"
                opacity={(s3 - 0.75) * 4}
              />
            )}

            {pre.data.map((p, i) => (
              <circle key={i} cx={sx(moved[i][0])} cy={sy(moved[i][1])} r={4.2} fill={p.label ? C.b : C.a} stroke={C.surface} strokeWidth={1.2} />
            ))}
          </g>
          <text x={PAD + 10} y={H - PAD - 10} fontSize={11} fill={t === 1 ? C.violet : C.ink3}>
            {t === 0 ? "input space (x₁, x₂)" : t === 1 ? "hidden space (h₁, h₂)" : "moving…"}
          </text>
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.a, label: "class A" },
            { color: C.b, label: "class B" },
            { color: C.violet, label: "hidden unit lines", shape: "line" },
            { color: C.signal, label: "decision boundary", shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
