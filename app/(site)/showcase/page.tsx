import type { Metadata } from "next";
import Link from "next/link";
import { CHAPTERS } from "@/content/curriculum";
import { OUTCOMES } from "@/components/showcase/outcomes";
import { ShowcaseDemo } from "@/components/showcase/ShowcaseDemo";

export const metadata: Metadata = { title: "What you'll build" };

/** Work in progress: the finished page comes later. ?c=<chapter> shows one demo, full size and compact. */
export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const chapters = c ? CHAPTERS.filter((x) => x.slug === c) : CHAPTERS;
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
      <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">Showcase</p>
      <h1 className="mt-3 mb-10 text-4xl font-semibold tracking-tight text-ink">What you&apos;ll build</h1>
      <div className="grid gap-6 md:grid-cols-2">
        {chapters.map((ch) => {
          const o = OUTCOMES[ch.slug];
          return (
            <section key={ch.slug} className="card p-5">
              <p className="text-xs text-ink-3">
                Chapter {ch.number} · <Link href={`/showcase?c=${ch.slug}`}>{ch.slug}</Link>
              </p>
              <p className="mt-1 text-lg font-semibold text-ink">{o?.build ?? "(no outcome yet)"}</p>
              {o && <p className="mt-1 text-sm text-ink-2">{o.result}</p>}
              <div className="mt-4">
                <ShowcaseDemo chapter={ch.slug} compact={!c} />
              </div>
              {c && (
                <div className="mt-6 max-w-sm">
                  <p className="mb-2 text-xs text-ink-3">compact</p>
                  <ShowcaseDemo chapter={ch.slug} compact />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
