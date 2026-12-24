import { ArrowRight, Check, Monitor, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { InstagramMark } from "@/components/landing/brand-marks";
import { copy } from "@/config/business";
import { cn } from "@/lib/utils";

const c = copy.compare;

// One line of a card: the question, then a tick, a cross or a few words.
function Row({ label, value, best }: { label: string; value: boolean | string; best: boolean }) {
  return (
    <li className={cn("rise flex items-center justify-between gap-3 border-b py-3 last:border-b-0", best ? "border-white/20" : "border-line")}>
      <span className={cn("text-[15px]", best ? "text-[#dfe4ff]" : "text-ink-muted")}>{label}</span>
      {typeof value === "string" ? (
        <span className={cn("shrink-0 text-[15px] font-bold", best ? "text-white" : "text-ink")}>{value}</span>
      ) : (
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full",
            value ? (best ? "bg-white text-petspots" : "bg-[#e3f6ea] text-[#11643a]") : "bg-[#ffe1e6] text-[#a3123a]",
          )}
        >
          {value ? <Check className="size-4" strokeWidth={3} aria-label={c.yes} /> : <X className="size-4" strokeWidth={3} aria-label={c.no} />}
        </span>
      )}
    </li>
  );
}

// Why PetSpots, as three cards: the usual two ways on either side, PetSpots raised in the middle.
export function Compare() {
  const cards = [
    { key: 1, best: false, title: c.columns[1], note: c.notes[1], mark: <span className="flex size-12 items-center justify-center rounded-2xl bg-[#eef0f5] text-[#4d556b]"><Monitor className="size-6" aria-hidden="true" /></span> },
    { key: 0, best: true, title: c.columns[0], note: c.notes[0], mark: <span className="flex size-12 items-center justify-center rounded-2xl bg-white"><span aria-hidden="true" className="size-8 bg-petspots [mask:url(/petspots-logo.png)_center/contain_no-repeat]" /></span> },
    { key: 2, best: false, title: c.columns[2], note: c.notes[2], mark: <InstagramMark className="size-12" /> },
  ];

  return (
    <section aria-labelledby="compare-title" className="pt-4 pb-12 md:pb-16">
      <div className="mx-auto w-full max-w-6xl px-5 text-center md:px-8">
        <h2 id="compare-title" className="font-heading text-display font-semibold text-balance text-ink">
          {c.title}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-lg text-ink-muted">{c.lead}</p>

        <ul className="mt-24 grid grid-cols-1 items-center gap-5 text-left md:grid-cols-3 md:gap-4 lg:gap-6">
          {cards.map((card) => (
            <li
              key={card.key}
              className={cn(
                "relative flex flex-col rounded-[2rem] p-5 transition-[translate,box-shadow] duration-300 hover:-translate-y-1.5 md:p-6",
                card.best
                  ? "order-first bg-petspots text-white shadow-[0_34px_70px_-30px_rgb(64_86_244/0.9)] md:order-none md:scale-[1.06] md:py-8"
                  : "bg-surface ring-1 ring-line hover:shadow-[0_24px_50px_-30px_rgb(33_39_56/0.5)]",
              )}
            >
              {card.best ? (
                <>
                  <Image data-pet src="/photos/puppy-tilt.webp" alt="" width={799} height={1193} sizes="90px" className="absolute -top-[4.6rem] right-6 h-24 w-auto" />
                  <span className="absolute -top-3.5 left-6 rounded-full bg-zest px-3.5 py-1 text-sm font-bold text-[#212738] shadow-[0_8px_18px_-10px_rgb(33_39_56/0.7)]">{c.best}</span>
                </>
              ) : null}
              <div className="flex items-center gap-3.5">
                {card.mark}
                <div>
                  <h3 className={cn("font-heading text-xl font-semibold md:text-2xl", card.best ? "text-white" : "text-ink")}>{card.title}</h3>
                  <p className={cn("text-sm", card.best ? "text-[#dfe4ff]" : "text-ink-muted")}>{card.note}</p>
                </div>
              </div>
              <ul className="mt-4">
                {c.rows.map((row) => (
                  <Row key={row.label} label={row.label} value={row.values[card.key]} best={card.best} />
                ))}
              </ul>
              {card.best ? (
                <Link href="/register" data-magnet className="group mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-6 text-base font-semibold text-[#2a3bc4] hover:bg-[#e8ebff]">
                  {c.cta}
                  <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-base text-ink-muted">{c.note}</p>
      </div>
    </section>
  );
}
