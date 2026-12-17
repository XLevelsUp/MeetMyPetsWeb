"use client";

import {
  BadgeCheck,
  CircleAlert,
  Clock,
  Flag,
  Link2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Siren,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { DefaultCover } from "@/components/default-cover";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
import { site } from "@/config/business";
import { PREVIEW_KEY, SAVING_CONNECTED } from "@/lib/register/connection";
import { loadPublicBusiness } from "@/lib/register/load-public";
import { readableOnDark, readableOnLight, textOn, to12h, type DayHours, type FormOne, type Optional } from "@/lib/register/form-state";
import { BOOKING_MODES, CATEGORIES, DAYS, FULFILMENT_MODES, PET_TYPES, SERVICE_MODES } from "@/lib/register/options";

export type PreviewMedia = { logo: string | null; cover: string | null };
type Saved = { f: FormOne; o: Optional; media?: PreviewMedia; verified?: boolean };

const subscribeNothing = () => () => {};

function readPreview(slug: string): Saved | null {
  try {
    // Preview: kept in this browser so the page opens in any tab; older previews were kept per tab.
    const raw = localStorage.getItem(PREVIEW_KEY) ?? sessionStorage.getItem(PREVIEW_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    return saved.f?.slug === slug ? saved : null;
  } catch {
    return null;
  }
}

const shade = (hex: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;

// One design for every business; only their two colours change, and text on them always stays readable.
function themeCss(primary: string, secondary: string): string {
  return [
    `.biz{--primary:${primary};--primary-hover:${shade(primary, 0.88)};--primary-deep:${shade(primary, 0.62)};--primary-text:${readableOnLight(primary)};--on-primary:${textOn(primary)};--accent:${secondary};--on-accent:${textOn(secondary)};--tint:color-mix(in srgb, ${primary} 10%, transparent)}`,
    `@media (prefers-color-scheme: dark){:root:not(.light) .biz{--primary-text:${readableOnDark(primary)};--tint:color-mix(in srgb, ${primary} 22%, transparent)}}`,
    `.dark .biz{--primary-text:${readableOnDark(primary)};--tint:color-mix(in srgb, ${primary} 22%, transparent)}`,
  ].join("");
}

function price(type: string, amount: string): string {
  if (type === "on_request") return "On request";
  const value = `₹${Number(amount).toLocaleString("en-IN")}`;
  return type === "starting_from" ? `From ${value}` : value;
}

const digits = (phone: string) => phone.replace(/\D/g, "");
const fullNumber = (phone: string) => (digits(phone).length === 10 ? `91${digits(phone)}` : digits(phone));
const showNumber = (phone: string) => {
  const d = digits(phone).slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
};
const pad = (n: number) => String(n).padStart(2, "0");
const names = (list: readonly { code: string; name: string }[], codes: string[]) => list.filter((x) => codes.includes(x.code)).map((x) => x.name);

function dayHoursText(h: DayHours): string {
  if (!h.open) return "Closed";
  if (h.allDay) return "Open 24 hours";
  return `${to12h(h.opensAt)} – ${to12h(h.closesAt)}${h.secondShift ? `, ${to12h(h.opens2)} – ${to12h(h.closes2)}` : ""}`;
}

// "Open now · until 8:00 PM" / "Closed · opens at 4:00 PM", from today's hours or today's holiday.
function openState(f: FormOne, o: Optional, now: Date): { open: boolean; text: string } {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const holiday = o.holidays.find((h) => h.date === today);
  let shifts: [string, string][];
  if (holiday) {
    if (holiday.closed) return { open: false, text: "Closed today (holiday)" };
    shifts = [[holiday.opensAt, holiday.closesAt]];
  } else {
    const h = f.hours[(now.getDay() + 6) % 7];
    if (!h.open) return { open: false, text: "Closed today" };
    if (h.allDay) return { open: true, text: "Open 24 hours" };
    shifts = [[h.opensAt, h.closesAt], ...(h.secondShift ? ([[h.opens2, h.closes2]] as [string, string][]) : [])];
  }
  const current = shifts.find(([a, b]) => time >= a && time < b);
  if (current) return { open: true, text: `Open now · until ${to12h(current[1])}` };
  const later = shifts.find(([a]) => time < a);
  return { open: false, text: later ? `Closed · opens at ${to12h(later[0])}` : "Closed now" };
}

export function BusinessSite({ slug }: { slug: string }) {
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (!mounted) return <div className="min-h-svh" aria-busy="true" />;
  return <Site slug={slug} />;
}

function Site({ slug }: { slug: string }) {
  // Saving on: the page comes from the database for everyone. Otherwise the preview copy kept in this browser.
  const [loaded, setLoaded] = useState<Saved | null | "loading">(() => (SAVING_CONNECTED ? "loading" : readPreview(slug)));

  useEffect(() => {
    if (!SAVING_CONNECTED) return;
    let active = true;
    loadPublicBusiness(slug)
      .then((page) => active && setLoaded(page))
      .catch(() => active && setLoaded(null));
    return () => {
      active = false;
    };
  }, [slug]);

  if (loaded === "loading") return <div className="min-h-svh" aria-busy="true" />;
  if (!loaded) return <Unavailable />;
  return <SiteView saved={loaded} />;
}

function SiteView({ saved }: { saved: Saved }) {
  const [now] = useState(() => new Date());
  const { f, o } = saved;
  const media = saved.media ?? { logo: null, cover: null };
  // Live as soon as it's registered; the badge comes once staff accept the documents.
  const verified = saved.verified ?? false;

  const name = f.businessName.trim();
  const category = CATEGORIES.find((c) => c.code === f.primaryCategory)?.name ?? "";
  const allCategories = names(CATEGORIES, f.categories);
  const pets = f.allPets ? ["All pets"] : names(PET_TYPES, f.petTypes);
  const whatsapp = f.whatsappSameAsPhone ? f.phone : f.whatsapp || f.phone;
  const services = f.services.filter((s) => s.name.trim()).slice(0, 20);
  const products = o.products.filter((p) => p.name.trim());
  const todayIndex = (now.getDay() + 6) % 7;
  const status = openState(f, o, now);
  const place = [f.area, f.city].filter((x) => x.trim()).join(", ");
  const address = o.hideExactAddress ? place : [f.addressLine1, f.area, f.city, f.state, f.pinCode].filter((x) => x.trim()).join(", ");
  const directions = !o.hideExactAddress && f.latitude !== null && f.longitude !== null ? `https://www.google.com/maps/search/?api=1&query=${f.latitude},${f.longitude}` : null;
  const whatsappHref = `https://wa.me/${fullNumber(whatsapp)}?text=${encodeURIComponent("Hi, I found you on MeetMyPets")}`;
  const callHref = `tel:+${fullNumber(f.phone)}`;
  const reportHref = `mailto:${site.reportEmail}?subject=${encodeURIComponent(`Report: ${site.url}/${f.slug}`)}`;
  const hasCover = Boolean(media.cover);
  const heroText = hasCover ? "#ffffff" : "var(--on-primary)";

  const glance = [
    { label: "Category", value: allCategories.join(", ") },
    { label: "Pets", value: pets.join(", ") },
    { label: "Services at", value: names(SERVICE_MODES, f.serviceModes).join(", ") },
    { label: "Get products by", value: names(FULFILMENT_MODES, f.fulfilmentModes).join(", ") },
    { label: "Booking", value: names(BOOKING_MODES, o.bookingModes).join(", ") },
    { label: "Brands", value: o.topBrands.trim() },
    { label: "Since", value: o.establishedYear },
  ].filter((g) => g.value);

  const sections = [
    { id: "about", label: "About" },
    ...(services.length > 0 ? [{ id: "services", label: "Services" }] : []),
    ...(products.length > 0 ? [{ id: "products", label: "Products" }] : []),
    { id: "visit", label: "Hours & location" },
  ];

  return (
    <div className="biz flex min-h-svh flex-col bg-canvas">
      <style>{themeCss(f.primaryColour, f.secondaryColour)}</style>

      <header className="sticky top-0 z-30 border-b bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3 rounded-sm">
            <BrandMark name={name} logo={media.logo} className="size-9 rounded-[10px] text-xs" />
            <span className="truncate font-heading text-lg font-semibold text-ink">{name}</span>
          </a>
          <nav aria-label="Sections" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="inline-flex h-11 items-center rounded-control px-3 text-[15px] font-semibold text-ink-muted hover:text-ink">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <ShareButton title={name} />
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="hidden h-11 items-center gap-2 rounded-control px-4 text-sm font-semibold hover:brightness-95 lg:inline-flex"
              style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
          </div>
        </div>
        <nav aria-label="Sections" className="border-t lg:hidden">
          <ul className="flex gap-1 overflow-x-auto px-2">
            {sections.map((s) => (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} className="inline-flex h-11 items-center px-3 text-sm font-semibold text-ink-muted hover:text-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="top" className="flex-1 pb-24 lg:pb-0">
        {/* Hero: their cover photo (darkened so text stays readable), or a default cover in their colours. */}
        <section aria-labelledby="business-name" className="relative isolate overflow-hidden">
          {hasCover ? (
            <>
              <PreviewImage src={media.cover!} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/45 to-black/25" aria-hidden="true" />
            </>
          ) : (
            <DefaultCover primary={f.primaryColour} secondary={f.secondaryColour} className="absolute inset-0 -z-20 size-full" />
          )}
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-14 pb-24 md:px-6 md:pt-20 md:pb-32">
            <BrandMark name={name} logo={media.logo} className="size-20 rounded-card border-4 border-white/90 text-2xl shadow-lg md:size-24" />
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {category ? (
                  <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: "var(--accent)", color: "var(--on-accent)" }}>
                    {category}
                  </span>
                ) : null}
                <TrustLabel verified={verified} />
              </div>
              <h1 id="business-name" className="max-w-3xl font-heading text-[36px] leading-[1.1] font-bold md:text-[56px]" style={{ color: heroText }}>
                {name}
              </h1>
              {o.tagline.trim() ? (
                <p className="max-w-2xl text-lg md:text-xl" style={{ color: heroText, opacity: 0.9 }}>
                  {o.tagline}
                </p>
              ) : null}
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]" style={{ color: heroText, opacity: 0.9 }}>
                {place ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4" aria-hidden="true" />
                    {place}
                  </span>
                ) : null}
                {o.establishedYear ? <span>Since {o.establishedYear}</span> : null}
                {o.emergency ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Siren className="size-4" aria-hidden="true" />
                    Emergency care
                  </span>
                ) : null}
              </p>
            </div>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-white px-6 text-[15px] font-semibold text-[#212738] shadow-sm hover:bg-white/90"
              >
                <MessageCircle className="size-5" aria-hidden="true" />
                Message on WhatsApp
              </a>
              <a
                href={callHref}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-control border-2 px-6 text-[15px] font-semibold hover:bg-white/10"
                style={{ color: heroText, borderColor: "currentColor" }}
              >
                <Phone className="size-5" aria-hidden="true" />
                Call now
              </a>
            </div>
          </div>
        </section>

        {/* Quick facts, overlapping the hero like a real storefront site. */}
        <div className="relative z-10 mx-auto -mt-14 w-full max-w-6xl px-4 md:-mt-16 md:px-6">
          <div className="grid grid-cols-1 gap-3 rounded-sheet border bg-surface p-3 shadow-lg md:grid-cols-3 md:gap-0 md:divide-x md:p-0">
            <Fact icon={<Clock className="size-5" aria-hidden="true" />} label="Today" value={status.text} good={status.open} />
            <Fact
              icon={<MapPin className="size-5" aria-hidden="true" />}
              label="Find us"
              value={place || "Online"}
              action={directions ? { href: directions, text: "Get directions", external: true } : undefined}
            />
            <Fact icon={<Phone className="size-5" aria-hidden="true" />} label="Call us" value={showNumber(f.phone)} action={{ href: callHref, text: "Call now" }} />
          </div>
        </div>

        <section id="about" aria-labelledby="about-title" className="scroll-mt-32 py-16 md:py-24">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-4 md:px-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
            <div className="min-w-0">
              <Eyebrow>About us</Eyebrow>
              <h2 id="about-title" className="mt-2 font-heading text-[28px] leading-tight font-semibold [overflow-wrap:anywhere] text-ink md:text-[40px]">
                {`Welcome to ${name}`}
              </h2>
              <p className="mt-5 text-[17px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere] text-ink-muted">{f.description}</p>
              {o.socialUrl.trim() ? (
                <a
                  href={o.socialUrl.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex h-11 items-center gap-1.5 text-[15px] font-semibold underline underline-offset-4"
                  style={{ color: "var(--primary-text)" }}
                >
                  <Link2 className="size-4" aria-hidden="true" />
                  Follow us on social media
                </a>
              ) : null}
            </div>
            {glance.length > 0 ? (
              <div className="self-start rounded-sheet p-6 md:p-8" style={{ backgroundColor: "var(--tint)" }}>
                <h3 className="font-heading text-xl font-semibold text-ink">At a glance</h3>
                <dl className="mt-4 flex flex-col divide-y divide-black/5">
                  {glance.map((g) => (
                    <div key={g.label} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
                      <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{g.label}</dt>
                      <dd className="text-[15px] font-semibold text-ink">{g.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </section>

        {services.length > 0 ? (
          <section id="services" aria-labelledby="services-title" className="scroll-mt-32 bg-surface-subtle py-16 md:py-24">
            <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
              <Eyebrow>What we offer</Eyebrow>
              <h2 id="services-title" className="mt-2 font-heading text-[28px] leading-tight font-semibold text-ink md:text-[40px]">
                Services &amp; prices
              </h2>
              <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {services.map((s, i) => (
                  <li key={`${s.name}-${i}`} className="flex flex-col rounded-card border bg-surface p-6 shadow-sm transition-shadow hover:shadow-md">
                    <span className="mb-4 h-1 w-10 rounded-full" style={{ backgroundColor: "var(--accent)" }} aria-hidden="true" />
                    <h3 className="font-heading text-lg font-semibold text-ink">{s.name}</h3>
                    {s.note.trim() ? <p className="mt-1 text-[15px] text-ink-muted">{s.note}</p> : null}
                    <p className="mt-auto pt-5 font-heading text-xl font-semibold" style={{ color: "var(--primary-text)" }}>
                      {price(s.priceType, s.price)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {products.length > 0 ? (
          <section id="products" aria-labelledby="products-title" className="scroll-mt-32 py-16 md:py-24">
            <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
              <Eyebrow>In store</Eyebrow>
              <h2 id="products-title" className="mt-2 font-heading text-[28px] leading-tight font-semibold text-ink md:text-[40px]">
                Products
              </h2>
              <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p, i) => (
                  <li key={`${p.name}-${i}`} className="flex items-center justify-between gap-4 rounded-card border bg-surface p-5">
                    <span className="flex flex-col">
                      <span className="text-[15px] font-semibold text-ink">{p.name}</span>
                      <span className={`text-sm ${p.inStock ? "text-success" : "text-ink-muted"}`}>{p.inStock ? "In stock" : "Out of stock"}</span>
                    </span>
                    {p.price.trim() ? (
                      <span className="font-heading text-lg font-semibold" style={{ color: "var(--primary-text)" }}>
                        {price("fixed", p.price)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <section id="visit" aria-labelledby="visit-title" className={`scroll-mt-32 py-16 md:py-24 ${products.length > 0 ? "bg-surface-subtle" : ""}`}>
          <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
            <Eyebrow>Visit us</Eyebrow>
            <h2 id="visit-title" className="mt-2 font-heading text-[28px] leading-tight font-semibold text-ink md:text-[40px]">
              Hours &amp; location
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-sheet border bg-surface p-6 md:p-8">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 font-heading text-xl font-semibold text-ink">
                    <Clock className="size-5" aria-hidden="true" />
                    Opening hours
                  </h3>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.open ? "bg-success/10 text-success" : "bg-surface-subtle text-ink-muted"}`}>
                    {status.open ? "Open now" : "Closed"}
                  </span>
                </div>
                <dl className="mt-5 flex flex-col">
                  {f.hours.map((h, i) => (
                    <div
                      key={DAYS[i]}
                      className={`flex justify-between gap-4 rounded-control px-3 py-2.5 text-[15px] ${i === todayIndex ? "font-semibold text-ink" : ""}`}
                      style={i === todayIndex ? { backgroundColor: "var(--tint)" } : undefined}
                    >
                      <dt className="text-ink">{i === todayIndex ? `${DAYS[i]} · today` : DAYS[i]}</dt>
                      <dd className={`text-right ${i === todayIndex ? "text-ink" : "text-ink-muted"}`}>{dayHoursText(h)}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="flex flex-col overflow-hidden rounded-sheet border bg-surface">
                <div className="relative flex h-44 items-center justify-center overflow-hidden" style={{ backgroundColor: "var(--tint)" }} aria-hidden="true">
                  <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:28px_28px]" />
                  <span className="relative flex size-14 items-center justify-center rounded-full shadow-lg" style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}>
                    <MapPin className="size-7" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6 md:p-8">
                  <h3 className="font-heading text-xl font-semibold text-ink">Find us</h3>
                  <p className="text-[15px] leading-relaxed text-ink">{address || "We work online."}</p>
                  {o.hideExactAddress ? <p className="text-sm text-ink-muted">Message us for the exact address.</p> : null}
                  {directions ? (
                    <a
                      href={directions}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-auto inline-flex h-12 w-fit items-center gap-2 rounded-control px-5 text-[15px] font-semibold hover:brightness-95"
                      style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
                    >
                      <Navigation className="size-5" aria-hidden="true" />
                      Get directions
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="contact-title" className="relative isolate overflow-hidden" style={{ background: "linear-gradient(135deg, var(--primary) 0%, var(--primary-deep) 100%)" }}>
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-14 md:flex-row md:items-center md:justify-between md:px-6 md:py-16">
            <div style={{ color: "var(--on-primary)" }}>
              <h2 id="contact-title" className="font-heading text-[26px] leading-tight font-semibold md:text-[34px]">
                {`Visit or message ${name}`}
              </h2>
              <p className="mt-2 text-[15px] opacity-90">We usually reply quickly on WhatsApp.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-white px-6 text-[15px] font-semibold text-[#212738] hover:bg-white/90"
              >
                <MessageCircle className="size-5" aria-hidden="true" />
                WhatsApp
              </a>
              <a
                href={callHref}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-control border-2 px-6 text-[15px] font-semibold hover:bg-white/10"
                style={{ color: "var(--on-primary)", borderColor: "currentColor" }}
              >
                <Phone className="size-5" aria-hidden="true" />
                Call
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-surface pb-24 lg:pb-0">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-12 md:grid-cols-3 md:px-6">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <BrandMark name={name} logo={media.logo} className="size-10 rounded-[10px] text-sm" />
              <span className="font-heading text-lg font-semibold text-ink">{name}</span>
            </div>
            {o.tagline.trim() ? <p className="text-sm text-ink-muted">{o.tagline}</p> : null}
          </div>
          <div className="flex flex-col gap-2 text-sm text-ink-muted">
            <span className="font-semibold text-ink">Contact</span>
            <a href={callHref} className="hover:text-ink">
              {showNumber(f.phone)}
            </a>
            {f.businessEmail.trim() ? (
              <a href={`mailto:${f.businessEmail.trim()}`} className="break-all hover:text-ink">
                {f.businessEmail.trim()}
              </a>
            ) : null}
            {address ? <span>{address}</span> : null}
          </div>
          <div className="flex flex-col items-start gap-2 text-sm text-ink-muted">
            <span className="font-semibold text-ink">On MeetMyPets</span>
            <a href={site.appUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-ink">
              <Smartphone className="size-4" aria-hidden="true" />
              {`Follow ${name} on MeetMyPets`}
            </a>
            <a href={reportHref} className="inline-flex items-center gap-1.5 hover:text-ink">
              <Flag className="size-4" aria-hidden="true" />
              Report this page
            </a>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-ink-muted md:px-6">
            <Link href="/" className="hover:text-ink">
              Page by MeetMyPets
            </Link>
          </div>
        </div>
      </footer>

      {/* Phones: WhatsApp and Call stay one tap away while scrolling. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-control text-[15px] font-semibold"
            style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
          >
            <MessageCircle className="size-5" aria-hidden="true" />
            WhatsApp
          </a>
          <a href={callHref} className="inline-flex h-12 items-center justify-center gap-2 rounded-control border bg-surface text-[15px] font-semibold text-ink">
            <Phone className="size-5" aria-hidden="true" />
            Call
          </a>
        </div>
      </div>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase" style={{ color: "var(--primary-text)" }}>
      <span className="h-0.5 w-6 rounded-full" style={{ backgroundColor: "var(--accent)" }} aria-hidden="true" />
      {children}
    </p>
  );
}

function Fact({
  icon,
  label,
  value,
  good,
  action,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  good?: boolean;
  action?: { href: string; text: string; external?: boolean };
}) {
  return (
    <div className="flex items-center gap-4 p-3 md:p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: "var(--tint)", color: "var(--primary-text)" }}>
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{label}</span>
        <span className={`truncate text-[15px] font-semibold ${good === undefined ? "text-ink" : good ? "text-success" : "text-ink"}`}>{value}</span>
        {action ? (
          <a
            href={action.href}
            {...(action.external ? { target: "_blank", rel: "noreferrer" } : {})}
            className="text-sm font-semibold underline underline-offset-4"
            style={{ color: "var(--primary-text)" }}
          >
            {action.text}
          </a>
        ) : null}
      </div>
    </div>
  );
}

// Their logo when uploaded, otherwise initials on their primary colour.
function BrandMark({ name, logo, className }: { name: string; logo: string | null; className: string }) {
  const [broken, setBroken] = useState(false);
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "PS";
  if (logo && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- preview blob URL, not optimisable
    return <img src={logo} alt="" onError={() => setBroken(true)} className={`shrink-0 bg-white object-cover ${className}`} />;
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center font-heading font-semibold ${className}`}
      style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function PreviewImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  // eslint-disable-next-line @next/next/no-img-element -- preview blob URL, not optimisable
  return <img src={src} alt={alt} onError={() => setBroken(true)} className={className} />;
}

// Phones open the share sheet; desktops copy the link.
function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
      } catch {
        // The visitor closed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-control border bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-subtle"
    >
      {copied ? <Link2 className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

// Always in fixed MeetMyPets colours, never the business's own, so a page can't fake the badge.
function TrustLabel({ verified }: { verified: boolean }) {
  if (!verified)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#646b7e]">
        <CircleAlert className="size-4" aria-hidden="true" />
        Not verified
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#4056f4]">
      <BadgeCheck className="size-4" aria-hidden="true" />
      Verified
    </span>
  );
}

function Unavailable() {
  return (
    <main id="main" className="flex min-h-svh flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Link href="/" aria-label="PetSpots home" className="rounded-sm">
        <Logo />
      </Link>
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="font-heading text-[28px] leading-tight font-semibold text-ink">This website isn&apos;t available yet</h1>
        <p className="text-[15px] text-ink-muted">Check the address, or the business may have closed its page.</p>
      </div>
      <ButtonLink href="/" variant="secondary">
        Go to PetSpots
      </ButtonLink>
    </main>
  );
}
