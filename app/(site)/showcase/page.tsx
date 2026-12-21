import type { Metadata } from "next";
import Link from "next/link";
import { ACT_ORDER, ACTS, CHAPTERS } from "@/content/curriculum";
import { OUTCOMES, projectOutcomes } from "@/components/showcase/outcomes";
import { ShowcaseDemo } from "@/components/showcase/ShowcaseDemo";
import { OutcomeCard } from "@/components/showcase/OutcomeCard";

export const metadata: Metadata = {
  title: "What you'll build",
  description: "Sixteen projects, one per chapter, from a fruit sorter to a pole-balancing agent and a mini RAG. Play with the finished versions.",
};

export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  if (c) return <Preview slug={c} />;

  const all = projectOutcomes();
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">Showcase</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance text-ink sm:text-6xl">
          What you&apos;ll <span className="display text-signal italic">build</span>.
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-2">
          Every chapter ends with a project you write yourself, in Python, in your browser. These are the finished
          versions, working. Play with them, then go and build them.
        </p>
      </header>

      <div className="mt-16 space-y-20">
        {ACT_ORDER.map((act) => {
          const items = all.filter((x) => x.chapter.act === act);
          if (!items.length) return null;
          const a = ACTS[act];
          return (
            <section key={act} aria-labelledby={`act-${act}`}>
              <div className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[18rem_1fr]">
                <div>
                  <p className="font-mono text-xs text-ink-3">
                    ACT {a.roman} · {a.field.toUpperCase()}
                  </p>
                  <h2 id={`act-${act}`} className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                    {a.title}
                  </h2>
                </div>
                <div className="max-w-2xl">
                  <p className="text-[17px] leading-relaxed text-ink-2">{a.story}</p>
                  <p className="mt-3 flex items-start gap-2 text-[15px] font-medium text-ink">
                    <span className="mt-0.5 text-signal" aria-hidden>
                      ✓
                    </span>
                    {a.outcome}
                  </p>
                </div>
              </div>
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {items.map((x) => (
                  <OutcomeCard
                    key={x.chapter.slug}
                    info={{ chapter: x.chapter.slug, number: x.chapter.number, field: a.field, project: x.project, outcome: x.outcome }}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-24 rounded-[2rem] border border-line bg-surface px-6 py-14 text-center sm:px-12">
        <h2 className="text-3xl font-semibold tracking-tight text-balance text-ink sm:text-4xl">
          It starts with <span className="display text-signal italic">fruit</span>.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-lg text-ink-2">Chapter 1 takes about 35 minutes. No maths or code needed to begin.</p>
        <Link
          href="/learn"
          className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-signal px-6 font-semibold text-signal-ink transition hover:brightness-110"
        >
          Start the journey <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}

/** One chapter's demo, full size and compact: for checking a showcase while building it. */
function Preview({ slug }: { slug: string }) {
  const ch = CHAPTERS.find((x) => x.slug === slug);
  const o = OUTCOMES[slug];
  if (!ch) return <p className="mx-auto max-w-3xl px-5 pt-16 text-ink-2">No chapter “{slug}”.</p>;
  return (
    <div className="mx-auto max-w-4xl px-5 pt-12 sm:px-8">
      <p className="text-xs text-ink-3">
        Preview · chapter {ch.number} · {ch.slug}
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">{o?.build ?? "(no outcome yet)"}</h1>
      {o && <p className="mt-1 text-ink-2">{o.result}</p>}
      <div className="card mt-6 p-4">
        <ShowcaseDemo chapter={slug} />
      </div>
      <p className="mt-8 mb-2 text-xs text-ink-3">compact</p>
      <div className="card max-w-sm p-3">
        <ShowcaseDemo chapter={slug} compact />
      </div>
    </div>
  );
}
