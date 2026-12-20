import "server-only";
import { and, count, eq, gt, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { prefsOf, type StudyPlan } from "@/lib/db/schema";
import { ALL_LESSONS, type Level } from "@/content/curriculum";
import { buildPlan, isoWeek, localParts, remainingLessons, shortDate, timeToMinutes, type Session } from "@/lib/plan";
import { audienceMembers } from "./audience";
import { enqueue, processQueue, type Payload } from "./queue";

/**
 * The scheduler ("tick"). Safe to run as often as you like: every email it schedules has a
 * dedupe key, so running it every minute or once a day never double-sends. It runs from:
 *   - Vercel Cron (/api/cron/tick), daily on Hobby, every 15 min on Pro;
 *   - normal site traffic (at most once a minute, after the response is sent);
 *   - an optional external scheduler hitting /api/cron/tick (see docs/SETUP.md).
 */

const DAY = 86_400_000;
type User = typeof schema.users.$inferSelect;

/** A short DB lease so overlapping triggers don't run the tick twice at once. */
async function acquireLease(key: string, seconds: number, now: Date) {
  const db = await getDb();
  const rows = await db
    .insert(schema.rateLimits)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: schema.rateLimits.key,
      set: { windowStart: now, count: sql`${schema.rateLimits.count} + 1` },
      setWhere: lt(schema.rateLimits.windowStart, new Date(now.getTime() - seconds * 1000)),
    })
    .returning();
  return rows.length > 0;
}

async function completedFor(userIds: string[]) {
  const db = await getDb();
  const map = new Map<string, Set<string>>();
  if (!userIds.length) return map;
  const rows = await db.select().from(schema.progress).where(inArray(schema.progress.userId, userIds));
  for (const r of rows) {
    if (!map.has(r.userId)) map.set(r.userId, new Set());
    map.get(r.userId)!.add(r.lessonId);
  }
  return map;
}

const sessionForEmail = (origin: string) => (s: Session) => ({
  label: shortDate(s.date),
  minutes: s.minutes,
  lessons: s.lessons.map((l) => ({ title: l.title, minutes: l.minutes, url: `${origin}${l.href}`, project: l.kind === "project" })),
});

/* ───────────── reminders ───────────── */

async function scheduleReminders(origin: string, now: Date) {
  const db = await getDb();
  const users = await db
    .select()
    .from(schema.users)
    .where(and(isNotNull(schema.users.studyPlan), isNull(schema.users.emailSuppressedAt), sql`"users"."study_plan"->>'reminderTime' is not null`));
  const due: { user: User; plan: StudyPlan; date: string; midnight: Date }[] = [];
  for (const user of users) {
    const plan = user.studyPlan!;
    if (!plan.reminderTime || !prefsOf(user.emailPrefs).reminders) continue;
    const lp = localParts(user.timezone, now);
    const at = timeToMinutes(plan.reminderTime);
    // Within 3 hours after the chosen time, on a study day. Later than that, skip the day.
    if (!plan.days.includes(lp.weekday) || lp.minutes < at || lp.minutes - at > 180) continue;
    due.push({ user, plan, date: lp.date, midnight: new Date(now.getTime() - lp.minutes * 60_000 - now.getUTCSeconds() * 1000) });
  }
  if (!due.length) return 0;
  const done = await completedFor(due.map((d) => d.user.id));
  let n = 0;
  for (const { user, plan, date, midnight } of due) {
    // Already studied today? Then no reminder.
    const [studied] = await db
      .select({ n: count() })
      .from(schema.events)
      .where(and(eq(schema.events.userId, user.id), gte(schema.events.at, midnight)));
    if (Number(studied?.n ?? 0) > 0) continue;
    const next = remainingLessons(done.get(user.id) ?? new Set(), user.level as Level | null)[0];
    if (!next) continue;
    const payload: Payload<"studyReminder"> = {
      name: user.name,
      lesson: { title: next.title, chapter: `Chapter ${next.chapterNumber}: ${next.chapterTitle}`, minutes: next.minutes, url: `${origin}${next.href}` },
      sessionMinutes: plan.minutes,
    };
    const row = await enqueue({ userId: user.id, to: user.email, template: "studyReminder", category: "reminders", payload, dedupeKey: `reminder:${user.id}:${date}` });
    if (row) n++;
  }
  return n;
}

/* ───────────── Monday: plan (or digest) ───────────── */

async function lastWeekCounts(userIds: string[], now: Date) {
  const db = await getDb();
  if (!userIds.length) return new Map<string, number>();
  const rows = await db
    .select({ userId: schema.progress.userId, n: count() })
    .from(schema.progress)
    .where(and(inArray(schema.progress.userId, userIds), gt(schema.progress.completedAt, new Date(now.getTime() - 7 * DAY))))
    .groupBy(schema.progress.userId);
  return new Map(rows.map((r) => [r.userId, Number(r.n)]));
}

const mondayMorning = (tz: string | null, now: Date) => {
  const lp = localParts(tz, now);
  return lp.weekday === 1 && lp.minutes >= 8 * 60 && lp.minutes < 20 * 60 ? lp : null;
};

async function scheduleWeeklyPlans(origin: string, now: Date) {
  const db = await getDb();
  const users = (await db.select().from(schema.users).where(and(isNotNull(schema.users.studyPlan), isNull(schema.users.emailSuppressedAt)))).filter(
    (u) => prefsOf(u.emailPrefs).plan && mondayMorning(u.timezone, now),
  );
  if (!users.length) return 0;
  const done = await completedFor(users.map((u) => u.id));
  const lastWeek = await lastWeekCounts(
    users.map((u) => u.id),
    now,
  );
  let n = 0;
  for (const user of users) {
    const lp = mondayMorning(user.timezone, now)!;
    const completed = done.get(user.id) ?? new Set<string>();
    const plan = buildPlan({ rhythm: user.studyPlan!, completed, level: user.level as Level | null, today: lp.date });
    const week = isoWeek(lp.date);
    const payload: Payload<"studyPlan"> = {
      kind: "weekly",
      sessions: plan.sessions.filter((s) => isoWeek(s.date) === week).map(sessionForEmail(origin)),
      finishDate: plan.finishDate ? shortDate(plan.finishDate) : null,
      done: completed.size,
      total: ALL_LESSONS.length,
      lastWeek: lastWeek.get(user.id) ?? 0,
    };
    const row = await enqueue({ userId: user.id, to: user.email, template: "studyPlan", category: "plan", payload, dedupeKey: `plan:${user.id}:${week}` });
    if (row) n++;
  }
  return n;
}

/** Weekly summary for people learning without a plan (plan users get "your week" instead). */
async function scheduleDigests(origin: string, now: Date) {
  const db = await getDb();
  const active = await db
    .select({ userId: schema.progress.userId, n: count() })
    .from(schema.progress)
    .where(gt(schema.progress.completedAt, new Date(now.getTime() - 7 * DAY)))
    .groupBy(schema.progress.userId);
  if (!active.length) return 0;
  const users = (
    await db
      .select()
      .from(schema.users)
      .where(
        and(
          inArray(
            schema.users.id,
            active.map((a) => a.userId),
          ),
          isNull(schema.users.studyPlan),
          isNull(schema.users.emailSuppressedAt),
        ),
      )
  ).filter((u) => prefsOf(u.emailPrefs).progress && mondayMorning(u.timezone, now));
  const done = await completedFor(users.map((u) => u.id));
  let n = 0;
  for (const user of users) {
    const completed = done.get(user.id) ?? new Set<string>();
    const next = remainingLessons(completed, user.level as Level | null)[0];
    const payload: Payload<"weeklyDigest"> = {
      done: completed.size,
      total: ALL_LESSONS.length,
      thisWeek: Number(active.find((a) => a.userId === user.id)?.n ?? 0),
      next: next ? { title: next.title, url: `${origin}${next.href}` } : undefined,
    };
    const week = isoWeek(localParts(user.timezone, now).date);
    if (await enqueue({ userId: user.id, to: user.email, template: "weeklyDigest", category: "progress", payload, dedupeKey: `digest:${user.id}:${week}` })) n++;
  }
  return n;
}

/* ───────────── nudges ───────────── */

/** One reminder for people who stopped mid-lesson 7–30 days ago; at most every 14 days. */
async function scheduleNudges(origin: string, now: Date) {
  const db = await getDb();
  const t = now.getTime();
  const rows = await db
    .select()
    .from(schema.users)
    .innerJoin(schema.learnerState, eq(schema.learnerState.userId, schema.users.id))
    .where(
      and(
        lt(schema.users.lastSeenAt, new Date(t - 7 * DAY)),
        isNull(schema.users.emailSuppressedAt),
        or(isNull(schema.users.lastNudgeAt), lt(schema.users.lastNudgeAt, new Date(t - 14 * DAY))),
      ),
    )
    .limit(1000);
  let n = 0;
  for (const { users: user, learner_state: state } of rows) {
    const last = state.last;
    if (!prefsOf(user.emailPrefs).nudges || !last || t - last.at > 30 * DAY || t - last.at < 7 * DAY) continue;
    const [finished] = await db
      .select()
      .from(schema.progress)
      .where(and(eq(schema.progress.userId, user.id), eq(schema.progress.lessonId, last.id)))
      .limit(1);
    const lesson = ALL_LESSONS.find((l) => l.id === last.id);
    if (finished || !lesson) continue;
    const payload: Payload<"comeBack"> = {
      lessonTitle: lesson.lesson.title,
      url: `${origin}/learn/${lesson.chapter.slug}/${lesson.lesson.slug}${last.step > 0 ? `?s=${last.step}` : ""}`,
    };
    const row = await enqueue({ userId: user.id, to: user.email, template: "comeBack", category: "nudges", payload, dedupeKey: `nudge:${user.id}:${last.id}:${last.at}` });
    if (row) {
      await db.update(schema.users).set({ lastNudgeAt: now }).where(eq(schema.users.id, user.id));
      n++;
    }
  }
  return n;
}

/* ───────────── campaigns ───────────── */

/** Expand a campaign into one queued email per recipient. Used for "send now" and when a schedule comes due. */
export async function launchCampaign(id: string, now = new Date()) {
  const db = await getDb();
  const [c] = await db
    .update(schema.campaigns)
    .set({ status: "sending", updatedAt: now })
    .where(and(eq(schema.campaigns.id, id), inArray(schema.campaigns.status, ["draft", "scheduled"])))
    .returning();
  if (!c) return 0;
  const members = await audienceMembers(c.audience, c.category);
  let n = 0;
  for (const m of members) {
    const row = await enqueue({ userId: m.id, to: m.email, template: "campaign", category: c.category as never, campaignId: c.id, dedupeKey: `campaign:${c.id}:${m.id}` });
    if (row) n++;
  }
  await db.update(schema.campaigns).set({ recipients: members.length, updatedAt: new Date() }).where(eq(schema.campaigns.id, c.id));
  return n;
}

async function startDueCampaigns(now: Date) {
  const db = await getDb();
  const due = await db
    .select({ id: schema.campaigns.id })
    .from(schema.campaigns)
    .where(and(eq(schema.campaigns.status, "scheduled"), lt(schema.campaigns.scheduledAt, new Date(now.getTime() + 1000))));
  let n = 0;
  for (const c of due) n += await launchCampaign(c.id, now);
  return n;
}

/** A sending campaign is "sent" once nothing of it is left in the queue. */
async function finishCampaigns(now: Date) {
  const db = await getDb();
  const sending = await db.select({ id: schema.campaigns.id }).from(schema.campaigns).where(eq(schema.campaigns.status, "sending"));
  for (const c of sending) {
    const [left] = await db
      .select({ n: count() })
      .from(schema.emailQueue)
      .where(and(eq(schema.emailQueue.campaignId, c.id), inArray(schema.emailQueue.status, ["queued", "sending"])));
    if (Number(left?.n ?? 0) === 0) await db.update(schema.campaigns).set({ status: "sent", sentAt: now, updatedAt: now }).where(eq(schema.campaigns.id, c.id));
  }
}

/* ───────────── the tick ───────────── */

export type TickResult = {
  ran: boolean;
  scheduled?: { reminders: number; plans: number; digests: number; nudges: number; campaign: number };
  sent?: number;
  skipped?: number;
  failed?: number;
  retried?: number;
};

export async function tick({ origin, now = new Date(), force = false }: { origin: string; now?: Date; force?: boolean }): Promise<TickResult> {
  if (!force && !(await acquireLease("email:tick", 55, now))) return { ran: false };
  if (force) {
    // Forced runs (cron, admin) skip the lease but still record when the scheduler last ran.
    const db = await getDb();
    await db
      .insert(schema.rateLimits)
      .values({ key: "email:tick", windowStart: new Date(), count: 1 })
      .onConflictDoUpdate({ target: schema.rateLimits.key, set: { windowStart: new Date(), count: sql`${schema.rateLimits.count} + 1` } });
  }
  const scheduled = {
    reminders: await scheduleReminders(origin, now),
    plans: await scheduleWeeklyPlans(origin, now),
    digests: await scheduleDigests(origin, now),
    nudges: await scheduleNudges(origin, now),
    campaign: await startDueCampaigns(now),
  };
  const processed = await processQueue({ origin, now });
  await finishCampaigns(now);
  return { ran: true, scheduled, ...processed };
}
