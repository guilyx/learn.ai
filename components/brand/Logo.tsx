"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";

/**
 * The learn.ai mark: a ball resting at the bottom of a valley.
 * It's the picture behind the whole course — learning is finding the
 * lowest point of the loss. `animated` lets the ball roll in and settle.
 */

// The valley is close to the parabola y = 21.5 − 13.5·((x − 16)/12)², x ∈ [4, 28].
const valleyY = (x: number) => 21.5 - 13.5 * ((x - 16) / 12) ** 2;
const BALL_R = 3.6;
const REST = { x: 16, y: valleyY(16) - BALL_R - 1.3 };

export function LogoMark({
  className,
  animated = false,
  loop = false,
}: {
  className?: string;
  animated?: boolean;
  loop?: boolean;
}) {
  const ball = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!animated || !ball.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let start = performance.now();
    const tick = (now: number) => {
      let t = (now - start) / 1000;
      if (loop && t > 5) {
        start = now;
        t = 0;
      }
      // Damped oscillation around the minimum, released from the left wall.
      const x = 16 - 10 * Math.exp(-1.15 * t) * Math.cos(4.2 * t);
      const y = valleyY(x) - BALL_R - 1.3;
      ball.current?.setAttribute("cx", x.toFixed(2));
      ball.current?.setAttribute("cy", y.toFixed(2));
      if (loop || t < 4.5) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animated, loop]);

  return (
    <svg viewBox="0 0 32 32" className={clsx("shrink-0", className)} aria-hidden>
      <path
        d="M4 8 C 9 26, 23 26, 28 8"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
      <circle ref={ball} cx={REST.x} cy={REST.y} r={BALL_R} className="fill-signal" />
    </svg>
  );
}

export function Logo({ className, animated }: { className?: string; animated?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark className="size-[1.6em] text-ink" animated={animated} />
      <span className="text-[1.05em]">
        learn<span className="text-signal">.</span>ai
      </span>
    </span>
  );
}
