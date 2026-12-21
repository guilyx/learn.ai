"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Mounts its children only once they come near the screen, so a page of demos loads one by one. */
export function LazyMount({ children, className, minHeight = 180 }: { children: ReactNode; className?: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    if (!("IntersectionObserver" in window)) return setShown(true);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setShown(true), { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <div ref={ref} className={className} style={shown ? undefined : { minHeight }}>
      {shown ? children : <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-surface-2" aria-hidden />}
    </div>
  );
}
