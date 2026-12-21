"use client";

import { useState } from "react";
import clsx from "clsx";
import { Readout, Segmented, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";

/**
 * Pick an input, a number of filters, a kernel size, pooling and an optional second convolution.
 * Every layer shows its output shape and parameter count, next to what a fully connected layer
 * of the same size would need.
 */

type InputId = "digit" | "mnist" | "photo";
const INPUTS: Record<InputId, { h: number; c: number; label: string; name: string }> = {
  digit: { h: 8, c: 1, label: "8 × 8 digit", name: "Our digits" },
  mnist: { h: 28, c: 1, label: "28 × 28 digit", name: "MNIST" },
  photo: { h: 32, c: 3, label: "32 × 32 photo", name: "Photo" },
};

type Layer = {
  kind: "input" | "conv" | "pool" | "flat" | "dense";
  name: string;
  h: number;
  c: number;
  params: number;
  fc: number;
  note: string;
};

const n = (v: number) => v.toLocaleString("en-GB");

function build(input: InputId, filters: number, k: number, pool: boolean, second: boolean) {
  const inp = INPUTS[input];
  const layers: Layer[] = [{ kind: "input", name: "Input", h: inp.h, c: inp.c, params: 0, fc: 0, note: "pixels" }];
  let h = inp.h;
  let c = inp.c;
  let error: string | null = null;
  const conv = (f: number, label: string) => {
    if (h < k) {
      error = `A ${k} × ${k} kernel doesn't fit in a ${h} × ${h} map.`;
      return false;
    }
    const out = h - k + 1;
    layers.push({
      kind: "conv",
      name: label,
      h: out,
      c: f,
      params: k * k * c * f + f,
      fc: h * h * c * (out * out * f) + out * out * f,
      note: `${f} filters of ${k} × ${k}${c > 1 ? ` × ${c}` : ""}, then ReLU`,
    });
    h = out;
    c = f;
    return true;
  };
  const pooling = () => {
    if (!pool) return;
    if (h < 2) {
      error = "Nothing left to pool.";
      return;
    }
    h = Math.floor(h / 2);
    layers.push({ kind: "pool", name: "Max pool", h, c, params: 0, fc: 0, note: "2 × 2, keeps the largest" });
  };
  if (conv(filters, "Conv")) pooling();
  if (second && !error) {
    if (conv(filters * 2, "Conv 2")) pooling();
  }
  const flat = h * h * c;
  layers.push({ kind: "flat", name: "Flatten", h: flat, c: 1, params: 0, fc: 0, note: "one long list" });
  layers.push({ kind: "dense", name: "Dense", h: 10, c: 1, params: flat * 10 + 10, fc: flat * 10 + 10, note: "10 scores → softmax" });
  return { layers, error: error as string | null };
}

const shape = (l: Layer) => (l.kind === "flat" || l.kind === "dense" ? `${n(l.h)}` : `${l.h} × ${l.h} × ${l.c}`);

/** A little block whose face shows the map's size and whose depth shows its channels. */
function Block({ l, maxH }: { l: Layer; maxH: number }) {
  const colour = l.kind === "input" ? C.a : l.kind === "dense" ? C.signal : C.violet;
  const box = 64;
  if (l.kind === "flat" || l.kind === "dense") {
    const cells = Math.min(l.h, 12);
    const ch = l.kind === "dense" ? 4.4 : Math.max(2.5, 44 / cells);
    const total = cells * ch;
    return (
      <svg viewBox={`0 0 ${box} ${box}`} className="h-14 w-14" aria-hidden>
        {Array.from({ length: cells }, (_, i) => (
          <rect
            key={i}
            x={box / 2 - 5}
            y={(box - total) / 2 + i * ch}
            width={10}
            height={ch - 0.8}
            rx={1}
            fill={mix(colour, l.kind === "dense" ? 0.35 + 0.06 * i : 0.35, C.surface)}
          />
        ))}
        {l.h > cells && (
          <text x={box / 2 + 9} y={box / 2 + 3} fontSize={9} fill={C.ink3}>
            …
          </text>
        )}
      </svg>
    );
  }
  const s = 10 + 34 * Math.pow(l.h / maxH, 0.75);
  const d = 4 + 5.5 * Math.log2(l.c + 1);
  const ox = d * 0.55;
  const oy = d * 0.45;
  const x = (box - s - ox) / 2;
  const y = (box - s + oy) / 2;
  return (
    <svg viewBox={`0 0 ${box} ${box}`} className="h-14 w-14" aria-hidden>
      <polygon points={`${x},${y} ${x + ox},${y - oy} ${x + s + ox},${y - oy} ${x + s},${y}`} fill={mix(colour, 0.45, C.surface)} />
      <polygon points={`${x + s},${y} ${x + s + ox},${y - oy} ${x + s + ox},${y + s - oy} ${x + s},${y + s}`} fill={mix(colour, 0.6, C.surface)} />
      <rect x={x} y={y} width={s} height={s} fill={mix(colour, 0.25, C.surface)} stroke={mix(colour, 0.7, C.surface)} strokeWidth={0.8} />
    </svg>
  );
}

export function CnnArchitect({ input: input0 = "digit" }: { input?: InputId }) {
  const [input, setInput] = useState<InputId>(input0 in INPUTS ? input0 : "digit");
  const [filters, setFilters] = useState(8);
  const [k, setK] = useState(3);
  const [pool, setPool] = useState(true);
  const [second, setSecond] = useState(false);
  const { layers, error } = build(input, filters, k, pool, second);
  const total = layers.reduce((s, l) => s + l.params, 0);
  const fcTotal = layers.reduce((s, l) => s + l.fc, 0);
  const maxH = INPUTS[input].h;
  const ratio = fcTotal / Math.max(total, 1);

  return (
    <VizFrame
      title="Build a CNN, layer by layer"
      hint="Change the settings"
      readouts={
        <>
          <Readout label="CNN parameters" value={n(total)} color={C.signal} big />
          <Readout label="fully connected, same sizes" value={n(fcTotal)} color={C.ink2} />
          <Readout label="ratio" value={`${ratio >= 10 ? n(Math.round(ratio)) : ratio.toFixed(1)} ×`} />
        </>
      }
      controls={
        <>
          <div className="sm:col-span-2">
            <Segmented
              label="Input"
              value={input}
              onChange={setInput}
              options={(Object.keys(INPUTS) as InputId[]).map((id) => ({ value: id, label: INPUTS[id].label }))}
            />
          </div>
          <Segmented label="Filters" value={filters} onChange={setFilters} options={[4, 8, 16, 32].map((v) => ({ value: v, label: String(v) }))} />
          <Segmented
            label="Kernel"
            value={k}
            onChange={setK}
            options={[
              { value: 3, label: "3 × 3" },
              { value: 5, label: "5 × 5" },
            ]}
          />
          <Segmented
            label="Max pooling after each conv"
            value={pool ? "on" : "off"}
            onChange={(v) => setPool(v === "on")}
            options={[
              { value: "on", label: "On" },
              { value: "off", label: "Off" },
            ]}
          />
          <Segmented
            label="Second conv layer"
            value={second ? "on" : "off"}
            onChange={(v) => setSecond(v === "on")}
            options={[
              { value: "off", label: "Off" },
              { value: "on", label: `On (${filters * 2} filters)` },
            ]}
          />
        </>
      }
      caption={
        <>
          Shapes are height × width × channels. A conv layer&apos;s parameters are its kernels plus one bias each: k × k × channels in × filters + filters. The grey numbers are what a
          fully connected layer would need to produce the same output from the same input: one weight for every input–output pair.
        </>
      }
    >
      <div className="px-4 pt-4 pb-5 sm:px-5">
        <ol className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6" aria-label="Layers of the network">
          {layers.map((l, i) => (
            <li key={i} className="flex flex-col items-center text-center">
              <Block l={l} maxH={maxH} />
              <p className="mt-1 text-[13px] font-medium text-ink">{l.name}</p>
              <p className="font-mono text-[12px] text-ink-2 tabular-nums">{shape(l)}</p>
              <p className="mt-0.5 text-[11.5px] leading-tight text-ink-3">{l.note}</p>
              {l.kind === "conv" || l.kind === "dense" ? (
                <p className="mt-1 font-mono text-[12px] leading-tight tabular-nums">
                  <span className="font-semibold text-signal">{n(l.params)}</span>
                  {l.kind === "conv" && <span className="block text-ink-3">vs {n(l.fc)}</span>}
                </p>
              ) : (
                <p className="mt-1 font-mono text-[12px] text-ink-3">0</p>
              )}
            </li>
          ))}
        </ol>
        {error && <p className="mt-3 text-sm text-bad">{error} Turn something off, or use a bigger input.</p>}
        <div className="mt-5 space-y-2" role="img" aria-label={`This CNN has ${n(total)} parameters. A fully connected network with the same layer sizes would have ${n(fcTotal)}.`}>
          {[
            { label: "This CNN", v: total, colour: C.signal },
            { label: "Fully connected", v: fcTotal, colour: C.lineStrong },
          ].map((b) => (
            <div key={b.label} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-xs text-ink-3">{b.label}</span>
              <div className="h-3 flex-1 rounded-full bg-surface-2">
                <div
                  className={clsx("h-3 rounded-full transition-[width] duration-500 motion-reduce:transition-none")}
                  style={{ width: `${Math.max(0.8, (b.v / Math.max(fcTotal, total)) * 100)}%`, background: b.colour }}
                />
              </div>
              <span className="w-24 shrink-0 text-right font-mono text-xs text-ink-2 tabular-nums">{n(b.v)}</span>
            </div>
          ))}
        </div>
      </div>
    </VizFrame>
  );
}
