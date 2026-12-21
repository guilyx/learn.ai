import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserPage } from "@/lib/auth/session";
import { exerciseHistory, getSubmission, projectOf } from "@/lib/projects";
import { projectMilestones } from "@/lib/mdx/cells";
import { ProjectWorkspace } from "@/components/projects/ProjectWorkspace";
import { OUTCOMES } from "@/components/showcase/outcomes";
import { OutcomePanel } from "@/components/showcase/OutcomePanel";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ chapter: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = projectOf((await params).chapter);
  return { title: p ? `Hand in: ${p.title}` : "Project", robots: { index: false } };
}

export default async function ProjectPage({ params }: Props) {
  const { chapter } = await params;
  const project = projectOf(chapter);
  if (!project) notFound();
  const { user } = await requireUserPage(`/projects/${chapter}`);
  const [spec, submission, history] = await Promise.all([projectMilestones(chapter), getSubmission(user.id, chapter), exerciseHistory(user.id, [project.lessonId])]);
  if (!spec) notFound();
  const words = project.title.split(" ");
  const outcome = OUTCOMES[chapter];
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
      <Link href="/projects" className="text-sm text-ink-3 hover:text-ink">
        ← Your projects
      </Link>
      <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-ink-3 uppercase">Chapter {project.number} · Project</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance text-ink sm:text-5xl">
        {words.slice(0, -1).join(" ")} <span className="display text-signal italic">{words.at(-1)}</span>
      </h1>
      <p className="mt-3 mb-10 max-w-2xl text-lg text-ink-2">
        {project.summary} Check runs every milestone on your latest code, in order, the way the lesson does. Then hand it in.
      </p>
      <ProjectWorkspace
        chapter={chapter}
        lessonId={project.lessonId}
        lessonHref={`/learn/${chapter}/project`}
        setup={spec.setup}
        cells={spec.cells.map((c) => ({ kind: c.kind, key: c.key, code: c.code, tests: c.tests, title: c.title, milestone: c.milestone }))}
        milestones={spec.milestones}
        passedInLesson={spec.milestones.filter((m) => history.passed.has(m.key)).map((m) => m.key)}
        peeked={spec.milestones.filter((m) => history.peeked.has(m.key)).map((m) => m.key)}
        submission={
          submission
            ? {
                passed: submission.passed,
                total: submission.total,
                version: submission.version,
                updatedAt: submission.updatedAt.toISOString(),
                reflection: submission.reflection,
                milestones: submission.milestones,
              }
            : null
        }
      />
      {outcome && (
        <div className="mt-12">
          <OutcomePanel chapter={chapter} project={project.title} outcome={outcome} eyebrow="The finished version" />
        </div>
      )}
    </div>
  );
}
