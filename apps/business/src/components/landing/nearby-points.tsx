"use client";

import { MapPin, Phone, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { copy } from "@/config/business";
import { cn } from "@/lib/utils";

const n = copy.nearby;
const ICONS = [Search, MapPin, Phone];

// The three points light up in turn so the eye follows them; pointing at one keeps it lit.
export function NearbyPoints() {
  const [lit, setLit] = useState(0);
  const held = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (!held.current) setLit((i) => (i + 1) % n.points.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  return (
    <ul className="mt-7 flex flex-col gap-3">
      {n.points.map((point, i) => {
        const Icon = ICONS[i];
        const on = i === lit;
        return (
          <li
            key={point.title}
            onPointerEnter={() => {
              held.current = true;
              setLit(i);
            }}
            onPointerLeave={() => {
              held.current = false;
            }}
            className={cn(
              "flex items-center gap-4 rounded-3xl p-3.5 pr-5 transition-[background-color,box-shadow,translate] duration-500 md:p-4",
              on ? "translate-x-1 bg-surface shadow-[0_18px_40px_-24px_rgb(10_16_60/0.6)] ring-2 ring-petspots" : "bg-surface/60 ring-1 ring-line",
            )}
          >
            <span className={cn("relative flex size-12 shrink-0 items-center justify-center rounded-2xl transition-colors duration-500", on ? "bg-petspots text-white" : "bg-[#eef0ff] text-petspots-text")}>
              <Icon className="size-6" aria-hidden="true" />
              <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-[#0d1233] text-[11px] font-bold text-white ring-2 ring-selected">{i + 1}</span>
            </span>
            <span>
              <span className="block font-heading text-lg font-semibold text-ink md:text-xl">{point.title}</span>
              <span className="block text-base text-ink-muted">{point.body}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
