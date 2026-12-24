"use client";

import { BadgeCheck, Clock, IndianRupee, MapPin, MessageCircle, Palette, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Spot } from "@/components/landing/doodles";
import { SHOP_TYPES, useShop } from "@/components/landing/shop";
import { ShopPhone, type PhonePart } from "@/components/landing/shop-phone";
import { copy } from "@/config/business";
import { cn } from "@/lib/utils";

const t = copy.tour;
const ICONS: Record<PhonePart, LucideIcon> = { look: Palette, badge: BadgeCheck, contact: MessageCircle, prices: IndianRupee, hours: Clock, map: MapPin };

// What a page holds, beside the page itself. Pointing at or choosing a feature lights up that part of the phone.
export function PageTour() {
  const { type, pick } = useShop();
  const [focus, setFocus] = useState<PhonePart | null>(null);

  return (
    <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,1fr)_290px] lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-12 min-[106rem]:grid-cols-[minmax(0,1fr)_320px] min-[106rem]:gap-14">
      <div>
        <h2 id="features-title" className="font-heading text-display font-semibold text-balance lg:text-[2.6rem] min-[106rem]:text-display">
          {t.title}
        </h2>
        <p className="mt-3 text-lg text-[#c6cdf2]">{t.lead}</p>

        <ul className="mt-7 grid grid-cols-2 gap-2.5 md:gap-3">
          {t.items.map((item) => {
            const Icon = ICONS[item.part];
            const on = focus === item.part;
            return (
              <li key={item.part}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFocus(on ? null : item.part)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setFocus(item.part)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && setFocus(null)}
                  className={cn("flex size-full flex-col items-start gap-2 rounded-2xl p-2.5 text-left lg:flex-row lg:items-center lg:gap-3 transition-colors duration-200 md:p-3", on ? "bg-white text-[#212738]" : "bg-white/8 text-white hover:bg-white/12")}
                >
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors", on ? "bg-petspots text-white" : "bg-zest text-[#212738]")}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-heading text-base leading-tight font-semibold md:text-lg">{item.title}</span>
                    <span className={cn("mt-0.5 hidden text-sm lg:block", on ? "text-[#4d556b]" : "text-[#aab3e6]")}>{item.body}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <fieldset className="mt-6 flex flex-wrap items-center gap-2">
          <legend className="float-left mr-1 text-base font-semibold text-[#c6cdf2]">{t.typeLabel}</legend>
          {SHOP_TYPES.map((s) => {
            const active = s.code === type.code;
            return (
              <button
                key={s.code}
                type="button"
                aria-pressed={active}
                onClick={() => pick(s)}
                className={cn("inline-flex min-h-11 items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-[15px] font-semibold transition-colors", active ? "bg-zest text-[#212738]" : "bg-white/10 text-white hover:bg-white/15")}
              >
                <Image src={s.photo} alt="" width={64} height={64} className="size-8 rounded-full object-cover" />
                {s.label}
              </button>
            );
          })}
        </fieldset>
      </div>

      <div className="relative isolate mx-auto w-full max-w-[300px] md:max-w-none">
        <span className="absolute inset-x-[-12%] top-[10%] -z-10 hidden h-[80%] transition-colors duration-700 md:block" style={{ color: type.colour }}>
          <Spot shape={1} className="size-full" />
        </span>
        <div data-tilt="true">
          <ShopPhone focus={focus} className="max-w-none lg:[zoom:0.86] min-[106rem]:[zoom:1]" />
        </div>
      </div>
    </div>
  );
}
