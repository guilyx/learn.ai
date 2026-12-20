import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/session";
import { getSubmissionDetail } from "@/lib/admin/projects";
import { fmtDateTime } from "@/lib/admin/format";
import { Card, LevelTag, PageHeader, Pill } from "@/components/admin/ui";

export const metadata = { title: "Hand-in" };

export default async function AdminSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const d = await getSubmissionDetail((await params).id);
  if (!d) notFound();
  const { sub, project } = d;
  return (
    <>
      {project && (
        <Link href={`/admin/projects/${project.chapter}`} className="text-sm text-ink-3 hover:text-ink">
          ← {project.title}
        </Link>
      )}
      <div className="mt-4">
        <PageHeader
          eyebrow={project ? `Chapter ${project.number} · Hand-in` : "Hand-in"}
          title={
            <>
              {d.name || d.email} <span className={sub.passed === sub.total ? "text-good" : "text-ink-3"}>{sub.passed}/{sub.total}</span>
            </>
          }
          actions={
            <Link href={`/admin/learners/${sub.userId}`} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-medium text-ink-2 hover:text-ink">
              Learner →
            </Link>
          }
        >
          <span className="inline-flex flex-wrap items-center gap-2">
            {d.email} <LevelTag level={d.level} /> · version {sub.version} · {fmtDateTime(sub.updatedAt)} UTC
          </span>
        </PageHeader>
      </div>

      {sub.reflection.trim() && (
        <div className="mb-3">
          <Card title="Their note">
            <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{sub.reflection}</p>
          </Card>
        </div>
      )}

      <div className="space-y-3">
        {sub.milestones.map((m) => (
          <Card
            key={m.key}
            title={`Milestone ${m.n} · ${m.title}`}
            right={
              <span className="flex items-center gap-1.5">
                {m.solutionViewed && <Pill tone="quiet">solution viewed</Pill>}
                <Pill tone={m.passed ? "good" : "bad"}>{m.passed ? "✓ passed" : "✗ not passing"}</Pill>
              </span>
            }
          >
            {!m.passed && m.message && <p className="mb-3 rounded-xl border border-bad/25 bg-bad/[0.06] px-3 py-2 font-mono text-[12.5px] text-bad">{m.message}</p>}
            <pre className="max-h-[28rem] overflow-auto rounded-xl border border-line bg-surface-2 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-ink-2">{m.code}</pre>
          </Card>
        ))}
      </div>
    </>
  );
}
