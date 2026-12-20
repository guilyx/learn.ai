import fs from "node:fs/promises";
import path from "node:path";
import { compile, run } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeShiki from "@shikijs/rehype";
import type { MDXContent } from "mdx/types";
import remarkLesson from "./remark-lesson.mjs";
import { CODE } from "../palette";

/** Shiki theme in the learn.ai palette (also mirrored in the live editor). */
const learnTheme = {
  name: "learn-ai",
  type: "dark" as const,
  colors: { "editor.background": "#00000000", "editor.foreground": CODE.fg },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: CODE.comment, fontStyle: "italic" } },
    { scope: ["keyword", "storage", "storage.type", "keyword.operator.logical"], settings: { foreground: CODE.keyword } },
    { scope: ["string", "string.quoted"], settings: { foreground: CODE.string } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: CODE.number } },
    { scope: ["entity.name.function", "support.function", "meta.function-call.generic"], settings: { foreground: CODE.fn } },
    { scope: ["support.type", "entity.name.type", "entity.name.class", "support.class"], settings: { foreground: CODE.builtin } },
    { scope: ["punctuation", "keyword.operator"], settings: { foreground: CODE.punct } },
    { scope: ["variable.parameter"], settings: { foreground: "#e9d8a6" } },
  ],
};

export interface CompiledLesson {
  Content: MDXContent;
  steps: { title: string }[];
  setup: string;
}

export async function compileLesson(source: string): Promise<CompiledLesson> {
  const file = await compile(source, {
    outputFormat: "function-body",
    remarkPlugins: [remarkGfm, remarkMath, remarkLesson],
    rehypePlugins: [
      [rehypeKatex, { strict: "ignore" }],
      [rehypeShiki, { theme: learnTheme, defaultLanguage: "text", fallbackLanguage: "text" }],
    ],
  });
  const mod = await run(file, { ...runtime, baseUrl: import.meta.url });
  const data = file.data as { steps?: { title: string }[]; setup?: string };
  return { Content: mod.default, steps: data.steps ?? [], setup: data.setup ?? "" };
}

export const lessonPath = (chapter: string, lesson: string) =>
  path.join(process.cwd(), "content", "chapters", chapter, `${lesson}.mdx`);

export async function readLessonSource(chapter: string, lesson: string) {
  try {
    return await fs.readFile(lessonPath(chapter, lesson), "utf8");
  } catch {
    return null;
  }
}

export async function loadLesson(chapter: string, lesson: string) {
  const source = await readLessonSource(chapter, lesson);
  if (source === null) return null;
  return compileLesson(source);
}
