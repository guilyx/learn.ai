"use client";

import Link from "next/link";
import type { Outcome } from "./types";
import { ShowcaseDemo } from "./ShowcaseDemo";

/**
 * "What you'll build": the finished project working, on the chapter page and the hand-in page.
 * The demo is the result of the project, so learners see where they're headed before starting.
 */
export function OutcomePanel({
  chapter,
  project,
  outcome,
  projectHref,
  eyebrow = "What you'll build",
}: {
  chapter: string;
  project: string;
  outcome: Outcome;
  projectHref?: string;
  eyebrow?: string;
}) {
  return (
    <section className="card overflow-hidden" aria-label={eyebrow}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-5 sm:px-6">
        <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-signal uppercase">
          <span className="size-1.5 rounded-full bg-signal animate-pulse-dot" aria-hidden /> {eyebrow}
        </p>
        <p className="text-sm text-ink-3">★ {project}</p>
      </div>
      <div className="px-5 pt-2 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-balance text-ink">{outcome.build}</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{outcome.result}</p>
      </div>
      <div className="mt-4 border-y border-line bg-bg p-3 sm:p-5">
        <ShowcaseDemo chapter={chapter} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <ul className="flex flex-wrap items-center gap-1.5 text-xs text-ink-2">
          <li className="mr-1 text-ink-3">Used for</li>
          {outcome.uses.map((u) => (
            <li key={u} className="rounded-full bg-surface-2 px-2.5 py-1">
              {u}
            </li>
          ))}
        </ul>
        {projectHref && (
          <Link href={projectHref} className="text-sm font-medium text-signal hover:underline">
            Go to the project →
          </Link>
        )}
      </div>
    </section>
  );
}
