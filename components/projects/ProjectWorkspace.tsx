"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { PythonProvider, usePython, useWarmPython, type RunResult } from "@/components/code/python";
import { assertionMessage } from "@/components/code/CodeCell";
import { loadCode, onRemoteCode } from "@/lib/code-store";
import { progress, useHydrated } from "@/lib/progress";
import type { SubmittedMilestone } from "@/lib/db/schema";

/**
 * A project's hand-in page. "Check all milestones" re-runs the whole project in a fresh Python
 * namespace, the way the lesson runs it: setup, then every cell in order with the learner's
 * current code, and each exercise's tests right after it. Then they can hand it in.
 */

export type WorkspaceCell = {
  kind: "run" | "exercise";
  key: string;
  code: string;
  tests?: string;
  title: string;
  milestone: { n: string; title: string } | null;
};
export type WorkspaceMilestone = { key: string; n: string; title: string; exercise: string };
export type WorkspaceSubmission = {
  passed: number;
  total: number;
  version: number;
  updatedAt: string;
  reflection: string;
  milestones: SubmittedMilestone[];
} | null;

type Props = {
  chapter: string;
  lessonId: string;
  lessonHref: string;
  setup: string;
  cells: WorkspaceCell[];
  milestones: WorkspaceMilestone[];
  passedInLesson: string[];
  peeked: string[];
  submission: WorkspaceSubmission;
};

type Result = { state: "idle" | "queued" | "running" | "pass" | "fail" | "skipped"; message?: string };

const CELL_TIMEOUT_MS = 30_000;
const firstLine = (s: string) => s.trim().split("\n").pop() ?? s;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ProjectWorkspace(props: Props) {
  return (
    <PythonProvider namespace={`${props.lessonId}#check`} setup={props.setup}>
      <Workspace {...props} />
    </PythonProvider>
  );
}

function Workspace({ chapter, lessonId, lessonHref, cells, milestones, passedInLesson, peeked, submission: initial }: Props) {
  useWarmPython();
  const py = usePython();
  const hydrated = useHydrated();
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result>>({});
  const [phase, setPhase] = useState<"idle" | "checking" | "checked" | "submitting" | "submitted">("idle");
  const [submission, setSubmission] = useState(initial);
  const [reflection, setReflection] = useState(initial?.reflection ?? "");
  const [error, setError] = useState<string | null>(null);

  // The learner's code as saved on this device (and synced): what gets checked and handed in.
  useEffect(() => {
    if (!hydrated) return;
    const read = () => setCodes(Object.fromEntries(cells.map((c) => [c.key, loadCode(c.key) ?? c.code])));
    read();
    return onRemoteCode((items) => {
      if (items.some((i) => cells.some((c) => c.key === i.key))) read();
    });
  }, [hydrated, cells]);

  const lessonPassed = useMemo(() => new Set(passedInLesson), [passedInLesson]);
  const peekedSet = useMemo(() => new Set(peeked), [peeked]);
  const handedInPassing = useMemo(() => new Set((submission?.milestones ?? []).filter((m) => m.passed).map((m) => m.key)), [submission]);
  const checked = phase === "checked" || phase === "submitting" || phase === "submitted";
  const passCount = milestones.filter((m) => results[m.key]?.state === "pass").length;
  const doneCount = milestones.filter((m) => ["pass", "fail", "skipped"].includes(results[m.key]?.state ?? "")).length;

  const set = (key: string, r: Result) => setResults((cur) => ({ ...cur, [key]: r }));

  const check = async () => {
    setError(null);
    setPhase("checking");
    setResults(Object.fromEntries(milestones.map((m) => [m.key, { state: "queued" } as Result])));
    await py.reset();
    let stopped = false;
    for (const cell of cells) {
      const code = codes[cell.key] ?? cell.code;
      if (stopped) {
        if (cell.kind === "exercise") set(cell.key, { state: "skipped", message: "Not checked: an earlier cell didn't finish." });
        continue;
      }
      if (cell.kind === "exercise") set(cell.key, { state: "running" });
      const started = Date.now();
      const r = await Promise.race([py.run(code), wait(CELL_TIMEOUT_MS).then(() => "timeout" as const)]);
      if (r === "timeout") {
        py.stop();
        stopped = true;
        if (cell.kind === "exercise") set(cell.key, { state: "fail", message: "Still running after 30 seconds. Is there a loop that never ends?" });
        continue;
      }
      if (cell.kind === "run") continue; // run cells set things up; only exercises are graded
      let verdict: Result;
      if ((r as RunResult).error) verdict = { state: "fail", message: firstLine((r as RunResult).error!) };
      else if (cell.tests?.trim()) {
        const t = await py.run(cell.tests);
        verdict = t.error ? { state: "fail", message: assertionMessage(t.error) ?? firstLine(t.error) } : { state: "pass" };
      } else verdict = { state: "pass" };
      // Let each milestone register on screen, even when Python is quick.
      const spent = Date.now() - started;
      if (spent < 350) await wait(350 - spent);
      set(cell.key, verdict);
    }
    setPhase("checked");
  };

  const submit = async () => {
    setError(null);
    setPhase("submitting");
    try {
      const res = await fetch(`/api/projects/${chapter}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          reflection,
          milestones: milestones.map((m) => ({
            key: m.key,
            code: codes[m.key] ?? "",
            passed: results[m.key]?.state === "pass",
            message: results[m.key]?.message ?? null,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { submission?: WorkspaceSubmission & { updatedAt: string }; error?: string };
      if (!res.ok || !data.submission) throw new Error(data.error ?? "Couldn't hand it in. Try again.");
      setSubmission(data.submission);
      // Every milestone passing finishes the project (and so the chapter), same as in the lesson.
      if (data.submission.passed === data.submission.total) progress.complete(lessonId);
      setPhase("submitted");
    } catch (e) {
      setError((e as Error).message);
      setPhase("checked");
    }
  };

  const busy = phase === "checking" || phase === "submitting";
  const shown = checked ? passCount : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      {/* ── milestones ── */}
      <ol className="card p-3 sm:p-5" aria-label="Milestones">
        {milestones.map((m, i) => {
          const r = results[m.key] ?? { state: "idle" };
          const code = codes[m.key];
          const starter = cells.find((c) => c.key === m.key)?.code;
          const untouched = hydrated && code !== undefined && code === starter;
          const last = i === milestones.length - 1;
          return (
            <li key={m.key} data-key={m.key} data-state={r.state} className="relative flex gap-4 pb-5 last:pb-1">
              {/* the track */}
              {!last && (
                <span aria-hidden className="absolute top-12 bottom-0 left-[21px] w-0.5 overflow-hidden rounded-full bg-line">
                  <span
                    className={clsx("block w-full transition-[height] duration-500 ease-out", r.state === "fail" || r.state === "skipped" ? "bg-bad/60" : "bg-signal")}
                    style={{ height: ["pass", "fail", "skipped"].includes(r.state) ? "100%" : "0%" }}
                  />
                </span>
              )}
              <span
                className={clsx(
                  "relative z-10 grid size-11 shrink-0 place-items-center rounded-2xl border font-mono text-base font-semibold transition-colors duration-300",
                  r.state === "pass" && "border-good/40 bg-good/12 text-good",
                  r.state === "fail" && "border-bad/40 bg-bad/10 text-bad",
                  r.state === "running" && "animate-pulse-dot border-signal/50 bg-signal/12 text-signal",
                  (r.state === "idle" || r.state === "queued" || r.state === "skipped") && "border-line-strong bg-surface-2 text-ink-2",
                )}
              >
                {r.state === "pass" ? "✓" : r.state === "fail" ? "✗" : m.n}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-3 uppercase">Milestone {m.n}</p>
                  <StateChip r={r} handedIn={handedInPassing.has(m.key)} passedBefore={lessonPassed.has(m.key)} />
                </div>
                <p className="text-lg leading-snug font-semibold tracking-tight text-ink">{m.title}</p>
                <p className="mt-0.5 text-sm text-ink-3">
                  <span className="font-mono text-[13px] text-ink-2">{m.exercise}</span>
                  {hydrated && (untouched ? " · starter code, not started" : " · your code")}
                  {peekedSet.has(m.key) && " · solution viewed"}
                </p>
                {(r.state === "fail" || r.state === "skipped") && r.message && (
                  <p className="mt-2 rounded-xl border border-bad/25 bg-bad/[0.06] px-3 py-2 font-mono text-[12.5px] leading-relaxed text-bad animate-fade-up">{r.message}</p>
                )}
                {hydrated && code !== undefined && (
                  <details className="group mt-2">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[13px] text-ink-3 select-none hover:text-ink">
                      <span className="transition group-open:rotate-90" aria-hidden>
                        ›
                      </span>
                      {untouched ? "Starter code" : "Your code"}
                    </summary>
                    <pre className="mt-2 max-h-80 overflow-auto rounded-xl border border-line bg-surface-2 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-ink-2">
                      {code}
                    </pre>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* ── summary + hand in ── */}
      <aside className="card order-first p-6 lg:sticky lg:top-24 lg:order-none">
        <div className="flex items-center gap-5">
          <ScoreRing value={shown ?? submission?.passed ?? 0} total={milestones.length} live={checked || phase === "checking"} progress={phase === "checking" ? doneCount : null} />
          <div className="min-w-0">
            {phase === "checking" ? (
              <>
                <p className="text-[15px] font-semibold text-ink">Checking…</p>
                <p className="text-sm text-ink-3">
                  {py.status === "loading" || py.status === "cold" ? "Starting Python (first time takes a few seconds)" : `Milestone ${Math.min(doneCount + 1, milestones.length)} of ${milestones.length}`}
                </p>
              </>
            ) : checked ? (
              <>
                <p className="text-[15px] font-semibold text-ink">
                  {passCount === milestones.length ? "Every milestone passes" : `${passCount} of ${milestones.length} milestones pass`}
                </p>
                <p className="text-sm text-ink-3">{passCount === milestones.length ? "Ready to hand in." : "You can hand it in now, or fix it and check again."}</p>
              </>
            ) : submission ? (
              <>
                <p className="text-[15px] font-semibold text-ink">Handed in</p>
                <p className="text-sm text-ink-3">
                  {new Date(submission.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {submission.passed} of {submission.total} passed
                  {submission.version > 1 ? ` · version ${submission.version}` : ""}
                </p>
              </>
            ) : (
              <>
                <p className="text-[15px] font-semibold text-ink">Not handed in yet</p>
                <p className="text-sm text-ink-3">Check runs the whole project on your latest code.</p>
              </>
            )}
          </div>
        </div>

        {phase === "submitted" && submission ? (
          <div role="status" className="mt-5 rounded-xl bg-good/10 px-4 py-3 text-sm text-good animate-fade-up">
            <p className="font-semibold">✓ Handed in.</p>
            <p className="mt-0.5 text-good/90">
              {submission.passed === submission.total ? "Every milestone passed. Chapter done." : `${submission.passed} of ${submission.total} passed. Hand it in again any time.`}
            </p>
          </div>
        ) : null}

        {checked && (
          <label className="mt-5 block animate-fade-up">
            <span className="text-sm font-medium text-ink">A note on it (optional)</span>
            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="What surprised you? What would you try next?"
              className="mt-2 w-full resize-y rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none placeholder:text-ink-3/70 focus:border-signal"
            />
          </label>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {checked && phase !== "submitted" ? (
            <button
              onClick={submit}
              disabled={busy}
              className="h-11 rounded-full bg-signal px-5 text-sm font-semibold text-signal-ink transition hover:brightness-110 disabled:opacity-60"
            >
              {phase === "submitting" ? "Handing in…" : submission ? "Hand it in again" : "Hand it in"}
            </button>
          ) : null}
          <button
            onClick={check}
            disabled={busy || !hydrated}
            className={clsx(
              "h-11 rounded-full px-5 text-sm font-semibold transition disabled:opacity-60",
              checked && phase !== "submitted" ? "border border-line-strong text-ink hover:border-ink-3" : "bg-signal text-signal-ink hover:brightness-110",
            )}
          >
            {phase === "checking" ? "Checking…" : checked ? "Check again" : "Check all milestones"}
          </button>
          <Link href={lessonHref} className="mt-1 text-center text-sm text-ink-3 hover:text-ink">
            Work on it in the lesson →
          </Link>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-bad">
            {error}
          </p>
        )}
        <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-ink-3">
          Handing in keeps a copy of your code and what the tests said. You can hand it in again; the latest one counts.
        </p>
      </aside>
    </div>
  );
}

function StateChip({ r, handedIn, passedBefore }: { r: Result; handedIn: boolean; passedBefore: boolean }) {
  const [cls, text] =
    r.state === "pass"
      ? ["bg-good/12 text-good", "✓ Tests pass"]
      : r.state === "fail"
        ? ["bg-bad/10 text-bad", "✗ Not yet"]
        : r.state === "running"
          ? ["bg-signal/12 text-signal", "Running…"]
          : r.state === "queued"
            ? ["bg-surface-3 text-ink-3", "Waiting"]
            : r.state === "skipped"
              ? ["bg-surface-3 text-ink-3", "Not checked"]
              : handedIn
                ? ["bg-surface-3 text-ink-2", "Passed when handed in"]
                : passedBefore
                ? ["bg-surface-3 text-ink-2", "Passed in the lesson"]
                : ["bg-surface-3 text-ink-3", "Not passed yet"];
  return <span className={clsx("rounded-full px-2.5 py-0.5 text-xs font-medium", cls)}>{text}</span>;
}

/** Passed / total as a ring that fills as milestones pass. */
function ScoreRing({ value, total, live, progress: done }: { value: number; total: number; live: boolean; progress: number | null }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const frac = total ? value / total : 0;
  const ran = total && done !== null ? done / total : null;
  return (
    <div className="relative size-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="size-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-line)" strokeWidth="7" />
        {ran !== null && <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-line-strong)" strokeWidth="7" strokeDasharray={c} strokeDashoffset={c * (1 - ran)} className="transition-[stroke-dashoffset] duration-500" />}
        <circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke={frac === 1 ? "var(--color-good)" : "var(--color-signal)"}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          className="transition-[stroke-dashoffset,stroke] duration-700 ease-out"
          opacity={live || value ? 1 : 0}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-lg font-semibold text-ink tabular-nums" aria-label={`${value} of ${total}`}>
        {value}/{total}
      </span>
    </div>
  );
}
