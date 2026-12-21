/**
 * The semantic search engine from the chapter 14 project, in JavaScript: the same tokenizer,
 * the same learned word vectors, document vectors as the average of their words, and ranking
 * by cosine similarity.
 */

import { DOCS, EMBEDDINGS, STOP } from "./search-data";

export { DOCS };

/** Lower-case words, with common filler words removed (the project's tokenize). */
export function tokenize(text: string) {
  return (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !STOP.has(w));
}

export const known = (word: string) => word in EMBEDDINGS;

const DIM = 10;

/** Average of the known words' vectors (all zeros if none are known). */
export function embed(text: string) {
  const rows = tokenize(text)
    .filter(known)
    .map((w) => EMBEDDINGS[w]);
  const v = new Array(DIM).fill(0);
  if (!rows.length) return v;
  for (const r of rows) r.forEach((x, i) => (v[i] += x / rows.length));
  return v;
}

const norm = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0));
export function cosine(a: number[], b: number[]) {
  return a.reduce((s, x, i) => s + x * b[i], 0) / (norm(a) * norm(b));
}

const DOC_VECS = DOCS.map(embed);

/** Every article with its cosine similarity to the query, best first; [] if the query has no known words. */
export function search(query: string) {
  const q = embed(query);
  if (!q.some((x) => x !== 0)) return [];
  return DOCS.map((doc, i) => ({ doc, i, score: cosine(q, DOC_VECS[i]) })).sort((a, b) => b.score - a.score);
}

/** How many query words an article shares (the project's keyword search). */
export function sharedWords(query: string, doc: string) {
  const q = new Set(tokenize(query));
  return new Set(tokenize(doc).filter((w) => q.has(w))).size;
}
