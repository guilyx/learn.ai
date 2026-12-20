import "server-only";
import { createProcessor } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { VFile } from "vfile";
import remarkLesson from "./remark-lesson.mjs";
import { readLessonSource } from "./compile";
import { cellKey } from "@/lib/hash";
import { lessonId } from "@/content/curriculum";

/**
 * A lesson's code cells in order, without compiling the page: the same parser and the same
 * remark-lesson pass the lesson page uses, so starter code (and so each cell's key) matches.
 * Projects use it to re-run every milestone and to check what's submitted.
 */

export type LessonCell = {
  kind: "run" | "exercise";
  key: string;
  code: string;
  title: string;
  /** exercises only */
  tests?: string;
  milestone: { n: string; title: string } | null;
};

const cache = new Map<string, Promise<{ setup: string; cells: LessonCell[] } | null>>();

async function read(chapter: string, lesson: string) {
  const source = await readLessonSource(chapter, lesson);
  if (source === null) return null;
  const processor = createProcessor({ remarkPlugins: [remarkGfm, remarkMath] });
  const file = new VFile({ value: source });
  const tree = processor.parse(file);
  // Run only remark-lesson's transform (no rehype, no code generation): we just want file.data.
  (remarkLesson as () => (t: unknown, f: VFile) => void)()(tree, file);
  const data = file.data as { setup?: string; cells?: Omit<LessonCell, "key">[] };
  const id = lessonId(chapter, lesson);
  return {
    setup: data.setup ?? "",
    cells: (data.cells ?? []).map((c) => ({ ...c, key: cellKey(id, c.code) })),
  };
}

/** Cached per process in production; re-read in development so edits show up. */
export function lessonCells(chapter: string, lesson: string) {
  const k = `${chapter}/${lesson}`;
  if (process.env.NODE_ENV !== "production") return read(chapter, lesson);
  if (!cache.has(k)) cache.set(k, read(chapter, lesson));
  return cache.get(k)!;
}

/** A project's milestones: its exercises, numbered as in the lesson. */
export async function projectMilestones(chapter: string) {
  const data = await lessonCells(chapter, "project");
  if (!data) return null;
  const exercises = data.cells.filter((c) => c.kind === "exercise");
  return {
    setup: data.setup,
    cells: data.cells,
    milestones: exercises.map((c, i) => ({ key: c.key, n: c.milestone?.n || String(i + 1), title: c.milestone?.title || c.title, exercise: c.title })),
  };
}
