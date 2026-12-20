import "server-only";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { SubmittedMilestone } from "@/lib/db/schema";
import { CHAPTERS, getChapter, lessonId } from "@/content/curriculum";
import { newId } from "@/lib/auth/crypto";
import { ApiError } from "@/lib/server/api";
import { projectMilestones } from "@/lib/mdx/cells";

/**
 * Chapter projects: what each one asks for (its graded milestones, from the lesson file),
 * how far a learner got (exercise events), and what they handed in (project_submissions).
 */

export type Submission = typeof schema.projectSubmissions.$inferSelect;

/** Every chapter's project, in course order. */
export const PROJECTS = CHAPTERS.map((c) => {
  const p = c.lessons.find((l) => l.kind === "project")!;
  return { chapter: c.slug, number: c.number, chapterTitle: c.title, title: p.title.replace(/^Project:\s*/, ""), summary: p.summary, minutes: p.minutes, lessonId: lessonId(c.slug, "project") };
});
export type ProjectInfo = (typeof PROJECTS)[number];

export const projectOf = (chapter: string) => PROJECTS.find((p) => p.chapter === chapter) ?? null;

export async function getSubmission(userId: string, chapter: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.projectSubmissions)
    .where(and(eq(schema.projectSubmissions.userId, userId), eq(schema.projectSubmissions.lessonId, lessonId(chapter, "project"))))
    .limit(1);
  return row ?? null;
}

export async function mySubmissions(userId: string) {
  const db = await getDb();
  return db.select().from(schema.projectSubmissions).where(eq(schema.projectSubmissions.userId, userId)).orderBy(desc(schema.projectSubmissions.updatedAt));
}

/** Which exercises (by key) this learner has passed at least once in the lesson, and which solutions they opened. */
export async function exerciseHistory(userId: string, lessonIds?: string[]) {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ kind: schema.events.kind, detail: schema.events.detail })
    .from(schema.events)
    .where(
      and(
        eq(schema.events.userId, userId),
        inArray(schema.events.kind, ["exercise_pass", "solution_view"]),
        isNotNull(schema.events.detail),
        lessonIds ? inArray(schema.events.lessonId, lessonIds) : undefined,
      ),
    );
  return {
    passed: new Set(rows.filter((r) => r.kind === "exercise_pass").map((r) => r.detail!)),
    peeked: new Set(rows.filter((r) => r.kind === "solution_view").map((r) => r.detail!)),
  };
}

/**
 * Hand in a project. The browser re-ran every milestone's tests on the learner's current code
 * just before this; we check the keys belong to this project and keep the code with the verdicts.
 */
export async function submitProject(
  userId: string,
  chapter: string,
  input: { milestones: { key: string; code: string; passed: boolean; message?: string | null }[]; reflection: string },
) {
  const project = projectOf(chapter);
  const spec = project ? await projectMilestones(chapter) : null;
  if (!project || !spec || !getChapter(chapter)) throw new ApiError(404, "No such project.");
  const sent = new Map(input.milestones.map((m) => [m.key, m]));
  const unknown = input.milestones.find((m) => !spec.milestones.some((s) => s.key === m.key));
  if (unknown) throw new ApiError(409, "This project changed since you opened it. Reload the page and check again.");
  const missing = spec.milestones.filter((s) => !sent.has(s.key));
  if (missing.length) throw new ApiError(400, "Check every milestone before handing it in.");

  const history = await exerciseHistory(userId, [project.lessonId]);
  const milestones: SubmittedMilestone[] = spec.milestones.map((s) => {
    const m = sent.get(s.key)!;
    return {
      key: s.key,
      n: s.n,
      title: s.title,
      code: m.code,
      passed: m.passed,
      message: m.passed ? null : (m.message ?? "").split("\n")[0]!.slice(0, 300) || "A test failed.",
      solutionViewed: history.peeked.has(s.key),
    };
  });
  const passed = milestones.filter((m) => m.passed).length;
  const now = new Date();
  const db = await getDb();
  const prev = await getSubmission(userId, chapter);
  const values = { milestones, passed, total: milestones.length, reflection: input.reflection.trim(), updatedAt: now };
  if (prev) {
    const [row] = await db
      .update(schema.projectSubmissions)
      .set({ ...values, version: prev.version + 1 })
      .where(eq(schema.projectSubmissions.id, prev.id))
      .returning();
    return row!;
  }
  const [row] = await db
    .insert(schema.projectSubmissions)
    .values({ id: newId(), userId, lessonId: project.lessonId, ...values, createdAt: now })
    .onConflictDoUpdate({ target: [schema.projectSubmissions.userId, schema.projectSubmissions.lessonId], set: values })
    .returning();
  return row!;
}
