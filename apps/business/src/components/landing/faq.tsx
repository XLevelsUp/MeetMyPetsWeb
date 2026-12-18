"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

const f = copy.faq;

// The questions as tabs; the hamster and the cockatiel answer the chosen one in a speech bubble. Every answer stays in the page for readers and search.
export function Faq() {
  const [picked, setPicked] = useState(0);
  return (
    <>
      <div role="tablist" aria-label={f.title} className="mt-8 flex flex-wrap justify-center gap-2 md:gap-2.5">
        {f.items.map((item, i) => {
          const on = i === picked;
          return (
            <button
              key={item.q}
              id={`faq-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`faq-panel-${i}`}
              onClick={() => setPicked(i)}
              className={cn(
                "min-h-11 rounded-full px-4 py-2 text-left text-[15px] font-semibold transition-[background-color,color,scale] duration-200 hover:scale-[1.03] md:px-5 md:text-base",
                on ? "bg-petspots text-white shadow-[0_12px_26px_-14px_rgb(64_86_244/0.9)]" : "bg-surface text-ink ring-1 ring-line hover:ring-petspots",
              )}
            >
              {item.q}
            </button>
          );
        })}
      </div>

      <div className="mx-auto mt-8 grid max-w-4xl grid-cols-1 items-end gap-2 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-4">
        <Image data-pet src="/photos/hamster-cockatiel.webp" alt={f.imageAlt} width={1278} height={1070} sizes="(min-width: 768px) 320px, 60vw" className="order-last mx-auto h-auto w-[62%] md:order-first md:w-full" />
        <div className="relative md:mb-16">
          {f.items.map((item, i) => (
            <div
              key={item.q}
              id={`faq-panel-${i}`}
              role="tabpanel"
              aria-labelledby={`faq-tab-${i}`}
              hidden={i !== picked}
              className="faq-bubble relative rounded-[2rem] rounded-bl-md bg-surface p-6 text-left shadow-[0_24px_50px_-28px_rgb(10_16_60/0.55)] ring-1 ring-line md:p-8"
            >
              <p className="font-heading text-xl font-semibold text-ink md:text-2xl">{item.q}</p>
              <p className="mt-3 text-lg text-ink-muted">{item.a}</p>
              <span aria-hidden="true" className="absolute -bottom-3 left-1/2 size-6 -translate-x-1/2 rotate-45 bg-surface ring-1 ring-line [clip-path:polygon(100%_0,100%_100%,0_100%)] md:top-auto md:bottom-6 md:-left-3 md:translate-x-0" />
            </div>
          ))}
          <p className="mt-5 text-center text-base text-ink-muted md:text-left">
            {f.helpTitle}{" "}
            <a href={`mailto:${site.reportEmail}`} className="group inline-flex min-h-11 items-center gap-1 align-middle font-semibold text-petspots-text underline-offset-4 hover:underline">
              {f.helpCta}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          </p>
        </div>
      </div>
    </>
  );
}
