"use client";

import { Check, Link2, X } from "lucide-react";
import Image from "next/image";

import { pageSlug, useShop } from "@/components/landing/shop";
import { copy, site } from "@/config/business";

const p = copy.problem;
const HOST = site.url.replace(/^https?:\/\//, "");

// The same day twice: questions piling up without a page, then one link that answers them all. Nothing to tap or discover.
export function BeforeAfter() {
  const { name } = useShop();
  return (
    <div className="mt-10 grid grid-cols-1 gap-5 text-left md:grid-cols-2 lg:gap-8">
      <div className="relative flex flex-col overflow-hidden rounded-[2.5rem] bg-surface-subtle p-5 ring-1 ring-line md:p-7">
        <p className="flex items-center gap-2 self-start rounded-full bg-[#ffe1e6] py-1.5 pr-4 pl-2 text-base font-bold text-[#a3123a]">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#e8274b] text-white">
            <X className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
          {p.without}
        </p>
        <ul className="mt-6 flex flex-col gap-2.5 pr-[30%] sm:pr-[34%]">
          {p.messages.map((m) => (
            <li key={m} className="rise max-w-full self-start rounded-2xl rounded-bl-sm bg-surface px-4 py-2.5 text-[15px] leading-snug text-ink shadow-[0_8px_20px_-14px_rgb(10_16_60/0.5)] ring-1 ring-line">
              {m}
            </li>
          ))}
          <li className="rise mt-1 text-[15px] font-semibold text-[#c8173a]">{p.more}</li>
        </ul>
        <Image data-pet src="/photos/pug-curious.webp" alt={p.pugAlt} width={690} height={1150} sizes="(min-width: 768px) 200px, 34vw" className="absolute -right-2 -bottom-6 h-auto w-[34%] max-w-52" />
      </div>

      <div className="relative flex flex-col overflow-hidden rounded-[2.5rem] bg-petspots p-5 text-white md:p-7">
        <p className="flex items-center gap-2 self-start rounded-full bg-white py-1.5 pr-4 pl-2 text-base font-bold text-[#2a3bc4]">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#16a34a] text-white">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
          {p.with}
        </p>
        <div className="mt-6 flex flex-col gap-2.5 pr-[30%] text-[15px] leading-snug sm:pr-[34%]">
          <p className="rise self-start rounded-2xl rounded-bl-sm bg-white/15 px-4 py-2.5">{p.messages[0]}</p>
          <div className="rise self-end rounded-2xl rounded-br-sm bg-white p-3 text-[#212738]">
            <p>{p.reply}</p>
            <p className="mt-1.5 flex items-start gap-1.5 font-bold break-words text-[#3346d3]">
              <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                {HOST}/<wbr />
                {pageSlug(name)}
              </span>
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {p.answers.map((a) => (
                <li key={a} className="flex items-center gap-1 rounded-full bg-[#e3f6ea] px-2.5 py-1 text-[13px] font-bold text-[#11643a]">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                  {a}
                </li>
              ))}
            </ul>
          </div>
          <p className="rise self-start rounded-2xl rounded-bl-sm bg-white/15 px-4 py-2.5">{p.thanks}</p>
        </div>
        <Image data-pet src="/photos/shih-tzu.webp" alt={p.dogAlt} width={988} height={1233} sizes="(min-width: 768px) 200px, 34vw" className="absolute -right-2 -bottom-6 h-auto w-[34%] max-w-52" />
      </div>
    </div>
  );
}
