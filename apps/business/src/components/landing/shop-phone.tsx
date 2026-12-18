"use client";

import { BadgeCheck, Lock, MapPin, MessageCircle, Phone, BatteryFull, Signal, Wifi } from "lucide-react";
import Image from "next/image";

import { pageSlug, shopName, useShop } from "@/components/landing/shop";
import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

export type PhonePart = "look" | "badge" | "contact" | "prices" | "hours" | "map";

const p = copy.phone;
const HOST = site.url.replace(/^https?:\/\//, "");

// The owner's page in miniature. `focus` lights one part and lets the rest step back. The colours are the example shop's, not PetSpots'.
export function ShopPhone({ focus = null, className }: { focus?: PhonePart | null; className?: string }) {
  const { name, type } = useShop();
  const Icon = type.icon;
  const zone = (part: PhonePart) => cn("transition-[opacity,scale] duration-300 ease-out", focus && (focus === part ? "scale-[1.04]" : "opacity-25"));

  return (
    <figure className={cn("mx-auto w-full max-w-[320px] text-left", className)}>
      <figcaption className="sr-only">{p.caption}</figcaption>
      <div
        aria-hidden="true"
        style={{ "--shop": type.colour } as React.CSSProperties}
        className="relative rounded-[3rem] bg-gradient-to-b from-[#3a4058] via-[#262b3f] to-[#3a4058] p-[0.6rem] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75),inset_0_0_0_1.5px_rgb(255_255_255/0.28),inset_0_0_0_4px_rgb(0_0_0/0.35)]"
      >
        <span className="absolute top-24 -left-[3px] h-8 w-[3px] rounded-l-sm bg-[#4a5070]" />
        <span className="absolute top-36 -left-[3px] h-14 w-[3px] rounded-l-sm bg-[#4a5070]" />
        <span className="absolute top-32 -right-[3px] h-20 w-[3px] rounded-r-sm bg-[#4a5070]" />
        <div className="relative overflow-hidden rounded-[2.45rem] bg-white text-[#212738]">
          <span className="absolute top-2 left-1/2 z-20 h-[1.3rem] w-[27%] -translate-x-1/2 rounded-full bg-[#0b0d14]" />
          <p className="flex items-center justify-between bg-[#f1f3fa] px-6 pt-2.5 text-[11px] font-semibold text-[#212738]">
            <span>9:41</span>
            <span className="flex items-center gap-1">
              <Signal className="size-3" strokeWidth={3} />
              <Wifi className="size-3" strokeWidth={3} />
              <BatteryFull className="size-4" strokeWidth={2.5} />
            </span>
          </p>
          <p className="flex items-center gap-1.5 bg-[#f1f3fa] px-5 pt-2 pb-2.5 text-[11px] text-[#646b7e]">
            <Lock className="size-3 shrink-0" />
            <span className="truncate">
              {HOST}/<span className="font-bold text-[#212738]">{pageSlug(name)}</span>
            </span>
          </p>
          <div className={zone("look")}>
            <div className="relative h-36 overflow-hidden bg-(--shop)">
              <Image key={type.code} src={type.photo} alt="" width={600} height={375} sizes="320px" className="shop-swap size-full object-cover" />
            </div>
            <span className="relative z-10 -mt-8 ml-4 flex size-16 items-center justify-center rounded-[1.1rem] border-4 border-white bg-(--shop) text-white transition-colors duration-700">
              <Icon key={type.code} className="shop-swap size-7" strokeWidth={1.75} />
            </span>
          </div>
          <div className="px-4 pb-5">
            <p className="mt-2 line-clamp-2 font-heading text-xl leading-tight font-semibold break-words">{shopName(name)}</p>
            <p className="mt-1 text-[12px] text-[#646b7e]">
              {type.label}, {p.place}
            </p>
            <div className={zone("badge")}>
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#eef0ff] px-2.5 py-1 text-[12px] font-bold text-[#3346d3]">
                <BadgeCheck className="size-3.5" />
                {p.verified}
              </p>
            </div>

            <div className={zone("contact")}>
              <div className="grid grid-cols-2 gap-2 pt-3">
                <span className="flex h-10 min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-[12px] sm:gap-1.5 sm:text-[13px] bg-(--shop) font-bold text-white transition-colors duration-700">
                  <MessageCircle className="size-4 shrink-0" />
                  {p.whatsapp}
                </span>
                <span className="flex h-10 min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-[12px] sm:gap-1.5 sm:text-[13px] border border-[#dfe3ee] font-bold">
                  <Phone className="size-4 shrink-0" />
                  {p.call}
                </span>
              </div>
            </div>

            <div className={zone("prices")}>
              <p className="pt-3.5 text-[12px] font-bold text-[#646b7e]">{p.prices}</p>
              <ul key={type.code} className="shop-swap mt-1">
                {type.services.map((s) => (
                  <li key={s.name} className="flex justify-between gap-3 border-b border-[#e7e9f0] py-1.5 text-[13px] last:border-b-0">
                    <span>{s.name}</span>
                    <span className="shrink-0 font-bold tabular-nums">{s.price}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={zone("hours")}>
              <p className="pt-2.5 text-[12px] font-bold text-[#646b7e]">{p.hours}</p>
              {p.hoursRows.map((h) => (
                <p key={h.day} className="mt-1 flex justify-between text-[13px]">
                  <span>{h.day}</span>
                  <span className="font-bold">{h.time}</span>
                </p>
              ))}
            </div>

            <div className={zone("map")}>
              <p className="pt-3 text-[12px] font-bold text-[#646b7e]">{p.find}</p>
              <div className="relative mt-1.5 h-16 overflow-hidden rounded-xl bg-[#dfe5f6]">
                <svg viewBox="0 0 260 64" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" fill="none" stroke="#fff" strokeLinecap="round">
                  <path d="M-10 46C60 40 90 18 150 22S230 44 280 30" strokeWidth="9" />
                  <path d="M58 -6 82 70M172 -6 160 70M222 -6 238 70" strokeWidth="5" />
                </svg>
                <MapPin className="absolute top-2.5 left-1/2 size-7 -translate-x-1/2 fill-(--shop) text-white transition-colors duration-700" />
              </div>
            </div>
          </div>
          <span className="mx-auto mb-2 block h-1 w-[36%] rounded-full bg-[#212738]/80" />
        </div>
      </div>
    </figure>
  );
}
