import { C } from "@/lib/palette";

/** Relative luminance (WCAG) of a #rrggbb colour. */
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Whichever of the theme's ink or background colour reads better on `fill`. Works in light and dark themes. */
export function readableOn(fill: string) {
  return contrast(C.ink, fill) >= contrast(C.bg, fill) ? C.ink : C.bg;
}
