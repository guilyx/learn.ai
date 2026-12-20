import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { requireUserPage } from "@/lib/auth/session";
import { exerciseHistory, mySubmissions, PROJECTS } from "@/lib/projects";
import { projectMilestones } from "@/lib/mdx/cells";

export const metadata: Metadata = { title: "Your projects", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Every chapter's project: not started, in progress (milestones passed in the lesson), or handed in. */
export default async function ProjectsPage() {
  const { user } = await requireUserPage("/projects");
  const [subs, history, specs] = await Promise.all([mySubmissions(user.id), exerciseHistory(user.id), Promise.all(PROJECTS.map((p) => projectMilestones(p.chapter)))]);
  const handedIn = subs.length;
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
      <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">Projects</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
        Things you <span className="display text-signal italic">built</span>.
      </h1>
      <p className="mt-3 mb-10 max-w-2xl text-lg text-ink-2">
        Every chapter ends with one. {handedIn ? `${handedIn} of ${PROJECTS.length} handed in so far.` : "Hand one in when you've finished it: we keep your code and what the tests said."}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {PROJECTS.map((p, i) => {
          const spec = specs[i];
          const keys = spec?.milestones.map((m) => m.key) ?? [];
          const sub = subs.find((s) => s.lessonId === p.lessonId);
          const passedKeys = new Set(sub ? sub.milestones.filter((m) => m.passed).map((m) => m.key) : keys.filter((k) => history.passed.has(k)));
          const started = sub || passedKeys.size > 0;
          return (
            <Link key={p.chapter} href={`/projects/${p.chapter}`} className="card group flex flex-col p-6 transition hover:border-line-strong">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-3 uppercase">Chapter {p.number}</p>
                <span
                  className={clsx(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    sub ? (sub.passed === sub.total ? "bg-good/12 text-good" : "bg-signal/12 text-signal") : started ? "bg-grad/15 text-grad-ink" : "bg-surface-3 text-ink-3",
                  )}
                >
                  {sub ? (sub.passed === sub.total ? "✓ Handed in" : "Handed in") : started ? "In progress" : "Not started"}
                </span>
              </div>
              <p className="mt-2 text-xl leading-snug font-semibold tracking-tight text-ink">{p.title}</p>
              <p className="mt-1 text-sm text-ink-3">{p.summary}</p>
              <div className="mt-auto pt-5">
                <div className="flex gap-1.5" aria-label={`${passedKeys.size} of ${keys.length} milestones passed`}>
                  {keys.map((k) => (
                    <span key={k} className={clsx("h-1.5 flex-1 rounded-full", passedKeys.has(k) ? "bg-signal" : "bg-line")} />
                  ))}
                </div>
                <p className="mt-2 flex items-center justify-between text-xs text-ink-3">
                  <span>
                    {passedKeys.size} of {keys.length} milestones
                    {sub ? ` · ${sub.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}
                  </span>
                  <span className="font-medium text-ink-2 transition group-hover:text-signal">{sub ? "View →" : started ? "Check & hand in →" : "Open →"}</span>
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
