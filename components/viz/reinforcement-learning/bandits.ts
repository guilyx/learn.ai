import { rng } from "@/lib/data";

/** Five slot machines. Each pays 1 coin with a hidden chance, else nothing. Same numbers as the lesson's Python. */
export const PAYOUT = [0.3, 0.55, 0.2, 0.7, 0.45] as const;
export const NAMES = ["A", "B", "C", "D", "E"] as const;
export const BEST_ARM = 3;

export type Strategy = { epsilon: number };

/**
 * Average reward at each pull, over many players, for ε-greedy (ε = 0 is plain greedy).
 * Estimates start at 0; ties go to a random machine. Also returns how often the best machine was picked.
 */
export function race(epsilon: number, players = 1000, pulls = 1000, seed = 11) {
  const r = rng(seed);
  const k = PAYOUT.length;
  const reward = new Float64Array(pulls);
  const best = new Float64Array(pulls);
  const est = new Float64Array(k);
  const n = new Float64Array(k);
  for (let p = 0; p < players; p++) {
    est.fill(0);
    n.fill(0);
    for (let t = 0; t < pulls; t++) {
      let a: number;
      if (r() < epsilon) a = Math.floor(r() * k);
      else {
        let m = -Infinity;
        let ties = 0;
        a = 0;
        for (let i = 0; i < k; i++) {
          if (est[i] > m) {
            m = est[i];
            a = i;
            ties = 1;
          } else if (est[i] === m) {
            ties++;
            if (r() * ties < 1) a = i;
          }
        }
      }
      const win = r() < PAYOUT[a] ? 1 : 0;
      n[a]++;
      est[a] += (win - est[a]) / n[a];
      reward[t] += win;
      if (a === BEST_ARM) best[t]++;
    }
  }
  for (let t = 0; t < pulls; t++) {
    reward[t] /= players;
    best[t] /= players;
  }
  return { reward: Array.from(reward), best: Array.from(best) };
}

/** Running mean over a window, for a smoother line. */
export function smooth(xs: number[], w = 15) {
  const out: number[] = [];
  let s = 0;
  for (let i = 0; i < xs.length; i++) {
    s += xs[i];
    if (i >= w) s -= xs[i - w];
    out.push(s / Math.min(i + 1, w));
  }
  return out;
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
