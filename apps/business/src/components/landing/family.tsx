import { ArrowUpRight, Heart, Phone, Search, Store } from "lucide-react";
import Image from "next/image";

import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

const f = copy.family;

// The two members of the family side by side, joined by a heart: who each one is for.
export function FamilyHead() {
  return (
    <div className="relative mx-auto mt-24 grid max-w-3xl lg:mt-8 grid-cols-1 items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-0">
      {/* A pet for each side: beside the cards where there is room, otherwise one peeking over the first card. */}
      <Image data-pet src="/photos/ragdoll.webp" alt={f.catAlt} width={988} height={1248} sizes="190px" className="absolute right-full bottom-0 mr-4 hidden h-60 w-auto lg:block" />
      <Image data-pet src="/photos/puppy-tilt.webp" alt={f.puppyAlt} width={799} height={1193} sizes="170px" className="absolute bottom-0 left-full ml-4 hidden h-60 w-auto lg:block" />
      <Image data-pet src="/photos/rabbit-peek.webp" alt={f.rabbitAlt} width={958} height={1065} sizes="130px" className="absolute -top-[5.4rem] right-6 z-0 h-auto w-28 lg:hidden" />
      <div className="relative z-10 flex items-center gap-4 md:gap-3 lg:gap-4 rounded-[2rem] bg-surface p-4 text-left shadow-[0_20px_44px_-28px_rgb(33_39_56/0.5)] ring-1 ring-line md:p-4 lg:p-5">
        <Image src="/photos/meetmypets-mark.webp" alt="" width={128} height={128} className="size-14 shrink-0 lg:size-16" />
        <div className="min-w-0">
          <Image src="/photos/meetmypets-wordmark.webp" alt="MeetMyPets" width={425} height={72} className="h-6 w-auto md:h-7" />
          <p className="mt-1.5 text-base font-semibold md:text-[15px] lg:text-base text-ink">{f.parents}</p>
          <p className="text-sm text-ink-muted">{f.parentsKind}</p>
        </div>
      </div>

      <div aria-hidden="true" className="flex items-center justify-center md:px-1">
        <span className="h-6 w-0.5 bg-line md:h-0.5 md:w-6" />
        <span className="heart-beat flex size-12 items-center justify-center rounded-full bg-[#ff5470] text-white shadow-[0_12px_26px_-12px_rgb(255_84_112/0.9)]">
          <Heart className="size-6 fill-current" />
        </span>
        <span className="h-6 w-0.5 bg-line md:h-0.5 md:w-6" />
      </div>

      <div className="relative z-10 flex items-center gap-4 md:gap-3 lg:gap-4 rounded-[2rem] bg-petspots p-4 text-left text-white shadow-[0_20px_44px_-24px_rgb(64_86_244/0.8)] md:p-4 lg:p-5">
        <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white lg:size-16">
          <span className="size-10 bg-petspots [mask:url(/petspots-logo.png)_center/contain_no-repeat] lg:size-11" />
        </span>
        <div className="min-w-0">
          <p className="font-heading text-2xl leading-none font-semibold md:text-[1.7rem]">PetSpots</p>
          <p className="mt-1.5 text-base font-semibold md:text-[15px] lg:text-base">{f.you}</p>
          <p className="text-sm text-[#dfe4ff]">{f.youKind}</p>
        </div>
      </div>
    </div>
  );
}

// The colour each step's ring pulses in, one after another, so the eye follows the path.
const RINGS = ["text-[#ff5470]", "text-zest-deep", "text-petspots", "text-[#212738]"];

// The way a pet parent reaches the shop: four round signs joined by a dotted path that flows from the first to the last.
export function FamilySteps() {
  const signs = [
    <span key="app" className="flex size-full items-center justify-center rounded-full bg-surface ring-1 ring-line">
      <Image src="/photos/meetmypets-mark.webp" alt="" width={128} height={128} className="size-10 md:size-14" />
    </span>,
    <span key="search" className="flex size-full items-center justify-center rounded-full bg-zest text-[#212738]">
      <Search className="size-8 md:size-11" strokeWidth={2.25} />
    </span>,
    <span key="page" className="flex size-full items-center justify-center rounded-full bg-petspots text-white">
      <Store className="size-8 md:size-11" strokeWidth={2.25} />
    </span>,
    <span key="contact" className="flex size-full items-center justify-center rounded-full bg-[#212738] text-zest">
      <Phone className="size-8 md:size-11" strokeWidth={2.25} />
    </span>,
  ];
  return (
    <ol className="relative mx-auto mt-8 grid max-w-md grid-cols-1 gap-5 md:max-w-none md:grid-cols-4 md:gap-4 lg:gap-6">
      <svg viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true" className="absolute top-12 left-[12.5%] hidden h-10 w-3/4 overflow-visible text-petspots-text md:block">
        <path d="M0 20C67 -6 133 -6 200 20s133 26 200 0s133 -26 200 0" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="2 14" strokeLinecap="round" className="march" vectorEffect="non-scaling-stroke" />
      </svg>
      {f.steps.map((s, i) => (
        <li key={s.title} className="rise relative flex items-center gap-4 text-left md:flex-col md:gap-0 md:text-center">
          <span aria-hidden="true" className="step-pop relative size-20 shrink-0 transition-transform md:size-28 duration-300 hover:-translate-y-1 hover:rotate-3">
            <span className={cn("step-ring absolute inset-0 rounded-full bg-current", RINGS[i])} style={{ animationDelay: `${i * 1.2}s` }} />
            <span className="relative block size-full">{signs[i]}</span>
            <span className="absolute -top-1 -left-1 flex size-8 md:size-9 items-center justify-center rounded-full bg-[#212738] font-heading text-lg font-semibold text-white ring-4 ring-selected">{i + 1}</span>
          </span>
          <span className="min-w-0">
            <h4 className="font-heading text-xl font-semibold text-balance text-ink md:mt-5 md:text-lg lg:text-xl">{s.title}</h4>
          <p className="mt-1 max-w-72 text-base text-balance text-ink-muted md:mt-1.5">{s.body}</p>
          </span>
        </li>
      ))}
    </ol>
  );
}

// For anyone who wants to know the app their customers use.
export function FamilyLink() {
  return (
    <a
      href={site.appUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-magnet
      className="group mt-10 inline-flex min-h-14 items-center gap-3 rounded-full bg-surface py-2 pr-6 pl-2 text-lg font-semibold text-ink shadow-[0_16px_34px_-20px_rgb(33_39_56/0.6)] ring-1 ring-line hover:ring-petspots"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-[#fff1ec]">
        <Image src="/photos/meetmypets-mark.webp" alt="" width={128} height={128} className="size-7" />
      </span>
      {f.cta}
      <ArrowUpRight className="size-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
      <span className="sr-only">{f.ctaNewTab}</span>
    </a>
  );
}
