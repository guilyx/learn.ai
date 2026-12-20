/**
 * Small, hand-made numbers for the attention visuals. Real models learn these
 * from data, with hundreds of dimensions; ours are tiny so you can read them.
 */

export function softmax(xs: number[], temperature = 1): number[] {
  const m = Math.max(...xs.filter((x) => Number.isFinite(x)));
  const es = xs.map((x) => (Number.isFinite(x) ? Math.exp((x - m) / temperature) : 0));
  const s = es.reduce((a, b) => a + b, 0);
  return es.map((e) => e / s);
}

export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

/* ───────────── "bank" in context ───────────── */

export type MapPt = { x: number; y: number };

/** Positions on the meaning map (x, y in [0, 1], y up). Each word passes on its position. */
export const BANK_MAP: Record<string, MapPt> = {
  bank: { x: 0.5, y: 0.64 },
  river: { x: 0.12, y: 0.8 },
  cash: { x: 0.86, y: 0.8 },
  // function words and plain verbs: near the middle, they carry little meaning of their own
  we: { x: 0.3, y: 0.3 },
  sat: { x: 0.4, y: 0.4 },
  on: { x: 0.47, y: 0.24 },
  the: { x: 0.56, y: 0.33 },
  of: { x: 0.64, y: 0.22 },
  she: { x: 0.33, y: 0.19 },
  put: { x: 0.62, y: 0.42 },
  her: { x: 0.72, y: 0.3 },
  in: { x: 0.42, y: 0.12 },
  they: { x: 0.25, y: 0.42 },
  walked: { x: 0.7, y: 0.5 },
  to: { x: 0.55, y: 0.1 },
};

/** Faint landmarks so you can see where the regions are. */
export const BANK_LANDMARKS: Record<string, MapPt> = {
  water: { x: 0.2, y: 0.87 },
  shore: { x: 0.05, y: 0.66 },
  fish: { x: 0.33, y: 0.85 },
  money: { x: 0.8, y: 0.88 },
  loan: { x: 0.95, y: 0.66 },
  coins: { x: 0.67, y: 0.86 },
};

/**
 * How relevant each word is to "bank" (bank's query · each word's key, hand-set).
 * Turned into weights with softmax.
 */
export const BANK_SENTENCES = [
  {
    id: "river",
    label: "River",
    words: ["we", "sat", "on", "the", "bank", "of", "the", "river"],
    scores: [0, 0.6, 0.3, 0, 1.6, 0.3, 0, 3.2],
  },
  {
    id: "money",
    label: "Money",
    words: ["she", "put", "her", "cash", "in", "the", "bank"],
    scores: [0, 0.6, 0, 3.2, 0.3, 0, 1.6],
  },
  {
    id: "unclear",
    label: "Unclear",
    words: ["they", "walked", "to", "the", "bank"],
    scores: [0, 0.6, 0.3, 0, 1.6],
  },
] as const;

/* ───────────── Queries, keys and values ───────────── */

export const QKV_TOKENS = ["the", "fluffy", "cat", "sat"];
/** Query and key dimensions: what a token is, or is looking for. */
export const QK_DIMS = ["thing", "describes", "action", "pointer"];
/** Value dimensions: what a token passes on. */
export const V_DIMS = ["animal", "soft", "motion", "specific"];

export const Q = [
  [1, 0, 0, 0], // the: looks (gently) for a thing
  [2, 0, 0, 0], // fluffy: looks for the thing it describes
  [0, 2, 0, 1], // cat: looks for words describing it, and a pointer word
  [2, 0, 1, 0], // sat: looks for who did it, and a little at actions
];
export const K = [
  [0, 0, 0, 2], // the: I'm a pointer word
  [0, 2, 0, 0], // fluffy: I describe something
  [2, 0, 0, 0], // cat: I'm a thing
  [0, 0, 2, 0], // sat: I'm an action
];
export const V = [
  [0, 0, 0, 1], // the: specific
  [0, 1, 0, 0], // fluffy: soft
  [1, 0, 0, 0], // cat: animal
  [0, 0, 1, 0], // sat: motion
];

export function attentionRow(qi: number) {
  const scores = K.map((k) => dot(Q[qi], k));
  const scaled = scores.map((s) => s / Math.sqrt(Q[qi].length));
  const weights = softmax(scaled);
  const out = V[0].map((_, d) => weights.reduce((s, w, j) => s + w * V[j][d], 0));
  return { scores, scaled, weights, out };
}

/* ───────────── Heads ───────────── */

export const HEAD_TOKENS = ["the", "cat", "sat", "because", "it", "was", "tired"];

function scoresFor(fn: (i: number, j: number) => number) {
  return HEAD_TOKENS.map((_, i) => HEAD_TOKENS.map((__, j) => fn(i, j)));
}

const CAT = 1;
const IT = 4;
const SAT = 2;
const WHO: Record<number, Record<number, number>> = {
  0: { [CAT]: 3 },
  1: { [CAT]: 2, 0: 1 },
  2: { [CAT]: 4 },
  3: { [SAT]: 3, [CAT]: 1 },
  4: { [CAT]: 4.5 },
  5: { [IT]: 3, [CAT]: 2.5 },
  6: { [CAT]: 3, [IT]: 2.5 },
};

export const HEADS = [
  {
    id: "prev",
    label: "Previous",
    blurb: "Each word looks at the word just before it. Heads like this help a model track word order and common phrases.",
    scores: scoresFor((i, j) => (i === 0 ? (j === 0 ? 4 : 0) : j === i - 1 ? 4 : j === i ? 1 : 0)),
  },
  {
    id: "who",
    label: "Who is it?",
    blurb: "Words look for the thing they're about. “it” and “tired” both point back to “cat”: this is how a model can work out what a pronoun refers to.",
    scores: scoresFor((i, j) => WHO[i]?.[j] ?? 0),
  },
  {
    id: "first",
    label: "First word",
    blurb: "Most attention goes to the first word, whatever it is. Trained models have many heads like this: when a head has nothing useful to find, it parks its attention somewhere harmless.",
    scores: scoresFor((i, j) => (j === 0 ? 3 : j === i ? 1 : 0)),
  },
] as const;

export function headWeights(scores: readonly (readonly number[])[], causal: boolean) {
  return scores.map((row, i) => softmax(row.map((s, j) => (causal && j > i ? -Infinity : s))));
}
