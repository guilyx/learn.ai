import "server-only";
import { TEMPLATES, type Email, type TemplateName } from "@/lib/email/templates";
import { unsubscribeUrl } from "@/lib/email/send";
import { ALL_LESSONS } from "@/content/curriculum";

/** Every template name, as a tuple (for zod). */
export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as [TemplateName, ...TemplateName[]];

type Info = { label: string; when: string; kind: "Transactional" | "Progress" | "Reminder" | "Other" };

/** Partial on purpose: a template added later still shows up (with a plain label) instead of breaking the build. */
const INFO: Partial<Record<TemplateName, Info>> = {
  signInCode: { label: "Sign-in code", when: "Someone asks for a code or magic link.", kind: "Transactional" },
  welcome: { label: "Welcome", when: "A new account is created.", kind: "Transactional" },
  newSignIn: { label: "New sign-in", when: "An account signs in on a new device.", kind: "Transactional" },
  chapterComplete: { label: "Chapter complete", when: "A learner finishes a chapter's project.", kind: "Progress" },
  weeklyDigest: { label: "Weekly digest", when: "Weekly cron, for learners active that week.", kind: "Progress" },
  comeBack: { label: "Come back", when: "Cron, after a week away mid-lesson.", kind: "Reminder" },
};

export const templateInfo = (name: string): Info =>
  INFO[name as TemplateName] ?? { label: name.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()), when: "", kind: "Other" };

/**
 * Render a template with realistic sample data. Links point at this site and the admin's own account.
 * Returns null for a template that has no sample yet.
 */
export function sampleEmail(name: TemplateName, origin: string, userId: string): Email | null {
  const learnUrl = `${origin}/learn`;
  const accountUrl = `${origin}/account`;
  switch (name) {
    case "signInCode":
      return TEMPLATES.signInCode({ code: "482913", link: `${origin}/auth/link?sample=1` });
    case "welcome":
      return TEMPLATES.welcome({ learnUrl, accountUrl });
    case "newSignIn":
      return TEMPLATES.newSignIn({
        agent: "Safari on iOS",
        method: "a passkey",
        when: new Date().toUTCString().replace(/:\d\d GMT$/, " UTC"),
        accountUrl,
      });
    case "chapterComplete":
      return TEMPLATES.chapterComplete({
        number: 3,
        title: "Gradient descent",
        next: { title: "Classification", url: `${origin}/learn/classification` },
        unsubscribeUrl: unsubscribeUrl(origin, userId, "progress"),
      });
    case "weeklyDigest":
      return TEMPLATES.weeklyDigest({
        done: 14,
        total: ALL_LESSONS.length,
        thisWeek: 3,
        next: { title: "Squashing to a probability", url: `${origin}/learn/classification/squash-to-probability` },
        unsubscribeUrl: unsubscribeUrl(origin, userId, "progress"),
      });
    case "comeBack":
      return TEMPLATES.comeBack({
        lessonTitle: "The learning rate",
        url: `${origin}/learn/gradient-descent/learning-rate`,
        unsubscribeUrl: unsubscribeUrl(origin, userId, "nudges"),
      });
    default:
      return null;
  }
}
