/**
 * The Brightwater Makerspace handbook: a small, made-up document set for
 * retrieval. The project builds exactly this pipeline in Python (same
 * documents, same tokeniser, same TF-IDF), so rankings match.
 */

export const DOCS: { title: string; text: string }[] = [
  {
    title: "Opening hours",
    text: "Brightwater Makerspace is open from 9am to 9pm on weekdays. At weekends it opens from 10am to 6pm. The space is closed on public holidays. Members with a key fob can get in from 7am every day.",
  },
  {
    title: "Membership",
    text: "A standard membership costs £30 a month. Students pay £18 a month with a valid student card. A day pass costs £12 and includes a safety induction. You can pause your membership for up to two months a year.",
  },
  {
    title: "Laser cutter",
    text: "The laser cutter cuts wood and acrylic up to 6 mm thick. Never cut PVC, because it releases toxic chlorine gas. You must finish laser training before using it alone. Book the laser cutter online in one-hour slots.",
  },
  {
    title: "3D printers",
    text: "There are four 3D printers in the electronics room. PLA filament is free for members, and other materials cost 5p per gram. Prints that take longer than 12 hours need a volunteer's approval. Take your print off the bed as soon as it finishes.",
  },
  {
    title: "Woodshop",
    text: "Wear safety glasses at all times in the woodshop. The table saw can only be used when a trained volunteer is present. Tie back long hair near anything that spins. Write every injury, however small, in the accident book.",
  },
  {
    title: "Events",
    text: "Repair Café runs on the first Saturday of every month. Bring broken lamps, toasters or clothes and volunteers will help you fix them. Beginner soldering classes run on Tuesday evenings and cost £10. Children under 14 can come to events with an adult.",
  },
];

export const STOPWORDS = new Set(
  `a an the and or but is are was were be been being am can could do does did i you your my me we it its of to in on at for
from with by as if how what when where which who whom why much many there this that these those have has had will would should
must not no any up so than then them they their our us he she his her him into about after before`.split(/\s+/),
);

export function sentences(text: string) {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
}

/** Lower-case, drop accents and punctuation, drop stop words, strip a plural "s". */
export function tokenize(text: string) {
  const plain = text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const out: string[] = [];
  for (let w of plain.match(/[a-z0-9]+/g) ?? []) {
    if (STOPWORDS.has(w)) continue;
    if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

export interface Chunk {
  id: number;
  doc: string;
  text: string;
}

export const CHUNKS: Chunk[] = DOCS.flatMap((d) => {
  const s = sentences(d.text);
  const out: string[] = [];
  for (let i = 0; i < s.length; i += 2) out.push(s.slice(i, i + 2).join(" "));
  return out.map((text) => ({ doc: d.title, text }));
}).map((c, id) => ({ id, ...c }));

const VOCAB = [...new Set(CHUNKS.flatMap((c) => tokenize(c.text)))].sort();
const INDEX = new Map(VOCAB.map((w, i) => [w, i]));
const IDF = (() => {
  const df = new Array(VOCAB.length).fill(0);
  CHUNKS.forEach((c) => new Set(tokenize(c.text)).forEach((w) => df[INDEX.get(w)!]++));
  return df.map((d) => Math.log((1 + CHUNKS.length) / (1 + d)) + 1);
})();

/** TF-IDF vector, scaled to length 1 (all zeros if no known words). */
export function embed(text: string) {
  const v = new Array(VOCAB.length).fill(0);
  for (const w of tokenize(text)) {
    const i = INDEX.get(w);
    if (i !== undefined) v[i] += 1;
  }
  const t = v.map((x, i) => x * IDF[i]);
  const n = Math.sqrt(t.reduce((s, x) => s + x * x, 0));
  return n > 0 ? t.map((x) => x / n) : t;
}

export const knownWord = (w: string) => INDEX.has(w);

const CHUNK_VECS = CHUNKS.map((c) => embed(c.text));
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/** Every chunk with its cosine similarity to the question, best first (stable). */
export function rank(question: string) {
  const q = embed(question);
  return CHUNKS.map((c, i) => ({ chunk: c, score: dot(CHUNK_VECS[i], q) })).sort((a, b) => b.score - a.score);
}

/** The stand-in "LLM": return the single best-matching sentence, with its source number. */
export function extractiveAnswer(question: string, hits: Chunk[], minScore = 0.1) {
  const q = embed(question);
  let best = { score: 0, sentence: "", source: 0 };
  hits.forEach((c, n) => {
    for (const s of sentences(c.text)) {
      const sc = dot(embed(s), q);
      if (sc > best.score) best = { score: sc, sentence: s, source: n + 1 };
    }
  });
  if (!best.sentence || best.score < minScore) return null;
  return best;
}

export function buildPrompt(question: string, hits: Chunk[]) {
  return [
    "Answer the question using only the sources below.",
    "Cite sources like [1]. If the answer isn't there, say so.",
    "",
    ...hits.map((c, n) => `[${n + 1}] (${c.doc}) ${c.text}`),
    "",
    `Question: ${question}`,
    "Answer:",
  ].join("\n");
}
