"use client";

import { useEffect, useRef } from "react";

const show = (n: number) => n.toLocaleString("en-IN");

// Falls from the full number of places to what's left the first time it's seen. The real number is always in the page itself.
export function CountDown({ from, to, className }: { from: number; to: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        const begun = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - begun) / 1300));
          el.textContent = show(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    watch.observe(el);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = show(to);
    };
  }, [from, to]);
  return (
    <span ref={ref} className={className}>
      {show(to)}
    </span>
  );
}
