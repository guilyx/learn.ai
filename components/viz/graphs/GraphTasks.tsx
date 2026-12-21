"use client";

import { useState } from "react";
import { Legend, Readout, Segmented, VizFrame, useReadableFontSize } from "@/components/viz/kit";
import { C, mix, readableOn } from "@/lib/palette";
import { useTheme } from "@/lib/use-theme";

/**
 * The three kinds of question a graph network answers:
 *   node  – about one node (is this account part of a fraud ring?)
 *   edge  – about a pair of nodes (will this person like this film?)
 *   graph – about the whole graph (what is this molecule's property?)
 */

type Task = "node" | "edge" | "graph";
const W = 560;
const H = 290;

/* ── node level: accounts linked by a shared phone, card or address ── */
const ACC = [
  { x: 70, y: 80, s: "ok" },
  { x: 160, y: 56, s: "?" },
  { x: 92, y: 210, s: "ok" },
  { x: 205, y: 150, s: "?" },
  { x: 250, y: 250, s: "ok" },
  { x: 300, y: 76, s: "?" },
  { x: 385, y: 140, s: "fraud" },
  { x: 460, y: 66, s: "?" },
  { x: 480, y: 216, s: "fraud" },
  { x: 380, y: 248, s: "?" },
] as const;
const ACC_E: [number, number][] = [
  [0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [5, 6], [5, 7], [6, 7], [6, 8], [7, 8], [8, 9], [6, 9], [4, 9],
];

/* ── edge level: who watched which film ── */
const USERS = ["Ana", "Ben", "Cai"];
const FILMS = ["Film A", "Film B", "Film C", "Film D"];
const WATCHED: [number, number][] = [
  [0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3],
];
const UX = 130;
const FX = 420;
const uy = (u: number) => 70 + u * 80;
const fy = (f: number) => 46 + f * 66;

/* ── graph level: two small molecules ── */
type Mol = { name: string; atoms: { x: number; y: number; e: string }[]; bonds: [number, number][] };
const MOLS: Mol[] = [
  {
    name: "methanol",
    atoms: [
      { x: 110, y: 110, e: "C" },
      { x: 180, y: 110, e: "O" },
      { x: 110, y: 52, e: "H" },
      { x: 52, y: 110, e: "H" },
      { x: 110, y: 168, e: "H" },
      { x: 225, y: 70, e: "H" },
    ],
    bonds: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5]],
  },
  {
    name: "ethanol",
    atoms: [
      { x: 360, y: 110, e: "C" },
      { x: 430, y: 110, e: "C" },
      { x: 500, y: 110, e: "O" },
      { x: 320, y: 60, e: "H" },
      { x: 312, y: 145, e: "H" },
      { x: 360, y: 168, e: "H" },
      { x: 430, y: 52, e: "H" },
      { x: 430, y: 168, e: "H" },
      { x: 540, y: 70, e: "H" },
    ],
    bonds: [[0, 1], [1, 2], [0, 3], [0, 4], [0, 5], [1, 6], [1, 7], [2, 8]],
  },
];

const accFill = (s: string) => (s === "ok" ? mix(C.a, 0.8) : s === "fraud" ? mix(C.b, 0.85) : C.lineStrong);

export function GraphTasks({ initial = "node" }: { initial?: Task }) {
  const [task, setTask] = useState<Task>(initial);
  const [acc, setAcc] = useState(7);
  const [user, setUser] = useState(0);
  const [film, setFilm] = useState(2);
  const [mol, setMol] = useState(1);
  const [ref, fs] = useReadableFontSize<SVGGElement>(10, 15);
  const theme = useTheme();

  /* node evidence */
  const accNb = ACC_E.flatMap(([a, b]) => (a === acc ? [b] : b === acc ? [a] : []));
  const nFraud = accNb.filter((j) => ACC[j].s === "fraud").length;
  const nOk = accNb.filter((j) => ACC[j].s === "ok").length;

  /* edge evidence: other users who watched this film, and how many films they share with the user */
  const watched = (u: number, f: number) => WATCHED.some(([a, b]) => a === u && b === f);
  const already = watched(user, film);
  const similar = USERS.map((_, v) => v)
    .filter((v) => v !== user && watched(v, film))
    .map((v) => ({ v, shared: FILMS.filter((_, f) => watched(v, f) && watched(user, f)).length }))
    .filter((s) => s.shared > 0);

  const question =
    task === "node"
      ? `Is account ${acc} part of a fraud ring?`
      : task === "edge"
        ? already
          ? `${USERS[user]} already watched ${FILMS[film]}`
          : `Will ${USERS[user]} like ${FILMS[film]}?`
        : `What is ${MOLS[mol].name}'s boiling point?`;

  const evidence =
    task === "node"
      ? ACC[acc].s === "?"
        ? `linked to ${nFraud} known fraud, ${nOk} known fine`
        : `already labelled ${ACC[acc].s === "ok" ? "fine" : "fraud"}`
      : task === "edge"
        ? already
          ? "pick a film they haven't seen"
          : similar.length
            ? similar.map((s) => `${USERS[s.v]} watched it and shares ${s.shared} film${s.shared > 1 ? "s" : ""} with ${USERS[user]}`).join("; ")
            : "nobody with similar taste watched it"
        : `${MOLS[mol].atoms.length} atoms pooled into one vector`;

  return (
    <VizFrame
      title="Three kinds of question"
      hint={task === "node" ? "Tap an account" : task === "edge" ? "Tap a person, then a film" : "Tap a molecule"}
      readouts={
        <>
          <Readout label="predict for" value={task === "node" ? "one node" : task === "edge" ? "a pair of nodes" : "the whole graph"} color={C.signal} />
          <Readout label="question" value={question} />
        </>
      }
      controls={
        <Segmented
          options={[
            { value: "node", label: "Node" },
            { value: "edge", label: "Edge" },
            { value: "graph", label: "Whole graph" },
          ]}
          value={task}
          onChange={setTask}
        />
      }
      caption={<span>Evidence the graph offers: {evidence}.</span>}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`A ${task}-level prediction task on a small graph`}>
        <g ref={ref}>
          {task === "node" && (
            <>
              {ACC_E.map(([a, b]) => {
                const hot = a === acc || b === acc;
                return (
                  <line
                    key={`${a}-${b}`}
                    x1={ACC[a].x}
                    y1={ACC[a].y}
                    x2={ACC[b].x}
                    y2={ACC[b].y}
                    stroke={hot ? C.signal : C.lineStrong}
                    strokeWidth={hot ? 3 : 1.6}
                  />
                );
              })}
              {ACC.map((n, i) => (
                <g key={i} onClick={() => setAcc(i)} style={{ cursor: "pointer" }}>
                  <circle cx={n.x} cy={n.y} r={26} fill="transparent" />
                  {i === acc && <circle cx={n.x} cy={n.y} r={25} fill="none" stroke={C.signal} strokeWidth={3} />}
                  <circle cx={n.x} cy={n.y} r={19} fill={accFill(n.s)} stroke={C.surface} strokeWidth={2} />
                  <text x={n.x} y={n.y + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={600} fill={readableOn(accFill(n.s), theme)}>
                    {n.s === "?" ? "?" : i}
                  </text>
                  {n.s === "?" && (
                    <text x={n.x + 22} y={n.y - 16} fontSize={fs * 0.8} fill={C.ink3}>
                      {i}
                    </text>
                  )}
                </g>
              ))}
            </>
          )}

          {task === "edge" && (
            <>
              {WATCHED.map(([u, f]) => {
                const hot = similar.some((s) => s.v === u) && (f === film || watched(user, f));
                const mine = u === user;
                return (
                  <line
                    key={`${u}-${f}`}
                    x1={UX + 34}
                    y1={uy(u)}
                    x2={FX - 44}
                    y2={fy(f)}
                    stroke={hot || mine ? C.violet : C.lineStrong}
                    strokeWidth={hot || mine ? 2.6 : 1.6}
                  />
                );
              })}
              {!already && (
                <line x1={UX + 34} y1={uy(user)} x2={FX - 44} y2={fy(film)} stroke={C.signal} strokeWidth={3} strokeDasharray="7 6" />
              )}
              {USERS.map((name, u) => (
                <g key={name} onClick={() => setUser(u)} style={{ cursor: "pointer" }}>
                  <rect x={UX - 34} y={uy(u) - 20} width={68} height={40} rx={20} fill={u === user ? mix(C.signal, 0.14) : mix(C.a, 0.12)} stroke={u === user ? C.signal : C.a} strokeWidth={2} />
                  <text x={UX} y={uy(u) + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={600} fill={C.ink}>
                    {name}
                  </text>
                </g>
              ))}
              {FILMS.map((name, f) => (
                <g key={name} onClick={() => setFilm(f)} style={{ cursor: "pointer" }}>
                  <rect x={FX - 44} y={fy(f) - 20} width={88} height={40} rx={8} fill={f === film ? mix(C.signal, 0.14) : C.surface2} stroke={f === film ? C.signal : C.lineStrong} strokeWidth={2} />
                  <text x={FX} y={fy(f) + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={600} fill={C.ink}>
                    {name}
                  </text>
                </g>
              ))}
              <text x={UX} y={H - 14} textAnchor="middle" fontSize={fs * 0.85} fill={C.ink3}>
                people
              </text>
              <text x={FX} y={H - 14} textAnchor="middle" fontSize={fs * 0.85} fill={C.ink3}>
                films
              </text>
            </>
          )}

          {task === "graph" && (
            <>
              {MOLS.map((m, k) => {
                const on = k === mol;
                const cx = m.atoms.reduce((s, a) => s + a.x, 0) / m.atoms.length;
                const by = 240;
                return (
                  <g key={m.name} onClick={() => setMol(k)} style={{ cursor: "pointer" }} opacity={on ? 1 : 0.55}>
                    <rect x={cx - 140} y={20} width={280} height={250} fill="transparent" />
                    {on &&
                      m.atoms.map((a, i) => (
                        <line key={`p${i}`} x1={a.x} y1={a.y} x2={cx} y2={by - 16} stroke={C.signal} strokeOpacity={0.45} strokeWidth={1.2} strokeDasharray="3 4" />
                      ))}
                    {m.bonds.map(([a, b]) => (
                      <line key={`${a}-${b}`} x1={m.atoms[a].x} y1={m.atoms[a].y} x2={m.atoms[b].x} y2={m.atoms[b].y} stroke={C.ink2} strokeWidth={2.4} />
                    ))}
                    {m.atoms.map((a, i) => (
                      <g key={i}>
                        <circle cx={a.x} cy={a.y} r={a.e === "H" ? 13 : 18} fill={a.e === "H" ? C.surface2 : mix(C.a, 0.16)} stroke={a.e === "H" ? C.lineStrong : C.a} strokeWidth={1.6} />
                        <text x={a.x} y={a.y + fs * 0.36} textAnchor="middle" fontSize={a.e === "H" ? fs * 0.85 : fs} fontWeight={600} fill={C.ink}>
                          {a.e}
                        </text>
                      </g>
                    ))}
                    <rect x={cx - Math.max(62, fs * 4.9)} y={by - 16} width={Math.max(124, fs * 9.8)} height={34} rx={17} fill={on ? mix(C.signal, 0.14) : C.surface2} stroke={on ? C.signal : C.lineStrong} strokeWidth={2} />
                    <text x={cx} y={by + 1 + fs * 0.36} textAnchor="middle" fontSize={fs * 0.9} fontWeight={600} fill={on ? C.signal : C.ink3}>
                      {m.name}: 1 answer
                    </text>
                  </g>
                );
              })}
            </>
          )}
        </g>
      </svg>
      {task === "node" && (
        <div className="px-5 pb-3">
          <Legend
            items={[
              { color: mix(C.a, 0.8), label: "known fine" },
              { color: mix(C.b, 0.85), label: "known fraud" },
              { color: C.lineStrong, label: "unknown" },
            ]}
          />
        </div>
      )}
    </VizFrame>
  );
}
