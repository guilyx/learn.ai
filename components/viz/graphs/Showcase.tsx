"use client";

import { useEffect, useRef, useState } from "react";
import { Legend, Readout, Slider, VizButton, useAnimationFrame, useInView, usePrefersReducedMotion, useReadableFontSize } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { KH, KW, KarateSvg, kx, ky } from "./KarateSvg";
import { CLUB, CORRECT, KNOWN, LOSS, N, P, STEPS } from "./karate";
import { MONO, classColour } from "./shared";

/**
 * The finished project: a 2-layer GCN that was told the clubs of members 0 and 33 only,
 * replayed over its 200 training steps. Colours settle from grey into the two clubs.
 * Every number comes from the project's own solution (see karate.ts).
 */

const LAST = STEPS.length - 1;
const PLAY_SECONDS = 8;
/** Colour gamma: shows the early, small leanings that training starts with. */
const GAMMA = 0.5;
const HOLD_SECONDS = 2.4;
const CLUB_NAME = ["the instructor's club", "the administrator's club"];

/** The model's chance of the administrator's club for every member at a fractional snapshot index. */
function probsAt(at: number) {
  const t = Math.max(0, Math.min(LAST, at));
  const i = Math.min(LAST, Math.floor(t));
  const j = Math.min(LAST, i + 1);
  const f = t - i;
  return P[i].map((v, k) => (v + (P[j][k] - v) * f) / 1000);
}

export function Showcase({ compact = false }: { compact?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const reduced = usePrefersReducedMotion();
  const tRef = useRef(0);
  const [t, setTState] = useState(0);
  const setT = (v: number) => {
    tRef.current = v;
    setTState(v);
  };
  const [playing, setPlaying] = useState(true);
  const [pressed, setPressed] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const hold = useRef(0);
  const [ref, fs] = useReadableFontSize<SVGTextElement>(11, 22);
  const [toldRef, toldFs] = useReadableFontSize<SVGGElement>(10, 18);

  // With reduced motion, start on the finished result instead of playing the replay.
  useEffect(() => {
    if (reduced && !pressed) {
      tRef.current = LAST;
      setTState(LAST);
    }
  }, [reduced, pressed]);

  const running = inView && playing && (!reduced || pressed);
  useAnimationFrame((rawDt) => {
    const dt = Math.max(0, rawDt); // the first frame's timestamp can be slightly earlier than the effect's start
    const cur = tRef.current;
    if (cur >= LAST) {
      if (!compact) {
        setPlaying(false);
        return;
      }
      hold.current += dt;
      if (hold.current < HOLD_SECONDS) return;
      hold.current = 0;
      setT(0);
      return;
    }
    setT(Math.min(LAST, cur + (dt * LAST) / PLAY_SECONDS));
  }, running);

  const shown = Math.max(0, Math.min(LAST, t));
  const p = probsAt(shown);
  const k = Math.round(shown);
  const done = k >= LAST;
  const correct = CORRECT[Math.floor(shown)];
  const wrongAtEnd = (i: number) => (P[LAST][i] > 500 ? 1 : 0) !== CLUB[i];

  const ring = (i: number) => {
    if ((KNOWN as readonly number[]).includes(i)) return { color: C.ink, width: 2.5 };
    if (done && wrongAtEnd(i)) return { color: C.bad, width: 2.5, dash: true };
    if (!compact && sel === i) return { color: C.signal, width: 2.5 };
    return null;
  };

  const svg = (
    <KarateSvg
      ariaLabel={`Zachary's karate club. A graph network told the clubs of members 0 and 33 predicts everyone else's: ${correct} of ${N} right at training step ${STEPS[Math.floor(shown)]}.`}
      fill={(i) => classColour(p[i], GAMMA)}
      ring={ring}
      labels={!compact}
      radius={compact ? 14 : 15}
      transition={false}
      onTap={compact ? undefined : (i) => setSel(sel === i ? null : i)}
    >
      {compact && (
        <>
          <text ref={ref} x={14} y={fs + 6} fontSize={fs} fontFamily={MONO} fill={C.ink2}>
            step {STEPS[Math.floor(shown)]}
          </text>
          <text x={KW - 14} y={fs + 6} fontSize={fs} fontFamily={MONO} fontWeight={700} textAnchor="end" fill={done ? C.good : C.ink2}>
            {correct}/{N} right
          </text>
        </>
      )}
      {!compact && (
        <g ref={toldRef}>
          {KNOWN.map((i) => (
            <text key={i} x={kx(i)} y={ky(i) - 18 - toldFs * 0.6} textAnchor="middle" fontSize={toldFs} fontWeight={600} fill={C.ink2} stroke={C.surface} strokeWidth={3} paintOrder="stroke">
              told
            </text>
          ))}
        </g>
      )}
    </KarateSvg>
  );

  if (compact) {
    return (
      <div ref={box} className="w-full" style={{ aspectRatio: `${KW} / ${KH}` }}>
        {svg}
      </div>
    );
  }

  const pick = sel ?? null;
  const pPick = pick !== null ? p[pick] : 0;
  const predicted = pPick > 0.5 ? 1 : 0;
  return (
    <div ref={box} className="w-full">
      <div className="flex flex-wrap gap-2 pb-3">
        <Readout label="training step" value={`${STEPS[Math.floor(shown)]} of 200`} />
        <Readout label="predicted correctly" value={`${correct} of ${N}`} color={done ? C.good : C.ink} big />
        <Readout label="loss" value={LOSS[Math.floor(shown)].toFixed(3)} color={C.b} />
      </div>
      {svg}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
        <Legend
          items={[
            { color: classColour(0), label: "instructor's club" },
            { color: classColour(0.5), label: "undecided" },
            { color: classColour(1), label: "administrator's club" },
          ]}
        />
      </div>
      <p className="min-h-[2.75rem] pt-2 text-sm text-ink-2">
        {pick === null ? (
          "Tap a member to compare the model's guess with the club they really joined."
        ) : (KNOWN as readonly number[]).includes(pick) ? (
          <>
            Member {pick} is one of the two the model was told: {CLUB_NAME[CLUB[pick]]}.
          </>
        ) : (
          <>
            Member {pick}: the model says {CLUB_NAME[predicted]} ({Math.round(Math.max(pPick, 1 - pPick) * 100)}% sure). Really joined{" "}
            {CLUB_NAME[CLUB[pick]]}.{" "}
            <span style={{ color: predicted === CLUB[pick] ? C.good : C.bad, fontWeight: 600 }}>{predicted === CLUB[pick] ? "✓ right" : "✗ wrong"}</span>
          </>
        )}
      </p>
      <div className="grid gap-3 pt-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Slider
          label="training step"
          value={shown}
          min={0}
          max={LAST}
          step={0.01}
          onChange={(v) => {
            setPlaying(false);
            setPressed(true);
            setT(v);
          }}
          format={(v) => String(STEPS[Math.floor(v)])}
        />
        <VizButton
          variant="primary"
          onClick={() => {
            setPressed(true);
            if (t >= LAST) {
              setT(0);
              setPlaying(true);
            } else setPlaying(!running);
          }}
        >
          {running && t < LAST ? "Pause" : t >= LAST ? "Replay training" : "Play"}
        </VizButton>
      </div>
      <p className="pt-3 text-sm text-ink-3">
        Told only the clubs of members 0 and 33 (ringed), a two-layer graph network gets {CORRECT[LAST]} of {N} right after 200 steps. Its one miss, member 8, had more friends
        on the other side.
      </p>
    </div>
  );
}
