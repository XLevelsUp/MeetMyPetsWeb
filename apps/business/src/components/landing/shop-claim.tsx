"use client";

import { ArrowRight, PencilLine } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Paw } from "@/components/landing/doodles";
import { pageSlug, useShop } from "@/components/landing/shop";
import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

const h = copy.home;
const HOST = site.url.replace(/^https?:\/\//, "");
const COLOURS = ["var(--color-zest)", "#ffffff", "#9aa8ff", "#ff8fa3", "#7ee0b5"];

// One line on the sign, as big as fits. Sizes are in cqw, so they follow the picture at any width; capitals count wider.
function signSize(text: string): string {
  const length = Math.max([...text].reduce((sum, c) => sum + (/[A-Z]/.test(c) ? 1.3 : 1), 0), 1);
  return `${Math.min(10.5, 165 / length).toFixed(2)}cqw`;
}

// A short, one-off celebration when the shop opens; hidden for people who prefer less motion.
function Confetti() {
  return (
    <div aria-hidden="true" className="confetti pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 30 }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 block h-3 w-2 rounded-[2px]"
          style={
            {
              left: `${(i * 37) % 100}%`,
              backgroundColor: COLOURS[i % COLOURS.length],
              animation: `confetti-fall ${2 + (i % 5) * 0.3}s ease-in ${(i % 9) * 0.1}s 1 both`,
              "--drift": `${((i * 53) % 120) - 60}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

// The little shop run by pets. Its sign is where the name is typed; a moment after typing stops, the shop opens.
export function ShopClaim() {
  const router = useRouter();
  const { name, setName, type, picked } = useShop();
  const typed = name.trim();
  const [opened, setOpened] = useState("");
  const [party, setParty] = useState(0);

  useEffect(() => {
    if (typed.length < 2 || typed === opened) return;
    const timer = setTimeout(() => {
      setOpened(typed);
      setParty((n) => n + 1);
    }, 900);
    return () => clearTimeout(timer);
  }, [typed, opened]);

  function claim(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (typed) params.set("name", typed);
    if (picked) params.set("type", type.code);
    const query = params.toString();
    router.push(query ? `/register?${query}` : "/register");
  }

  const open = opened !== "" && typed.length >= 2;

  return (
    <form onSubmit={claim}>
      <div className="relative">
        <div data-pet data-tilt="true" className="hero-shop">
          <Image src="/photos/hero-shop.webp" alt={h.imageAlt} width={1063} height={1184} priority sizes="(min-width: 1024px) 560px, (min-width: 768px) 46vw, 304px" className="h-auto w-full" />
        </div>

        {/* The sign is the name box. It sits outside the hopping picture so typing never moves. */}
        <div className="@container absolute top-[10.9%] left-[18.63%] flex h-[9.97%] w-[72.06%] items-center px-[2%]">
          <label htmlFor="shop-name" className="sr-only">
            {h.nameLabel}
          </label>
          <input
            id="shop-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoComplete="organization"
            placeholder={h.sign}
            style={{ fontSize: signSize(typed || h.sign) }}
            className="absolute inset-x-[2%] -inset-y-2 min-w-0 rounded-[0.4rem] bg-transparent text-center font-heading leading-none font-semibold text-[#0d1233] caret-[#4056f4] outline-none placeholder:text-[#7a8196] focus:bg-[#4056f4]/8"
          />
        </div>
        {typed ? null : (
          <span aria-hidden="true" className="tap-me pointer-events-none absolute top-[2%] left-[4%] flex items-center gap-1.5 rounded-full bg-zest px-3 py-1.5 text-sm font-bold text-[#0d1233] shadow-[0_10px_24px_-10px_rgb(10_16_60/0.7)] md:text-base">
            <PencilLine className="size-4" />
            {h.tapSign}
          </span>
        )}

        {open ? (
          <>
            <span key={`tag-${party}`} aria-hidden="true" className="open-tag pointer-events-none absolute top-[30.5%] left-[20%] flex origin-top flex-col items-center">
              <span className="h-[1.1rem] w-0.5 bg-[#0d1233]" />
              <span className="flex items-center gap-1 rounded-lg border-2 border-[#0d1233] bg-zest px-2 py-1 font-heading text-sm font-bold text-[#0d1233] md:text-lg">
                <Paw className="size-4 md:size-5" />
                {h.openTag}
              </span>
            </span>
            <span key={`say-${party}`} aria-hidden="true" className="chip pointer-events-none absolute top-[24%] right-[-2%] max-w-[46%] rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm leading-snug font-bold text-[#0d1233] shadow-[0_14px_30px_-12px_rgb(10_16_60/0.6)] md:text-base">
              {h.opened.replace("{name}", opened)}
            </span>
          </>
        ) : null}
        {party > 0 ? <Confetti key={party} /> : null}
      </div>

      <p aria-live="polite" className="sr-only">
        {open ? h.opened.replace("{name}", opened) : ""}
      </p>

      <div className="relative mt-4 flex flex-col items-center gap-2.5 text-center">
        <button
          type="submit"
          data-magnet
          className="group inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-zest px-8 text-lg font-bold text-[#0d1233] shadow-[0_20px_40px_-20px_rgb(10_16_60/0.8)] hover:bg-zest-soft"
        >
          {h.primaryCta}
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
        <p className="text-[15px] break-words text-white">
          {HOST}/<wbr />
          <span className={cn("font-bold", typed && "underline decoration-zest decoration-2 underline-offset-4")}>{pageSlug(typed)}</span>
        </p>
      </div>
    </form>
  );
}
