import { CHAPTERS, type ChapterMeta } from "@/content/curriculum";
import type { Outcome } from "./types";
import { OUTCOME as o01 } from "@/components/viz/learning-from-examples/outcome";
import { OUTCOME as o02 } from "@/components/viz/models-and-loss/outcome";
import { OUTCOME as o03 } from "@/components/viz/gradient-descent/outcome";
import { OUTCOME as o04 } from "@/components/viz/classification/outcome";
import { OUTCOME as o05 } from "@/components/viz/trees/outcome";
import { OUTCOME as o06 } from "@/components/viz/unsupervised/outcome";
import { OUTCOME as o07 } from "@/components/viz/neural-networks/outcome";
import { OUTCOME as o08 } from "@/components/viz/backpropagation/outcome";
import { OUTCOME as o09 } from "@/components/viz/vision/outcome";
import { OUTCOME as o10 } from "@/components/viz/cnn/outcome";
import { OUTCOME as o11 } from "@/components/viz/graphs/outcome";
import { OUTCOME as o12 } from "@/components/viz/reinforcement-learning/outcome";
import { OUTCOME as o13 } from "@/components/viz/deep-rl/outcome";
import { OUTCOME as o14 } from "@/components/viz/embeddings/outcome";
import { OUTCOME as o15 } from "@/components/viz/attention/outcome";
import { OUTCOME as o16 } from "@/components/viz/language-models/outcome";

/** Each chapter's project outcome, by chapter slug. Plain data: safe on the server. */
export const OUTCOMES: Record<string, Outcome | null> = {
  "learning-from-examples": o01,
  "models-and-loss": o02,
  "gradient-descent": o03,
  classification: o04,
  trees: o05,
  unsupervised: o06,
  "neural-networks": o07,
  backpropagation: o08,
  vision: o09,
  cnn: o10,
  graphs: o11,
  "reinforcement-learning": o12,
  "deep-rl": o13,
  embeddings: o14,
  attention: o15,
  "language-models": o16,
};

export type ProjectOutcome = { chapter: ChapterMeta; project: string; outcome: Outcome };

/** Every project with a finished outcome, in course order. */
export function projectOutcomes(): ProjectOutcome[] {
  return CHAPTERS.flatMap((chapter) => {
    const outcome = OUTCOMES[chapter.slug];
    const p = chapter.lessons.find((l) => l.kind === "project");
    return outcome && p ? [{ chapter, project: p.title.replace(/^Project:\s*/, ""), outcome }] : [];
  });
}
