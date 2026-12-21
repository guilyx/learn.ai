"use client";

import { useMemo, type ReactNode } from "react";
import { useWidth } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { layoutTree, nodesOf, type TreeNode } from "./cart";

/**
 * A decision tree drawn top-down: questions in boxes, answers in coloured pills.
 * Its viewBox follows the width it's given, so text stays at about its real size on phones.
 * `path` lights up the nodes a point visits; `onHover` reports the leaf under the pointer.
 */
export function TreeDiagram({
  tree,
  featureName,
  fmtThreshold,
  classNames,
  classColors,
  path,
  hover,
  onHover,
  levelHeight = 62,
  labelsOnPathOnly = false,
  ariaLabel,
  maxWidth = 640,
}: {
  tree: TreeNode;
  featureName: (f: number) => string;
  fmtThreshold: (f: number, t: number) => string;
  classNames: readonly string[];
  classColors: readonly string[];
  /** ids of the nodes to light up */
  path?: Set<number>;
  /** id of a leaf to emphasise */
  hover?: number | null;
  onHover?: (id: number | null) => void;
  levelHeight?: number;
  /** show question text only on the lit path (small screens) */
  labelsOnPathOnly?: boolean;
  ariaLabel: string;
  maxWidth?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const W = Math.round(Math.min(maxWidth, Math.max(320, width || 560)));
  const { pos, leaves, depth } = useMemo(() => layoutTree(tree), [tree]);
  const nodes = useMemo(() => nodesOf(tree), [tree]);
  // on narrow screens: initials on the leaves, tighter margins, no units on thresholds
  const shortLeaves = leaves > 1 && (W - 88) / (leaves - 1) < 70;
  const padX = shortLeaves ? 26 : 44;
  const top = 26;
  const H = top + depth * levelHeight + 34;
  const X = (id: number) => padX + (pos.get(id)?.x ?? 0.5) * (W - 2 * padX);
  const Y = (d: number) => top + d * levelHeight;
  const lit = (id: number) => path?.has(id) ?? false;
  const fs = shortLeaves ? 11 : 12;

  const edges: ReactNode[] = [];
  for (const n of nodes) {
    if (n.kind !== "split") continue;
    for (const [child, yes] of [
      [n.left, true],
      [n.right, false],
    ] as const) {
      const on = lit(n.id) && lit(child.id);
      const x1 = X(n.id);
      const y1 = Y(n.depth) + 14;
      const x2 = X(child.id);
      const y2 = Y(child.depth) - 14;
      const my = (y1 + y2) / 2;
      edges.push(
        <g key={`e${child.id}`}>
          <path
            d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`}
            fill="none"
            stroke={on ? C.signal : C.lineStrong}
            strokeWidth={on ? 3 : 1.5}
            style={{ transition: "stroke 200ms, stroke-width 200ms" }}
          />
          <text
            x={(x1 + x2) / 2 + (yes ? -7 : 7)}
            y={my - 5}
            textAnchor={yes ? "end" : "start"}
            fontSize={fs - 1.5}
            fill={on ? C.signal : C.ink3}
            fontWeight={on ? 600 : 400}
          >
            {yes ? "yes" : "no"}
          </text>
        </g>,
      );
    }
  }

  return (
    <div ref={ref} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full select-none" role="img" aria-label={ariaLabel}>
        {edges}
        {nodes.map((n) => {
          const x = X(n.id);
          const y = Y(n.depth);
          const on = lit(n.id);
          if (n.kind === "split") {
            const showText = !labelsOnPathOnly || on;
            const l1 = featureName(n.feature);
            const t = fmtThreshold(n.feature, n.threshold);
            const l2 = `≤ ${shortLeaves ? t.replace(/ [a-z]+$/, "") : t}?`;
            const w = Math.max(l1.length, l2.length) * fs * 0.56 + 16;
            if (!showText)
              return <circle key={n.id} cx={x} cy={y} r={7} fill={C.surface} stroke={C.lineStrong} strokeWidth={1.5} />;
            return (
              <g key={n.id}>
                <rect
                  x={x - w / 2}
                  y={y - 17}
                  width={w}
                  height={34}
                  rx={9}
                  fill={on ? mix(C.signal, 0.09) : C.surface}
                  stroke={on ? C.signal : C.lineStrong}
                  strokeWidth={on ? 2 : 1.2}
                  style={{ transition: "fill 200ms, stroke 200ms" }}
                />
                <text x={x} y={y - 3} textAnchor="middle" fontSize={fs - 1} fill={C.ink2}>
                  {l1}
                </text>
                <text x={x} y={y + 11} textAnchor="middle" fontSize={fs} fill={C.ink} fontFamily="var(--font-geist-mono), monospace">
                  {l2}
                </text>
              </g>
            );
          }
          const col = classColors[n.label];
          const name = shortLeaves ? classNames[n.label][0] : classNames[n.label];
          const w = shortLeaves ? 26 : name.length * fs * 0.6 + 18;
          const hot = hover === n.id;
          return (
            <g
              key={n.id}
              onPointerEnter={onHover ? () => onHover(n.id) : undefined}
              onPointerLeave={onHover ? () => onHover(null) : undefined}
              onClick={onHover ? () => onHover(n.id) : undefined}
              style={{ cursor: onHover ? "pointer" : undefined }}
            >
              <rect x={x - w / 2 - 6} y={y - 20} width={w + 12} height={40} fill="transparent" />
              {(on || hot) && (
                <rect x={x - w / 2 - 4} y={y - 17} width={w + 8} height={34} rx={13} fill="none" stroke={on ? C.signal : C.ink3} strokeWidth={2} />
              )}
              <rect x={x - w / 2} y={y - 13} width={w} height={26} rx={10} fill={mix(col, hot || on ? 0.32 : 0.18)} stroke={col} strokeWidth={1.5} />
              <text x={x} y={y + 4.5} textAnchor="middle" fontSize={fs} fontWeight={600} fill={C.ink}>
                {name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
