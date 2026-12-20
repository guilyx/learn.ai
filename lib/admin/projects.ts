import "server-only";
import { and, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { PROJECTS, projectOf } from "@/lib/projects";
import { projectMilestones } from "@/lib/mdx/cells";

/**
 * Admin numbers for chapter projects.
 *
 * In the lesson, every "Check" on an exercise is an event (exercise_pass / exercise_fail) and
 * opening a solution is solution_view, each with the exercise's key. A learner is a signed-in
 * account or, before sign-in, an anonymous id. Hand-ins come from project_submissions.
 */

const e = schema.events;
const s = schema.projectSubmissions;
const actor = sql<string>`coalesce(${e.userId}, ${e.anonId})`;
const CHECKS = ["exercise_pass", "exercise_fail"];

/** One row per project: who tried it, who handed it in, how well. */
export async function getProjectsOverview() {
  const db = await getDb();
  const ids = PROJECTS.map((p) => p.lessonId);
  const [tried, handed] = await Promise.all([
    db
      .select({ lessonId: e.lessonId, n: sql<number>`count(distinct ${actor})` })
      .from(e)
      .where(and(inArray(e.lessonId, ids), inArray(e.kind, CHECKS), isNotNull(e.detail)))
      .groupBy(e.lessonId),
    db
      .select({
        lessonId: s.lessonId,
        n: count(),
        complete: sql<number>`count(*) filter (where ${s.passed} = ${s.total})`,
        score: sql<number>`avg(${s.passed}::float / nullif(${s.total}, 0))`,
        last: sql<string | null>`max(${s.updatedAt})`,
      })
      .from(s)
      .groupBy(s.lessonId),
  ]);
  return PROJECTS.map((p) => {
    const h = handed.find((r) => r.lessonId === p.lessonId);
    return {
      ...p,
      tried: Number(tried.find((r) => r.lessonId === p.lessonId)?.n ?? 0),
      handedIn: Number(h?.n ?? 0),
      complete: Number(h?.complete ?? 0),
      score: h?.score === null || h?.score === undefined ? null : Number(h.score),
      last: h?.last ? new Date(h.last) : null,
    };
  });
}

export type MilestoneStat = {
  key: string;
  n: string;
  title: string;
  exercise: string;
  /** learners who pressed Check at least once */
  tried: number;
  /** of those, passed at least once */
  passed: number;
  /** passed on their very first check */
  firstTry: number;
  /** opened the solution */
  peeked: number;
  /** checks per learner who tried */
  checksPerLearner: number | null;
  /** in hand-ins: how many had it passing */
  handedInPassing: number;
};

/** Per milestone of one project: how hard it is, judged by what learners did in the lesson. */
export async function getProjectDetail(chapter: string) {
  const project = projectOf(chapter);
  const spec = project ? await projectMilestones(chapter) : null;
  if (!project || !spec) return null;
  const db = await getDb();
  const keys = spec.milestones.map((m) => m.key);
  const mine = and(eq(e.lessonId, project.lessonId), isNotNull(e.detail), keys.length ? inArray(e.detail, keys) : undefined);

  const firsts = db
    .selectDistinctOn([actor, e.detail], { actor: actor.as("actor"), detail: e.detail, kind: e.kind })
    .from(e)
    .where(and(mine, inArray(e.kind, CHECKS)))
    .orderBy(actor, e.detail, e.at)
    .as("firsts");

  const [stats, first, subs] = await Promise.all([
    db
      .select({
        detail: e.detail,
        tried: sql<number>`count(distinct ${actor}) filter (where ${e.kind} in ('exercise_pass', 'exercise_fail'))`,
        passed: sql<number>`count(distinct ${actor}) filter (where ${e.kind} = 'exercise_pass')`,
        peeked: sql<number>`count(distinct ${actor}) filter (where ${e.kind} = 'solution_view')`,
        checks: sql<number>`count(*) filter (where ${e.kind} in ('exercise_pass', 'exercise_fail'))`,
      })
      .from(e)
      .where(mine)
      .groupBy(e.detail),
    db.select({ detail: firsts.detail, n: count() }).from(firsts).where(eq(firsts.kind, "exercise_pass")).groupBy(firsts.detail),
    db
      .select({
        id: s.id,
        userId: s.userId,
        email: schema.users.email,
        name: schema.users.name,
        passed: s.passed,
        total: s.total,
        version: s.version,
        updatedAt: s.updatedAt,
        milestones: s.milestones,
        reflection: s.reflection,
      })
      .from(s)
      .innerJoin(schema.users, eq(schema.users.id, s.userId))
      .where(eq(s.lessonId, project.lessonId))
      .orderBy(desc(s.updatedAt)),
  ]);

  const milestones: MilestoneStat[] = spec.milestones.map((m) => {
    const st = stats.find((r) => r.detail === m.key);
    const tried = Number(st?.tried ?? 0);
    return {
      ...m,
      tried,
      passed: Number(st?.passed ?? 0),
      firstTry: Number(first.find((r) => r.detail === m.key)?.n ?? 0),
      peeked: Number(st?.peeked ?? 0),
      checksPerLearner: tried ? Number(st?.checks ?? 0) / tried : null,
      handedInPassing: subs.filter((x) => x.milestones.some((sm) => sm.key === m.key && sm.passed)).length,
    };
  });
  return { project, milestones, submissions: subs.map(({ milestones: _m, ...rest }) => ({ ...rest, hasNote: rest.reflection.trim().length > 0 })) };
}

export async function getSubmissionDetail(id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ sub: s, email: schema.users.email, name: schema.users.name, level: schema.users.level })
    .from(s)
    .innerJoin(schema.users, eq(schema.users.id, s.userId))
    .where(eq(s.id, id))
    .limit(1);
  if (!row) return null;
  const project = PROJECTS.find((p) => p.lessonId === row.sub.lessonId) ?? null;
  return { ...row, project };
}

/** A learner's hand-ins, for their admin page. */
export async function getLearnerSubmissions(userId: string) {
  const db = await getDb();
  const rows = await db.select().from(s).where(eq(s.userId, userId)).orderBy(desc(s.updatedAt));
  return rows.map((r) => ({ ...r, project: PROJECTS.find((p) => p.lessonId === r.lessonId) ?? null }));
}
