/**
 * Demo data for the admin dashboard. Local embedded databases only.
 *
 *   DATABASE_URL=pglite:.data/pglite-admin npx tsx --tsconfig tsconfig.json scripts/seed-demo.ts
 *
 * Creates admin@learn.ai (role admin), ~120 learners who signed up over the last 45 days,
 * ~220 signed-out visitors, their step views and completions (with realistic drop-off),
 * passkeys, sessions and an email log. Prints a session cookie for the admin at the end.
 *
 * Safe to re-run: it only deletes rows it created itself (ids starting "demo_" / "demo-").
 * Stop any dev server using the same PGlite folder first (PGlite allows one process at a time).
 */
import { createHash, randomBytes } from "node:crypto";
import { eq, like, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { ALL_LESSONS, CHAPTERS, LEVELS, lessonId, type Level } from "@/content/curriculum";
import { lessonStepTitles } from "@/lib/admin/steps";

const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("pglite:")) {
  console.error("seed-demo: refusing to run. Set DATABASE_URL=pglite:<folder> (demo data never goes into a real database).");
  process.exit(1);
}

/** Fixed so the printed cookie keeps working across re-seeds. */
const ADMIN_TOKEN = "learnai-demo-admin-0f3c9a7e2b5d4c18a6e1";
const ADMIN_EMAIL = "admin@learn.ai";
const N_LEARNERS = 120;
const N_VISITORS = 220;
const SPAN_DAYS = 45;

const DAY = 24 * 60 * 60 * 1000;
const MIN = 60 * 1000;
const NOW = Date.now();
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/* ───────────── deterministic randomness ───────────── */

let seed = 20261220;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a: number, b: number) => a + rand() * (b - a);
const chance = (p: number) => rand() < p;
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const expo = (mean: number) => -Math.log(1 - rand()) * mean;
const hashInt = (s: string) => parseInt(sha256(s).slice(0, 8), 16);

/* ───────────── people ───────────── */

const FIRST = [
  "ada", "alan", "grace", "katherine", "linus", "margaret", "tim", "barbara", "edsger", "frances", "donald", "radia", "ken",
  "hedy", "john", "shafi", "yann", "fei", "geoffrey", "joy", "andrew", "daphne", "ian", "cynthia", "judea", "leslie",
  "maya", "noah", "omar", "priya", "sofia", "tomas", "yuki", "zara", "lena", "ravi", "amara", "kofi", "ines", "mateo",
];
const LAST = [
  "lovelace", "turing", "hopper", "johnson", "torvalds", "hamilton", "berners", "liskov", "dijkstra", "allen", "knuth",
  "perlman", "thompson", "lamarr", "mccarthy", "goldwasser", "lecun", "li", "hinton", "buolamwini", "ng", "koller",
  "goodfellow", "dwork", "pearl", "lamport", "okafor", "silva", "tanaka", "patel", "novak", "haddad", "mensah", "garcia",
];
const DOMAINS = ["example.com", "example.org", "example.net"];
const AGENTS = ["Safari on iOS", "Chrome on macOS", "Safari on macOS", "Chrome on Android", "Chrome on Windows", "Edge on Windows", "Firefox on Linux", "Firefox on macOS"];
const PASSKEY_KINDS = [
  { name: "iCloud Keychain", deviceType: "multiDevice", transports: ["internal", "hybrid"] },
  { name: "Google Password Manager", deviceType: "multiDevice", transports: ["internal", "hybrid"] },
  { name: "1Password", deviceType: "multiDevice", transports: ["internal", "hybrid"] },
  { name: "Windows Hello", deviceType: "singleDevice", transports: ["internal"] },
  { name: "YubiKey 5C", deviceType: "singleDevice", transports: ["usb", "nfc"] },
] as const;

function pickLevel(): Level | null {
  const r = rand();
  return r < 0.45 ? "explorer" : r < 0.75 ? "builder" : r < 0.87 ? "researcher" : null;
}

/** A sign-up time in the last 45 days: growing over time, quieter at weekends, mostly daytime UTC. */
function signupTime() {
  for (;;) {
    const x = rand();
    if (rand() > (1 + 2.4 * x) / 3.4) continue;
    const t = NOW - (1 - x) * SPAN_DAYS * DAY;
    const d = new Date(t);
    if ((d.getUTCDay() === 0 || d.getUTCDay() === 6) && chance(0.35)) continue;
    const hour = Math.min(23, Math.max(6, Math.round(between(7, 23))));
    const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, Math.floor(between(0, 60)));
    if (at < NOW - 10 * MIN) return at;
  }
}

/* ───────────── lessons and their weak steps ───────────── */

const LESSONS = ALL_LESSONS.map((l, i) => {
  const steps = Math.max(3, lessonStepTitles(l.chapter.slug, l.lesson.slug)?.length ?? 6);
  const h = hashInt(l.id);
  // About a third of lessons get one step that loses noticeably more people.
  const weak = h % 3 === 0 ? 1 + (h % (steps - 1)) : -1;
  return { ...l, index: i, steps, weak, weakKeep: 0.73 + ((h >> 4) % 13) / 100 };
});
const firstLessonOf = (slug: string) => LESSONS.findIndex((l) => l.chapter.slug === slug);

/* ───────────── simulate a learner's journey ───────────── */

interface Ev {
  userId: string | null;
  anonId: string | null;
  lessonId: string;
  step: number;
  kind: "step_view" | "lesson_complete";
  at: Date;
}

function journey(opts: { userId?: string; anonId?: string; start: number; startLesson: number; engagement: number; signedIn: boolean }) {
  const evs: Ev[] = [];
  const completed: { lessonId: string; at: number }[] = [];
  let last: { id: string; step: number; at: number } | null = null;
  let t = opts.start;
  const e = opts.engagement;
  const ev = (lessonId: string, step: number, kind: Ev["kind"]) =>
    evs.push({ userId: opts.userId ?? null, anonId: opts.anonId ?? null, lessonId, step, kind, at: new Date(t) });

  for (let i = opts.startLesson; i < LESSONS.length; i++) {
    const L = LESSONS[i];
    let finished = false;
    for (let s = 0; s < L.steps; s++) {
      if (t > NOW) return { evs, completed, last, lastAt: Math.min(t, NOW) };
      ev(L.id, s, "step_view");
      last = { id: L.id, step: s, at: t };
      t += between(0.6, 4.5) * MIN * (L.lesson.kind === "project" ? 2.2 : 1);
      if (s < L.steps - 1) {
        const keep = (s + 1 === L.weak ? L.weakKeep : 0.988) * (0.975 + 0.025 * e) * (opts.signedIn ? 1 : 0.975);
        if (!chance(keep)) break;
      } else {
        const keep = (L.lesson.kind === "project" ? 0.82 : 0.965) * (0.94 + 0.06 * e);
        if (chance(keep)) finished = true;
      }
    }
    if (!finished) break;
    if (t > NOW) break;
    ev(L.id, L.steps - 1, "lesson_complete");
    completed.push({ lessonId: L.id, at: t });

    const chapterEnd = i + 1 < LESSONS.length && LESSONS[i + 1].chapter.slug !== L.chapter.slug;
    const goOn = (opts.signedIn ? 0.8 : 0.55) + 0.18 * e;
    if (!chance(chapterEnd ? goOn * 0.85 : goOn)) break;
    // Same sitting, or come back a few days later.
    t += chance(0.5) ? between(1, 6) * MIN : expo((1.2 + 3 * (1 - e)) * DAY) + 0.3 * DAY;
  }
  return { evs, completed, last, lastAt: Math.min(t, NOW) };
}

/* ───────────── main ───────────── */

async function main() {
  const db = await getDb();
  console.log(`seed-demo: seeding ${url}`);

  // Remove earlier demo rows only (users cascade to passkeys, sessions, progress, state, code).
  await db.delete(schema.events).where(or(like(schema.events.userId, "demo_%"), like(schema.events.anonId, "demo-%")));
  await db.delete(schema.emails).where(like(schema.emails.id, "demo_%"));
  await db.delete(schema.passkeys).where(like(schema.passkeys.id, "demo_pk_%"));
  await db.delete(schema.users).where(like(schema.users.id, "demo_%"));
  await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(ADMIN_TOKEN)));

  const users: (typeof schema.users.$inferInsert)[] = [];
  const passkeys: (typeof schema.passkeys.$inferInsert)[] = [];
  const sessions: (typeof schema.sessions.$inferInsert)[] = [];
  const progress: (typeof schema.progress.$inferInsert)[] = [];
  const states: (typeof schema.learnerState.$inferInsert)[] = [];
  const emails: (typeof schema.emails.$inferInsert)[] = [];
  const events: Ev[] = [];
  const emailIds = { n: 0 };

  const launch = NOW - SPAN_DAYS * DAY;
  /** Resend was switched on a week after launch: earlier mail was only logged. */
  const resendFrom = launch + 7 * DAY;
  const mail = (to: string, userId: string | null, template: string, subject: string, at: number) => {
    if (at > NOW) return;
    const logged = at < resendFrom;
    const failed = !logged && chance(0.035);
    emails.push({
      id: `demo_${String(++emailIds.n).padStart(5, "0")}`,
      userId,
      to,
      template,
      subject,
      status: logged ? "logged" : failed ? "failed" : "sent",
      providerId: logged || failed ? null : `demo-${randomBytes(6).toString("hex")}`,
      error: failed ? pick(["Rate limit exceeded. Retry later.", "The recipient's mail server rejected the message.", "HTTP 500"]) : null,
      createdAt: new Date(at),
    });
  };
  const code = () => {
    const c = String(Math.floor(rand() * 1e6)).padStart(6, "0");
    return `${c.slice(0, 3)} ${c.slice(3)}`;
  };

  /* admin (reuse a real admin@learn.ai account if this database already has one) */
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, ADMIN_EMAIL)).limit(1);
  if (existing) await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, existing.id));
  const adminId = existing?.id ?? "demo_admin";
  const adminStart = launch - 2 * DAY;
  if (!existing) users.push({
    id: adminId,
    email: ADMIN_EMAIL,
    name: "Course admin",
    level: "researcher",
    role: "admin",
    emailVerifiedAt: new Date(adminStart),
    createdAt: new Date(adminStart),
    lastSeenAt: new Date(NOW),
  });
  passkeys.push({
    id: `demo_pk_admin_${randomBytes(8).toString("base64url")}`,
    userId: adminId,
    publicKey: randomBytes(77).toString("base64url"),
    counter: 41,
    transports: ["internal", "hybrid"],
    deviceType: "multiDevice",
    backedUp: true,
    name: "iCloud Keychain",
    createdAt: new Date(adminStart + 5 * MIN),
    lastUsedAt: new Date(NOW - 2 * 60 * MIN),
  });
  sessions.push({
    id: sha256(ADMIN_TOKEN),
    userId: adminId,
    createdAt: new Date(NOW - 2 * 60 * MIN),
    lastSeenAt: new Date(NOW),
    expiresAt: new Date(NOW + 30 * DAY),
    userAgent: "Chrome on macOS",
    method: "passkey",
  });
  mail(ADMIN_EMAIL, adminId, "signInCode", `${code()} is your learn.ai code`, adminStart);
  mail(ADMIN_EMAIL, adminId, "welcome", "Welcome to learn.ai", adminStart + MIN);
  mail(ADMIN_EMAIL, adminId, "weeklyDigest", "[Test] 3 lessons this week", NOW - 3 * DAY);
  mail(ADMIN_EMAIL, adminId, "chapterComplete", "[Test] Chapter 3 done: Gradient descent", NOW - 3 * DAY + 2 * MIN);

  /* learners */
  const usedEmails = new Set<string>([ADMIN_EMAIL]);
  for (let n = 0; n < N_LEARNERS; n++) {
    const id = `demo_${String(n).padStart(3, "0")}_${randomBytes(5).toString("base64url")}`;
    let email = "";
    let first = "";
    let last = "";
    do {
      first = pick(FIRST);
      last = pick(LAST);
      const style = rand();
      email = `${style < 0.5 ? `${first}.${last}` : style < 0.8 ? `${first}${last[0]}` : `${first}${Math.floor(between(1, 99))}`}@${pick(DOMAINS)}`;
    } while (usedEmails.has(email));
    usedEmails.add(email);

    const level = pickLevel();
    const start = signupTime();
    const engagement = Math.pow(rand(), 0.6);
    const startLesson = firstLessonOf(level ? LEVELS[level].start : CHAPTERS[0].slug);
    const j = journey({ userId: id, start: start + between(1, 4) * MIN, startLesson: Math.max(0, startLesson), engagement, signedIn: true });
    events.push(...j.evs);

    // Some people come back to look around without finishing anything new.
    let lastSeen = j.evs.length ? j.lastAt : start + 3 * MIN;
    if (chance(0.3)) lastSeen = Math.min(NOW - 5 * MIN, lastSeen + expo(4 * DAY));
    const prefs = { progress: !chance(0.1), nudges: !chance(0.18), news: !chance(0.25) };

    users.push({
      id,
      email,
      name: chance(0.55) ? `${first[0].toUpperCase()}${first.slice(1)} ${last[0].toUpperCase()}${last.slice(1)}` : null,
      level,
      role: "learner",
      emailVerifiedAt: new Date(start),
      emailPrefs: prefs,
      theme: chance(0.2) ? pick(["light", "dark"]) : null,
      createdAt: new Date(start),
      lastSeenAt: new Date(lastSeen),
    });
    for (const c of j.completed) progress.push({ userId: id, lessonId: c.lessonId, completedAt: new Date(c.at) });
    if (j.last) states.push({ userId: id, last: j.last, updatedAt: new Date(j.last.at) });

    // Passkeys: more common for people who stick around and for technical levels.
    const pkChance = 0.22 + 0.35 * engagement + (level === "builder" || level === "researcher" ? 0.12 : 0);
    const nKeys = chance(pkChance) ? (chance(0.15) ? 2 : 1) : 0;
    const agent = pick(AGENTS);
    for (let k = 0; k < nKeys; k++) {
      const kind = k === 0 && agent.includes("iOS") ? PASSKEY_KINDS[0] : pick(PASSKEY_KINDS);
      const created = start + between(2, 20) * MIN + k * between(1, 10) * DAY;
      if (created > NOW) continue;
      passkeys.push({
        id: `demo_pk_${randomBytes(12).toString("base64url")}`,
        userId: id,
        publicKey: randomBytes(77).toString("base64url"),
        counter: Math.floor(between(1, 30)),
        transports: [...kind.transports],
        deviceType: kind.deviceType,
        backedUp: kind.deviceType === "multiDevice",
        name: kind.name,
        createdAt: new Date(created),
        lastUsedAt: chance(0.8) ? new Date(Math.max(created, lastSeen - between(0, 3) * DAY)) : null,
      });
    }

    // Sessions: the sign-up one, plus a later device for some.
    mail(email, id, "signInCode", `${code()} is your learn.ai code`, start);
    mail(email, id, "welcome", "Welcome to learn.ai", start + MIN);
    const nSessions = 1 + (chance(0.45) ? 1 : 0) + (chance(0.12) ? 1 : 0);
    for (let s = 0; s < nSessions; s++) {
      const created = s === 0 ? start : start + between(0.2, 0.9) * (lastSeen - start);
      const method = s === 0 ? "email" : nKeys && chance(0.7) ? "passkey" : chance(0.35) ? "qr" : "email";
      const seen = s === nSessions - 1 ? lastSeen : created + between(0, 0.5) * (lastSeen - created);
      sessions.push({
        id: sha256(`demo-session-${id}-${s}`),
        userId: id,
        createdAt: new Date(created),
        lastSeenAt: new Date(seen),
        expiresAt: new Date(seen + 30 * DAY),
        userAgent: s === 0 ? agent : pick(AGENTS),
        method,
      });
      if (s > 0) {
        if (method === "email") mail(email, id, "signInCode", `${code()} is your learn.ai code`, created - MIN);
        mail(email, id, "newSignIn", "New sign-in to learn.ai", created + MIN);
      }
    }

    // Progress mail: finished chapters, weekly digests, a nudge after a week away mid-lesson.
    if (prefs.progress) {
      const done = new Set(j.completed.map((c) => c.lessonId));
      for (const ch of CHAPTERS) {
        if (!ch.lessons.every((l) => done.has(lessonId(ch.slug, l.slug)))) continue;
        const at = Math.max(...j.completed.filter((c) => c.lessonId.startsWith(`${ch.slug}/`)).map((c) => c.at));
        mail(email, id, "chapterComplete", `Chapter ${ch.number} done: ${ch.title}`, at + 2 * MIN);
      }
      for (let w = launch + 7 * DAY; w < NOW; w += 7 * DAY) {
        const k = j.completed.filter((c) => c.at > w - 7 * DAY && c.at <= w).length;
        if (k > 0) mail(email, id, "weeklyDigest", `${k} lesson${k === 1 ? "" : "s"} this week`, w + 9 * 60 * MIN);
      }
    }
    const idle = NOW - lastSeen > 8 * DAY;
    const midLesson = j.last && !j.completed.some((c) => c.lessonId === j.last!.id);
    if (prefs.nudges && idle && midLesson) {
      const at = lastSeen + 7 * DAY + between(1, 6) * 60 * MIN;
      mail(email, id, "comeBack", "Ten minutes, one lesson?", at);
      users[users.length - 1].lastNudgeAt = new Date(at);
    }
  }

  /* signed-out visitors: events only, more drop-off, most start at the beginning */
  for (let n = 0; n < N_VISITORS; n++) {
    const anonId = `demo-${randomBytes(9).toString("base64url")}`;
    const level = chance(0.7) ? null : pickLevel();
    const startLesson = firstLessonOf(level ? LEVELS[level].start : CHAPTERS[0].slug);
    const j = journey({ anonId, start: signupTime(), startLesson: Math.max(0, startLesson), engagement: between(0.1, 0.8), signedIn: false });
    events.push(...j.evs);
  }

  /* write */
  const chunks = async <T>(rows: T[], size: number, insert: (part: T[]) => Promise<unknown>) => {
    for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
  };
  await chunks(users, 200, (p) => db.insert(schema.users).values(p));
  await chunks(passkeys, 200, (p) => db.insert(schema.passkeys).values(p));
  await chunks(sessions, 200, (p) => db.insert(schema.sessions).values(p));
  await chunks(progress, 500, (p) => db.insert(schema.progress).values(p));
  await chunks(states, 200, (p) => db.insert(schema.learnerState).values(p));
  events.sort((a, b) => a.at.getTime() - b.at.getTime());
  await chunks(events, 1000, (p) => db.insert(schema.events).values(p));
  await chunks(emails, 500, (p) => db.insert(schema.emails).values(p));

  console.log(
    [
      `  ${N_LEARNERS} learners + 1 admin, ${N_VISITORS} signed-out visitors`,
      `  ${events.length} events, ${progress.length} completions, ${passkeys.length} passkeys, ${sessions.length} sessions, ${emails.length} emails`,
      "",
      `Admin: ${ADMIN_EMAIL}`,
      `Session cookie (valid 30 days):`,
      `  learnai_session=${ADMIN_TOKEN}`,
      `In the browser console on the site: document.cookie = "learnai_session=${ADMIN_TOKEN}; path=/"`,
      `Then open /admin. (If the server has ADMIN_EMAILS set, it must include ${ADMIN_EMAIL}.)`,
    ].join("\n"),
  );

  // Close PGlite cleanly so everything is flushed to disk.
  const client = (db as unknown as { $client?: { close?: () => Promise<void> } }).$client;
  await client?.close?.();
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
