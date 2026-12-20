import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/session";
import { getProjectsOverview } from "@/lib/admin/projects";
import { fmtInt, fmtPct, timeAgo } from "@/lib/admin/format";
import { Accent, PageHeader, Stat, th, td } from "@/components/admin/ui";

export const metadata = { title: "Projects" };

export default async function AdminProjectsPage() {
  await requireAdminPage();
  const rows = await getProjectsOverview();
  const handed = rows.reduce((a, r) => a + r.handedIn, 0);
  const complete = rows.reduce((a, r) => a + r.complete, 0);
  const tried = rows.reduce((a, r) => a + r.tried, 0);
  const now = Date.now();
  return (
    <>
      <PageHeader eyebrow="Projects" title={<>What people <Accent>build</Accent>.</>}>
        Each chapter ends with a project of graded milestones. &ldquo;Tried&rdquo; counts learners who pressed Check on at least one milestone in the
        lesson; hand-ins are re-checked in the learner&apos;s browser when they hand in.
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Learners who tried a project" value={fmtInt(tried)} sub="summed over projects" />
        <Stat label="Hand-ins" value={fmtInt(handed)} sub="latest per learner per project" />
        <Stat label="Every milestone passing" value={fmtInt(complete)} meter={handed ? complete / handed : 0} sub={handed ? `${fmtPct(complete / handed)} of hand-ins` : "no hand-ins yet"} />
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className={th}>Project</th>
              <th className={`${th} text-right`}>Tried</th>
              <th className={`${th} text-right`}>Handed in</th>
              <th className={`${th} text-right`}>All passing</th>
              <th className={th}>Average score</th>
              <th className={th}>Last hand-in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.chapter} className="transition hover:bg-surface-2">
                <td className={td}>
                  <Link href={`/admin/projects/${r.chapter}`} className="group block">
                    <span className="text-xs text-ink-3">Chapter {r.number}</span>
                    <span className="block font-medium text-ink group-hover:text-signal">{r.title}</span>
                  </Link>
                </td>
                <td className={`${td} text-right font-mono tabular-nums`}>{fmtInt(r.tried)}</td>
                <td className={`${td} text-right font-mono tabular-nums`}>{fmtInt(r.handedIn)}</td>
                <td className={`${td} text-right font-mono tabular-nums`}>{fmtInt(r.complete)}</td>
                <td className={td}>
                  {r.score === null ? (
                    <span className="text-ink-3">—</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                        <span className="block h-full rounded-full bg-signal" style={{ width: `${r.score * 100}%` }} />
                      </span>
                      <span className="font-mono text-xs tabular-nums text-ink-2">{fmtPct(r.score)}</span>
                    </span>
                  )}
                </td>
                <td className={`${td} text-ink-3`}>{r.last ? timeAgo(r.last, now) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
