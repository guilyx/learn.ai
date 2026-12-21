import Link from "next/link";
import { ACT_ORDER, ACTS, ALL_LESSONS, CHAPTERS, type Act } from "@/content/curriculum";
import { OUTCOMES } from "@/components/showcase/outcomes";
import { OutcomeCard } from "@/components/showcase/OutcomeCard";
import { HeroNet } from "@/components/home/HeroNet";
import { LevelPicker } from "@/components/journey/LevelPicker";
import { C } from "@/lib/palette";

const METHOD = [
  {
    n: "01",
    title: "Concept",
    body: "One idea at a time, in plain words. No wall of jargon, no 40-minute videos.",
    glyph: (
      <svg viewBox="0 0 40 40" className="size-10" fill="none">
        <circle cx="20" cy="20" r="6" fill={C.signal} />
        <circle cx="20" cy="20" r="13" stroke={C.lineStrong} strokeDasharray="3 4" />
      </svg>
    ),
  },
  {
    n: "02",
    title: "Explore",
    body: "Drag, slide and break interactive visuals until the idea clicks.",
    glyph: (
      <svg viewBox="0 0 40 40" className="size-10" fill="none">
        <path d="M6 30 C 14 8, 26 8, 34 30" stroke={C.lineStrong} strokeWidth="2" />
        <circle cx="20" cy="14" r="4" fill={C.a} />
        <path d="M27 18l4 4m0-4l-4 4" stroke={C.grad} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    n: "03",
    title: "Practice",
    body: "Quick checks and real Python that runs right in your browser. Nothing to install.",
    glyph: (
      <svg viewBox="0 0 40 40" className="size-10" fill="none">
        <rect x="6" y="9" width="28" height="22" rx="4" stroke={C.lineStrong} strokeWidth="2" />
        <path d="M12 17l4 3-4 3" stroke={C.signal} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M19 24h8" stroke={C.ink3} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    n: "04",
    title: "Build",
    body: "Every chapter ends with a project. You leave with code you wrote and understand.",
    glyph: (
      <svg viewBox="0 0 40 40" className="size-10" fill="none">
        <path d="M20 6l12 7v14l-12 7-12-7V13z" stroke={C.lineStrong} strokeWidth="2" strokeLinejoin="round" />
        <path d="M20 20l12-7M20 20v14M20 20L8 13" stroke={C.lineStrong} strokeWidth="2" />
        <circle cx="20" cy="20" r="3.5" fill={C.b} />
      </svg>
    ),
  },
];

/** The project each act shows off on the landing page (first one that's ready). */
const FEATURED: Record<Act, string[]> = {
  1: ["unsupervised", "trees", "learning-from-examples"],
  2: ["neural-networks", "backpropagation"],
  3: ["cnn", "graphs", "vision"],
  4: ["deep-rl", "reinforcement-learning"],
  5: ["language-models", "embeddings", "attention"],
};

/** "A handwriting reader" → "a handwriting reader". */
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export default function Home() {
  return (
    <main>
      {/* ── hero ── */}
      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/80 px-3 py-1.5 text-xs text-ink-2">
              <span className="size-1.5 rounded-full bg-signal animate-pulse-dot" />
              {CHAPTERS.length} chapters · {ALL_LESSONS.filter((l) => l.lesson.kind === "lesson").length} lessons · {CHAPTERS.length} projects
            </p>
            <h1 className="mt-6 text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance text-ink sm:text-7xl">
              Understand AI by <span className="display text-signal italic">seeing</span> it.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-2 sm:text-xl">
              From &ldquo;what even is a model?&rdquo; to a network that reads handwriting, an agent that teaches
              itself, and how ChatGPT works. Every idea is something you can poke. Every chapter ends with
              something you build.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/learn"
                className="flex h-13 items-center gap-2 rounded-full bg-signal px-7 text-[15px] font-semibold text-signal-ink transition hover:brightness-110"
              >
                Start the journey <span aria-hidden>→</span>
              </Link>
              <Link
                href="/playground"
                className="flex h-13 items-center rounded-full border border-line-strong px-6 text-[15px] font-medium text-ink-2 transition hover:border-ink-3 hover:text-ink"
              >
                Open the playground
              </Link>
            </div>
          </div>

          <div className="relative animate-fade-up [animation-delay:150ms]">
            <div className="absolute -inset-10 -z-10 rounded-full bg-signal/[0.06] blur-3xl" />
            <div className="overflow-hidden rounded-[2rem] border border-line bg-surface p-2">
              <div className="overflow-hidden rounded-[1.6rem] bg-surface">
                <HeroNet />
              </div>
            </div>
            <p className="mt-3 text-center text-sm text-ink-3">
              A real neural network, learning right now in your browser. You&apos;ll build one in chapter 7.
            </p>
          </div>
        </div>
      </section>

      {/* ── levels ── */}
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">Your level</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Where are you <span className="display text-signal italic">starting</span> from?
          </h2>
          <p className="mt-3 text-lg text-ink-2">
            Same lessons, three depths. Pick one and every lesson opens the right sections for you. Switch any time.
          </p>
        </div>
        <LevelPicker navigate />
      </section>

      {/* ── method ── */}
      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Four beats, <span className="display text-signal italic">every</span> chapter.
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {METHOD.map((m) => (
            <div key={m.n} className="card p-6">
              <div className="flex items-center justify-between">
                {m.glyph}
                <span className="font-mono text-xs text-ink-3">{m.n}</span>
              </div>
              <p className="mt-6 text-lg font-semibold text-ink">{m.title}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{m.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── the story: five acts, each with a finished project to play with ── */}
      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-8">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">The story</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Five acts, <span className="display text-signal italic">one</span> story.
            </h2>
            <p className="mt-3 text-lg text-ink-2">
              Machine learning, neural networks, CNNs and graph networks, reinforcement learning, then language. Each
              act ends with things you&apos;ve built. Here they are, finished. Try them.
            </p>
          </div>
          <Link href="/showcase" className="text-sm font-medium text-ink-2 transition hover:text-ink">
            All {CHAPTERS.length} projects →
          </Link>
        </div>
        <div className="space-y-20">
          {ACT_ORDER.map((act, i) => {
            const a = ACTS[act];
            const chapters = CHAPTERS.filter((c) => c.act === act);
            const slug = FEATURED[act].find((s) => OUTCOMES[s]);
            const featured = slug ? CHAPTERS.find((c) => c.slug === slug) : undefined;
            const outcome = slug ? OUTCOMES[slug] : null;
            return (
              <div key={act} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
                <div className={i % 2 ? "lg:order-2" : undefined}>
                  <p className="font-mono text-xs text-ink-3">
                    ACT {a.roman} · {a.field.toUpperCase()}
                  </p>
                  <h3 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{a.title}</h3>
                  <p className="mt-3 text-[17px] leading-relaxed text-ink-2">{a.story}</p>
                  <ol className="mt-6 space-y-1">
                    {chapters.map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={`/learn/${c.slug}`}
                          className="group -mx-2 flex items-baseline gap-3 rounded-xl px-2 py-1.5 transition hover:bg-surface-2"
                        >
                          <span className="font-mono text-xs text-ink-3">{String(c.number).padStart(2, "0")}</span>
                          <span className="min-w-0">
                            <span className="font-medium text-ink-2 group-hover:text-ink">{c.title}</span>
                            {OUTCOMES[c.slug] && <span className="text-sm text-ink-3"> · builds {lower(OUTCOMES[c.slug]!.build)}</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className={i % 2 ? "lg:order-1" : undefined}>
                  {featured && outcome ? (
                    <OutcomeCard
                      size="lg"
                      info={{
                        chapter: featured.slug,
                        number: featured.number,
                        field: a.field,
                        project: featured.lessons.at(-1)!.title.replace(/^Project:\s*/, ""),
                        outcome,
                      }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── cta ── */}
      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-8">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface px-6 py-16 text-center sm:px-12">
          <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-ink sm:text-5xl">
              Ten minutes is <span className="display text-signal italic">enough</span> to start.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-lg text-ink-2">Lessons are short. Your progress is saved. Stop whenever.</p>
            <Link
              href="/learn"
              className="mt-8 inline-flex h-13 items-center gap-2 rounded-full bg-signal px-7 text-[15px] font-semibold text-signal-ink transition hover:brightness-110"
            >
              Start the journey <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
