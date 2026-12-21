"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Readout, Segmented, VizFrame, useAnimationFrame, useInView } from "@/components/viz/kit";
import { C } from "@/lib/palette";
import { DT, MAX_STEPS, fallen, randomStart, rng, step, type State } from "./cartpole";
import { CartPoleScene, mono } from "./Scene";

/**
 * Balance the pole yourself. Hold a button (or an arrow key, or a side of the picture)
 * to push. Same physics as the project; the one difference is that letting go means
 * no push at all, which the real task doesn't allow.
 */

type Speed = 0.25 | 0.5 | 1;

const fmt = (v: number, d = 2) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(d);
const deg = (r: number) => (r * 180) / Math.PI;

export function PoleGame() {
  const [speed, setSpeed] = useState<Speed>(0.25);
  const rand = useRef(rng(21));
  const sim = useRef({ s: randomStart(rand.current), steps: 0, phase: "ready" as "ready" | "play" | "over", acc: 0 });
  const held = useRef({ left: false, right: false });
  const [, setFrame] = useState(0);
  const [best, setBest] = useState(0);
  const [last, setLast] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);

  const push = () => (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0);

  const begin = () => {
    const m = sim.current;
    if (m.phase === "play") return;
    m.s = randomStart(rand.current);
    m.steps = 0;
    m.acc = 0;
    m.phase = "play";
  };

  useAnimationFrame((dt) => {
    const m = sim.current;
    if (m.phase === "play") {
      m.acc += dt * speed;
      while (m.acc >= DT && m.phase === "play") {
        m.acc -= DT;
        m.s = step(m.s, (push() + 1) / 2);
        m.steps++;
        if (fallen(m.s) || m.steps >= MAX_STEPS) {
          m.phase = "over";
          setLast(m.steps);
          setBest((b) => Math.max(b, m.steps));
        }
      }
    }
    setFrame((f) => (f + 1) % 1_000_000);
  }, inView);

  // let go of everything if the pointer is released anywhere
  useEffect(() => {
    const up = () => {
      held.current.left = false;
      held.current.right = false;
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
    };
  }, []);

  const press = (side: "left" | "right") => {
    held.current[side] = true;
    begin();
  };
  const onKeyDown = (e: ReactKeyboardEvent) => {
    const side = e.key === "ArrowLeft" || e.key === "a" ? "left" : e.key === "ArrowRight" || e.key === "d" ? "right" : null;
    if (!side) return;
    e.preventDefault();
    e.stopPropagation(); // keep the lesson from changing step
    press(side);
  };
  const onKeyUp = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "a") held.current.left = false;
    if (e.key === "ArrowRight" || e.key === "d") held.current.right = false;
  };
  const onScene = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    press(e.clientX < r.left + r.width / 2 ? "left" : "right");
  };

  const m = sim.current;
  const p = m.phase === "play" ? push() : 0;
  const message: string[] | null =
    m.phase === "ready"
      ? ["Hold a button to start"]
      : m.phase === "over"
        ? m.steps >= MAX_STEPS
          ? [`✓ ${MAX_STEPS} steps!`, "You balanced it for 10 seconds"]
          : [`✗ Fell after ${m.steps} steps (${(m.steps * DT).toFixed(2)} s)`, "Push to try again"]
        : null;

  return (
    <VizFrame
      title="Balance it yourself"
      hint="Hold a button, an arrow key, or a side of the picture"
      readouts={
        <>
          <Readout label="steps" value={`${m.steps}`} big />
          <Readout label="your best" value={`${best}`} />
          <Readout label="position" value={`${fmt(m.s[0])} m`} color={C.a} />
          <Readout label="speed" value={`${fmt(m.s[1])} m/s`} color={C.a} />
          <Readout label="angle" value={`${fmt(deg(m.s[2]), 1)}°`} color={C.a} />
          <Readout label="spin" value={`${fmt(deg(m.s[3]), 0)}°/s`} color={C.a} />
        </>
      }
      controls={
        <>
          <Segmented<Speed>
            label="Speed"
            options={[
              { value: 0.25, label: "¼ slow" },
              { value: 0.5, label: "½ slow" },
              { value: 1, label: "Real time" },
            ]}
            value={speed}
            onChange={setSpeed}
          />
          <div className="flex items-end gap-2">
            <HoldButton label="◀ Push left" onDown={() => press("left")} onUp={() => (held.current.left = false)} />
            <HoldButton label="Push right ▶" onDown={() => press("right")} onUp={() => (held.current.right = false)} />
          </div>
        </>
      }
      caption={
        last === null
          ? "Same physics as the project: a 1 m pole, 10 N pushes, 50 steps a second. One difference: here, letting go means no push. In the real task the cart is always pushed one way or the other."
          : `Last try: ${last} steps. Real time is 50 steps a second, so 500 steps is 10 seconds. A random pusher lasts about 22 steps.`
      }
    >
      <div ref={box} tabIndex={0} onKeyDown={onKeyDown} onKeyUp={onKeyUp} className="outline-none focus-visible:ring-2 focus-visible:ring-signal/40">
        <CartPoleScene state={m.s} push={p} down={m.phase === "over" && m.steps < MAX_STEPS} onPointerDown={onScene} label="A cart-pole you control with left and right pushes">
          {(fs: number) =>
            message?.map((line, i) => (
              <text
                key={i}
                x={280}
                y={30 * fs + i * 21 * fs}
                textAnchor="middle"
                fontSize={(i ? 13 : 15) * fs}
                fontWeight={i ? 400 : 600}
                fontFamily={mono}
                fill={i ? C.ink3 : m.phase === "over" ? (m.steps >= MAX_STEPS ? C.good : C.bad) : C.ink2}
              >
                {line}
              </text>
            ))
          }
        </CartPoleScene>
      </div>
    </VizFrame>
  );
}

function HoldButton({ label, onDown, onUp }: { label: string; onDown: () => void; onUp: () => void }) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onDown();
      }}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      onContextMenu={(e) => e.preventDefault()}
      className="h-12 flex-1 rounded-full border border-line-strong px-4 text-sm font-semibold text-ink select-none active:border-grad active:bg-surface-3"
      style={{ touchAction: "none" }}
    >
      {label}
    </button>
  );
}
