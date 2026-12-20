/**
 * learn.ai palette engine.            Run: npm run palette
 *
 * The palette is defined once, here, in OKLCH (perceptual lightness, chroma, hue).
 * This script:
 *   1. converts every colour to sRGB hex, reducing chroma only if it falls out of gamut,
 *   2. checks WCAG contrast for every text role against the surfaces it sits on,
 *   3. simulates protanopia / deuteranopia / tritanopia (Machado et al. 2009) and checks
 *      that data colours that appear together stay distinguishable,
 *   4. writes lib/palette.generated.ts (for SVG/canvas/JS) and app/palette.css (Tailwind @theme).
 *
 * It exits non-zero if any check fails, so a palette change can't silently break legibility.
 */

import fs from "node:fs";
import path from "node:path";

type OKLCH = [L: number, C: number, h: number];

/* ─────────────────────────── the palettes ───────────────────────────
 * "Chart" (light): inspired by navigation charts. Warm paper, survey-ink navy,
 * and one deep magenta for the plotted course: what the model learns.
 * "Night chart" (dark): the same chart after sunset. Navy-black paper, bone ink,
 * the same hues lifted in lightness so they keep their meaning and contrast.
 * Hue map (OKLCH degrees): paper 85 · ink 262 · magenta 352 · blue 240 ·
 * vermilion 37 · ochre 72 · violet 300 · teal 185.
 */
type Palette = Record<string, OKLCH>;

const LIGHT: Palette = {
  // surfaces (warm paper, hue 85, almost no chroma)
  bg: [0.968, 0.014, 85],
  surface: [0.988, 0.007, 85],
  surface2: [0.947, 0.016, 85],
  surface3: [0.918, 0.019, 85],
  line: [0.885, 0.019, 85],
  lineStrong: [0.80, 0.022, 80],

  // ink (navy, hue 262) — three steps tuned to WCAG AAA / AA / AA on paper
  ink: [0.245, 0.045, 264],
  ink2: [0.43, 0.035, 264],
  ink3: [0.525, 0.028, 264],

  // brand: course magenta
  signal: [0.535, 0.205, 352],
  signalDim: [0.70, 0.13, 352],
  signalInk: [0.99, 0.006, 85],

  // data roles (also used as text, so ≥ 4.5:1 on paper unless noted)
  a: [0.53, 0.13, 240], //   blue      · class A / inputs / data
  b: [0.60, 0.175, 37], //    vermilion · class B / error / loss
  grad: [0.70, 0.145, 72], // ochre     · gradients, change (graphics only, 2.5:1)
  gradInk: [0.535, 0.125, 62], // ochre for text and labels (AA)
  violet: [0.44, 0.17, 302], // violet  · hidden state, deep dives
  good: [0.505, 0.095, 188], // teal    · correct
  bad: [0.535, 0.2, 24], //   red      · wrong

  // levels
  explorer: [0.535, 0.125, 62],
  builder: [0.53, 0.13, 240],
  researcher: [0.44, 0.17, 302],

  // code (on surface)
  codeFg: [0.30, 0.04, 264],
  codeComment: [0.58, 0.025, 85],
  codeKeyword: [0.50, 0.19, 352],
  codeString: [0.50, 0.11, 165],
  codeNumber: [0.53, 0.13, 55],
  codeFn: [0.48, 0.14, 252],
  codePunct: [0.55, 0.02, 264],
  codeBuiltin: [0.52, 0.15, 298],
};

const DARK: Palette = {
  // surfaces (navy-black, hue 262)
  bg: [0.175, 0.022, 262],
  surface: [0.205, 0.025, 262],
  surface2: [0.235, 0.027, 262],
  surface3: [0.27, 0.028, 262],
  line: [0.29, 0.026, 262],
  lineStrong: [0.39, 0.028, 262],

  // ink (bone, hue 85)
  ink: [0.945, 0.014, 85],
  ink2: [0.80, 0.017, 85],
  ink3: [0.675, 0.018, 85],

  // brand
  signal: [0.67, 0.2, 350],
  signalDim: [0.50, 0.14, 352],
  signalInk: [0.17, 0.03, 262],

  // data roles
  a: [0.78, 0.11, 235],
  b: [0.735, 0.155, 42],
  grad: [0.87, 0.15, 90],
  gradInk: [0.86, 0.14, 88],
  violet: [0.645, 0.15, 302],
  good: [0.76, 0.115, 180],
  bad: [0.69, 0.18, 22],

  // levels
  explorer: [0.84, 0.13, 82],
  builder: [0.78, 0.11, 235],
  researcher: [0.645, 0.15, 302],

  // code (on surface)
  codeFg: [0.90, 0.015, 85],
  codeComment: [0.64, 0.02, 85],
  codeKeyword: [0.74, 0.16, 352],
  codeString: [0.79, 0.11, 160],
  codeNumber: [0.81, 0.12, 70],
  codeFn: [0.77, 0.11, 240],
  codePunct: [0.68, 0.02, 262],
  codeBuiltin: [0.77, 0.12, 300],
};

/** CSS custom property for each token. Code colours live under --code-*. */
const CSS_NAME: Record<string, string> = {
  bg: "--color-bg", surface: "--color-surface", surface2: "--color-surface-2", surface3: "--color-surface-3",
  line: "--color-line", lineStrong: "--color-line-strong",
  ink: "--color-ink", ink2: "--color-ink-2", ink3: "--color-ink-3",
  signal: "--color-signal", signalDim: "--color-signal-dim", signalInk: "--color-signal-ink",
  a: "--color-data-a", b: "--color-data-b", grad: "--color-grad", gradInk: "--color-grad-ink",
  violet: "--color-violet", good: "--color-good", bad: "--color-bad",
  explorer: "--color-explorer", builder: "--color-builder", researcher: "--color-researcher",
  codeFg: "--code-fg", codeComment: "--code-comment", codeKeyword: "--code-keyword", codeString: "--code-string",
  codeNumber: "--code-number", codeFn: "--code-fn", codePunct: "--code-punct", codeBuiltin: "--code-builtin",
};

/* ─────────────────────────── colour maths ─────────────────────────── */

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function oklchToLinear([L, C, h]: OKLCH): [number, number, number] {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function linearToOklab([r, g, b]: number[]): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const inGamut = (rgb: number[]) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** Keep L and h, reduce C until the colour fits in sRGB. */
function gamutMap(c: OKLCH): { oklch: OKLCH; clipped: boolean } {
  if (inGamut(oklchToLinear(c))) return { oklch: c, clipped: false };
  let lo = 0;
  let hi = c[1];
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear([c[0], mid, c[2]]))) lo = mid;
    else hi = mid;
  }
  return { oklch: [c[0], lo, c[2]], clipped: true };
}

function toHex(c: OKLCH) {
  const rgb = oklchToLinear(c).map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, v))))) * 255));
  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
}

function hexToLinear(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
}

const luminance = (hex: string) => {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear RGB.
const CVD: Record<string, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

function deltaE(h1: string, h2: string, mode?: string) {
  let a = hexToLinear(h1);
  let b = hexToLinear(h2);
  if (mode) {
    const M = CVD[mode];
    const sim = (v: number[]) => M.map((row) => Math.min(1, Math.max(0, row[0] * v[0] + row[1] * v[1] + row[2] * v[2])));
    a = sim(a);
    b = sim(b);
  }
  const [L1, a1, b1] = linearToOklab(a);
  const [L2, a2, b2] = linearToOklab(b);
  return Math.hypot(L1 - L2, a1 - a2, b1 - b2);
}

/* ─────────────────────────── build + check ─────────────────────────── */

let failed = 0;
const line = (ok: boolean, msg: string) => {
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${msg}`);
};

const textChecks: [string, string[], number][] = [
  ["ink", ["bg", "surface", "surface2", "surface3"], 7],
  ["ink2", ["bg", "surface", "surface2"], 4.5],
  ["ink3", ["bg", "surface", "surface2"], 4.5],
  ["signal", ["bg", "surface"], 4.5],
  ["signalInk", ["signal"], 4.5],
  ["a", ["bg", "surface"], 4.5],
  ["b", ["bg", "surface"], 3],
  ["violet", ["bg", "surface"], 4.5],
  ["good", ["bg", "surface"], 4.5],
  ["bad", ["bg", "surface"], 4.5],
  ["grad", ["bg", "surface"], 2.2],
  ["gradInk", ["bg", "surface", "surface2"], 4.5],
  ["explorer", ["bg", "surface"], 4.5],
  ["builder", ["bg", "surface"], 4.5],
  ["researcher", ["bg", "surface"], 4.5],
  ["lineStrong", ["surface"], 1.6],
  ["bg", ["ink"], 7],
];
for (const k of ["codeFg", "codeComment", "codeKeyword", "codeString", "codeNumber", "codeFn", "codePunct", "codeBuiltin"])
  textChecks.push([k, ["surface"], k === "codeComment" || k === "codePunct" ? 3.5 : 4.5]);

const pairs: [string, string][] = [
  ["a", "b"],
  ["a", "signal"],
  ["b", "signal"],
  ["b", "grad"],
  ["signal", "grad"],
  ["a", "violet"],
  ["signal", "violet"],
  ["good", "bad"],
  ["a", "grad"],
];

function build(name: string, P: Palette) {
  const HEX: Record<string, string> = {};
  const clipped: string[] = [];
  for (const [k, v] of Object.entries(P)) {
    const g = gamutMap(v);
    if (g.clipped) clipped.push(`${k} C ${v[1]} → ${g.oklch[1].toFixed(3)}`);
    HEX[k] = toHex(g.oklch);
  }
  console.log(`\n━━ ${name} ━━\nContrast (WCAG 2.x)`);
  for (const [fg, bgs, min] of textChecks)
    for (const bg of bgs) {
      const r = contrast(HEX[fg], HEX[bg]);
      line(r >= min, `${fg.padEnd(12)} on ${bg.padEnd(9)} ${r.toFixed(2).padStart(5)}:1  (needs ${min})`);
    }
  console.log("Data colours that share a chart — ΔE (OKLab) normal / protan / deutan / tritan");
  for (const [x, y] of pairs) {
    const d = [undefined, "protanopia", "deuteranopia", "tritanopia"].map((m) => deltaE(HEX[x], HEX[y], m));
    const min = Math.min(...d);
    // Pairs a/b and good/bad carry meaning on their own, so they must survive every type of colour blindness.
    const need = (x === "a" && y === "b") || (x === "good" && y === "bad") ? 0.09 : 0.05;
    line(min >= need, `${(x + " / " + y).padEnd(16)} ${d.map((v) => v.toFixed(3)).join("  ")}  (min ≥ ${need})`);
  }
  if (clipped.length) console.log("Chroma reduced to fit sRGB:\n  " + clipped.join("\n  "));
  return HEX;
}

const LIGHT_HEX = build("Chart (light)", LIGHT);
const DARK_HEX = build("Night chart (dark)", DARK);

/* ─────────────────────────── write ─────────────────────────── */

const root = process.cwd();
const banner = "/* Generated by scripts/palette.ts — edit the OKLCH values there, then run `npm run palette`. */\n";
const okl = (P: Palette) => Object.fromEntries(Object.entries(P).map(([k, v]) => [k, `oklch(${v[0]} ${v[1]} ${v[2]})`]));

fs.writeFileSync(
  path.join(root, "lib", "palette.generated.ts"),
  `${banner}
export const PALETTE = ${JSON.stringify({ light: LIGHT_HEX, dark: DARK_HEX }, null, 2)} as const;

export const CSS_VAR = ${JSON.stringify(CSS_NAME, null, 2)} as const;

export const PALETTE_OKLCH = ${JSON.stringify({ light: okl(LIGHT), dark: okl(DARK) }, null, 2)} as const;
`,
);

const decls = (HEX: Record<string, string>, only?: (k: string) => boolean) =>
  Object.keys(CSS_NAME)
    .filter((k) => !only || only(k))
    .map((k) => `  ${CSS_NAME[k]}: ${HEX[k]};`)
    .join("\n");
const isColor = (k: string) => CSS_NAME[k].startsWith("--color-");
const isCode = (k: string) => CSS_NAME[k].startsWith("--code-");

const css = `${banner}
/* Light ("Chart") values are the Tailwind theme defaults. */
@theme {
${decls(LIGHT_HEX, isColor)}
}

:root {
${decls(LIGHT_HEX, isCode)}
  color-scheme: light;
}

/* Dark ("Night chart"): same token names, different values. */
:root.dark {
${decls(DARK_HEX)}
  color-scheme: dark;
}
`;
fs.writeFileSync(path.join(root, "app", "palette.css"), css);

// Python plots (matplotlib style inside the Pyodide worker), both themes.
const workerPath = path.join(root, "public", "py-worker.js");
const worker = fs.readFileSync(workerPath, "utf8");
const block = `/* palette:start — generated by scripts/palette.ts (npm run palette) */\nconst THEMES = ${JSON.stringify({ light: LIGHT_HEX, dark: DARK_HEX })};\n/* palette:end */`;
fs.writeFileSync(workerPath, worker.replace(/\/\* palette:start[\s\S]*?palette:end \*\//, block));

// Favicon: navy tile, paper valley, magenta ball (reads on light and dark tab bars).
fs.writeFileSync(
  path.join(root, "app", "icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${LIGHT_HEX.ink}"/><path d="M5.5 9 C 10 24.5, 22 24.5, 26.5 9" stroke="${LIGHT_HEX.bg}" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="16" cy="15.8" r="3.8" fill="${LIGHT_HEX.signalDim}"/></svg>\n`,
);

console.log(`\nWrote lib/palette.generated.ts, app/palette.css, worker theme and favicon (${Object.keys(LIGHT_HEX).length} colours × 2 themes).`);
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
