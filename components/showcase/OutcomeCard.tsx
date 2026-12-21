"use client";

import Link from "next/link";
import clsx from "clsx";
import type { Outcome } from "./types";
import { ShowcaseDemo } from "./ShowcaseDemo";
import { LazyMount } from "./LazyMount";

export type CardInfo = { chapter: string; number: number; field: string; project: string; outcome: Outcome };

/** A finished project as a card: its live demo, what it is, what it does, where the idea is used. */
export function OutcomeCard({ info, className, size = "md" }: { info: CardInfo; className?: string; size?: "md" | "lg" }) {
  const { chapter, number, field, project, outcome } = info;
  return (
    <article className={clsx("card group flex flex-col overflow-hidden", className)}>
      <div className="relative border-b border-line bg-bg p-3 sm:p-4">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <LazyMount className="relative">
          <ShowcaseDemo chapter={chapter} compact />
        </LazyMount>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-3 uppercase">
          Chapter {number} · {field}
        </p>
        <h3 className={clsx("mt-2 font-semibold tracking-tight text-balance text-ink", size === "lg" ? "text-2xl" : "text-xl")}>{outcome.build}</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{outcome.result}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Where this is used">
          {outcome.uses.map((u) => (
            <li key={u} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink-2">
              {u}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm">
          <span className="truncate text-ink-3">★ {project}</span>
          <Link href={`/learn/${chapter}`} className="shrink-0 font-medium text-signal hover:underline">
            Build it →
          </Link>
        </div>
      </div>
    </article>
  );
}
