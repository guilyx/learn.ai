/**
 * Fixed colours for visuals (SVG + canvas need real values, not CSS vars).
 * Keep in sync with the @theme tokens in app/globals.css.
 *
 * Meaning is consistent across the whole course:
 *   a      → class A / inputs / data         (blue)
 *   b      → class B / error / loss          (coral)
 *   signal → the model, its prediction, "learned"  (lime)
 *   grad   → gradients, direction, change    (amber)
 *   violet → hidden/internal state, deep dives
 */
export const C = {
  bg: "#08080a",
  surface: "#0f0f12",
  surface2: "#15151a",
  surface3: "#1c1c22",
  line: "#222228",
  lineStrong: "#33333b",
  ink: "#f2f2ef",
  ink2: "#b3b3bb",
  ink3: "#74747e",
  signal: "#c6f65a",
  a: "#7aa7ff",
  b: "#ff7e5f",
  grad: "#ffc24b",
  violet: "#b596ff",
  good: "#5ee6a8",
  bad: "#ff6b6b",
} as const;

/** A few extra categorical colours for >2 classes. */
export const CATEGORICAL = [C.a, C.b, C.good, C.grad, C.violet, "#ff9ad5"] as const;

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
  fg: "#e4e4df",
  comment: "#6b6b74",
  keyword: "#b596ff",
  string: "#c6f65a",
  number: "#ffc24b",
  fn: "#7aa7ff",
  punct: "#9a9aa3",
  builtin: "#ff9e80",
} as const;
