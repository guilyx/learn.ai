"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { motion } from "motion/react";
import clsx from "clsx";
import { Readout, Slider, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { SCENES, type RGBImage } from "./scenes";
import { colourError, distinctColours, paletteKMeans, recolourPx, type PaletteResult } from "./kmeans";

/**
 * The finished palette extractor: pick a scene (or your own photo, which never
 * leaves the device), get its k main colours and the image redrawn with only those.
 * Same algorithm as the project: brightness-spread starts, assign, update, repeat.
 */

const PHOTO_MAX = 160;
const COMPACT_K = 6;
const CYCLE_SECONDS = 4.2;

type Source = number | "photo";

const hex = (rgb: number[]) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

type Result = { res: PaletteResult; poster: Uint8Array; error: number };

/** k-means for an image and k, remembered per image so sliding k back and forth is instant. */
function useResult(image: RGBImage | null, k: number) {
  const cache = useRef(new WeakMap<RGBImage, Map<number, Result>>());
  return useMemo(() => {
    if (!image) return null;
    let byK = cache.current.get(image);
    if (!byK) cache.current.set(image, (byK = new Map()));
    const hit = byK.get(k);
    if (hit) return hit;
    const res = paletteKMeans(image.data, k);
    const poster = recolourPx(res.labels, res.centres);
    const out = { res, poster, error: colourError(image.data, poster) };
    byK.set(k, out);
    return out;
  }, [image, k]);
}

function PixelCanvas({ w, h, data, label }: { w: number; h: number; data: Uint8Array; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[4 * i] = data[3 * i];
      rgba[4 * i + 1] = data[3 * i + 1];
      rgba[4 * i + 2] = data[3 * i + 2];
      rgba[4 * i + 3] = 255;
    }
    ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
  }, [w, h, data]);
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      role="img"
      aria-label={label}
      className="block h-auto w-full rounded-lg"
      style={{ imageRendering: "pixelated", aspectRatio: `${w} / ${h}` }}
    />
  );
}

async function readPhoto(file: File): Promise<RGBImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, PHOTO_MAX / img.naturalWidth, PHOTO_MAX / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(img, 0, 0, w, h);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      data[3 * i] = rgba[4 * i];
      data[3 * i + 1] = rgba[4 * i + 1];
      data[3 * i + 2] = rgba[4 * i + 2];
    }
    return { w, h, data };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The palette as one bar, each colour as wide as its share of the pixels. Percentages sit underneath. */
function PaletteBar({ palette, animate, height = 40, labels = true }: { palette: PaletteResult["palette"]; animate: boolean; height?: number; labels?: boolean }) {
  const tr = (i: number) => ({ duration: animate ? 0.6 : 0, delay: animate ? 0.25 + i * 0.12 : 0, ease: [0.22, 1, 0.36, 1] as const });
  return (
    <div aria-hidden>
      <div className="flex w-full overflow-hidden rounded-lg border border-line" style={{ height }}>
        {palette.map((p, i) => (
          <motion.div
            key={`${i}-${hex(p.rgb)}`}
            className="h-full shrink-0"
            style={{ background: hex(p.rgb) }}
            initial={animate ? { width: 0 } : false}
            animate={{ width: `${p.share * 100}%` }}
            transition={tr(i)}
          />
        ))}
      </div>
      {labels && (
        <div className="flex w-full">
          {palette.map((p, i) => (
            <motion.span
              key={`${i}-${hex(p.rgb)}`}
              className="shrink-0 overflow-hidden pt-1 text-center font-mono text-[10px] whitespace-nowrap text-ink-3 tabular-nums"
              initial={animate ? { width: 0, opacity: 0 } : false}
              animate={{ width: `${p.share * 100}%`, opacity: 1 }}
              transition={tr(i)}
            >
              {p.share >= 0.08 ? `${Math.round(p.share * 100)}%` : ""}
            </motion.span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Showcase({ compact }: { compact?: boolean }) {
  const [source, setSource] = useState<Source>(0);
  const [k, setK] = useState(COMPACT_K);
  const [photo, setPhoto] = useState<RGBImage | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [cycle, setCycle] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();

  const scenes = useMemo(() => SCENES.map((s) => ({ ...s, image: s.draw() })), []);
  const sceneIndex = compact ? cycle % scenes.length : typeof source === "number" ? source : 0;
  const image = !compact && source === "photo" ? photo : scenes[sceneIndex].image;
  const kk = compact ? COMPACT_K : k;
  const out = useResult(image, kk);
  const colours = useMemo(() => (image ? distinctColours(image.data) : 0), [image]);

  // compact: cycle through the scenes while on screen
  useEffect(() => {
    if (!compact || reduced || !inView) return;
    const id = window.setInterval(() => setCycle((c) => c + 1), CYCLE_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [compact, reduced, inView]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhoto(await readPhoto(file));
      setPhotoError(null);
      setSource("photo");
    } catch {
      setPhotoError("That file couldn't be read as an image.");
    }
  };

  const name = source === "photo" && !compact ? "your photo" : scenes[sceneIndex].name.toLowerCase();

  if (compact) {
    return (
      <div ref={wrap} className="w-full select-none">
        <button
          type="button"
          onClick={() => setCycle((c) => c + 1)}
          className="block w-full text-left"
          aria-label={`Palette of the ${name} scene. Tap for the next scene.`}
        >
          {image && out && (
            <div className="grid grid-cols-2 gap-2">
              <PixelCanvas w={image.w} h={image.h} data={image.data} label={`${name}, original`} />
              <motion.div
                key={`p${cycle}`}
                initial={reduced ? false : { clipPath: "inset(0 100% 0 0)" }}
                animate={{ clipPath: "inset(0 0% 0 0)" }}
                transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <PixelCanvas w={image.w} h={image.h} data={out.poster} label={`${name}, redrawn with ${kk} colours`} />
              </motion.div>
            </div>
          )}
          {out && (
            <div className="mt-2" key={`b${cycle}`}>
              <PaletteBar palette={out.res.palette} animate={!reduced} height={26} />
            </div>
          )}
          <p className="mt-2 flex justify-between gap-2 font-mono text-[11px] text-ink-3 tabular-nums">
            <span>{scenes[sceneIndex].name}</span>
            <span>
              {colours.toLocaleString("en-GB")} colours → {kk}
            </span>
          </p>
        </button>
      </div>
    );
  }

  return (
    <div ref={wrap} className="w-full">
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Picture">
        {scenes.map((s, i) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={source === i}
            onClick={() => setSource(i)}
            className={clsx(
              "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
              source === i ? "bg-ink text-bg" : "border border-line-strong text-ink-3 hover:text-ink",
            )}
          >
            {s.name}
          </button>
        ))}
        <button
          role="radio"
          aria-checked={source === "photo"}
          onClick={() => (photo ? setSource("photo") : fileInput.current?.click())}
          className={clsx(
            "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
            source === "photo" ? "bg-signal text-signal-ink" : "border border-dashed border-line-strong text-ink-3 hover:text-ink",
          )}
        >
          {photo ? "Your photo" : "Use your own photo…"}
        </button>
        {photo && (
          <button onClick={() => fileInput.current?.click()} className="px-2 py-1.5 text-[13px] text-ink-3 underline-offset-2 hover:text-ink hover:underline">
            change
          </button>
        )}
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={onFile} />
      </div>
      {photoError && <p className="mt-2 text-sm text-bad">{photoError}</p>}

      {image && out && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <figure>
              <figcaption className="mb-1.5 text-xs text-ink-3">
                Original · <span className="font-mono tabular-nums">{colours.toLocaleString("en-GB")}</span> colours
              </figcaption>
              <PixelCanvas w={image.w} h={image.h} data={image.data} label={`${name}, original`} />
            </figure>
            <figure>
              <figcaption className="mb-1.5 text-xs text-ink-3">
                Redrawn with <span className="font-mono tabular-nums">{kk}</span> colours
              </figcaption>
              <PixelCanvas w={image.w} h={image.h} data={out.poster} label={`${name}, redrawn with ${kk} colours`} />
            </figure>
          </div>

          <div className="mt-4">
            <PaletteBar palette={out.res.palette} animate={false} height={14} labels={false} />
            <div className="mt-3 grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(out.res.palette.length, 6)}, minmax(0, 1fr))` }}>
              {out.res.palette.map((p, i) => (
                <div key={i} className="text-center">
                  <div className="aspect-square w-full rounded-lg border border-line" style={{ background: hex(p.rgb) }} />
                  <p className="mt-1 font-mono text-xs text-ink tabular-nums">{Math.round(p.share * 100)}%</p>
                  <p className="hidden font-mono text-[10px] text-ink-3 sm:block">{hex(p.rgb)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 grid items-end gap-x-6 gap-y-3 sm:grid-cols-2">
            <Slider label="k (colours in the palette)" value={k} min={2} max={8} step={1} onChange={setK} format={(v) => String(v)} />
            <div className="flex flex-wrap gap-2">
              <Readout label="pixels" value={(image.w * image.h).toLocaleString("en-GB")} />
              <Readout label="average error" value={`${out.error.toFixed(1)} / 255`} color={C.b} />
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-3">
            Every pixel is a point in colour space; k-means groups them. Average error: how far each red, green and blue value moved. Your photo stays on this device.
          </p>
        </>
      )}
    </div>
  );
}
