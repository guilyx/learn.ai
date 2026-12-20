import { rng } from "@/lib/data";
import { TOKENS, VOCAB } from "./corpus";

/**
 * The smallest neural language model: one table of V×V numbers (logits).
 * Row i holds the scores for "what comes after word i". Trained by plain
 * full-batch gradient descent on cross-entropy, exactly as in chapter 3.
 */

export const V = VOCAB.length;
const IX = new Map(VOCAB.map((w, i) => [w, i]));
const X = TOKENS.slice(0, -1).map((t) => IX.get(t)!);
const Y = TOKENS.slice(1).map((t) => IX.get(t)!);
export const N_PAIRS = X.length;

/** Lowest loss any 1-word-context model can reach on this text. */
export const BEST_LOSS = (() => {
  const c = new Map<string, number>();
  const rows = new Map<number, number>();
  X.forEach((x, i) => {
    c.set(`${x},${Y[i]}`, (c.get(`${x},${Y[i]}`) ?? 0) + 1);
    rows.set(x, (rows.get(x) ?? 0) + 1);
  });
  let s = 0;
  X.forEach((x, i) => (s -= Math.log(c.get(`${x},${Y[i]}`)! / rows.get(x)!)));
  return s / N_PAIRS;
})();

export const START_LOSS = Math.log(V);

export function newWeights() {
  return new Float64Array(V * V);
}

export function softmaxRow(W: Float64Array, row: number, out = new Float64Array(V)) {
  let m = -Infinity;
  for (let j = 0; j < V; j++) m = Math.max(m, W[row * V + j]);
  let s = 0;
  for (let j = 0; j < V; j++) s += out[j] = Math.exp(W[row * V + j] - m);
  for (let j = 0; j < V; j++) out[j] /= s;
  return out;
}

/** One gradient-descent step. Returns the loss before the update. */
export function trainStep(W: Float64Array, lr: number) {
  const probs: Float64Array[] = [];
  for (let r = 0; r < V; r++) probs.push(softmaxRow(W, r));
  const grad = new Float64Array(V * V);
  let loss = 0;
  for (let i = 0; i < N_PAIRS; i++) {
    const p = probs[X[i]];
    loss -= Math.log(p[Y[i]]);
    const base = X[i] * V;
    for (let j = 0; j < V; j++) grad[base + j] += p[j];
    grad[base + Y[i]] -= 1;
  }
  for (let k = 0; k < W.length; k++) W[k] -= (lr * grad[k]) / N_PAIRS;
  return loss / N_PAIRS;
}

/** Current loss without changing anything. */
export function lossOf(W: Float64Array) {
  let loss = 0;
  const probs: Float64Array[] = [];
  for (let r = 0; r < V; r++) probs.push(softmaxRow(W, r));
  for (let i = 0; i < N_PAIRS; i++) loss -= Math.log(probs[X[i]][Y[i]]);
  return loss / N_PAIRS;
}

export function topNext(W: Float64Array, word: string, k = 5) {
  const p = softmaxRow(W, IX.get(word)!);
  return VOCAB.map((token, j) => ({ token, p: p[j] }))
    .sort((a, b) => b.p - a.p)
    .slice(0, k);
}

/** Sample text with a fixed seed, so the text only changes when the weights do. */
export function writeSample(W: Float64Array, start = "the", length = 14, seed = 42) {
  const r = rng(seed);
  const out = [start];
  const buf = new Float64Array(V);
  for (let i = 0; i < length; i++) {
    const p = softmaxRow(W, IX.get(out[out.length - 1])!, buf);
    const u = r();
    let acc = 0;
    let pick = V - 1;
    for (let j = 0; j < V; j++) {
      acc += p[j];
      if (u < acc) {
        pick = j;
        break;
      }
    }
    out.push(VOCAB[pick]);
  }
  return out;
}
