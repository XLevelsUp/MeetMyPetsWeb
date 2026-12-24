"use client";

import { BadgeCheck, Link2, Printer } from "lucide-react";
import Image from "next/image";

import { InstagramMark, WhatsAppMark } from "@/components/landing/brand-marks";
import { Paw } from "@/components/landing/doodles";
import { pageSlug, shopName, useShop } from "@/components/landing/shop";
import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

const c = copy.share;
const HOST = site.url.replace(/^https?:\/\//, "");
const GRID = [
  { pet: "puppy-tilt", tone: "bg-[#4056f4]" },
  { pet: "ragdoll", tone: "bg-zest" },
  { pet: "shih-tzu", tone: "bg-[#c3cdff]" },
  { pet: "husky", tone: "bg-zest" },
  { pet: "poodle-wave", tone: "bg-[#c3cdff]" },
  { pet: "beagle-jump", tone: "bg-[#4056f4]" },
];

function Place({ title, tilt, mark, children }: { title: string; tilt: string; mark: (className: string) => React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="group flex w-[82%] max-w-sm shrink-0 snap-center flex-col md:w-auto md:max-w-none">
      <div
        aria-hidden="true"
        className={cn("relative flex flex-1 flex-col rounded-[2rem] bg-white p-4 text-left text-[#212738] shadow-[0_30px_60px_-32px_rgb(60_40_0/0.7)] transition-[rotate,translate] duration-500 ease-[cubic-bezier(0.2,1.3,0.4,1)] group-hover:-translate-y-3 group-hover:rotate-0 lg:p-5", tilt)}
      >
        <span className="absolute -top-6 -right-3 z-10 rotate-12 rounded-full bg-white p-1 shadow-[0_12px_24px_-10px_rgb(33_39_56/0.6)] transition-transform duration-500 group-hover:rotate-0">
          {mark("size-14 md:size-12 lg:size-14")}
        </span>
        {children}
      </div>
      <h3 className="mt-6 flex items-center justify-center gap-2.5 font-heading text-lg font-semibold lg:text-xl">
        {mark("size-7 shrink-0")}
        {title}
      </h3>
    </li>
  );
}

const printer = (className: string) => (
  <span aria-hidden="true" className={cn("flex items-center justify-center rounded-full bg-petspots text-white", className)}>
    <Printer className="size-[55%]" />
  </span>
);

// One address, shown where it ends up: in a chat, on a profile and on the counter. Follows the visitor's shop name and trade.
export function SharePlaces() {
  const { name, type } = useShop();
  const shop = shopName(name);
  const slug = pageSlug(name);
  const link = (
    <span className="font-bold break-words text-[#3346d3] underline decoration-2 underline-offset-2 md:text-[13px] lg:text-[15px]">
      {HOST}/<wbr />
      <span className="inline-block max-w-full underline">{slug}</span>
    </span>
  );

  return (
    <>
      <p className="mx-auto mt-6 flex w-fit max-w-full items-center gap-3 rounded-[2rem] bg-[#212738] px-5 py-3.5 text-left font-heading text-[clamp(1rem,0.4rem+2.3vw,2rem)] leading-tight font-semibold text-white md:px-8 md:py-5">
        <Link2 className="size-[1.1em] shrink-0 text-zest" aria-hidden="true" />
        <span className="min-w-0 break-words">
          {HOST}/<wbr />
          <span key={slug} className="shop-swap inline-block max-w-full text-zest">
            {slug}
          </span>
        </span>
      </p>

      {/* Phones swipe through the three; from 768px they stand side by side. */}
      <ul tabIndex={0} aria-label={c.placesLabel} className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[9%] pt-9 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:gap-9 lg:px-6">
        <Place title={c.places[0]} tilt="-rotate-3" mark={(cls) => <WhatsAppMark className={cls} />}>
          <p className="-mx-4 -mt-4 flex items-center gap-2.5 rounded-t-[2rem] bg-[#075e54] px-4 py-3 text-white lg:-mx-5 lg:-mt-5 lg:px-5">
            <span className="flex size-8 items-center justify-center rounded-full bg-[#dfe4ff] font-heading text-sm font-semibold text-[#2a3bc4]">{c.customer.slice(0, 1)}</span>
            <span className="font-semibold">{c.customer}</span>
          </p>
          <div className="-mx-4 -mb-4 flex flex-1 flex-col justify-center gap-2.5 rounded-b-[2rem] bg-[#efeae2] p-4 text-[15px] leading-snug lg:-mx-5 lg:-mb-5 lg:p-5">
            <p className="max-w-[88%] self-start rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5">{c.ask}</p>
            <div className="max-w-[94%] self-end rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-2">
              <Image src={type.photo} alt="" width={640} height={400} sizes="300px" className="h-32 w-full rounded-xl object-cover object-[50%_30%]" />
              <p className="px-1.5 pt-2 pb-0.5">
                {c.reply} {link}
              </p>
            </div>
            <p className="max-w-[88%] self-start rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5">{c.thanks}</p>
          </div>
        </Place>

        <Place title={c.places[1]} tilt="rotate-2 md:translate-y-2" mark={(cls) => <InstagramMark className={cls} />}>
          <div className="flex items-center gap-3.5 p-1">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full text-white ring-4 ring-zest ring-offset-2 ring-offset-white transition-colors duration-700" style={{ backgroundColor: type.colour }}>
              <type.icon className="size-7" />
            </span>
            <p className="min-w-0">
              <span className="flex items-center gap-1.5 font-heading text-lg leading-tight font-semibold">
                <span className="truncate">{shop}</span>
                <BadgeCheck className="size-5 shrink-0 fill-[#4056f4] text-white" />
              </span>
              <span className="text-[15px] text-[#4d556b]">{type.label}</span>
            </p>
          </div>
          <p className="mt-3 text-[15px] leading-snug">
            {c.bio}
            <br />
            {link}
          </p>
          <div className="mt-4 grid flex-1 grid-cols-3 gap-1.5">
            {GRID.map(({ pet, tone }) => (
              <span key={pet} className={cn("relative min-h-24 overflow-hidden rounded-xl", tone)}>
                <Image src={`/photos/${pet}.webp`} alt="" fill sizes="110px" className="object-cover object-top pt-2" />
              </span>
            ))}
          </div>
        </Place>

        <Place title={c.places[2]} tilt="-rotate-1 md:rotate-3" mark={printer}>
          <div className="flex flex-1 flex-col items-center justify-between overflow-hidden rounded-3xl bg-petspots px-4 pt-6 text-center text-white">
            <div>
              <Paw className="mx-auto size-10 text-zest" />
              <p className="mt-2 line-clamp-2 font-heading text-2xl leading-tight font-semibold break-words">{shop}</p>
              <p className="mt-1.5 text-base">{c.poster}</p>
              <p className="mt-2.5 rounded-xl bg-white px-3 py-2 text-[15px] leading-tight font-bold break-words text-[#2a3bc4] md:text-[13px] lg:text-[15px]">
                {HOST}/<wbr />
                <span className="inline-block max-w-full">{slug}</span>
              </p>
            </div>
            <Image src="/photos/rabbit-peek.webp" alt="" width={958} height={1065} sizes="200px" className="mt-4 h-auto w-[62%] max-w-48" />
          </div>
        </Place>
      </ul>
    </>
  );
}
