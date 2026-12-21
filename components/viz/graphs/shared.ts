/**
 * Small helpers shared by this chapter's visuals.
 */
import { C, mix } from "@/lib/palette";

/** "No opinion yet": the colour halfway between the two classes. */
export const UNDECIDED = C.lineStrong;

/**
 * Colour for a value on the class scale: 0 → class A (blue), 0.5 → undecided grey,
 * 1 → class B (vermilion). Opaque, so overlapping shapes don't show seams.
 * gamma < 1 makes small leanings visible sooner (display only).
 */
export function classColour(v: number, gamma = 1) {
  const t = Math.max(-1, Math.min(1, (v - 0.5) * 2));
  const s = Math.pow(Math.abs(t), gamma);
  return t < 0 ? mix(C.a, s, UNDECIDED) : mix(C.b, s, UNDECIDED);
}

/** Neighbour lists from an undirected edge list. */
export function neighbourLists(n: number, edges: readonly (readonly [number, number])[]) {
  const nb: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    nb[a].push(b);
    nb[b].push(a);
  }
  return nb;
}

/** Hop distance from `start` to every node (Infinity if unreachable). */
export function hopsFrom(nb: number[][], start: number) {
  const d = new Array(nb.length).fill(Infinity);
  d[start] = 0;
  let frontier = [start];
  while (frontier.length) {
    const next: number[] = [];
    for (const u of frontier)
      for (const v of nb[u])
        if (d[v] === Infinity) {
          d[v] = d[u] + 1;
          next.push(v);
        }
    frontier = next;
  }
  return d;
}

/** "0.43" → ".43", but keep 0 and 1 whole. For values inside small nodes. */
export function shortValue(v: number) {
  if (v <= 0.0005) return "0";
  if (v >= 0.9995) return "1";
  return v.toFixed(2).replace(/^0/, "");
}

export const MONO = "var(--font-geist-mono), monospace";
