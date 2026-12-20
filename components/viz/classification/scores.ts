/**
 * Deterministic model scores for the threshold visual. Each item is a message
 * with its true label (1 = spam) and the model's probability of spam.
 */

import { gaussian, rng } from "@/lib/data";

export type Scored = { label: 0 | 1; score: number };
export type ScoreSet = "balanced" | "rare";

export const BINS = 40;

const sig = (z: number) => 1 / (1 + Math.exp(-z));

export function makeScores(set: ScoreSet): Scored[] {
  const r = rng(set === "balanced" ? 31 : 37);
  const nPos = set === "balanced" ? 30 : 5;
  const nNeg = set === "balanced" ? 30 : 95;
  const out: Scored[] = [];
  for (let i = 0; i < nPos; i++) out.push({ label: 1, score: sig(1.1 + 1.15 * gaussian(r)) });
  for (let i = 0; i < nNeg; i++) out.push({ label: 0, score: sig(-1.1 + 1.15 * gaussian(r)) });
  return out;
}

/** Which of the BINS buckets a score falls in. */
export const binOf = (s: number) => Math.min(BINS - 1, Math.floor(s * BINS));

/** Counts at threshold index k (flag as spam when bin >= k). k = BINS flags nothing. */
export function confusion(items: Scored[], k: number) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (const it of items) {
    const flagged = binOf(it.score) >= k;
    if (it.label === 1) flagged ? tp++ : fn++;
    else flagged ? fp++ : tn++;
  }
  const n = items.length;
  return {
    tp,
    fp,
    fn,
    tn,
    accuracy: (tp + tn) / n,
    precision: tp + fp ? tp / (tp + fp) : NaN,
    recall: tp + fn ? tp / (tp + fn) : NaN,
    fpr: fp + tn ? fp / (fp + tn) : NaN,
  };
}

/** ROC points for every threshold, from "flag everything" to "flag nothing", plus the area under it. */
export function roc(items: Scored[]) {
  const pts: { fpr: number; tpr: number; k: number }[] = [];
  for (let k = 0; k <= BINS; k++) {
    const c = confusion(items, k);
    pts.push({ fpr: c.fpr, tpr: c.recall, k });
  }
  // trapezoid area; points run from (1,1) down to (0,0)
  let auc = 0;
  for (let i = 1; i < pts.length; i++) auc += ((pts[i - 1].fpr - pts[i].fpr) * (pts[i - 1].tpr + pts[i].tpr)) / 2;
  return { pts, auc };
}
