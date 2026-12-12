import { ArrowLeft, CalendarDays, Heart, IndianRupee, PawPrint } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  DonateButton,
  FundraiserMedia,
  FundraiserTag,
  PawTrail,
} from "@/components/fundraiser/fundraiser-progress";
import { FundraiserStory } from "@/components/fundraiser/fundraiser-story";
import { site } from "@/config/site";
import { absoluteUrl } from "@/lib/blog-utils";
import { docBlocks } from "@/lib/blog-content";
import { formatInr, getLiveFundraiser, percentRaised } from "@/lib/fundraiser";

// ISR: the admin expires the "fundraiser" tag on every change; 5 minutes is the fallback.
export const revalidate = 300;

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
// Server-rendered, so pinned to India time rather than the server's own zone.
const UPDATED = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export async function generateMetadata(): Promise<Metadata> {
  const campaign = await getLiveFundraiser();
  if (!campaign) return { title: "Fundraiser", robots: { index: false, follow: true } };

  const url = `${site.url}/fundraiser/`;
  const image = campaign.shareImage ? absoluteUrl(campaign.shareImage, site.url) : undefined;
  return {
    title: campaign.title,
    description: campaign.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title: campaign.title,
      description: campaign.summary,
      url,
      siteName: site.name,
      ...(image ? { images: [{ url: image, alt: campaign.shareImageAlt ?? campaign.title }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      site: site.twitter,
      title: campaign.title,
      description: campaign.summary,
      ...(image ? { images: [image] } : {}),
    },
  };
}

// Pet-friendly layout: polaroid photo, a donate card the mascot peeks over, paw-print story, a cat to say thanks.
export default async function FundraiserPage() {
  const campaign = await getLiveFundraiser();
  if (!campaign) notFound();

  const hasStory = docBlocks(campaign.content).length > 0;
  const pct = percentRaised(campaign.raisedAmount, campaign.goalAmount);

  return (
    <div className="relative [overflow-wrap:anywhere]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem]"
        style={{
          background:
            "radial-gradient(42rem 24rem at 12% 8%, var(--brand-soft), transparent 70%), radial-gradient(36rem 22rem at 92% 28%, var(--trust-soft), transparent 70%)",
        }}
      />

      <div className="section-shell pt-6 pb-14 sm:pt-8 md:pb-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-brand-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Home
        </Link>

        {/* Photo frame follows the upload standards: 4:5 phone, 4:3 tablet, 16:9 desktop; side by side only from lg. */}
        <div className="mt-6 grid grid-cols-1 items-center gap-10 md:mt-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-14">
          {/* Polaroid with a heart sticker; straightens on hover. */}
          <div className="relative mx-auto w-full max-w-sm md:max-w-xl lg:max-w-none">
            <div className="-rotate-2 rounded-[1.75rem] bg-white p-3 pb-4 shadow-float ring-1 ring-border/60 transition-transform duration-300 motion-safe:hover:rotate-0">
              <FundraiserMedia
                media={campaign.media}
                priority
                sizes="(min-width: 1024px) 640px, (min-width: 768px) 576px, 384px"
                className="aspect-[4/5] rounded-[1.25rem] md:aspect-[4/3] lg:aspect-video"
              />
              <p className="mt-3 flex items-center justify-center gap-1.5 font-heading text-sm font-bold text-ink-soft">
                <PawPrint className="size-4 text-brand" aria-hidden="true" />
                {campaign.photoCaption}
              </p>
            </div>
            <span className="absolute -top-4 -right-2 grid size-20 rotate-6 place-items-center rounded-full bg-brand text-center text-white shadow-lift ring-4 ring-white sm:size-24">
              <span className="flex flex-col items-center leading-none">
                <Heart className="size-4 fill-white" aria-hidden="true" />
                <span className="mt-1 font-heading text-lg font-bold sm:text-xl">{pct}%</span>
                <span className="text-[10px] font-semibold uppercase">there!</span>
              </span>
            </span>
          </div>

          <div className="min-w-0">
            <FundraiserTag cause={campaign.cause} />
            <h1 className="mt-3 font-heading text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] leading-tight font-bold tracking-tight text-balance text-ink">
              {campaign.title}
            </h1>
            <p className="mt-3 leading-relaxed text-ink-soft md:text-lg">{campaign.summary}</p>

            {/* Donate card; the mascot's paws rest on its top edge. */}
            <div className="relative mt-14 rounded-3xl border border-border/80 bg-card p-5 shadow-float sm:p-6">
              <span aria-hidden="true" className="pointer-events-none absolute -top-[54px] right-6 h-[58px] w-[104px]">
                <Image src="/MMP Dog 01.webp" alt="" fill sizes="104px" className="object-contain object-bottom" />
              </span>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm text-ink-soft tabular-nums">
                  <span className="font-heading text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    {formatInr(campaign.raisedAmount)}
                  </span>
                  raised of <span className="font-semibold text-ink">{formatInr(campaign.goalAmount)}</span>
                </p>
                <p className="text-xs text-ink-soft">
                  Last updated{" "}
                  <time dateTime={campaign.updatedAt} className="font-semibold text-ink">
                    {UPDATED.format(new Date(campaign.updatedAt))}
                  </time>
                </p>
              </div>
              <div className="mt-2">
                <PawTrail raised={campaign.raisedAmount} goal={campaign.goalAmount} />
              </div>
              <p className="mt-1 flex justify-between text-xs font-semibold tabular-nums">
                <span className="text-brand-ink">{pct}% raised</span>
                <span className="text-ink-soft">
                  {campaign.timeLeft}
                </span>
              </p>
              <DonateButton href={campaign.donateUrl} label={campaign.donateButtonLabel} className="mt-5 w-full" />
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-soft">
                <CalendarDays className="size-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
                Open until {DATE.format(new Date(campaign.endsAt))}
              </p>
            </div>
          </div>
        </div>

        {hasStory ? (
          <section
            aria-labelledby="fundraiser-story"
            className="mt-12 rounded-3xl border border-border/80 bg-card p-5 shadow-soft sm:p-7 md:mt-16 md:p-9"
          >
            <h2 id="fundraiser-story" className="flex items-center gap-2 font-heading text-xl font-bold text-ink sm:text-2xl">
              <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand">
                <PawPrint className="size-5" aria-hidden="true" />
              </span>
              Their story
            </h2>
            <div className="mt-4 max-w-3xl">
              <FundraiserStory doc={campaign.content} />
            </div>
          </section>
        ) : null}

        {/* Thank-you strip with the lounging cat. */}
        <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl bg-gradient-to-r from-brand-soft via-card to-trust-soft p-5 text-center ring-1 ring-brand/15 sm:flex-row sm:text-left md:p-6">
          {/* Two stacked ₹ coins: reads as money at a glance; gold behind, brand red in front. */}
          <span aria-hidden="true" className="relative size-16 shrink-0">
            <span className="absolute top-0 left-0 grid size-11 place-items-center rounded-full bg-gradient-to-br from-amber-200 to-amber-400 text-amber-800 shadow-soft ring-2 ring-white">
              <IndianRupee className="size-5" strokeWidth={2.5} />
            </span>
            <span className="absolute right-0 bottom-0 grid size-12 place-items-center rounded-full bg-gradient-to-br from-brand via-[#FF5252] to-brand-ink text-white shadow-lift ring-[3px] ring-white">
              <IndianRupee className="size-6" strokeWidth={2.5} />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-bold text-ink">{campaign.thanksTitle}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{campaign.thanksText}</p>
          </div>
          <DonateButton href={campaign.donateUrl} label={campaign.donateButtonLabel} className="min-h-11 shrink-0" />
        </div>
      </div>
    </div>
  );
}
