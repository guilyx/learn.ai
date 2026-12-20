"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Readout, Segmented, VizButton, VizFrame, useInView, usePrefersReducedMotion } from "@/components/viz/kit";
import { C, withAlpha } from "@/lib/palette";

/**
 * The agent loop: think → call a tool → observe the result → repeat → answer.
 * Scripted so it plays the same way every time; a real model would write
 * each "think" and tool call itself.
 */

type Kind = "think" | "act" | "observe" | "answer";
type Step = { kind: Kind; text: string };

const SCENARIOS: { label: string; question: string; steps: Step[] }[] = [
  {
    label: "Membership",
    question: "How much would three months of student membership cost?",
    steps: [
      { kind: "think", text: "I need the student price. I'll search the handbook." },
      { kind: "act", text: 'search("student membership price")' },
      { kind: "observe", text: "[Membership] A standard membership costs £30 a month. Students pay £18 a month with a valid student card." },
      { kind: "think", text: "£18 a month, for three months. I'll use the calculator rather than do it in my head." },
      { kind: "act", text: 'calculator("18 * 3")' },
      { kind: "observe", text: "54" },
      { kind: "think", text: "I have everything I need." },
      { kind: "answer", text: "Three months of student membership cost £54 (£18 a month). Source: Membership." },
    ],
  },
  {
    label: "3D print",
    question: "I want to 3D print a 140 g part in PETG. What will the material cost?",
    steps: [
      { kind: "think", text: "I need the price of filament that isn't free. I'll search." },
      { kind: "act", text: 'search("3D printer material cost")' },
      { kind: "observe", text: "[3D printers] … PLA filament is free for members, and other materials cost 5p per gram." },
      { kind: "think", text: "PETG isn't PLA, so it's 5p per gram. That's 140 × 5 pence." },
      { kind: "act", text: 'calculator("140 * 5")' },
      { kind: "observe", text: "700" },
      { kind: "think", text: "700p is £7.00." },
      { kind: "answer", text: "About £7. PETG isn't PLA, so it costs 5p per gram, and 140 × 5p = 700p. Source: 3D printers." },
    ],
  },
];

const META: Record<Kind, { label: string; color: string; who: string }> = {
  think: { label: "Think", color: C.violet, who: "model writes" },
  act: { label: "Call tool", color: C.grad, who: "model writes" },
  observe: { label: "Observe", color: C.a, who: "your code pastes in" },
  answer: { label: "Answer", color: C.signal, who: "model writes" },
};

const W = 560;
const H = 222;
const POS: Record<Kind, { x: number; y: number }> = {
  act: { x: 150, y: 40 },
  observe: { x: 150, y: 180 },
  think: { x: 300, y: 110 },
  answer: { x: 484, y: 110 },
};
const BW = 124;
const BH = 44;

type P = [number, number];
/** Each transition is a quadratic Bézier: start, control, end. */
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const CURVES: Record<string, [P, P, P]> = {
  "think>act": [[POS.think.x - 30, POS.think.y - BH / 2], [POS.think.x - 40, POS.act.y], [POS.act.x + BW / 2, POS.act.y]],
  "act>observe": [[POS.act.x, POS.act.y + BH / 2], mid([POS.act.x, POS.act.y + BH / 2], [POS.observe.x, POS.observe.y - BH / 2]), [POS.observe.x, POS.observe.y - BH / 2]],
  "observe>think": [[POS.observe.x + BW / 2, POS.observe.y], [POS.think.x - 40, POS.observe.y], [POS.think.x - 30, POS.think.y + BH / 2]],
  "think>answer": [[POS.think.x + BW / 2, POS.think.y], mid([POS.think.x + BW / 2, POS.think.y], [POS.answer.x - BW / 2, POS.answer.y]), [POS.answer.x - BW / 2, POS.answer.y]],
};
const pathOf = ([a, c, b]: [P, P, P]) => `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;
function along([a, c, b]: [P, P, P], n = 14) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    xs.push(u * u * a[0] + 2 * u * t * c[0] + t * t * b[0]);
    ys.push(u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]);
  }
  return { xs, ys };
}

export function AgentLoop({ initialScenario = 0 }: { initialScenario?: number }) {
  const [si, setSi] = useState(Number(initialScenario));
  const [i, setI] = useState(-1); // index of the last revealed step
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();

  const sc = SCENARIOS[si];
  const done = i >= sc.steps.length - 1;
  const cur = i >= 0 ? sc.steps[i] : null;
  const prev = i >= 1 ? sc.steps[i - 1] : null;
  const edge = cur && prev ? `${prev.kind}>${cur.kind}` : null;
  const toolCalls = sc.steps.slice(0, i + 1).filter((s) => s.kind === "act").length;

  useEffect(() => {
    if (!playing || !inView) return;
    if (done) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setI((v) => v + 1), 1300);
    return () => clearTimeout(id);
  }, [playing, inView, done, i]);

  const reset = (s = si) => {
    setSi(s);
    setI(-1);
    setPlaying(false);
  };

  return (
    <VizFrame
      title="The agent loop"
      hint="Step through it"
      readouts={
        <>
          <Readout label="step" value={`${i + 1} / ${sc.steps.length}`} color={C.ink} />
          <Readout label="tool calls" value={toolCalls} color={C.grad} />
        </>
      }
      controls={
        <>
          <Segmented label="Task" value={si} onChange={(v) => reset(v)} options={SCENARIOS.map((s, k) => ({ value: k, label: s.label }))} />
          <div className="flex flex-wrap items-end gap-2">
            <VizButton variant="primary" onClick={() => setI((v) => v + 1)} disabled={done || playing}>
              Next step
            </VizButton>
            <VizButton onClick={() => setPlaying((p) => !p)} disabled={done}>
              {playing ? "Pause" : "Play ▸"}
            </VizButton>
            <VizButton onClick={() => reset()}>Reset</VizButton>
          </div>
        </>
      }
      caption="The model only ever writes text. Your code spots a tool call, runs the tool and pastes the result back in. Then the model carries on, with the result in its context."
    >
      <div ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`Agent loop diagram. Current step: ${cur ? META[cur.kind].label : "not started"}`}>
          <defs>
            <marker id="agent-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={C.ink3} />
            </marker>
          </defs>
          {Object.entries(CURVES).map(([key, curve]) => {
            const on = key === edge;
            return (
              <path
                key={key}
                d={pathOf(curve)}
                fill="none"
                stroke={on ? C.ink2 : C.lineStrong}
                strokeWidth={on ? 2 : 1.5}
                markerEnd="url(#agent-arrow)"
                strokeDasharray={on ? "5 6" : undefined}
                className={on && inView && !reduced ? "animate-[dash_1s_linear_infinite]" : undefined}
              />
            );
          })}
          <text x={POS.act.x - 10} y={(POS.act.y + POS.observe.y) / 2 + 4} fontSize={13} fill={C.ink3} textAnchor="end">
            your code runs it
          </text>
          <text x={(POS.think.x + POS.answer.x) / 2} y={POS.think.y - BH / 2 - 9} fontSize={13} fill={C.ink3} textAnchor="middle">
            when it has enough
          </text>

          {(Object.keys(POS) as Kind[]).map((k) => {
            const on = cur?.kind === k;
            const m = META[k];
            return (
              <g key={k} transform={`translate(${POS[k].x - BW / 2} ${POS[k].y - BH / 2})`}>
                <rect
                  width={BW}
                  height={BH}
                  rx={12}
                  fill={on ? withAlpha(m.color, 0.2) : C.surface2}
                  stroke={on ? m.color : withAlpha(m.color, 0.35)}
                  strokeWidth={on ? 2 : 1.2}
                  style={{ transition: "fill 250ms, stroke 250ms" }}
                />
                <text x={BW / 2} y={BH / 2 + 5.5} textAnchor="middle" fontSize={16} fontWeight={600} fill={on ? C.ink : m.color}>
                  {m.label}
                </text>
              </g>
            );
          })}

          {edge && !reduced && (
            <motion.circle
              key={`dot-${si}-${i}`}
              r={6}
              fill={META[cur!.kind].color}
              initial={{ cx: along(CURVES[edge]).xs[0], cy: along(CURVES[edge]).ys[0], opacity: 1 }}
              animate={{ cx: along(CURVES[edge]).xs, cy: along(CURVES[edge]).ys, opacity: [1, 1, 0] }}
              transition={{ duration: 0.75, ease: "easeInOut" }}
            />
          )}
        </svg>

        <div className="mx-5 mb-5 rounded-2xl border border-line bg-bg/40 p-4">
          <div className="mb-3 ml-auto max-w-[88%] rounded-2xl rounded-br-md border border-data-a/30 bg-data-a/10 px-3.5 py-2 text-sm text-ink">
            {sc.question}
          </div>
          <ol className="grid gap-2" aria-live="polite">
            <AnimatePresence initial={false}>
              {sc.steps.slice(0, i + 1).map((s, k) => {
                const m = META[s.kind];
                return (
                  <motion.li
                    key={`${si}-${k}`}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border-l-[3px] bg-surface-2 px-3 py-2"
                    style={{ borderLeftColor: m.color }}
                  >
                    <p className="text-[10px] font-semibold tracking-[0.14em] uppercase" style={{ color: m.color }}>
                      {m.label} <span className="font-normal tracking-normal text-ink-3 normal-case">· {m.who}</span>
                    </p>
                    <p className={s.kind === "act" || s.kind === "observe" ? "font-mono text-[12.5px] text-ink-2" : "text-sm text-ink"}>{s.text}</p>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
          {i < 0 && <p className="text-xs text-ink-3">Press “Next step” to let the agent start.</p>}
        </div>
      </div>
    </VizFrame>
  );
}
