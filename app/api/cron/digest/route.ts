import { count, eq, gt, inArray } from "drizzle-orm";
import { json, route } from "@/lib/server/api";
import { assertCron } from "@/lib/server/cron";
import { env } from "@/lib/server/env";
import { requestOrigin } from "@/lib/auth/request";
import { getDb, schema } from "@/lib/db";
import { ALL_LESSONS } from "@/content/curriculum";
import { sendEmail, unsubscribeUrl } from "@/lib/email/send";
import { weeklyDigest } from "@/lib/email/templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Weekly (Monday): a short summary for everyone who learned something in the last 7 days. */
export const GET = route(async () => {
  await assertCron();
  const db = await getDb();
  const origin = env.siteUrl || (await requestOrigin());
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const active = await db
    .select({ userId: schema.progress.userId, n: count() })
    .from(schema.progress)
    .where(gt(schema.progress.completedAt, since))
    .groupBy(schema.progress.userId)
    .limit(500);
  if (!active.length) return json({ sent: 0 });
  const users = await db.select().from(schema.users).where(inArray(schema.users.id, active.map((a) => a.userId)));
  let sent = 0;
  for (const user of users) {
    if (!user.emailPrefs.progress) continue;
    const done = await db.select({ id: schema.progress.lessonId }).from(schema.progress).where(eq(schema.progress.userId, user.id));
    const doneSet = new Set(done.map((d) => d.id));
    const next = ALL_LESSONS.find((l) => !doneSet.has(l.id));
    const unsub = unsubscribeUrl(origin, user.id, "progress");
    await sendEmail({
      to: user.email,
      userId: user.id,
      template: "weeklyDigest",
      unsubscribeUrl: unsub,
      email: weeklyDigest({
        done: doneSet.size,
        total: ALL_LESSONS.length,
        thisWeek: Number(active.find((a) => a.userId === user.id)?.n ?? 0),
        next: next ? { title: next.lesson.title, url: `${origin}/learn/${next.chapter.slug}/${next.lesson.slug}` } : undefined,
        unsubscribeUrl: unsub,
      }),
    });
    sent++;
  }

  return json({ sent });
});
