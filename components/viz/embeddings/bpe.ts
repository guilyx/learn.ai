/**
 * A tiny byte-pair-encoding tokeniser, the same algorithm GPT-style models use,
 * trained in the browser on a small built-in corpus. Deterministic: same corpus,
 * same merges, same ids for everyone.
 */

/* ───────────── The toy word list for step-by-step merging ───────────── */

/** Word counts used by <BpeStepper> and mirrored in the lesson's Python. */
export const TOY_WORDS: [string, number][] = [
  ["play", 6],
  ["played", 3],
  ["playing", 4],
  ["player", 2],
  ["say", 5],
  ["saying", 3],
  ["stay", 2],
  ["staying", 2],
  ["sing", 4],
  ["singer", 2],
];

export type Seq = string[];
export type Pair = { a: string; b: string; n: number };

/** Count adjacent pairs, weighted by word frequency. Insertion order = first seen. */
export function countPairs(words: { seq: Seq; count: number }[]): Pair[] {
  const pairs = new Map<string, Pair>();
  for (const w of words)
    for (let i = 0; i < w.seq.length - 1; i++) {
      const key = `${w.seq[i]}\u0000${w.seq[i + 1]}`;
      const p = pairs.get(key);
      if (p) p.n += w.count;
      else pairs.set(key, { a: w.seq[i], b: w.seq[i + 1], n: w.count });
    }
  return [...pairs.values()];
}

/** The most frequent pair; ties go to the pair seen first (same as Python's max). */
export function bestPair(pairs: Pair[]) {
  let best: Pair | null = null;
  for (const p of pairs) if (!best || p.n > best.n) best = p;
  return best;
}

export function mergeSeq(seq: Seq, a: string, b: string): Seq {
  const out: Seq = [];
  let i = 0;
  while (i < seq.length) {
    if (i < seq.length - 1 && seq[i] === a && seq[i + 1] === b) {
      out.push(a + b);
      i += 2;
    } else {
      out.push(seq[i]);
      i += 1;
    }
  }
  return out;
}

/* ───────────── Byte-level BPE for the playground ───────────── */

export const CORPUS = `The cat sat on the mat. The dog sat on the rug. The cats and the dogs are playing in the garden.
A small bird is singing in the morning. The children are learning to read and to write. They read books,
they write stories, and they are reading every evening. Learning is fun when you keep trying.
The teacher said that the students were working hard and thinking carefully about the questions.
The weather is warmer and the evenings are longer. Walking, talking, singing and laughing: the town
was busy at the weekend. She opened the window and looked at the river. He walked to the station
and waited for the train. The train was late, so he started reading. Unhappy people are often tired.
The kindest thing is to listen. The longest river, the highest mountain and the coldest night.
The players played well and the singer sang the songs that the children loved. Machines learn from
examples. A model reads text as tokens, and every token has a number. The model is learning the
meaning of words from the words around them. Reading, writing and thinking are the things we do
every day. The quickest way to learn is to keep going, keep asking and keep playing. Slowly and quietly,
the unkind cat became kind. Really, truly: the unhappy dog was happily playing, and the unlucky player
was quickly learning. Tokens are pieces of text, and a tokenizer turns text into tokens.`;

/** GPT-2 style pre-split: words keep the space in front of them; merges never cross chunks. */
const SPLIT = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

export function preSplit(text: string): string[] {
  return text.match(SPLIT) ?? [];
}

const enc = new TextEncoder();

export interface Bpe {
  /** id → bytes */
  vocab: number[][];
  /** merge i makes token 256 + i from [left, right] */
  merges: [number, number][];
  /** "left,right" → merge rank */
  rank: Map<string, number>;
}

function mergeIds(ids: number[], a: number, b: number, id: number) {
  const out: number[] = [];
  let i = 0;
  while (i < ids.length) {
    if (i < ids.length - 1 && ids[i] === a && ids[i + 1] === b) {
      out.push(id);
      i += 2;
    } else {
      out.push(ids[i]);
      i += 1;
    }
  }
  return out;
}

export function trainBpe(corpus: string, numMerges: number): Bpe {
  const freq = new Map<string, number>();
  for (const chunk of preSplit(corpus.replace(/\n/g, " "))) freq.set(chunk, (freq.get(chunk) ?? 0) + 1);
  let words = [...freq.entries()].map(([chunk, count]) => ({ ids: Array.from(enc.encode(chunk)), count }));

  const vocab: number[][] = Array.from({ length: 256 }, (_, i) => [i]);
  const merges: [number, number][] = [];
  const rank = new Map<string, number>();

  for (let m = 0; m < numMerges; m++) {
    const counts = new Map<string, number>();
    for (const w of words)
      for (let i = 0; i < w.ids.length - 1; i++) {
        const key = `${w.ids[i]},${w.ids[i + 1]}`;
        counts.set(key, (counts.get(key) ?? 0) + w.count);
      }
    let bestKey = "";
    let bestN = 1; // a pair has to occur at least twice to be worth a merge
    for (const [key, n] of counts) if (n > bestN) [bestKey, bestN] = [key, n];
    if (!bestKey) break;
    const [a, b] = bestKey.split(",").map(Number);
    const id = 256 + merges.length;
    merges.push([a, b]);
    rank.set(bestKey, merges.length - 1);
    vocab.push([...vocab[a], ...vocab[b]]);
    words = words.map((w) => ({ ...w, ids: mergeIds(w.ids, a, b, id) }));
  }
  return { vocab, merges, rank };
}

/** Encode text using only the first `useMerges` merges (0 = raw bytes). */
export function encodeBpe(bpe: Bpe, text: string, useMerges: number): number[] {
  const out: number[] = [];
  for (const chunk of preSplit(text)) {
    let ids = Array.from(enc.encode(chunk));
    for (;;) {
      let best = -1;
      for (let i = 0; i < ids.length - 1; i++) {
        const r = bpe.rank.get(`${ids[i]},${ids[i + 1]}`);
        if (r !== undefined && r < useMerges && (best === -1 || r < best)) best = r;
      }
      if (best === -1) break;
      const [a, b] = bpe.merges[best];
      ids = mergeIds(ids, a, b, 256 + best);
    }
    out.push(...ids);
  }
  return out;
}

/** Human-readable text for a token's bytes. Spaces show as ␣, broken UTF-8 as hex. */
export function showBytes(bytes: number[]): string {
  try {
    const s = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
    return s.replace(/ /g, "␣").replace(/\n/g, "↵");
  } catch {
    return bytes.map((b) => `<${b.toString(16).toUpperCase().padStart(2, "0")}>`).join("");
  }
}

/* ───────────── Word- and character-level tokenisers ───────────── */

export const WORD_SPLIT = /[\p{L}\p{N}']+|[^\s\p{L}\p{N}]/gu;

export function wordVocab(corpus: string) {
  const words = [...new Set(corpus.toLowerCase().match(WORD_SPLIT) ?? [])].sort();
  return ["[UNK]", ...words];
}

/** Printable ASCII: the whole vocabulary of our character-level tokeniser. */
export const CHAR_VOCAB = ["[UNK]", ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))];
