import { ArrowRight, Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import {
  DonateButton,
  FundraiserMedia,
  FundraiserTag,
  PawTrail,
} from "@/components/fundraiser/fundraiser-progress";
import { Reveal } from "@/components/motion/Reveal";
import { formatInr, getLiveFundraiser, percentRaised } from "@/lib/fundraiser";

// Compact, pet-friendly home page banner for the live fundraiser; renders nothing when no campaign is live inside its dates.
export async function FundraiserSection() {
  const campaign = await getLiveFundraiser();
  if (!campaign) return null;
  const pct = percentRaised(campaign.raisedAmount, campaign.goalAmount);

  return (
    <section id="fundraiser" aria-labelledby="fundraiser-title" className="relative scroll-mt-24 pt-14 pb-8 sm:pt-16 sm:pb-10 md:pb-12">
      <div className="section-shell">
        <Reveal>
          <div className="relative rounded-3xl bg-gradient-to-br from-brand-soft via-card to-trust-soft p-4 shadow-soft ring-1 ring-brand/15 [overflow-wrap:anywhere] sm:p-5 md:p-6">
            {/* The mascot's paws rest on the card's top edge. */}
            <span aria-hidden="true" className="pointer-events-none absolute -top-[46px] right-5 h-[50px] w-[90px] md:right-8">
              <Image src="/MMP Dog 01.webp" alt="" fill sizes="90px" className="object-contain object-bottom" />
            </span>

            {/* Phone: polaroid beside the title. md: polaroid column. lg: progress and actions get their own column. */}
            <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 md:grid-cols-[132px_minmax(0,1fr)] md:gap-x-6 lg:grid-cols-[132px_minmax(0,1fr)_360px] lg:gap-x-8">
              <div className="relative md:row-span-2 lg:row-span-1">
                <div className="-rotate-3 rounded-2xl bg-white p-1.5 pb-2.5 shadow-lift ring-1 ring-border/60 md:p-2 md:pb-3">
                  <FundraiserMedia media={campaign.media} sizes="132px" video="ambient" className="aspect-square rounded-xl" />
                </div>
                <span className="absolute -top-2 -right-2 grid size-10 rotate-6 place-items-center rounded-full bg-brand text-white shadow-lift ring-2 ring-white md:size-12">
                  <span className="flex flex-col items-center leading-none">
                    <Heart className="size-2.5 fill-white md:size-3" aria-hidden="true" />
                    <span className="mt-0.5 font-heading text-[11px] font-bold md:text-xs">{pct}%</span>
                  </span>
                </span>
              </div>

              <div className="min-w-0">
                <FundraiserTag cause={campaign.cause} />
                <h2 id="fundraiser-title" className="mt-2 font-heading text-base leading-snug font-bold text-ink sm:text-lg md:text-xl lg:text-2xl">
                  {campaign.title}
                </h2>
                <p className="mt-1 line-clamp-2 hidden text-sm leading-relaxed text-ink-soft md:block">{campaign.summary}</p>
              </div>

              <div className="col-span-2 min-w-0 md:col-span-1 md:col-start-2 lg:col-start-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-ink-soft tabular-nums">
                  <span>
                    <span className="font-heading text-lg font-bold text-ink md:text-xl">{formatInr(campaign.raisedAmount)}</span>{" "}
                    of {formatInr(campaign.goalAmount)}
                  </span>
                  <span className="text-xs font-semibold">
                    {campaign.timeLeft}
                  </span>
                </p>
                <PawTrail raised={campaign.raisedAmount} goal={campaign.goalAmount} />
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <DonateButton
                    href={campaign.donateUrl}
                    label={campaign.donateButtonLabel}
                    className="min-h-11 grow px-5 text-sm sm:grow-0"
                  />
                  <Link
                    href="/fundraiser/"
                    className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand-ink underline-offset-4 hover:underline"
                  >
                    {campaign.viewButtonLabel}
                    <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
