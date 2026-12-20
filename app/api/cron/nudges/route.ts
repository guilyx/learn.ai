import { and, eq, isNull, lt, or } from "drizzle-orm";
import { json, route } from "@/lib/server/api";
import { assertCron } from "@/lib/server/cron";
import { env } from "@/lib/server/env";
import { requestOrigin } from "@/lib/auth/request";
import { getDb, schema } from "@/lib/db";
import { ALL_LESSONS } from "@/content/curriculum";
import { sendEmail, unsubscribeUrl } from "@/lib/email/send";
import { comeBack } from "@/lib/email/templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 24 * 60 * 60 * 1000;

/**
 * Daily: one gentle reminder for people who stopped mid-lesson 7–30 days ago.
 * Never more than once every 14 days, never if they turned reminders off.
 */
export const GET = route(async () => {
  await assertCron();
  const db = await getDb();
  const origin = env.siteUrl || (await requestOrigin());
  const now = Date.now();
  const rows = await db
    .select()
    .from(schema.users)
    .innerJoin(schema.learnerState, eq(schema.learnerState.userId, schema.users.id))
    .where(
      and(
        lt(schema.users.lastSeenAt, new Date(now - 7 * DAY)),
        or(isNull(schema.users.lastNudgeAt), lt(schema.users.lastNudgeAt, new Date(now - 14 * DAY))),
      ),
    )
    .limit(500);
  let sent = 0;
  for (const { users: user, learner_state: state } of rows) {
    const last = state.last;
    if (!user.emailPrefs.nudges || !last || now - last.at > 30 * DAY || now - last.at < 7 * DAY) continue;
    const [done] = await db
      .select()
      .from(schema.progress)
      .where(and(eq(schema.progress.userId, user.id), eq(schema.progress.lessonId, last.id)))
      .limit(1);
    if (done) continue;
    const lesson = ALL_LESSONS.find((l) => l.id === last.id);
    if (!lesson) continue;
    const unsub = unsubscribeUrl(origin, user.id, "nudges");
    await sendEmail({
      to: user.email,
      userId: user.id,
      template: "comeBack",
      unsubscribeUrl: unsub,
      email: comeBack({
        lessonTitle: lesson.lesson.title,
        url: `${origin}/learn/${lesson.chapter.slug}/${lesson.lesson.slug}${last.step > 0 ? `?s=${last.step}` : ""}`,
        unsubscribeUrl: unsub,
      }),
    });
    await db.update(schema.users).set({ lastNudgeAt: new Date() }).where(eq(schema.users.id, user.id));
    sent++;
  }
  return json({ sent });
});
