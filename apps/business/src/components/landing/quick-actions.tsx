"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useShop } from "@/components/landing/shop";
import { WhatsAppMark } from "@/components/landing/brand-marks";
import { chatHref, WhatsAppTag } from "@/components/landing/whatsapp-tag";
import { copy } from "@/config/business";
import { cn } from "@/lib/utils";

const q = copy.quick;

// Always within reach: on phones a bar with the main button and WhatsApp, on larger screens the WhatsApp collar tag.
// The bar waits until the top of the page has been passed, and steps aside where the page already offers the same button.
export function QuickActions() {
  const { name, type, picked } = useShop();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const watched = ["section[aria-labelledby=hero-title]", "section[aria-labelledby=closing-title]", "footer"].map((s) => document.querySelector(s)).filter((e): e is Element => e !== null);
    const inView = new Set<Element>();
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inView.add(entry.target);
        else inView.delete(entry.target);
      }
      setShown(inView.size === 0);
    });
    watched.forEach((e) => watch.observe(e));
    return () => watch.disconnect();
  }, []);

  const params = new URLSearchParams();
  if (name.trim()) params.set("name", name.trim());
  if (picked) params.set("type", type.code);
  const register = params.size ? `/register?${params}` : "/register";

  return (
    <>
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-18px_rgb(33_39_56/0.5)] backdrop-blur transition-transform duration-300 md:hidden",
          shown ? "translate-y-0" : "pointer-events-none translate-y-full",
        )}
        inert={!shown}
      >
        <Link href={register} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-petspots px-5 text-base font-semibold text-white">
          {q.cta}
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
        <a href={chatHref} target="_blank" rel="noopener noreferrer" aria-label={q.chatLabel} className="flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-white px-3.5 text-base font-semibold text-[#212738] ring-1 ring-line">
          <WhatsAppMark className="size-7" />
          {q.chatBar}
        </a>
      </div>

      <WhatsAppTag />
    </>
  );
}
