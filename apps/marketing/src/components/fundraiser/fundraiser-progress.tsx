import { HandHeart, HeartHandshake, PawPrint } from "lucide-react";
import { getImageProps } from "next/image";

import { percentRaised, type FundraiserMediaData } from "@/lib/fundraiser";
import { cn } from "@/lib/utils";

// Progress as a paw trail: a thick bar with a paw badge riding at the tip.
export function PawTrail({ raised, goal }: { raised: number; goal: number }) {
  const pct = percentRaised(raised, goal);
  const fill = Math.min(pct, 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={fill}
      aria-label={`${pct}% of the goal raised`}
      className="relative py-2"
    >
      <div className="h-3.5 w-full overflow-hidden rounded-full bg-brand-soft ring-1 ring-brand/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand via-[#FF5252] to-brand-ink"
          style={{ width: `${fill}%` }}
        />
      </div>
      {/* Kept inside the track's ends so the badge never hangs off the card. */}
      <span
        aria-hidden="true"
        className="absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand text-white shadow-lift"
        style={{ left: `clamp(1rem, ${fill}%, calc(100% - 1rem))` }}
      >
        <PawPrint className="size-4" />
      </span>
    </div>
  );
}

type Sources = { mobile: string; tablet: string; desktop: string };

// One <picture> per layer: the browser picks the photo for its screen size (desktop ≥1024px, tablet ≥768px, else mobile).
function DevicePicture({
  sources,
  alt,
  sizes,
  priority,
  className,
}: {
  sources: Sources;
  alt: string;
  sizes: string;
  priority?: boolean;
  className: string;
}) {
  const common = { alt, sizes, fill: true as const };
  const desktop = getImageProps({ ...common, src: sources.desktop }).props;
  const tablet = getImageProps({ ...common, src: sources.tablet }).props;
  const { props: mobile } = getImageProps({ ...common, src: sources.mobile, priority });
  return (
    <picture>
      <source media="(min-width: 1024px)" srcSet={desktop.srcSet} sizes={desktop.sizes} />
      <source media="(min-width: 768px)" srcSet={tablet.srcSet} sizes={tablet.sizes} />
      <img {...mobile} alt={alt} className={className} />
    </picture>
  );
}

// Photos are shown whole, a blurred copy filling any spare space; a video plays as a player or, in small spots, as a silent loop.
export function FundraiserMedia({
  media,
  sizes,
  priority = false,
  video = "player",
  className,
}: {
  media: FundraiserMediaData;
  sizes: string;
  priority?: boolean;
  video?: "player" | "ambient";
  className?: string;
}) {
  const frame = cn("relative overflow-hidden bg-gradient-to-br from-brand-soft via-card to-trust-soft", className);

  if (media.type === "video") {
    return (
      <div className={cn(frame, "bg-ink")}>
        {video === "ambient" ? (
          <video
            src={media.src}
            poster={media.poster ?? undefined}
            muted
            autoPlay
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <video
            src={media.src}
            poster={media.poster ?? undefined}
            controls
            playsInline
            preload="metadata"
            className="absolute inset-0 size-full object-contain"
          />
        )}
      </div>
    );
  }

  // Missing sizes fall back to the nearest one uploaded.
  const first = media.mobile ?? media.tablet ?? media.desktop;
  if (!first) {
    return (
      <div className={frame}>
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
          <HeartHandshake className="size-20 text-brand/40 sm:size-24" />
        </span>
      </div>
    );
  }
  const sources: Sources = {
    mobile: first,
    tablet: media.tablet ?? media.desktop ?? first,
    desktop: media.desktop ?? media.tablet ?? first,
  };

  return (
    <div className={frame}>
      <span aria-hidden="true">
        <DevicePicture sources={sources} alt="" sizes={sizes} className="scale-125 object-cover opacity-50 blur-2xl" />
      </span>
      <DevicePicture sources={sources} alt={media.alt ?? ""} sizes={sizes} priority={priority} className="object-contain" />
    </div>
  );
}

// Gradient-border frame on a brand-tinted card, so the campaign stands out from the rest of the page.
export function FundraiserHighlight({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-3xl bg-gradient-to-r from-brand via-[#FF5252] to-brand-ink p-[2px] shadow-[0_18px_50px_-20px_rgba(225,29,72,0.45)]",
        className,
      )}
    >
      <div className="h-full rounded-[calc(1.5rem-2px)] bg-gradient-to-br from-brand-soft via-card to-card">{children}</div>
    </div>
  );
}

// Pulsing "Live fundraiser" tag followed by the cause.
export function FundraiserTag({ cause }: { cause: string | null }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-wide uppercase">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-white shadow-xs">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex size-1.5 rounded-full bg-white" />
        </span>
        Live fundraiser
      </span>
      {cause ? (
        <span className="inline-flex items-center gap-1 text-brand-ink">
          <HeartHandshake className="size-3.5" aria-hidden="true" />
          {cause}
        </span>
      ) : null}
    </p>
  );
}

const BUTTON =
  "group inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-center text-sm leading-tight font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

// External donate link: new tab, and no referrer or opener handed to the payment site.
export function DonateButton({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(BUTTON, "bg-brand text-white shadow-lift hover:bg-brand-ink hover:shadow-float", className)}
    >
      <HandHeart className="size-4" aria-hidden="true" />
      {label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export const SECONDARY_BUTTON = cn(
  BUTTON,
  "border border-border/80 bg-card text-ink shadow-soft hover:border-brand/30 hover:text-brand-ink",
);
