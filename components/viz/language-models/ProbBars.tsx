"use client";

import type { ReactNode } from "react";
import clsx from "clsx";
import { C, withAlpha } from "@/lib/palette";
import { pct } from "./corpus";

/**
 * Horizontal probability bars, one row per candidate token.
 * Shared by the visuals in this chapter (not exported to MDX).
 */

export interface BarItem {
  token: string;
  p: number;
  /** Faint "before" bar drawn behind the main one. */
  ghost?: number;
  /** Small note at the end of the row (e.g. counts, tallies). */
  note?: ReactNode;
  /** Removed from play (e.g. cut by top-k): drawn struck through. */
  cut?: boolean;
}

export function ProbBars({
  items,
  color = C.signal,
  highlight,
  highlightColor = C.grad,
  onPick,
  scaleMax,
  label,
  showToken = (t) => t,
  compact,
}: {
  items: BarItem[];
  color?: string;
  /** Token to outline (e.g. the learner's guess). */
  highlight?: string | null;
  highlightColor?: string;
  onPick?: (token: string) => void;
  /** Probability that fills the whole track. Defaults to the largest p. */
  scaleMax?: number;
  label?: string;
  showToken?: (t: string) => string;
  compact?: boolean;
}) {
  const max = scaleMax ?? Math.max(0.0001, ...items.map((i) => Math.max(i.p, i.ghost ?? 0)));
  const notes = items.some((i) => i.note !== undefined);
  return (
    <div role={onPick ? "group" : "list"} aria-label={label} className={clsx("grid", compact ? "gap-0.5" : "gap-1")}>
      {items.map((it) => {
        const hl = highlight === it.token;
        const inner = (
          <>
            <span
              className={clsx("truncate text-right font-mono text-[13px]", it.cut ? "text-ink-3 line-through" : "text-ink")}
              style={hl ? { color: highlightColor } : undefined}
            >
              {showToken(it.token)}
            </span>
            <span className={clsx("relative block overflow-hidden rounded-full bg-surface-3", compact ? "h-2.5" : "h-3.5")}>
              {it.ghost !== undefined && (
                <span
                  className="absolute inset-y-0 left-0 rounded-full border border-dashed transition-[width] duration-500 ease-out"
                  style={{ width: `${(it.ghost / max) * 100}%`, borderColor: C.ink3 }}
                />
              )}
              <span
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out"
                style={{ width: `${it.cut ? 0 : (it.p / max) * 100}%`, background: color }}
              />
            </span>
            <span className={clsx("text-right font-mono text-[12px] tabular-nums", it.cut ? "text-ink-3" : "text-ink-2")}>
              {it.cut ? "cut" : pct(it.p)}
            </span>
            {notes && <span className="text-left font-mono text-[11px] text-ink-3 tabular-nums">{it.note}</span>}
          </>
        );
        const cls = clsx(
          "grid w-full items-center gap-2 rounded-lg px-1.5 sm:gap-2.5",
          notes ? "grid-cols-[5rem_1fr_2.75rem_2rem] sm:grid-cols-[6rem_1fr_3rem_2.5rem]" : "grid-cols-[5rem_1fr_2.75rem] sm:grid-cols-[6rem_1fr_3rem]",
          compact ? "py-0.5" : "py-1",
        );
        const style = hl ? { background: withAlpha(highlightColor, 0.1), boxShadow: `inset 0 0 0 1.5px ${withAlpha(highlightColor, 0.7)}` } : undefined;
        return onPick ? (
          <button
            key={it.token}
            type="button"
            onClick={() => onPick(it.token)}
            className={clsx(cls, "text-left transition hover:bg-surface-2 active:bg-surface-3")}
            style={style}
            aria-label={`${showToken(it.token)}: ${pct(it.p)}`}
          >
            {inner}
          </button>
        ) : (
          <div key={it.token} role="listitem" className={cls} style={style}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** A word drawn as a token chip. */
export function TokenChip({
  token,
  color = C.a,
  strong,
  dim,
  className,
}: {
  token: string;
  color?: string;
  strong?: boolean;
  dim?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx("inline-flex h-7 items-center rounded-md border px-2 font-mono text-[13px] transition-colors", className)}
      style={{
        borderColor: withAlpha(color, strong ? 0.75 : 0.3),
        background: withAlpha(color, strong ? 0.16 : 0.06),
        color: dim ? C.ink3 : strong ? C.ink : C.ink2,
      }}
    >
      {token}
    </span>
  );
}
