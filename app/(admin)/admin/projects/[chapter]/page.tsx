import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/session";
import { getProjectDetail, type MilestoneStat } from "@/lib/admin/projects";
import { fmtInt, fmtPct, timeAgo } from "@/lib/admin/format";
import { Card, Empty, PageHeader, Stat, th, td } from "@/components/admin/ui";

export const metadata = { title: "Project" };

/** Fewer learners than this and a pass rate says little: don't call it the hardest. */
const MIN_TRIED = 3;
const rate = (n: number, of: number) => (of ? n / of : null);
const TONE = { signal: "bg-signal", good: "bg-good", bad: "bg-bad" } as const;

function Bar({ value, tone = "signal" }: { value: number | null; tone?: "signal" | "good" | "bad" }) {
  if (value === null) return <span className="text-ink-3">—</span>;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
        <span className={`block h-full rounded-full ${TONE[tone]}`} style={{ width: `${value * 100}%` }} />
      </span>
      <span className="font-mono text-xs tabular-nums text-ink-2">{fmtPct(value)}</span>
    </span>
  );
}

export default async function AdminProjectPage({ params }: { params: Promise<{ chapter: string }> }) {
  await requireAdminPage();
  const d = await getProjectDetail((await params).chapter);
  if (!d) notFound();
  const { project, milestones, submissions } = d;
  const hardest = milestones
    .filter((m) => m.tried >= MIN_TRIED)
    .sort((a, b) => (rate(a.passed, a.tried) ?? 1) - (rate(b.passed, b.tried) ?? 1) || b.peeked - a.peeked)[0] as MilestoneStat | undefined;
  const complete = submissions.filter((s) => s.passed === s.total).length;
  const now = Date.now();
  return (
    <>
      <Link href="/admin/projects" className="text-sm text-ink-3 hover:text-ink">
        ← Projects
      </Link>
      <div className="mt-4">
        <PageHeader eyebrow={`Chapter ${project.number} · Project`} title={project.title}>
          {project.summary}
        </PageHeader>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Tried" value={fmtInt(Math.max(0, ...milestones.map((m) => m.tried)))} sub="most learners on any milestone" />
        <Stat label="Handed in" value={fmtInt(submissions.length)} />
        <Stat label="All passing" value={fmtInt(complete)} meter={submissions.length ? complete / submissions.length : 0} sub={submissions.length ? `${fmtPct(complete / submissions.length)} of hand-ins` : "—"} />
        <Stat
          label="Hardest milestone"
          value={hardest ? `#${hardest.n}` : "—"}
          sub={hardest ? `${hardest.title} · ${fmtPct(rate(hardest.passed, hardest.tried) ?? 0)} pass` : `needs ${MIN_TRIED}+ learners`}
        />
      </div>

      <Card title="Milestones" subtitle="From the lesson: pass rate among learners who checked it, first-try passes, how many checks it took, and solution peeks.">
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>Milestone</th>
                <th className={`${th} text-right`}>Tried</th>
                <th className={th}>Passed</th>
                <th className={th}>First try</th>
                <th className={`${th} text-right`}>Checks each</th>
                <th className={th}>Peeked</th>
                <th className={`${th} text-right`}>Passing in hand-ins</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {milestones.map((m) => (
                <tr key={m.key} className={hardest?.key === m.key ? "bg-bad/[0.04]" : undefined}>
                  <td className={td}>
                    <span className="font-mono text-xs text-ink-3">#{m.n}</span> <span className="font-medium text-ink">{m.title}</span>
                    <span className="block font-mono text-xs text-ink-3">{m.exercise}</span>
                  </td>
                  <td className={`${td} text-right font-mono tabular-nums`}>{fmtInt(m.tried)}</td>
                  <td className={td}>
                    <Bar value={rate(m.passed, m.tried)} tone="good" />
                  </td>
                  <td className={td}>
                    <Bar value={rate(m.firstTry, m.tried)} />
                  </td>
                  <td className={`${td} text-right font-mono tabular-nums`}>{m.checksPerLearner === null ? "—" : m.checksPerLearner.toFixed(1)}</td>
                  <td className={td}>
                    <Bar value={rate(m.peeked, m.tried)} tone="bad" />
                  </td>
                  <td className={`${td} text-right font-mono tabular-nums`}>
                    {submissions.length ? `${fmtInt(m.handedInPassing)} / ${fmtInt(submissions.length)}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-3">
        <Card title="Hand-ins" subtitle="Latest per learner. Open one to read the code and their note.">
          {submissions.length ? (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-line">
                  <tr>
                    <th className={th}>Learner</th>
                    <th className={th}>Score</th>
                    <th className={`${th} text-right`}>Version</th>
                    <th className={th}>Note</th>
                    <th className={th}>Handed in</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {submissions.map((s) => (
                    <tr key={s.id} className="transition hover:bg-surface-2">
                      <td className={td}>
                        <Link href={`/admin/projects/submissions/${s.id}`} className="font-medium text-ink hover:text-signal">
                          {s.name || s.email}
                        </Link>
                        {s.name && <span className="block text-xs text-ink-3">{s.email}</span>}
                      </td>
                      <td className={td}>
                        <span className={`font-mono tabular-nums ${s.passed === s.total ? "text-good" : "text-ink-2"}`}>
                          {s.passed}/{s.total}
                        </span>
                      </td>
                      <td className={`${td} text-right font-mono tabular-nums text-ink-3`}>{s.version}</td>
                      <td className={`${td} text-ink-3`}>{s.hasNote ? "✎ yes" : "—"}</td>
                      <td className={`${td} text-ink-3`}>{timeAgo(s.updatedAt, now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No hand-ins yet">They show up here when learners hand in from their project page.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
