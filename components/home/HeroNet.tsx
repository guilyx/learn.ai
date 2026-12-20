"use client";

import { useEffect, useRef, useState } from "react";
import { createMLP, predict, trainEpoch, accuracy, type MLP } from "@/lib/nn";
import { circles, moons, xor, spiral, type Pt } from "@/lib/data";
import { C } from "@/lib/palette";

/**
 * A real neural network, training live on the landing page.
 * Cycles through a few datasets so visitors see it learn more than once.
 */

const RES = 56;
const SETS: { name: string; make: () => Pt[]; sizes: number[]; lr: number; epochs: number }[] = [
  { name: "circles", make: () => circles(140, 5, 0.06), sizes: [2, 8, 8, 1], lr: 0.25, epochs: 260 },
  { name: "moons", make: () => moons(140, 13, 0.06), sizes: [2, 10, 10, 1], lr: 0.25, epochs: 320 },
  { name: "xor", make: () => xor(140, 7, 0.05), sizes: [2, 8, 8, 1], lr: 0.25, epochs: 260 },
  { name: "spiral", make: () => spiral(180, 11, 0.03, 1.25), sizes: [2, 16, 16, 1], lr: 0.18, epochs: 650 },
];

function hexRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const A = hexRgb(C.a);
const B = hexRgb(C.b);

export function HeroNet() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState({ name: "circles", epoch: 0, loss: 0, acc: 0 });

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const field = document.createElement("canvas");
    field.width = RES;
    field.height = RES;
    const fctx = field.getContext("2d")!;
    const img = fctx.createImageData(RES, RES);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let setIdx = 0;
    let net: MLP;
    let data: Pt[];
    let epoch = 0;
    let hold = 0;
    let fade = 1;
    let raf = 0;
    let visible = true;
    let size = 0;
    const probs = new Float32Array((RES + 1) * (RES + 1));

    const start = (i: number) => {
      const s = SETS[i];
      data = s.make();
      net = createMLP(s.sizes, "tanh", 7 + i);
      epoch = 0;
      hold = 0;
    };
    start(0);

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size = cv.clientWidth;
      cv.width = size * dpr;
      cv.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(cv);

    const toPx = (v: number) => ((v + 1.15) / 2.3) * size;

    const draw = () => {
      // probability field
      for (let j = 0; j <= RES; j++)
        for (let i = 0; i <= RES; i++) {
          const x = (i / RES) * 2.3 - 1.15;
          const y = 1.15 - (j / RES) * 2.3;
          probs[j * (RES + 1) + i] = predict(net, x, y);
        }
      for (let j = 0; j < RES; j++)
        for (let i = 0; i < RES; i++) {
          const p = probs[j * (RES + 1) + i];
          const conf = Math.abs(p - 0.5) * 2;
          const k = (j * RES + i) * 4;
          img.data[k] = A[0] + (B[0] - A[0]) * p;
          img.data[k + 1] = A[1] + (B[1] - A[1]) * p;
          img.data[k + 2] = A[2] + (B[2] - A[2]) * p;
          img.data[k + 3] = (0.08 + 0.22 * conf) * 255 * fade;
        }
      fctx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(field, 0, 0, size, size);

      // decision boundary (marching squares on p = 0.5)
      ctx.strokeStyle = C.signal;
      ctx.globalAlpha = 0.9 * fade;
      ctx.lineWidth = 2;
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
      ctx.globalAlpha = fade;

      // data points
      for (const p of data) {
        ctx.beginPath();
        ctx.arc(toPx(p.x), toPx(-p.y), 3.4, 0, Math.PI * 2);
        ctx.fillStyle = p.label ? C.b : C.a;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C.bg;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    let frame = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const s = SETS[setIdx];
      if (epoch < s.epochs) {
        const steps = reduced ? s.epochs : 2;
        let loss = 0;
        for (let k = 0; k < steps && epoch < s.epochs; k++, epoch++) loss = trainEpoch(net, data, s.lr, 16);
        if (frame++ % 6 === 0) setStats({ name: s.name, epoch, loss, acc: accuracy(net, data) });
        fade = Math.min(1, fade + 0.05);
      } else {
        hold++;
        if (hold > 150) fade = Math.max(0, fade - 0.04);
        if (fade === 0) {
          setIdx = (setIdx + 1) % SETS.length;
          start(setIdx);
        }
      }
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div className="relative">
      <canvas ref={canvas} className="aspect-square w-full" aria-label="A small neural network learning to separate two groups of dots" role="img" />
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5 font-mono text-[11px]">
        <span className="rounded-full border border-line bg-bg/80 px-2.5 py-1 text-ink-2 backdrop-blur">{stats.name}</span>
        <span className="rounded-full border border-line bg-bg/80 px-2.5 py-1 text-ink-3 backdrop-blur">
          epoch <span className="text-ink tabular-nums">{stats.epoch}</span>
        </span>
        <span className="rounded-full border border-line bg-bg/80 px-2.5 py-1 text-ink-3 backdrop-blur">
          loss <span className="text-data-b tabular-nums">{stats.loss.toFixed(3)}</span>
        </span>
        <span className="rounded-full border border-line bg-bg/80 px-2.5 py-1 text-ink-3 backdrop-blur">
          acc <span className="text-signal tabular-nums">{Math.round(stats.acc * 100)}%</span>
        </span>
      </div>
    </div>
  );
}
