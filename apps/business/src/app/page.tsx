import { ArrowRight, BadgeCheck, Clock, Crown, Eye, FileText, Lock, Mail, MapPin, Phone, Sparkles, Store } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import { CountDown } from "@/components/landing/count-down";
import { Ball, Bone, Paw, Sparks, Spot, Wave } from "@/components/landing/doodles";
import { FamilyHead, FamilyLink, FamilySteps } from "@/components/landing/family";
import { BeforeAfter } from "@/components/landing/before-after";
import { Compare } from "@/components/landing/compare";
import { Faq } from "@/components/landing/faq";
import { NearbyMap } from "@/components/landing/nearby";
import { NearbyPoints } from "@/components/landing/nearby-points";
import { PageTour } from "@/components/landing/page-tour";
import { QuickActions } from "@/components/landing/quick-actions";
import { Playful } from "@/components/landing/playful";
import { SharePlaces } from "@/components/landing/share-places";
import { ShopProvider } from "@/components/landing/shop";
import { ShopClaim } from "@/components/landing/shop-claim";
import { Trades } from "@/components/landing/trades";
import { SiteHeader } from "@/components/site-header";
import { copy, listed, site } from "@/config/business";
import { cn } from "@/lib/utils";
import { fetchVipCount, type VipCount } from "@/lib/vip-count";

// Rebuilt at most once a minute, so the number of VIP places stays current without slowing anyone down.
export const revalidate = 60;

const title = `${site.name}: a free web page for your pet business`;
export const metadata: Metadata = {
  title: { absolute: title },
  description: copy.home.lead,
  alternates: { canonical: "/" },
  robots: { index: listed, follow: listed },
  openGraph: { type: "website", url: "/", title, description: copy.home.lead, siteName: site.name },
};

// Each step acted out: hello, jumping with joy, proud.
const STEP_PETS = [
  { src: "/photos/poodle-wave.webp", width: 882, height: 1181, size: "h-[9.5rem] md:h-[17rem]", spot: "text-zest" },
  { src: "/photos/beagle-jump.webp", width: 822, height: 1001, size: "h-[9rem] mb-4 md:h-[16rem] md:mb-8", spot: "text-petspots" },
  { src: "/photos/husky.webp", width: 776, height: 1204, size: "h-[9.75rem] md:h-[17.5rem]", spot: "text-[#cdd6ff]" },
] as const;
const READY_ICONS = [MapPin, Clock, Phone];
// Below this, "already joined" would read as few rather than many, so the line waits.
const JOINED_FROM = 20;
const TRUST_ICONS = [BadgeCheck, Eye, Lock];
const STEP_TAGS = ["bg-[#eef0ff] text-[#2a3bc4]", "bg-[#e3f6ea] text-[#11643a]", "bg-petspots text-white"];
const wrap = "mx-auto w-full max-w-6xl px-5 md:px-8";

// Placed in the gaps beside the words, where there is room for them.
function Toys({ between = false }: { between?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden text-white/35 lg:block">
      <span data-depth="30" className="absolute top-[14%] left-[2%]">
        <Ball className="drift size-12" />
      </span>
      {between ? (
        <span data-depth="-40" className="absolute top-[7%] left-[47%]">
          <Bone className="drift w-16 rotate-[28deg] [animation-delay:-2s]" />
        </span>
      ) : null}
      <span data-depth="46" className="absolute top-[52%] left-[1.5%]">
        <Bone className="drift w-14 rotate-[-30deg] [animation-delay:-4s]" />
      </span>
      <span data-depth="-26" className="absolute top-[34%] right-[2%]">
        <Ball className="drift size-10 [animation-delay:-3s]" />
      </span>
    </div>
  );
}

function placesLeft(count: VipCount | null): string | null {
  if (!count || count.remaining === 0) return null;
  return count.remaining === 1 ? copy.vip.lastOne : copy.vip.left.replace("{n}", count.remaining.toLocaleString("en-IN"));
}

// The offer, dressed like the one on meetmypets.app: a shining card that glows a few times, then rests.
function VipCard({ count }: { count: VipCount | null }) {
  const full = count?.remaining === 0;
  const left = placesLeft(count);
  return (
    <div className="relative mt-7 max-w-xl self-start md:col-start-1 md:mt-8">
      <span aria-hidden="true" className="vip-halo absolute inset-0 -z-10 rounded-2xl bg-zest blur-lg" />
      <a href="#vip" className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-zest-soft to-zest-deep px-4 py-3.5 text-[#212738] shadow-[0_18px_40px_-18px_rgb(33_39_56/0.7)] md:px-5 md:py-4">
        <span aria-hidden="true" className="vip-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#212738] text-zest">
          <Crown className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[15px] leading-tight font-extrabold tracking-wide uppercase">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            {full ? copy.vip.full : copy.vip.title}
          </span>
          {full ? null : <span className="mt-1 block text-[15px] leading-snug">{left ? `${left}. ${copy.vip.hero}` : copy.vip.hero}</span>}
        </span>
        <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </a>
    </div>
  );
}

// The trades on a tape across the hero's edge. They are listed again further down, so screen readers skip it.
function Ribbon() {
  return (
    <div aria-hidden="true" className="relative mt-2 h-16 md:h-24 lg:h-28">
      <div className="absolute inset-x-[-3%] top-1/2 -translate-y-1/2 -rotate-2">
        <div className="absolute inset-x-0 top-1/2 h-40 bg-selected" />
        <div className="relative overflow-hidden bg-zest py-3 md:py-4">
          <p className="ribbon flex w-max items-center gap-6 font-heading text-xl font-semibold whitespace-nowrap text-[#212738] md:gap-8 md:text-3xl">
            {[...copy.home.trades, ...copy.home.trades, ...copy.home.trades].map((item, i) => (
              <span key={i} className="flex items-center gap-6 md:gap-8">
                {item}
                <span aria-hidden="true" className="block size-7 shrink-0 bg-[#212738] [mask:url(/photos/meetmypets-mark.webp)_center/contain_no-repeat] md:size-9" />
              </span>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

// The friends stand on the panel's left edge: the husky's tail runs off the picture there.
function VipSection({ count }: { count: VipCount | null }) {
  const v = copy.vip;
  const full = count?.remaining === 0;
  return (
    <section id="vip" aria-labelledby="vip-title" className="pb-6 md:pb-8">
      <div className={wrap}>
        <div className="relative grid grid-cols-1 overflow-hidden rounded-[2.5rem] bg-zest text-[#212738] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Paw className="absolute -top-8 -right-8 size-48 rotate-12 text-zest-deep" />
          <div className="relative order-last flex flex-col justify-end pt-8 md:order-first md:pt-10">
            {count && !full ? (
              <div className="px-6 pb-6 md:px-10">
                <p className="flex items-baseline gap-3">
                  <CountDown from={count.cap} to={count.remaining} className="font-heading text-7xl leading-none font-semibold tabular-nums lg:text-8xl" />
                  <span className="text-xl font-bold">{count.remaining === 1 ? v.unitOne : v.unit}</span>
                </p>
                {count.cap - count.remaining >= JOINED_FROM ? (
                  <p className="mt-2 flex items-center gap-2 text-base font-semibold">
                    <Paw className="size-5 shrink-0" />
                    {v.joined.replace("{n}", (count.cap - count.remaining).toLocaleString("en-IN"))}
                  </p>
                ) : null}
                <span aria-hidden="true" className="mt-4 block h-4 overflow-hidden rounded-full bg-[#212738]/15">
                  <span className="vip-fill block h-full rounded-full bg-[#212738]" style={{ width: `${Math.max(2, (count.remaining / count.cap) * 100)}%` }} />
                </span>
              </div>
            ) : null}
            <Image data-pet src="/photos/friends.webp" alt={v.imageAlt} width={1774} height={832} sizes="(min-width: 1024px) 640px, (min-width: 768px) 52vw, 96vw" className="h-auto w-full" />
          </div>
          <div className="relative px-6 pt-10 md:self-center md:py-14 md:pr-10 lg:pr-16">
            <h2 id="vip-title" className="font-heading text-display font-semibold text-balance">
              {full ? v.full : v.title}
            </h2>
            <p className="mt-4 text-lg">{v.body}</p>
            <Link href="/register" data-magnet className="group mt-7 inline-flex min-h-14 items-center gap-2 rounded-2xl bg-[#212738] px-7 text-lg font-semibold text-white transition-colors hover:bg-[#2c344a]">
              {v.cta}
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const year = new Date().getFullYear();
  const vip = await fetchVipCount();

  return (
    <ShopProvider>
      <Playful />
      <SiteHeader />

      <main id="main" className="flex-1 overflow-x-clip">
        {/* The ask: the shop's name is typed straight onto the little shop's sign. */}
        <section aria-labelledby="hero-title" data-paws="var(--color-zest)" className="relative isolate bg-petspots [&_:focus-visible]:outline-white">
          <Toys between />
          <div className={cn(wrap, "grid grid-cols-1 gap-x-6 pt-8 pb-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-10")}>
            <div className="md:self-end">
              <h1 id="hero-title" className="font-heading text-landing font-semibold text-balance text-white">
                <span className="sr-only">{copy.home.title}</span>
                <span aria-hidden="true">
                  {copy.home.title.split(" ").map((word, i) => (
                    <Fragment key={i}>
                      <span className="word inline-block" style={{ animationDelay: `${i * 70}ms` }}>
                        {word}
                      </span>{" "}
                    </Fragment>
                  ))}
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-white lg:text-xl">{copy.home.lead}</p>
            </div>
            <div className="relative mt-6 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:self-center">
              <div className="relative mx-auto w-full max-w-[21rem] md:max-w-[34rem]">
                <Spot className="absolute inset-x-[-4%] top-[4%] -z-10 h-[78%] w-[108%] text-[#dfe4ff]" />
                <ShopClaim />
              </div>
            </div>
            <VipCard count={vip} />
          </div>
          <Ribbon />
        </section>

        {/* Who is behind this, and how the two sides meet. */}
        <section id="meetmypets" aria-labelledby="family-title" className="relative bg-selected pt-14 md:pt-20">
          <div className={cn(wrap, "pb-10 text-center md:pb-12")}>
            <h2 id="family-title" className="mx-auto max-w-5xl font-heading text-display font-semibold text-balance text-ink">
              {/* Each sentence on its own line from tablets up */}
              {copy.family.title.split(/(?<=\.) /).map((line) => (
                <span key={line} className="md:block">
                  {line}{" "}
                </span>
              ))}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-balance text-ink-muted">{copy.family.body}</p>
            <FamilyHead />
            <h3 className="mt-14 font-heading text-2xl font-semibold text-ink md:text-3xl">{copy.family.howTitle}</h3>
            <FamilySteps />
            <FamilyLink />
          </div>
          <Wave flip className="text-canvas" />
        </section>

        {/* The problem and its fix, side by side: a day of questions, then one link. */}
        <section aria-labelledby="problem-title" className="relative pt-14 pb-10 md:pt-16 md:pb-12">
          <div className={cn(wrap, "text-center")}>
            <h2 id="problem-title" className="mx-auto max-w-3xl font-heading text-display font-semibold text-balance text-ink">
              {copy.problem.title}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-balance text-ink-muted">{copy.problem.lead}</p>
            <BeforeAfter />
          </div>
        </section>

        {/* The answer: what a page holds, beside the page itself. */}
        <section id="features" aria-labelledby="features-title" className="pb-10 md:pb-14">
          <div className={wrap}>
            <div data-paws="var(--color-zest)" className="relative overflow-hidden rounded-[2.5rem] bg-[#212738] px-6 py-8 text-white md:px-10 md:py-10 lg:px-14 lg:py-12 [&_:focus-visible]:outline-white">
              <PageTour />
            </div>
          </div>
        </section>
        <div className="bg-canvas">
          <Wave flip className="text-zest" />
        </div>
        <section aria-labelledby="share-title" data-paws="#212738" className="overflow-x-clip bg-zest pt-4 pb-6 text-[#212738] [&_:focus-visible]:outline-[#212738]">
          <div className={cn(wrap, "text-center")}>
            <h2 id="share-title" className="mx-auto max-w-3xl font-heading text-display font-semibold text-balance">
              {copy.share.title}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-lg text-balance">{copy.share.body}</p>
            <SharePlaces />
          </div>
        </section>

        <Trades />

        {/* Being found: the shop at the centre of pet parents nearby. */}
        <section aria-labelledby="nearby-title" className="bg-selected pt-4 pb-10 md:pb-12">
          <div className={cn(wrap, "grid grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16")}>
            <div>
              <h2 id="nearby-title" className="font-heading text-display font-semibold text-balance text-ink">
                {copy.nearby.title}
              </h2>
              <p className="mt-4 text-lg text-ink">
                {copy.nearby.body} <mark className="marker rounded-sm px-1 font-semibold text-ink">{copy.nearby.bodyMark}</mark>
              </p>
              <NearbyPoints />
            </div>
            <div className="relative pb-10 md:pb-14">
              <NearbyMap />
              <Image data-pet src="/photos/puppy-kitten.webp" alt={copy.nearby.imageAlt} width={1064} height={1132} sizes="(min-width: 768px) 200px, 40vw" className="absolute -bottom-2 -left-4 h-auto w-[34%] max-w-52 md:-left-8" />
            </div>
          </div>
        </section>
        <div className="bg-selected">
          <Wave className="text-canvas" />
        </div>

        <Compare />

        <section id="how-it-works" aria-labelledby="steps-title" className="pt-8 pb-10 md:pt-10 md:pb-12">
          <div className={wrap}>
            <h2 id="steps-title" className="text-center font-heading text-display font-semibold text-balance text-ink">
              {copy.steps.title}
            </h2>
            <div className="relative mt-6 md:mt-8">
              <svg viewBox="0 0 900 120" preserveAspectRatio="none" aria-hidden="true" className="absolute top-40 left-[16.6%] hidden h-24 w-[66.8%] overflow-visible text-petspots-text md:block">
                <path d="M0 60C120 -30 320 -10 450 60s330 90 450 0" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="2 16" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              <ol className="relative mx-auto grid max-w-md grid-cols-1 gap-5 md:max-w-none md:grid-cols-3 md:gap-8">
                {copy.steps.items.map((s, i) => {
                  const pet = STEP_PETS[i];
                  return (
                    <li key={s.title} className="rise flex items-center gap-4 text-left md:flex-col md:gap-0 md:text-center">
                      <div className="relative flex h-40 w-36 shrink-0 items-end justify-center md:h-72 md:w-full md:max-w-72">
                        <Spot shape={(i % 3) as 0 | 1 | 2} className={cn("absolute inset-x-0 bottom-0 h-32 w-full md:h-60", pet.spot)} />
                        <Image data-pet src={pet.src} alt={s.imageAlt} width={pet.width} height={pet.height} sizes="260px" className={cn("relative w-auto", pet.size)} />
                        <span aria-hidden="true" className="absolute top-1 left-0 flex size-10 -rotate-6 items-center justify-center rounded-full bg-[#212738] font-heading text-lg font-semibold text-white ring-4 ring-canvas md:top-4 md:left-2 md:size-14 md:text-2xl">
                          {i + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                      <span className={cn("inline-flex items-center md:mt-6 gap-1.5 rounded-full px-3 py-1 text-sm font-bold", STEP_TAGS[i])}>
                        {i === 1 ? <span className="size-2 animate-pulse rounded-full bg-current" aria-hidden="true" /> : null}
                        {i === 2 ? <BadgeCheck className="size-4" aria-hidden="true" /> : null}
                        {s.tag}
                      </span>
                      <h3 className="mt-2 font-heading text-2xl font-semibold text-ink">{s.title}</h3>
                      <p className="mt-1 max-w-xs text-lg text-ink-muted">{s.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
            <ul className="mt-9 flex flex-wrap items-center justify-center gap-2">
              <li className="mr-1 text-base font-semibold text-ink">{copy.steps.readyLabel}</li>
              {copy.steps.ready.map((item, i) => {
                const Icon = READY_ICONS[i];
                return (
                  <li key={item} className="flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[15px] font-semibold text-ink ring-1 ring-line">
                    <Icon className="size-4 text-petspots-text" aria-hidden="true" />
                    {item}
                  </li>
                );
              })}
              <li className="flex items-center gap-1.5 rounded-full border border-dashed border-line px-3.5 py-2 text-[15px] font-semibold text-ink-muted">
                <FileText className="size-4" aria-hidden="true" />
                {copy.steps.optional}
              </li>
            </ul>
          </div>
        </section>

        <VipSection count={vip} />

        <div className="bg-canvas">
          <Wave className="text-[#212738]" />
        </div>
        <section aria-labelledby="trust-title" data-paws="var(--color-zest)" className="bg-[#212738] pt-4 pb-12 text-white md:pb-14">
          <div className={cn(wrap, "grid grid-cols-1 items-center gap-14 md:grid-cols-2 lg:gap-20")}>
            <div className="relative mx-auto w-full max-w-[32rem]">
              <Spot shape={2} className="absolute inset-x-0 top-[2%] h-[92%] w-full text-petspots" />
              <Image data-pet src="/photos/beagle-ragdoll.webp" alt={copy.trust.imageAlt} width={1084} height={987} sizes="(min-width: 768px) 460px, 84vw" className="relative mx-auto h-auto w-[88%]" />
              <p aria-hidden="true" className="absolute top-[3%] right-0 flex rotate-6 items-center gap-2 rounded-full bg-white py-2.5 pr-5 pl-3 font-heading text-xl font-semibold text-[#4056f4] shadow-layer">
                <BadgeCheck className="size-7 fill-[#4056f4] text-white" />
                {copy.trust.badge}
              </p>
              {/* What a pet owner sees: the listing with its badge. */}
              <div aria-hidden="true" className="absolute bottom-[4%] left-0 flex -rotate-3 items-center gap-3 rounded-2xl bg-white p-3 pr-5 text-[#212738] shadow-[0_20px_40px_-18px_rgb(0_0_0/0.6)]">
                <span className="flex size-11 items-center justify-center rounded-xl bg-petspots text-white">
                  <Store className="size-5" />
                </span>
                <span>
                  <span className="flex items-center gap-1.5 font-heading text-lg leading-tight font-semibold">
                    {copy.trust.listing}
                    <BadgeCheck className="size-5 fill-[#4056f4] text-white" />
                  </span>
                  <span className="text-[13px] font-semibold text-[#11643a]">{copy.trust.listingNote}</span>
                </span>
              </div>
            </div>
            <div>
              <h2 id="trust-title" className="font-heading text-display font-semibold text-balance">
                {copy.trust.title}
              </h2>
              <p className="mt-4 text-lg text-[#dfe4ff]">
                {copy.trust.lead} <mark className="marker rounded-sm px-1 font-semibold text-[#212738]">{copy.trust.leadMark}</mark>
              </p>
              <ul className="mt-7 flex flex-col gap-3">
                {copy.trust.items.map((t, i) => {
                  const Icon = TRUST_ICONS[i];
                  return (
                    <li key={t.title} className="flex items-center gap-4 rounded-3xl bg-white/8 p-3.5 pr-5 ring-1 ring-white/10 md:p-4">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-zest text-[#212738]">
                        <Icon className="size-6" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-heading text-lg font-semibold md:text-xl">{t.title}</span>
                        <span className="block text-base text-[#c6cdf2]">{t.body}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* The questions as tabs, answered by the two pets in a speech bubble. */}
        <section id="faq" aria-labelledby="faq-title" className="pt-12 pb-10 text-center md:pt-16 md:pb-14">
          <div className={wrap}>
            <h2 id="faq-title" className="font-heading text-display font-semibold text-balance text-ink">
              {copy.faq.title}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-lg text-ink-muted">{copy.faq.lead}</p>
            <Faq />
          </div>
        </section>

        <div className="bg-canvas">
          <Wave flip className="text-petspots" />
        </div>
        <section aria-labelledby="closing-title" data-paws="var(--color-zest)" className="relative isolate bg-petspots pt-2 text-white [&_:focus-visible]:outline-white">
          <Toys />
          <div className={cn(wrap, "flex flex-col items-center text-center")}>
            <div className="relative">
              <Sparks className="absolute -top-9 left-4 hidden size-14 -rotate-12 text-zest md:block" />
              <h2 id="closing-title" className="max-w-3xl font-heading text-landing font-semibold text-balance">
                {copy.closing.title}
              </h2>
            </div>
            <p className="mt-5 text-xl">{copy.closing.lead}</p>
            <Link
              href="/register"
              data-magnet
              className="group mt-8 inline-flex min-h-16 items-center gap-2 rounded-2xl bg-white px-8 text-xl font-semibold text-[#2a3bc4] transition-colors hover:bg-[#e8ebff]"
            >
              {copy.closing.cta}
              <ArrowRight className="size-6 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Image data-pet src="/photos/pet-group.webp" alt={copy.closing.imageAlt} width={1627} height={637} sizes="(min-width: 1152px) 1060px, 96vw" className="rise mt-8 h-auto w-full max-w-[66rem]" />
          </div>
        </section>
      </main>

      <QuickActions />

      <footer className="bg-[#212738] text-[#c6cdf2]">
        <div className={cn(wrap, "flex flex-col gap-4 py-8 text-sm md:flex-row md:items-center md:justify-between")}>
          <p>{copy.footer.rights.replace("{year}", String(year))}</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5">
            <a href={`mailto:${site.reportEmail}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:text-white">
              <Mail className="size-4" aria-hidden="true" />
              {site.reportEmail}
            </a>
            <a href={site.privacyUrl} className="inline-flex min-h-11 items-center font-semibold hover:text-white">
              {copy.footer.privacy}
            </a>
            <a href={site.termsUrl} className="inline-flex min-h-11 items-center font-semibold hover:text-white">
              {copy.footer.terms}
            </a>
            <a href={site.appUrl} className="inline-flex min-h-11 items-center font-semibold hover:text-white">
              {copy.footer.app}
            </a>
          </nav>
        </div>
      </footer>
    </ShopProvider>
  );
}
