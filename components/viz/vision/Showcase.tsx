"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Readout, Segmented, VizButton, useAnimationFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, mix, rgbOf, withAlpha, type Theme } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";
import { fmtNum, type Grid } from "./images";
import { SIZE, SOBEL_X, SOBEL_Y, agreement, analyse, faceScene, makeScene, noisyScene, thresholdPool } from "./detector";

/**
 * The finished edge detector: a picture beside what the detector makes of it. Switch between
 * the two Sobel kernels and the full edge map, try it on the noisy scene, and turn the blur on
 * and off to see why the project blurs first. Compact mode tours the interesting cases.
 */

type ImageId = "shapes" | "noisy" | "face";
type FilterId = "sx" | "sy" | "edges";
type View = { image: ImageId; filter: FilterId; blur: boolean };

const IMAGES: { value: ImageId; label: string }[] = [
  { value: "shapes", label: "Shapes" },
  { value: "noisy", label: "Noisy" },
  { value: "face", label: "Face" },
];
const FILTERS: { value: FilterId; label: string }[] = [
  { value: "sx", label: "Sobel x" },
  { value: "sy", label: "Sobel y" },
  { value: "edges", label: "Edges" },
];

/** The project's threshold in detect_edges(). */
const THRESHOLD = 0.25;

/** The compact card's tour. */
const TOUR: View[] = [
  { image: "shapes", filter: "sx", blur: false },
  { image: "shapes", filter: "sy", blur: false },
  { image: "shapes", filter: "edges", blur: true },
  { image: "noisy", filter: "edges", blur: false },
  { image: "noisy", filter: "edges", blur: true },
  { image: "face", filter: "edges", blur: true },
];
const TOUR_SECONDS = 2.8;
const SCAN_SECONDS = 0.7;

function note({ filter, blur }: View) {
  if (filter === "edges")
    return blur
      ? `The full detector: blur, Sobel strength scaled to 0–1, kept above ${THRESHOLD}, then 2 × 2 max pooling.`
      : `No blur: Sobel strength scaled to 0–1, kept above ${THRESHOLD}, then 2 × 2 max pooling.`;
  const dir = filter === "sx" ? "going right" : "going down";
  return `${blur ? "Blurred first. " : ""}Change in brightness ${dir}: blue where it gets brighter, vermilion where it gets darker.`;
}

/** Where an output map sits over the 64 × 64 picture (valid convolution trims the border), and how many picture rows feed one output row. */
function placement({ blur }: View) {
  const off = (blur ? 2 : 0) + 1;
  return { off, size: SIZE - 2 * off, reach: blur ? 7 : 3 };
}

function lut(color: string, theme: Theme) {
  return Array.from({ length: 33 }, (_, i) => rgbOf(mix(color, i / 32), theme));
}

/** Paint a grid into a canvas, one canvas pixel per cell. */
function paint(cv: HTMLCanvasElement | null, g: Grid, colour: (v: number) => readonly [number, number, number]) {
  if (!cv) return;
  const h = g.length;
  const w = g[0].length;
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const im = ctx.createImageData(w, h);
  g.forEach((row, r) =>
    row.forEach((v, c) => {
      const [R, G, B] = colour(v);
      const i = 4 * (r * w + c);
      im.data[i] = R;
      im.data[i + 1] = G;
      im.data[i + 2] = B;
      im.data[i + 3] = 255;
    }),
  );
  ctx.putImageData(im, 0, 0);
}

function KernelGrid({ k }: { k: Grid }) {
  return (
    <span className="inline-grid shrink-0 grid-cols-3 gap-px rounded border border-line-strong bg-line p-px align-middle font-mono text-[10px] leading-none tabular-nums">
      {k.flat().map((v, i) => (
        <span key={i} className="flex h-3.5 w-5 items-center justify-center bg-surface text-ink-2">
          {fmtNum(v, 0)}
        </span>
      ))}
    </span>
  );
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const inCanvas = useRef<HTMLCanvasElement>(null);
  const outCanvas = useRef<HTMLCanvasElement>(null);

  const [view, setView] = useState<View>(compact ? TOUR[0] : { image: "noisy", filter: "edges", blur: true });
  const [scan, setScan] = useState(1);
  const tour = useRef({ i: 0, t: 0 });

  const data = useMemo(() => ({ shapes: analyse(makeScene()), noisy: analyse(noisyScene()), face: analyse(faceScene()) }), []);
  const { image, filter, blur } = view;
  const maps = data[image][blur ? "blur" : "plain"];
  const edges = filter === "edges";
  const out = useMemo<Grid>(
    () => (filter === "sx" ? maps.gx : filter === "sy" ? maps.gy : thresholdPool(maps.strength, THRESHOLD)),
    [maps, filter],
  );
  const edgeShare = edges ? out.flat().reduce((s, v) => s + v, 0) / out.flat().length : 0;
  /** How often the noisy picture's edge map agrees with the clean one's: the project's headline number. */
  const match = useMemo(
    () => (image === "noisy" && edges ? agreement(out, thresholdPool(data.shapes[blur ? "blur" : "plain"].strength, THRESHOLD)) : null),
    [image, edges, blur, out, data],
  );

  const go = (v: View) => {
    setView(v);
    setScan(reduced ? 1 : 0);
  };

  useAnimationFrame(
    (dt) => {
      if (scan < 1) setScan((s) => Math.min(1, s + dt / SCAN_SECONDS));
      if (compact) {
        const k = tour.current;
        k.t += dt;
        if (k.t > TOUR_SECONDS) {
          k.t = 0;
          k.i = (k.i + 1) % TOUR.length;
          go(TOUR[k.i]);
        }
      }
    },
    inView && !reduced && (compact || scan < 1),
  );

  // the picture: pixels are data, so true greys in both themes
  useEffect(() => {
    paint(inCanvas.current, data[image].img, (v) => {
      const g = Math.round(v * 255);
      return [g, g, g];
    });
  }, [data, image]);

  // the output, in the active theme's colours
  useEffect(() => {
    if (edges) {
      const on = rgbOf(C.signal, theme);
      const off = rgbOf(C.surface, theme);
      paint(outCanvas.current, out, (v) => (v ? on : off));
    } else {
      const pos = lut(C.a, theme);
      const neg = lut(C.b, theme);
      const m = Math.max(1e-9, ...out.flat().map(Math.abs));
      // square root, so faint edges (the dim triangle) stay visible next to strong ones
      paint(outCanvas.current, out, (v) => (v >= 0 ? pos : neg)[Math.round(Math.sqrt(Math.abs(v) / m) * 32)]);
    }
  }, [out, edges, theme]);

  const next = () => {
    const k = tour.current;
    k.i = (k.i + 1) % TOUR.length;
    k.t = 0;
    go(TOUR[k.i]);
  };

  const place = placement(view);
  const pct = (v: number) => `${(v / SIZE) * 100}%`;
  const scanning = scan < 1;
  const rowPx = place.off + scan * place.size; // the output row being computed, in picture pixels
  const imageLabel = IMAGES.find((x) => x.value === image)!.label;
  const filterLabel = FILTERS.find((x) => x.value === filter)!.label;
  const outLabel = edges ? (blur ? "Edges, blurred first" : "Edges, no blur") : `${filterLabel}${blur ? ", blurred" : ""}`;
  const aria = `Edge detector on the ${imageLabel.toLowerCase()} picture: ${outLabel}${
    edges ? `. ${Math.round(edgeShare * 100)}% of cells are edges${match !== null ? `, matching the clean scene in ${Math.round(match * 100)}% of cells` : ""}` : ""
  }.`;

  const panel = "relative aspect-square overflow-hidden rounded-lg border border-line-strong";
  return (
    <div className="w-full" ref={wrap}>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div role="img" aria-label={aria} className={compact ? "cursor-pointer p-3" : "p-3 sm:p-5"} onClick={compact ? next : undefined}>
          <div className={compact ? "grid grid-cols-2 gap-3" : "mx-auto grid max-w-xl grid-cols-2 gap-3 sm:gap-5"}>
            <div className="min-w-0">
              <p className="mb-1.5 truncate text-xs text-ink-3">
                {imageLabel} <span className="font-mono">64×64</span>
              </p>
              <div className={panel}>
                <canvas ref={inCanvas} className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />
                {scanning && (
                  <div
                    className="absolute inset-x-0"
                    style={{
                      top: pct(rowPx - (place.reach - 1) / 2),
                      height: pct(place.reach),
                      background: withAlpha(C.signal, 0.35),
                      borderTop: `1px solid ${C.signal}`,
                      borderBottom: `1px solid ${C.signal}`,
                    }}
                  />
                )}
              </div>
            </div>
            <div className="min-w-0">
              <p className="mb-1.5 truncate text-xs text-ink-3">
                <span className="font-medium text-signal">{compact ? filterLabel : outLabel}</span>{" "}
                <span className="font-mono">
                  {out.length}×{out[0].length}
                </span>
              </p>
              <div className={panel} style={{ background: C.surface2 }}>
                <canvas
                  ref={outCanvas}
                  className="absolute"
                  style={{
                    left: pct(place.off),
                    top: pct(place.off),
                    width: pct(place.size),
                    height: pct(place.size),
                    imageRendering: "pixelated",
                    clipPath: scanning ? `inset(0 0 ${(1 - scan) * 100}% 0)` : undefined,
                  }}
                />
                {scanning && <div className="absolute inset-x-0 h-0.5" style={{ top: pct(rowPx), background: C.signal }} />}
              </div>
            </div>
          </div>
        </div>

        {compact ? (
          <div className="flex min-h-8 items-center justify-between gap-3 border-t border-line px-3 py-1 text-xs text-ink-3">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              {edges ? (
                blur ? (
                  "blur → Sobel → threshold → pool"
                ) : (
                  "no blur: Sobel → threshold → pool"
                )
              ) : filter === "sx" ? (
                "Sobel x kernel: up-and-down edges"
              ) : (
                "Sobel y kernel: side-to-side edges"
              )}
            </span>
            <span className="shrink-0 font-mono tabular-nums">
              {match !== null ? (
                <>
                  matches clean <span className={match > 0.9 ? "font-semibold text-good" : "font-semibold text-data-b"}>{Math.round(match * 100)}%</span>
                </>
              ) : edges ? (
                `${Math.round(edgeShare * 100)}% edges`
              ) : null}
            </span>
          </div>
        ) : (
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <div className="flex min-h-12 flex-wrap items-center gap-2">
              {edges ? (
                <>
                  <Readout label="edge cells" value={`${Math.round(edgeShare * 100)}%`} color={C.signal} />
                  {match !== null && <Readout label="same as on the clean scene" value={`${Math.round(match * 100)}%`} color={match > 0.9 ? C.good : C.b} big />}
                </>
              ) : (
                <span className="flex items-center gap-2 text-xs text-ink-3">
                  kernel <KernelGrid k={filter === "sx" ? SOBEL_X : SOBEL_Y} />
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
              <Segmented label="Picture" options={IMAGES} value={image} onChange={(v) => go({ ...view, image: v })} />
              <Segmented label="Filter" options={FILTERS} value={filter} onChange={(v) => go({ ...view, filter: v })} />
              <VizButton variant={blur ? "primary" : "ghost"} onClick={() => go({ ...view, blur: !blur })}>
                {blur ? "✓ Blur first" : "Blur first"}
              </VizButton>
            </div>
            <p className="mt-3 text-sm text-ink-3">{note(view)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
