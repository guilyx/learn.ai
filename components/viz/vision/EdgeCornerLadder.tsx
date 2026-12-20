"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, Segmented, VizButton, VizFrame, svgPoint } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { conv2dSame, grey, makeGrid, relu, type Grid } from "./images";

/**
 * A two-layer network built by hand. Layer 1 finds edges (top, bottom, left,
 * right). Layer 2 looks at the edge maps, not the pixels, and finds corners.
 * Tap a map to see, on the image, every place it fires and the patch of
 * pixels each of those units depends on.
 */

const W = 560;
const H = 262;
const N = 16;
const CELL = 13;
const IN_X = 12;
const TOP = 34;
const TH = 4.5;
const THUMB = N * TH;
const TX0 = 242;
const TGAP = (W - 12 - TX0 - 4 * THUMB) / 3;
const ROW1 = TOP;
const ROW2 = 160;

type ShapeId = "square" | "plus" | "boxes" | "draw";
type MapId = "top" | "bottom" | "left" | "right" | "tl" | "tr" | "bl" | "br";

const rect = (g: Grid, r0: number, r1: number, c0: number, c1: number) => {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r][c] = 1;
  return g;
};
const SHAPES: Record<Exclude<ShapeId, "draw">, () => Grid> = {
  square: () => rect(makeGrid(N, N, () => 0), 4, 11, 4, 11),
  plus: () => rect(rect(makeGrid(N, N, () => 0), 6, 9, 2, 13), 2, 13, 6, 9),
  boxes: () => rect(rect(makeGrid(N, N, () => 0), 2, 5, 2, 6), 8, 13, 7, 13),
};

const k = (cells: [number, number, number][]): Grid => {
  const g = makeGrid(3, 3, () => 0);
  for (const [r, c, v] of cells) g[r][c] = v;
  return g;
};
const EDGE_K: Record<"top" | "bottom" | "left" | "right", Grid> = {
  top: k([[0, 1, -1], [1, 1, 1]]),
  bottom: k([[2, 1, -1], [1, 1, 1]]),
  left: k([[1, 0, -1], [1, 1, 1]]),
  right: k([[1, 2, -1], [1, 1, 1]]),
};

const at = (g: Grid, r: number, c: number) => (r >= 0 && r < N && c >= 0 && c < N ? g[r][c] : 0);

/** Corner units: three edge units along one side + three along the other, minus 5, ReLU. */
function corners(e: Record<"top" | "bottom" | "left" | "right", Grid>) {
  const make = (h: Grid, v: Grid, dc: number, dr: number) =>
    makeGrid(N, N, (r, c) => {
      let s = -5;
      for (let i = 0; i < 3; i++) s += at(h, r, c + dc * i) + at(v, r + dr * i, c);
      return Math.max(0, s);
    });
  return {
    tl: make(e.top, e.left, 1, 1),
    tr: make(e.top, e.right, -1, 1),
    bl: make(e.bottom, e.left, 1, -1),
    br: make(e.bottom, e.right, -1, -1),
  };
}

const MAPS: { id: MapId; name: string; layer: 1 | 2 }[] = [
  { id: "top", name: "top", layer: 1 },
  { id: "bottom", name: "bottom", layer: 1 },
  { id: "left", name: "left", layer: 1 },
  { id: "right", name: "right", layer: 1 },
  { id: "tl", name: "top-left", layer: 2 },
  { id: "tr", name: "top-right", layer: 2 },
  { id: "bl", name: "bottom-left", layer: 2 },
  { id: "br", name: "bottom-right", layer: 2 },
];

/** The patch of input pixels a unit at (r, c) depends on: [r0, c0, r1, c1]. */
function field(id: MapId, r: number, c: number): [number, number, number, number] {
  switch (id) {
    case "top":
      return [r - 1, c, r, c];
    case "bottom":
      return [r, c, r + 1, c];
    case "left":
      return [r, c - 1, r, c];
    case "right":
      return [r, c, r, c + 1];
    case "tl":
      return [r - 1, c - 1, r + 2, c + 2];
    case "tr":
      return [r - 1, c - 2, r + 2, c + 1];
    case "bl":
      return [r - 2, c - 1, r + 1, c + 2];
    case "br":
      return [r - 2, c - 2, r + 1, c + 1];
  }
}

const CAPTION: Record<MapId, string> = {
  top: "Top-edge units fire where a bright pixel has a dark pixel above it. Each one looks at just 2 pixels.",
  bottom: "Bottom-edge units fire where a bright pixel has a dark pixel below it.",
  left: "Left-edge units fire where a bright pixel has a dark pixel to its left.",
  right: "Right-edge units fire where a bright pixel has a dark pixel to its right.",
  tl: "A top-left corner is a top edge running right that meets a left edge running down. This unit reads the edge maps, never the pixels, yet it depends on a 4 × 4 patch of the image.",
  tr: "Top-right corner: a top edge running left meets a right edge running down. It fires at every such corner, whatever the shape.",
  bl: "Bottom-left corner: a bottom edge running right meets a left edge running up.",
  br: "Bottom-right corner: a bottom edge running left meets a right edge running up.",
};

export function EdgeCornerLadder() {
  const [shape, setShape] = useState<ShapeId>("square");
  const [img, setImg] = useState<Grid>(() => SHAPES.square());
  const [sel, setSel] = useState<MapId>("tl");
  const svg = useRef<SVGSVGElement>(null);
  const paintVal = useRef<number | null>(null);

  const maps = useMemo(() => {
    const e = {
      top: relu(conv2dSame(img, EDGE_K.top)),
      bottom: relu(conv2dSame(img, EDGE_K.bottom)),
      left: relu(conv2dSame(img, EDGE_K.left)),
      right: relu(conv2dSame(img, EDGE_K.right)),
    };
    return { ...e, ...corners(e) } as Record<MapId, Grid>;
  }, [img]);

  const active: { r: number; c: number }[] = [];
  maps[sel].forEach((row, r) => row.forEach((v, c) => v > 0 && active.push({ r, c })));
  const selMeta = MAPS.find((m) => m.id === sel)!;

  const pickShape = (s: ShapeId) => {
    setShape(s);
    if (s !== "draw") setImg(SHAPES[s]());
  };

  const cellAt = (e: { clientX: number; clientY: number }) => {
    if (!svg.current) return null;
    const p = svgPoint(svg.current, e);
    const c = Math.floor((p.x - IN_X) / CELL);
    const r = Math.floor((p.y - TOP) / CELL);
    return r >= 0 && r < N && c >= 0 && c < N ? { r, c, p } : null;
  };
  const thumbAt = (x: number, y: number): MapId | null => {
    for (let i = 0; i < 8; i++) {
      const tx = TX0 + (i % 4) * (THUMB + TGAP);
      const ty = i < 4 ? ROW1 : ROW2;
      if (x >= tx && x <= tx + THUMB && y >= ty && y <= ty + THUMB + 16) return MAPS[i].id;
    }
    return null;
  };

  const paintAt = (r: number, c: number) => {
    const v = paintVal.current;
    if (v === null) return;
    setImg((g) => {
      if (g[r][c] === v) return g;
      const next = g.map((row) => row.slice());
      next[r][c] = v;
      return next;
    });
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svg.current) return;
    const p = svgPoint(svg.current, e);
    const t = thumbAt(p.x, p.y);
    if (t) {
      setSel(t);
      return;
    }
    const cell = cellAt(e);
    if (cell && shape === "draw") {
      (e.target as Element).setPointerCapture?.(e.pointerId);
      paintVal.current = img[cell.r][cell.c] ? 0 : 1;
      paintAt(cell.r, cell.c);
    }
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (paintVal.current === null) return;
    const cell = cellAt(e);
    if (cell) paintAt(cell.r, cell.c);
  };
  const onUp = () => {
    paintVal.current = null;
  };

  return (
    <VizFrame
      title="Edges, then corners"
      hint={shape === "draw" ? "Draw on the image, tap a map" : "Tap a map"}
      readouts={
        <>
          <Readout label={`${selMeta.name} ${selMeta.layer === 1 ? "edge" : "corner"} units firing`} value={active.length} color={C.violet} big />
          <Readout label="each one depends on" value={selMeta.layer === 1 ? "2 pixels" : "a 4 × 4 patch"} />
        </>
      }
      controls={
        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            label="Image"
            value={shape}
            onChange={pickShape}
            options={[
              { value: "square", label: "Square" },
              { value: "plus", label: "Plus" },
              { value: "boxes", label: "Two boxes" },
              { value: "draw", label: "Draw your own" },
            ]}
          />
          {shape === "draw" && (
            <VizButton onClick={() => setImg(makeGrid(N, N, () => 0))}>Clear</VizButton>
          )}
        </div>
      }
      caption={CAPTION[sel]}
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        style={{ touchAction: shape === "draw" ? "none" : "manipulation" }}
        role="img"
        aria-label="A small image, four edge maps computed from it, and four corner maps computed from the edge maps"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <text x={IN_X} y={TOP - 12} fontSize={11.5} fill={C.ink2}>
          Image
        </text>
        {img.map((row, r) =>
          row.map((v, c) => (
            <rect
              key={`i${r}-${c}`}
              x={IN_X + c * CELL}
              y={TOP + r * CELL}
              width={CELL}
              height={CELL}
              fill={grey(v ? 240 : 22)}
              shapeRendering="crispEdges"
              style={{ cursor: shape === "draw" ? "crosshair" : undefined }}
            />
          )),
        )}
        <rect x={IN_X} y={TOP} width={N * CELL} height={N * CELL} fill="none" stroke={C.lineStrong} />
        {/* receptive fields of every firing unit in the selected map */}
        {active.map(({ r, c }) => {
          const [r0, c0, r1, c1] = field(sel, r, c);
          return (
            <g key={`f${r}-${c}`}>
              <rect
                x={IN_X + c0 * CELL + 1}
                y={TOP + r0 * CELL + 1}
                width={(c1 - c0 + 1) * CELL - 2}
                height={(r1 - r0 + 1) * CELL - 2}
                fill={C.violet}
                fillOpacity={selMeta.layer === 2 ? 0.16 : 0.1}
                stroke={C.violet}
                strokeWidth={selMeta.layer === 2 ? 2 : 1.2}
                rx={2}
              />
              <circle cx={IN_X + (c + 0.5) * CELL} cy={TOP + (r + 0.5) * CELL} r={2.6} fill={C.violet} />
            </g>
          );
        })}

        <text x={TX0} y={ROW1 - 12} fontSize={11.5} fill={C.ink2}>
          Layer 1 · edges <tspan fill={C.ink3}>(read pixels)</tspan>
        </text>
        <text x={TX0} y={ROW2 - 12} fontSize={11.5} fill={C.ink2}>
          Layer 2 · corners <tspan fill={C.ink3}>(read edge maps)</tspan>
        </text>
        {MAPS.map((m, i) => {
          const tx = TX0 + (i % 4) * (THUMB + TGAP);
          const ty = i < 4 ? ROW1 : ROW2;
          const on = sel === m.id;
          return (
            <g key={m.id} style={{ cursor: "pointer" }}>
              <rect x={tx - 3} y={ty - 3} width={THUMB + 6} height={THUMB + 6} rx={5} fill={C.surface2} stroke={on ? C.violet : C.line} strokeWidth={on ? 2 : 1} />
              {maps[m.id].map((row, r) =>
                row.map((v, c) =>
                  v > 0 ? (
                    <rect key={`${r}-${c}`} x={tx + c * TH} y={ty + r * TH} width={TH} height={TH} fill={mix(C.violet, 0.35 + 0.65 * Math.min(1, v), C.surface2)} shapeRendering="crispEdges" />
                  ) : null,
                ),
              )}
              <text x={tx + THUMB / 2} y={ty + THUMB + 16} textAnchor="middle" fontSize={10.5} fill={on ? C.ink : C.ink3}>
                {m.name}
              </text>
            </g>
          );
        })}
      </svg>
    </VizFrame>
  );
}
