"use client";

import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { useEffect, useRef } from "react";

import { useObjectUrl } from "@/components/register/live-preview";
import { RowThumb } from "@/components/edit/row-thumb";
import type { Answers, Section } from "@/lib/register/edit";
import { offersServices, openingText, scheduleFromHours, sellsProducts, textOn, type FormFiles } from "@/lib/register/form-state";
import { CATEGORIES } from "@/lib/register/options";
import { isVideo, pickedPhoto } from "@/lib/register/row-photos";
import { mediaUrl } from "@/lib/register/save";

const initialsOf = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "PS";
const rupees = (value: string) => (value.trim() && Number.isFinite(Number(value)) ? `₹${Number(value).toLocaleString("en-IN")}` : "On request");

export function Avatar({ name, logo, colour, className }: { name: string; logo: string | null; colour: string; className?: string }) {
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
    <img src={logo} alt="" className={`shrink-0 rounded-full bg-white object-cover ${className ?? ""}`} />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-heading font-bold ${className ?? ""}`} style={{ backgroundColor: colour, color: textOn(colour) }}>
      {initialsOf(name)}
    </span>
  );
}

// A phone showing the owner's page with what they are typing now; it scrolls itself to the part being edited.
export function PagePreview({ now, files, section, verified }: { now: Answers; files: FormFiles; section: Section; verified: boolean }) {
  const { f, o } = now;
  const logo = useObjectUrl(files.logo) ?? mediaUrl(f.logoPath);
  const hero = useObjectUrl(files.hero) ?? mediaUrl(f.heroPath);
  const screen = useRef<HTMLDivElement>(null);
  const on = textOn(f.primaryColour);
  const deep = `color-mix(in srgb, ${f.primaryColour} 62%, #000)`;
  const name = f.businessName.trim() || "Your business";
  const category = CATEGORIES.find((c) => c.code === f.primaryCategory)?.name;
  const place = [f.area, f.city].map((x) => x.trim()).filter(Boolean).join(", ");
  const address = o.hideExactAddress ? place : [f.addressLine1, f.area, f.city, f.pinCode].map((x) => x.trim()).filter(Boolean).join(", ");
  const services = offersServices(f.businessModel) ? f.services.filter((s) => s.name.trim()) : [];
  const products = sellsProducts(f.businessModel) ? o.products.filter((p) => p.name.trim()) : [];
  const gallery = o.gallery.filter((g) => g.photoPath || g.photoKey);

  useEffect(() => {
    const box = screen.current;
    const spot = box?.querySelector<HTMLElement>(`[data-for~="${section}"]`);
    if (box && spot) box.scrollTo({ top: Math.max(0, spot.offsetTop - 12), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [section]);

  return (
    <div role="img" aria-label="Preview of your page" className="mx-auto w-full max-w-[19rem] rounded-[2.75rem] bg-[#171c2b] p-2.5 shadow-[0_40px_80px_-32px_rgb(33_39_56/0.6)] ring-1 ring-black/10">
      <div ref={screen} className="relative h-[min(36rem,calc(100svh-13rem))] xl:h-[clamp(24rem,calc(100svh-24.5rem),40rem)] overflow-y-auto overscroll-contain rounded-[2.2rem] bg-canvas [scrollbar-width:none]">
        <div data-for="look details" className="flex flex-col items-center gap-4 px-4 pt-4 pb-7 text-center transition-colors duration-300" style={{ backgroundColor: f.primaryColour, color: on }}>
          <div className="flex w-full items-center justify-between rounded-full bg-white px-3.5 py-2 text-[11px] font-bold">
            <span className="font-heading text-sm text-petspots">PetSpots</span>
            <span className="text-[#212738]">Share</span>
          </div>
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
            <img src={hero} alt="" className="h-52 w-[84%] rounded-[1.4rem] bg-white object-cover ring-4 ring-white/20" />
          ) : null}
          <div className={`relative flex w-full items-center ${hero ? "-mt-10" : "mt-2"}`}>
            <Avatar name={name} logo={logo} colour={f.primaryColour} className="z-10 size-16 border-4 border-white text-lg" />
            <div className="-ml-8 min-w-0 flex-1 rounded-2xl bg-white py-2.5 pr-8 pl-10 text-[#212738]">
              <p className="line-clamp-2 font-heading text-[13px] leading-tight font-bold break-words">{name}</p>
              {category ? <p className="mt-0.5 truncate text-[10px] font-semibold text-[#646b7e]">{category}</p> : null}
            </div>
            {verified ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/business-template/verified-badge.svg" alt="" className="absolute -right-1 h-12 w-auto" />
            ) : null}
          </div>
          <p data-for="about" className="font-heading text-2xl leading-[1.05] font-extrabold tracking-tight text-balance break-words">{o.tagline.trim() || `Caring for every pet${f.city.trim() ? ` in ${f.city.trim()}` : ""}.`}</p>
          {place ? (
            <p className="inline-flex max-w-full items-center gap-1 rounded-full bg-current/10 px-2.5 py-1 text-[11px] font-semibold">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{place}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 px-4 py-5">
          <p className="font-heading text-base font-bold text-ink">About us</p>
          <p className="line-clamp-6 text-xs leading-relaxed whitespace-pre-line text-ink-muted">{f.description.trim()}</p>
        </div>

        {services.length > 0 || products.length > 0 ? (
          <div data-for="offer" className="flex flex-col gap-5 px-4 py-5 transition-colors duration-300" style={{ backgroundColor: deep, color: textOn(f.primaryColour) === "#ffffff" ? "#fff" : on }}>
            {[
              { title: "Services", rows: services.map((s) => ({ ...s, cost: s.priceType === "on_request" ? "On request" : `${s.priceType === "starting_from" ? "From " : ""}${rupees(s.price)}` })) },
              { title: "Products", rows: products.map((p) => ({ ...p, cost: rupees(p.price) })) },
            ]
              .filter((g) => g.rows.length > 0)
              .map((g) => (
                <div key={g.title} className="flex flex-col gap-2">
                  <p className="font-heading text-base font-bold">{g.title}</p>
                  {g.rows.map((r, i) => (
                    <div key={r.id ?? i} className="flex items-center gap-2.5 rounded-xl bg-white p-2 text-[#212738]">
                      <RowThumb row={r} className="size-9 rounded-lg" />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold">{r.name}</span>
                      <span className="shrink-0 text-[11px] font-semibold text-[#646b7e]">{r.cost}</span>
                    </div>
                  ))}
                </div>
              ))}
          </div>
        ) : null}

        {gallery.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5 px-4 pt-5">
            {gallery.slice(0, 5).map((g, i) =>
              isVideo(g.photoPath) || pickedPhoto(g.photoKey)?.type.startsWith("video/") ? null : <RowThumb key={g.id ?? g.photoKey ?? i} row={{ photoPath: g.photoPath, photoKey: g.photoKey }} className="aspect-square w-full rounded-lg" />,
            )}
          </div>
        ) : null}

        <div data-for="hours contact" className="flex flex-col gap-2 px-4 py-5 text-xs text-ink">
          <p className="font-heading text-base font-bold">Let&apos;s connect</p>
          {[
            { icon: Clock, text: openingText(f.openingSchedule || scheduleFromHours(f.hours), f.hours) },
            { icon: Phone, text: f.phone.trim() },
            { icon: MapPin, text: address },
          ]
            .filter((x) => x.text)
            .map(({ icon: Icon, text }) => (
              <p key={text} className="flex items-center gap-2.5 rounded-xl bg-surface p-2.5 font-semibold ring-1 ring-line">
                <Icon className="size-4 shrink-0 text-ink-muted" />
                <span className="min-w-0 break-words">{text}</span>
              </p>
            ))}
        </div>

        <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t bg-surface p-3 text-xs font-bold">
          <span className="flex h-9 items-center justify-center gap-1.5 rounded-full transition-colors duration-300" style={{ backgroundColor: f.primaryColour, color: on }}>
            <MessageCircle className="size-3.5" />
            Chat
          </span>
          <span className="flex h-9 items-center justify-center gap-1.5 rounded-full border text-ink">
            <Phone className="size-3.5" />
            Call
          </span>
        </div>
      </div>
    </div>
  );
}
