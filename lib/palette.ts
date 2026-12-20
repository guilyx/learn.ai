/**
 * learn.ai colours for JS (SVG + canvas need real values, not CSS vars).
 *
 * Source of truth: the OKLCH definitions in scripts/palette.ts. Run `npm run palette`
 * to regenerate lib/palette.generated.ts and app/palette.css (and re-check contrast
 * and colour-blind separation). Never hard-code hex in components: use C.*.
 *
 * Palette "Chart" — warm paper, navy survey ink, one magenta course line.
 * Meaning is consistent across the whole course:
 *   a      → class A / inputs / data          (blue)
 *   b      → class B / error / loss           (vermilion)
 *   signal → the model, its prediction, "learned", the brand  (magenta)
 *   grad   → gradients, direction, change     (ochre)
 *   violet → hidden/internal state, deep dives
 *   good / bad → right / wrong
 */
import { PALETTE as P } from "./palette.generated";

export const C = {
  bg: P.bg,
  surface: P.surface,
  surface2: P.surface2,
  surface3: P.surface3,
  line: P.line,
  lineStrong: P.lineStrong,
  ink: P.ink,
  ink2: P.ink2,
  ink3: P.ink3,
  signal: P.signal,
  signalDim: P.signalDim,
  signalInk: P.signalInk,
  a: P.a,
  b: P.b,
  grad: P.grad,
  /** ochre that's safe for text and SVG labels (grad itself is for strokes and fills) */
  gradInk: P.gradInk,
  violet: P.violet,
  good: P.good,
  bad: P.bad,
} as const;

/** Extra categorical colours for more than two classes, in a colour-blind-checked order. */
export const CATEGORICAL = [C.a, C.b, C.good, C.grad, C.violet, C.signal] as const;

export function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Blend a colour over the surface into an opaque hex (avoids seams when tiling cells). */
export function mix(hex: string, alpha: number, over: string = C.surface) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(over.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * alpha + ((b >> s) & 255) * (1 - alpha));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** Syntax colours shared by static code (Shiki) and the live editor (CodeMirror). */
export const CODE = {
  fg: P.codeFg,
  comment: P.codeComment,
  keyword: P.codeKeyword,
  string: P.codeString,
  number: P.codeNumber,
  fn: P.codeFn,
  punct: P.codePunct,
  builtin: P.codeBuiltin,
} as const;

/** Level colours (text-safe on paper). */
export const LEVEL_COLOR = { explorer: P.explorer, builder: P.builder, researcher: P.researcher } as const;
