/**
 * A tiny language model you can read in one sitting.
 *
 * The "training data" is 38 short sentences about pets. Tokens are whole words
 * plus "." (real LLMs use sub-word tokens, see chapter 8). The model counts what
 * follows each context of 1, 2 or 3 words. The same corpus is used in the
 * chapter's Python cells, so numbers in the text match the visuals.
 */

export const CORPUS_TEXT = `
the cat sat on the mat . the dog sat on the rug . the cat sat on the sofa .
the dog slept on the rug . the cat slept on the bed . the bird sat on the branch .
the cat chased the mouse . the dog chased the cat . the cat chased the bird .
the dog chased the ball . the cat drank the milk . the dog drank the water .
the bird drank the water . the cat ate the fish . the dog ate the bone .
the mouse ate the cheese . the bird ate the seeds . the dog found the bone .
the cat found the mouse . the cat is soft . the dog is happy . the bird is small .
the mouse is small . the cat is asleep . the dog is asleep . the sun is warm .
the cat likes the sun . the dog likes the ball . the bird likes the tree .
the bird sang in the tree . the bird sat in the tree . the mouse hid in the box .
the cat hid in the box . the cat sat in the box . the dog ran in the park .
the dog ran to the park . the cat ran to the door . the mouse ran to the hole .
`;

export const TOKENS = CORPUS_TEXT.trim().split(/\s+/);
export const VOCAB = [...new Set(TOKENS)].sort();
export const MAX_CONTEXT = 3;

export interface Cand {
  token: string;
  count: number;
  p: number;
}

type Table = Map<string, Map<string, number>>;

function build(n: number): Table {
  const t: Table = new Map();
  for (let i = 0; i + n < TOKENS.length; i++) {
    const key = TOKENS.slice(i, i + n).join(" ");
    let row = t.get(key);
    if (!row) t.set(key, (row = new Map()));
    const next = TOKENS[i + n];
    row.set(next, (row.get(next) ?? 0) + 1);
  }
  return t;
}

const TABLES: Table[] = [new Map(), build(1), build(2), build(3)];

/**
 * Next-token distribution after exactly the last `n` tokens of `context`,
 * most likely first (ties keep the order they first appear in the corpus,
 * like Python's Counter.most_common). Null when that context never appears.
 */
export function distFor(context: string[], n: number): Cand[] | null {
  if (n < 1 || context.length < n) return null;
  const row = TABLES[n].get(context.slice(-n).join(" "));
  if (!row) return null;
  let total = 0;
  row.forEach((c) => (total += c));
  return [...row.entries()].map(([token, count]) => ({ token, count, p: count / total })).sort((a, b) => b.count - a.count);
}

/** Try the longest context first, fall back to shorter ones ("backoff"). */
export function backoffDist(context: string[], n: number): { dist: Cand[]; used: number } {
  for (let k = Math.min(n, context.length); k >= 1; k--) {
    const d = distFor(context, k);
    if (d) return { dist: d, used: k };
  }
  // Never-seen single word: fall back to how common each word is overall.
  const counts = new Map<string, number>();
  TOKENS.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
  return {
    dist: [...counts.entries()].map(([token, count]) => ({ token, count, p: count / TOKENS.length })).sort((a, b) => b.count - a.count),
    used: 0,
  };
}

/** Reshape a count-based distribution with a temperature (logits = log counts). */
export function withTemperature(dist: Cand[], T: number): Cand[] {
  if (T <= 0.001) {
    const best = dist[0].token;
    return dist.map((d) => ({ ...d, p: d.token === best ? 1 : 0 }));
  }
  const w = dist.map((d) => Math.pow(d.count, 1 / T));
  const s = w.reduce((a, b) => a + b, 0);
  return dist.map((d, i) => ({ ...d, p: w[i] / s }));
}

/** Pick a token given a uniform random number u in [0, 1). */
export function pick<T extends { p: number }>(dist: T[], u: number): T {
  let acc = 0;
  for (const d of dist) {
    acc += d.p;
    if (u < acc) return d;
  }
  return dist.filter((d) => d.p > 0).at(-1) ?? dist[0];
}

/** Generate `steps` tokens after `prompt`. Greedy when rand is omitted. */
export function generate(prompt: string[], n: number, steps: number, rand?: () => number, T = 1): string[] {
  const out = prompt.slice();
  for (let i = 0; i < steps; i++) {
    const { dist } = backoffDist(out, n);
    const next = rand ? pick(withTemperature(dist, T), rand()).token : dist[0].token;
    out.push(next);
  }
  return out;
}

export const pct = (p: number) => (p >= 0.995 ? "100%" : p > 0 && p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);
