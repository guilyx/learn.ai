"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Legend, Readout, VizButton, VizFrame, clamp, scaleLinear, useAnimationFrame, useInView, usePrefersReducedMotion, useSvgDrag } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { rng } from "@/lib/data";
import { KM_POINTS, KM_STARTS } from "./data";
import { assign2, inertia2, update2, type P2 } from "./kmeans";
import { CentreMarker, clusterColour, polyPath, voronoiCells } from "./parts";

/**
 * k-means one step at a time. Drag the starting centres, then alternate
 * "assign" (every point joins its nearest centre) and "move" (every centre goes
 * to the middle of its points) until nothing changes.
 */

const W = 560;
const H = 420;
const PAD = 16;
const S = Math.min((W - 2 * PAD) / 2.2, (H - 2 * PAD) / 2.0);
const sx = scaleLinear([-(W / 2 - PAD) / S, (W / 2 - PAD) / S], [PAD, W - PAD]);
const sy = scaleLinear([-(H / 2 - PAD) / S, (H / 2 - PAD) / S], [H - PAD, PAD]);
const DOMAIN = { x0: sx.domain[0], x1: sx.domain[1], y0: sy.domain[0], y1: sy.domain[1] };

type State = {
  centres: P2[];
  labels: number[] | null;
  /** what the next press does */
  next: "assign" | "move";
  round: number;
  prev: P2[] | null;
  changed: number | null;
  done: boolean;
};

const fresh = (centres: P2[]): State => ({ centres: centres.map((c) => ({ ...c })), labels: null, next: "assign", round: 0, prev: null, changed: null, done: false });

function advance(s: State, points: P2[]): State {
  if (s.done) return s;
  if (s.next === "assign") {
    const labels = assign2(points, s.centres);
    const changed = s.labels ? labels.filter((l, i) => l !== s.labels![i]).length : labels.length;
    return { ...s, labels, next: "move", changed, done: s.labels !== null && changed === 0, prev: null };
  }
  return { ...s, prev: s.centres, centres: update2(points, s.labels!, s.centres), next: "assign", round: s.round + 1 };
}

export function KMeansStepper({ start = "good", showRandom = false }: { start?: "good" | "bad"; showRandom?: boolean }) {
  const points = KM_POINTS;
  const starts = KM_STARTS[start === "bad" ? "bad" : "good"];
  const [s, setS] = useState<State>(() => fresh(starts));
  const [running, setRunning] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const randomCount = useRef(0);
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const reduced = usePrefersReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const { handlers } = useSvgDrag(
    svg,
    (p) => {
      if (drag === null) return;
      setRunning(false);
      setS((cur) => {
        const centres = cur.centres.map((c, j) => (j === drag ? { x: clamp(sx.invert(p.x), DOMAIN.x0 + 0.05, DOMAIN.x1 - 0.05), y: clamp(sy.invert(p.y), DOMAIN.y0 + 0.05, DOMAIN.y1 - 0.05) } : c));
        return fresh(centres);
      });
    },
    () => setDrag(null),
  );

  const acc = useRef(0);
  useAnimationFrame(
    (dt) => {
      acc.current += dt;
      if (acc.current < 0.55) return;
      acc.current = 0;
      setS((cur) => {
        const nx = advance(cur, points);
        if (nx.done) setRunning(false);
        return nx;
      });
    },
    running && inView,
  );

  const runToEnd = () => {
    if (reduced) {
      setS((cur) => {
        let x = cur;
        for (let i = 0; i < 200 && !x.done; i++) x = advance(x, points);
        return x;
      });
    } else {
      acc.current = 1;
      setRunning(true);
    }
  };

  const randomStart = () => {
    setRunning(false);
    const r = rng(5);
    // the n-th press always gives the same start
    let picks: number[] = [];
    for (let t = 0; t <= randomCount.current; t++) {
      const idx = new Set<number>();
      while (idx.size < 3) idx.add(Math.floor(r() * points.length));
      picks = [...idx];
    }
    randomCount.current++;
    setS(fresh(picks.map((i) => points[i])));
  };

  const cells = useMemo(() => voronoiCells(s.centres, DOMAIN), [s.centres]);
  const total = s.labels ? inertia2(points, s.labels, s.centres) : null;
  const status = s.done
    ? "settled: nothing changed"
    : s.labels === null
      ? "start: no groups yet"
      : s.next === "move"
        ? `${s.changed} point${s.changed === 1 ? "" : "s"} joined a new centre`
        : "centres moved";

  return (
    <VizFrame
      title="k-means, one step at a time"
      hint="Drag a centre, then step"
      readouts={
        <>
          <Readout label="round" value={s.round} />
          <Readout label="total squared distance" value={total === null ? "–" : total.toFixed(2)} color={C.b} />
          <Readout label="status" value={status} color={s.done ? C.good : C.ink2} />
        </>
      }
      controls={
        <div className="flex flex-wrap items-center gap-2">
          <VizButton variant="primary" onClick={() => (setRunning(false), setS((cur) => advance(cur, points)))} disabled={s.done || running}>
            {s.done ? "Settled" : s.next === "assign" ? "1 · Assign points" : "2 · Move centres"}
          </VizButton>
          <VizButton onClick={runToEnd} disabled={s.done || running}>
            Run to the end
          </VizButton>
          <VizButton onClick={() => (setRunning(false), setS(fresh(starts)))}>Reset</VizButton>
          {showRandom && <VizButton onClick={randomStart}>Random start</VizButton>}
        </div>
      }
    >
      <div ref={wrap}>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="k-means clustering of points into three groups, step by step">
          <defs>
            <marker id={`km-arrow-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0L10,5L0,10z" fill={C.grad} />
            </marker>
          </defs>
          {cells.map((poly, j) => (
            <path
              key={j}
              d={polyPath(poly.map((p) => ({ x: sx(p.x), y: sy(p.y) })))}
              fill={mix(clusterColour(j), s.labels ? 0.11 : 0.06)}
              stroke={C.surface}
              strokeWidth={2}
            />
          ))}
          {points.map((p, i) => {
            const l = s.labels?.[i];
            return (
              <circle
                key={i}
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={5.5}
                fill={l === undefined ? C.ink3 : clusterColour(l)}
                stroke={C.surface}
                strokeWidth={1.5}
                style={{ transition: "fill 300ms" }}
              />
            );
          })}
          {s.prev &&
            s.prev.map((p, j) => {
              const c = s.centres[j];
              const len = Math.hypot(sx(c.x) - sx(p.x), sy(c.y) - sy(p.y));
              if (len < 14) return null;
              return (
                <line
                  key={`a${j}`}
                  x1={sx(p.x)}
                  y1={sy(p.y)}
                  x2={sx(c.x) - ((sx(c.x) - sx(p.x)) / len) * 14}
                  y2={sy(c.y) - ((sy(c.y) - sy(p.y)) / len) * 14}
                  stroke={C.grad}
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  markerEnd={`url(#km-arrow-${uid})`}
                />
              );
            })}
          {s.centres.map((c, j) => (
            <g key={`c${j}`} {...handlers} onPointerDown={(e) => (setDrag(j), handlers.onPointerDown(e))} aria-label={`centre ${j + 1}`}>
              <circle cx={sx(c.x)} cy={sy(c.y)} r={24} fill="transparent" />
              <CentreMarker x={sx(c.x)} y={sy(c.y)} color={clusterColour(j)} r={12} dragging={drag === j} />
            </g>
          ))}
        </svg>
      </div>
      <div className="px-5 pb-3">
        <Legend
          items={[
            { color: C.ink3, label: "point, not yet in a group" },
            { color: C.ink, label: "centre (drag it)" },
            { color: C.grad, label: "how each centre last moved", shape: "line" },
          ]}
        />
      </div>
    </VizFrame>
  );
}
