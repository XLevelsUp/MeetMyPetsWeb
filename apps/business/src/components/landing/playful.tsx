"use client";

import { useEffect, useRef } from "react";

const PRINTS = 12;
const STRIDE = 46;
const PAW =
  '<svg viewBox="0 0 64 64" width="100%" height="100%" fill="currentColor"><ellipse cx="13" cy="28" rx="6.5" ry="8.5" transform="rotate(-24 13 28)"/><ellipse cx="25" cy="15" rx="6.8" ry="9" transform="rotate(-8 25 15)"/><ellipse cx="41" cy="15" rx="6.8" ry="9" transform="rotate(10 41 15)"/><ellipse cx="53" cy="28" rx="6.5" ry="8.5" transform="rotate(26 53 28)"/><path d="M33 30c9 0 18 10 18 19 0 6-4 9-9 9-4 0-6-2-9-2s-5 2-9 2c-5 0-9-3-9-9 0-9 9-19 18-19Z"/></svg>';

const near = (target: EventTarget | null, selector: string) => (target instanceof Element ? target.closest<HTMLElement>(selector) : null);

// The page's play, driven by attributes: data-pet hops when tapped, data-depth drifts with the mouse, data-magnet leans to it, data-tilt tips.
export function Playful() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = host.current;
    if (!layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stop = new AbortController();
    const on = { passive: true, signal: stop.signal };

    const print = (size: number, colour: string) => {
      const el = document.createElement("span");
      el.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;opacity:0;color:${colour}`;
      el.innerHTML = PAW;
      layer.append(el);
      return el;
    };
    const colourAt = (target: EventTarget | null) => near(target, "[data-paws]")?.dataset.paws ?? "#4056f4";

    window.addEventListener(
      "click",
      (e) => {
        const pet = near(e.target, "[data-pet]");
        if (!pet) return;
        pet.animate(
          [{ transform: "none" }, { transform: "translateY(-7%) rotate(-4deg) scale(1.03)" }, { transform: "translateY(0) rotate(3deg) scale(1.02,0.97)" }, { transform: "none" }],
          { duration: 620, easing: "cubic-bezier(0.3,0.7,0.3,1)" },
        );
        for (let i = 0; i < 7; i++) {
          const size = 18 + Math.random() * 16;
          const el = print(size, i % 2 ? "var(--color-zest)" : colourAt(pet));
          const angle = -Math.PI / 2 + (i - 3) * 0.42;
          const reach = 80 + Math.random() * 60;
          const x = e.clientX - size / 2;
          const y = e.clientY - size / 2;
          el.animate(
            [
              { opacity: 1, transform: `translate(${x}px,${y}px) scale(0.3)` },
              { opacity: 1, offset: 0.6, transform: `translate(${x + Math.cos(angle) * reach}px,${y + Math.sin(angle) * reach}px) rotate(${(i - 3) * 14}deg)` },
              { opacity: 0, transform: `translate(${x + Math.cos(angle) * reach * 1.15}px,${y + Math.sin(angle) * reach + 30}px) rotate(${(i - 3) * 20}deg)` },
            ],
            { duration: 900, easing: "cubic-bezier(0.2,0.7,0.3,1)" },
          ).onfinish = () => el.remove();
        }
      },
      on,
    );

    if (window.matchMedia("(pointer: fine)").matches) {
      const prints = Array.from({ length: PRINTS }, () => print(18, "#4056f4"));
      const drifters = [...document.querySelectorAll<HTMLElement>("[data-depth]")];
      let step = 0;
      let last: { x: number; y: number } | null = null;
      let held: HTMLElement | null = null;
      let frame = 0;
      const release = () => {
        if (!held) return;
        held.style.translate = "";
        held.style.transform = "";
        held = null;
      };

      const move = (e: PointerEvent) => {
        frame = 0;
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        for (const el of drifters) {
          const depth = Number(el.dataset.depth);
          el.style.translate = `${(nx * depth).toFixed(1)}px ${(ny * depth * 0.7).toFixed(1)}px`;
        }

        const next = window.innerWidth >= 768 ? near(e.target, "[data-magnet],[data-tilt]") : null;
        if (next !== held) release();
        held = next;
        if (held) {
          const box = held.getBoundingClientRect();
          const rx = Math.max(-1, Math.min(1, (e.clientX - box.left - box.width / 2) / (box.width / 2)));
          const ry = Math.max(-1, Math.min(1, (e.clientY - box.top - box.height / 2) / (box.height / 2)));
          if (held.dataset.tilt) held.style.transform = `perspective(1000px) rotateX(${(-ry * 7).toFixed(2)}deg) rotateY(${(rx * 9).toFixed(2)}deg)`;
          else held.style.translate = `${(rx * 9).toFixed(1)}px ${(ry * 7).toFixed(1)}px`;
        }

        if (!last) last = { x: e.clientX, y: e.clientY };
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        if (Math.hypot(dx, dy) < STRIDE) return;
        const heading = Math.atan2(dy, dx);
        const side = step % 2 ? 8 : -8;
        const el = prints[step++ % PRINTS];
        el.style.color = colourAt(e.target);
        const at = `translate(${e.clientX - Math.sin(heading) * side - 9}px,${e.clientY + Math.cos(heading) * side - 9}px) rotate(${heading + Math.PI / 2}rad)`;
        el.getAnimations().forEach((a) => a.cancel());
        el.animate([{ opacity: 0, transform: `${at} scale(0.6)` }, { opacity: 0.55, offset: 0.2, transform: at }, { opacity: 0, transform: at }], { duration: 1100, easing: "ease-out" });
        last = { x: e.clientX, y: e.clientY };
      };
      window.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType !== "mouse") return;
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => move(e));
        },
        on,
      );
      document.documentElement.addEventListener("pointerleave", release, on);
      stop.signal.addEventListener("abort", () => cancelAnimationFrame(frame));
    }

    return () => {
      stop.abort();
      layer.replaceChildren();
    };
  }, []);

  return <div ref={host} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden" />;
}
