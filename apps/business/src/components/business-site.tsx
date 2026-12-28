"use client";

import {
  Ambulance,
  Award,
  Bath,
  Bird,
  BedDouble,
  Bone,
  BriefcaseMedical,
  Calendar,
  CalendarCheck,
  Camera,
  Car,
  Cat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  CircleAlert,
  Clock,
  Dog,
  DoorOpen,
  EyeOff,
  Fish,
  Footprints,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  House,
  Link2,
  Mail,
  MailCheck,
  MapPin,
  MessageCircle,
  Navigation,
  Paintbrush,
  PawPrint,
  Play,
  Quote,
  Receipt,
  Phone,
  Pill,
  Scissors,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smile,
  SprayCan,
  Stethoscope,
  Store,
  Sun,
  Syringe,
  Truck,
  UserRound,
  Volleyball,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { createElement, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
import { chatHref, site, type ChatAbout } from "@/config/business";
import { PREVIEW_KEY, SAVING_CONNECTED } from "@/lib/register/connection";
import { hasShop, offersServices, openingText, readableOnDark, readableOnLight, sellsProducts, textOn, to12h, type FormOne, type Optional } from "@/lib/register/form-state";
import { loadPublicBusiness } from "@/lib/register/load-public";
import { ReportButton } from "@/components/report-page";
import { isVideo } from "@/lib/register/row-photos";
import { mediaUrl, ownsBusiness } from "@/lib/register/save";
import { BOOKING_MODES, CATEGORIES, PET_TYPES, PRODUCT_CATEGORIES } from "@/lib/register/options";

// The form allows 5 on the free plan; the page shows more for paid plans.
const PRODUCTS_MAX = 30;
const PRODUCTS_DESK = 10;

export type PreviewMedia = { logo: string | null; cover: string | null; hero?: string | null };
// `publicOwner` and `gstin` come from the backend on live pages (staff-set name; GST only when verified and not rejected); a preview copy has neither.
export type Saved = { f: FormOne; o: Optional; media?: PreviewMedia; verified?: boolean; owner?: boolean; publicOwner?: string | null; gstin?: string | null };

const BusinessMap = dynamic(() => import("@/components/business-map"), { ssr: false });

type Ask = (message: string, about?: ChatAbout) => string;

const subscribeNothing = () => () => { };


export function readPreview(slug: string): Saved | null {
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

// Two colours blended, as the gallery's three see-through waves do over the page.
const blend = (top: string, under: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(top.slice(i, i + 2), 16) * k + parseInt(under.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("")}`;

// A soft light behind the photo; the far corner darkens only under white text, so contrast never drops.
const heroShade = (primary: string) =>
  `radial-gradient(60% 90% at 88% 30%, rgb(255 255 255 / 0.16), transparent)${textOn(primary) === "#ffffff" ? ", linear-gradient(20deg, rgb(0 0 0 / 0.28), transparent 60%)" : ""}`;

// One design for every business; only their two colours change, and text on them always stays readable.
export function themeCss(primary: string, secondary: string): string {
  return [
    `.biz{--primary:${primary};--primary-hover:${shade(primary, 0.88)};--primary-deep:${shade(primary, 0.62)};--primary-text:${readableOnLight(primary)};--on-wave:${textOn(blend(primary, "#fffafa", 0.49))};--on-primary:${textOn(primary)};--hero-shade:${heroShade(primary)};--accent:${secondary};--on-accent:${textOn(secondary)};--tint:color-mix(in srgb, ${primary} 20%, transparent);--primary-text-base:${readableOnLight(primary)};--tint-base:color-mix(in srgb, ${primary} 20%, transparent)}`,
    `@media (prefers-color-scheme: dark){:root:not(.light) .biz{--primary-text:${readableOnDark(primary)};--on-wave:${textOn(blend(primary, "#212738", 0.49))};--tint:color-mix(in srgb, ${primary} 24%, transparent)}}`,
    `.dark .biz{--primary-text:${readableOnDark(primary)};--on-wave:${textOn(blend(primary, "#212738", 0.49))};--tint:color-mix(in srgb, ${primary} 24%, transparent)}`,
  ].join("");
}

function price(type: string, amount: string): string {
  if (type === "on_request" || !amount.trim()) return "On request";
  const value = `₹${Number(amount).toLocaleString("en-IN")}`;
  return type === "starting_from" ? `From ${value}` : value;
}

// "anna nagar" -> "Anna Nagar"; capitals the owner typed are kept.
const capitalise = (text: string) => text.trim().replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());
const digits = (phone: string) => phone.replace(/\D/g, "");
export const fullNumber = (phone: string) => (digits(phone).length === 10 ? `91${digits(phone)}` : digits(phone));
const showNumber = (phone: string) => {
  const d = digits(phone).slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
};
const FULFILMENT_LABELS: Record<string, string> = { in_store_pickup: "In-store pickup", local_delivery: "Local delivery", ship_india: "Ships across India" };
const SERVICE_MODE_LABELS: Record<string, string> = { at_location: "At our location", home_visit: "Home visits", online: "Online" };
const listText = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
// A list as one phrase: first word capitalised, later items lower-cased unless a name like WhatsApp.
const phrase = (items: string[]) => { const s = listText(items.map((x, i) => (i > 0 && !/^[A-Z][a-z]*[A-Z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x))); return s.charAt(0).toUpperCase() + s.slice(1); };
const sentenceCase = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();
const pad = (n: number) => String(n).padStart(2, "0");
const names = (list: readonly { code: string; name: string }[], codes: string[]) => list.filter((x) => codes.includes(x.code)).map((x) => x.name);

// "Open now · until 8:00 PM" / "Closed · opens at 4:00 PM", for a holiday's own times or Mornings and Evenings; the other choices are days only ("Open today").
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
    if (f.openingSchedule !== "mornings" && f.openingSchedule !== "evenings") return { open: true, text: "Open today" };
    shifts = [[h.opensAt, h.closesAt]];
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

// The page builds only after its data loads, too late for the browser to restore the scroll on a reload or Back; this does it.
function useRestoreScroll(slug: string) {
  useEffect(() => {
    const key = `petspots-scroll:${slug}`;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const returning = nav?.type === "reload" || nav?.type === "back_forward";
    const saved = Number(sessionStorage.getItem(key));
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const save = () => sessionStorage.setItem(key, String(Math.round(window.scrollY)));
    window.addEventListener("pagehide", save);

    let stop = () => {};
    if (returning && saved > 0 && !location.hash) {
      // Photos and sections can still grow the page for a moment, so keep aiming until the spot is reached or the visitor scrolls.
      const aim = () => window.scrollTo({ top: saved, behavior: "instant" });
      const observer = new ResizeObserver(aim);
      observer.observe(document.body);
      const done = () => {
        observer.disconnect();
        clearTimeout(timer);
        for (const e of ["wheel", "touchstart", "keydown"]) window.removeEventListener(e, done);
      };
      const timer = setTimeout(done, 2500);
      for (const e of ["wheel", "touchstart", "keydown"]) window.addEventListener(e, done, { passive: true });
      requestAnimationFrame(aim);
      stop = done;
    }
    return () => {
      stop();
      window.removeEventListener("pagehide", save);
      history.scrollRestoration = previous;
    };
  }, [slug]);
}

function SiteView({ saved }: { saved: Saved }) {
  useRestoreScroll(saved.f.slug);
  const [now] = useState(() => new Date());
  // Preview copies live only in the owner's own browser; a live page asks the database whether the signed-in account owns it.
  const [owner, setOwner] = useState(!SAVING_CONNECTED && saved.owner !== false);
  useEffect(() => {
    if (!SAVING_CONNECTED) return;
    let active = true;
    ownsBusiness(saved.f.slug).then((yes) => active && setOwner(yes));
    return () => {
      active = false;
    };
  }, [saved.f.slug]);
  const { f, o } = saved;
  const media = saved.media ?? { logo: null, cover: null };
  // No main photo: visitors get a centred hero with no frame; only the owner sees an empty frame inviting one.
  const heroPhoto = media.hero ?? null;
  const photoSlot = Boolean(heroPhoto) || owner;
  const verified = saved.verified ?? false;

  const name = f.businessName.trim() || "Pet Business";
  const category = CATEGORIES.find((c) => c.code === f.primaryCategory)?.name ?? "";
  const allCategories = names(CATEGORIES, f.categories);
  const pets = f.allPets ? ["All Pets"] : names(PET_TYPES, f.petTypes);
  const whatsapp = f.whatsappSameAsPhone ? f.phone : f.whatsapp || f.phone;
  const services = offersServices(f.businessModel) ? f.services.filter((s) => s.name.trim()).slice(0, 20) : [];
  const products = sellsProducts(f.businessModel) ? o.products.filter((p) => p.name.trim()) : [];
  const brands = o.topBrands
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);
  // The owner's own line breaks are kept, but never more than one empty line.
  const description = f.description.trim().replace(/\r\n/g, "\n").replace(/\n\s*\n\s*/g, "\n\n");
  const status = openState(f, o, now);
  const area = capitalise(f.area);
  const city = capitalise(f.city);
  const place = [area, city].filter((x) => x.trim()).join(", ");
  const address = o.hideExactAddress ? place : [f.addressLine1, area, city, f.state, f.pinCode].filter((x) => x.trim()).join(", ");
  const directions = !o.hideExactAddress && f.latitude !== null && f.longitude !== null ? `https://www.google.com/maps/search/?api=1&query=${f.latitude},${f.longitude}` : null;
  const whatsappHref = `https://wa.me/${fullNumber(whatsapp)}?text=${encodeURIComponent("Hi, I found you on MeetMyPets")}`;
  const ask: Ask = (message, about) => chatHref(f.slug, message, about);
  const hello = ask(`Hi ${name}, I found you on PetSpots.`);
  // Required for anyone selling products, so a shop that listed no single product still shows what it sells.
  const productKinds = !sellsProducts(f.businessModel) ? [] : PRODUCT_CATEGORIES.filter((c) => f.productCategories.includes(c.code)).map((c) => (c.code === "other" ? f.otherProductCategory.trim() : c.name)).filter(Boolean);
  const callHref = `tel:+${fullNumber(f.phone)}`;
  const reportHref = `mailto:${site.reportEmail}?subject=${encodeURIComponent(`Report: ${site.url}/${f.slug}`)}`;

  const tagline = o.tagline.trim() || `Caring for every pet${city || area ? ` in ${city || area}` : ""}.`;

  const highlights = [
    ...(o.establishedYear ? [{ icon: Calendar, text: `Established ${o.establishedYear}` }] : []),
    ...(pets.length > 0 ? [{ icon: PawPrint, text: pets.join(" · ") }] : []),
    ...(o.emergency ? [{ icon: Clock, text: "24/7 Emergency Care" }] : []),
    ...(allCategories.length > 0 ? [{ icon: BriefcaseMedical, text: allCategories.join(" & ") }] : []),
    { icon: DoorOpen, text: status.text },
  ];
  // A short list is repeated so the strip stays evenly spaced and wider than any screen; its speed follows its length.
  const strip = Array.from({ length: Math.ceil(8 / highlights.length) }, () => highlights).flat();

  const perks = [
    ...(f.fulfilmentModes.includes("in_store_pickup") ? ["in-store pickup"] : []),
    ...(f.fulfilmentModes.includes("local_delivery") ? ["local delivery"] : []),
    ...(f.serviceModes.includes("home_visit") ? ["home visits"] : []),
    ...(o.emergency ? ["round-the-clock emergency care"] : []),
  ];
  const petList = f.allPets || pets.length === 0 ? "all pets" : listText(pets).toLowerCase();
  const offer = allCategories.filter((c) => c !== "Other");
  const whyText = `${offer.length > 0 ? sentenceCase(listText(offer)) : "Trusted care"} for ${petList}${city || area ? ` in ${city || area}` : ""}${perks.length > 0 ? `, with ${listText(perks)}` : ""}.`;

  const years = o.establishedYear ? now.getFullYear() - Number(o.establishedYear) : 0;
  const getOrder = sellsProducts(f.businessModel) ? phrase(f.fulfilmentModes.map((m) => FULFILMENT_LABELS[m]).filter(Boolean)) : "";
  const serveAt = offersServices(f.businessModel) ? phrase(f.serviceModes.map((m) => SERVICE_MODE_LABELS[m]).filter(Boolean)) : "";
  const booking = phrase(names(BOOKING_MODES, o.bookingModes));
  const opening = openingText(f.openingSchedule, f.hours);
  const facts: Fact[] = [
    ...(opening ? [{ icon: Clock, label: "Opening hours", value: opening }] : []),
    { icon: PawPrint, label: "Pets we care for", value: phrase([petList]) },
    ...(o.establishedYear ? [{ icon: Calendar, label: "Caring since", value: years >= 1 ? `${o.establishedYear} · ${years} ${years === 1 ? "year" : "years"}` : o.establishedYear }] : []),
    ...(getOrder ? [{ icon: ShoppingBag, label: "Get your order", value: getOrder }] : []),
    ...(getOrder && f.fulfilmentModes.includes("local_delivery") && f.deliveryRadiusKm ? [{ icon: Truck, label: "Delivery area", value: `Within ${f.deliveryRadiusKm} km` }] : []),
    ...(serveAt ? [{ icon: MapPin, label: "Where we serve", value: serveAt }] : []),
    ...(booking ? [{ icon: CalendarCheck, label: "How to book", value: booking }] : []),
    ...(o.emergency ? [{ icon: Ambulance, label: "Emergency care", value: "Open 24/7" }] : []),
  ];
  const cta = hasShop(f)
    ? { label: "Schedule a visit", text: "Hi, I would like to schedule a visit.", about: { type: "visit" } as ChatAbout }
    : f.serviceModes.includes("home_visit") && offersServices(f.businessModel)
      ? { label: "Book a home visit", text: "Hi, I would like to book a home visit.", about: { type: "visit" } as ChatAbout }
      : { label: "Chat with us", text: "Hi, I have a question.", about: undefined };

  // Only photos the backend's check approved; a preview copy has no status yet, so all of its photos show.
  const galleryPhotos = (o.gallery ?? [])
    .filter((g) => !g.status || g.status === "approved")
    .map((g) => mediaUrl(g.photoPath ?? null))
    .filter((src): src is string => Boolean(src));
  const galleryCaption = `Dedicated to keeping ${petList} happy, healthy, and cared for${city || area ? ` in ${city || area}` : ""}.`;

  // The Owner line is only ever the name staff set, never the legal name typed in the form; a preview copy falls back to the form's GST number.
  const publicOwner = saved.publicOwner?.trim() ?? "";
  const gstin = saved.gstin !== undefined ? (saved.gstin ?? "").trim().toUpperCase() : f.noGst ? "" : f.gstNumber.trim().toUpperCase();
  const checks: Fact[] = [
    ...(publicOwner ? [{ icon: UserRound, label: "Owner", value: publicOwner }] : []),
    gstin ? { icon: Receipt, label: "GSTIN", value: gstin } : { icon: ClipboardCheck, label: "Business details", value: "Reviewed by the MeetMyPets team" },
    ...(allCategories.length > 0 ? [{ icon: Store, label: "Business type", value: listText(allCategories) }] : []),
    ...(o.establishedYear ? [{ icon: Calendar, label: "In business since", value: o.establishedYear }] : []),
    { icon: MailCheck, label: "Business email", value: "Verified" },
  ];

  // Services and Why choose us sit on the deep brand colour; its text is white or dark, whichever reads.
  const brandPanel = `biz-brand-panel ${textOn(shade(f.primaryColour, 0.62)) === "#ffffff" ? "biz-on-dark" : "biz-on-light"}`;

  const navLinks = [
    ...(services.length > 0 ? [{ id: "services", label: "Services" }] : []),
    ...(products.length > 0 || productKinds.length > 0 ? [{ id: "products", label: "Products" }] : []),
    { id: "connect", label: "Contact" },
  ];

  return (
    <div className="biz flex min-h-svh flex-col overflow-x-clip bg-canvas text-ink">
      {/* Reading progress in the business colour; browsers without scroll timelines leave it out */}
      <div aria-hidden="true" className="biz-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] origin-left" style={{ backgroundColor: "var(--primary)" }} />
      <style>{themeCss(f.primaryColour, f.secondaryColour)}</style>

      {/* Hero. From 1024px its sizes are multiples of --u, which shrinks on narrower or shorter screens so the hero fits the first view */}
      <section aria-labelledby="business-name" className={`biz-grain relative isolate overflow-hidden pt-4 pb-8 ${SCALE} md:pt-8 md:pb-16 lg:pt-[calc(48*var(--u))] lg:pb-[calc(72*var(--u))]`} style={{ backgroundColor: "var(--primary)", backgroundImage: "var(--hero-shade)", color: "var(--on-primary)" }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden md:block">
          <span className="absolute top-[8%] right-[-6%] size-[52vw] max-w-[760px] rounded-full bg-white/10 blur-3xl" />
          <span className="absolute top-1/2 right-[6%] size-[46vw] max-h-[680px] max-w-[680px] -translate-y-1/2 rounded-full border border-current opacity-10" />
          <span className="absolute top-1/2 right-[12%] size-[34vw] max-h-[500px] max-w-[500px] -translate-y-1/2 rounded-full border border-current opacity-[0.07]" />
        </div>
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-8 xl:pr-[77px] xl:pl-[45px]">
          <header className="flex h-[60px] items-center justify-between gap-3 rounded-full bg-white pr-2 pl-3 text-[#212738] xl:h-[max(60px,calc(69*var(--u)))] xl:pr-3 xl:pl-5">
            <Link href="/" aria-label="PetSpots home" className="inline-flex items-center gap-3 rounded-sm xl:gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/business-template/mmp-mark.svg" alt="" className="h-10 w-[39px] xl:h-12 xl:w-[47px]" />
              <span className="flex flex-col gap-1 leading-none">
                <span className="font-heading text-2xl leading-none font-extrabold text-petspots xl:text-[28px]">{site.name}</span>
                <span className="block text-sm leading-none font-bold text-[#212738] first-letter:uppercase xl:text-base">{site.family}</span>
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-1 text-base font-bold xl:gap-2 xl:text-lg">
              <nav aria-label="Sections" className="hidden md:block">
                <ul className="flex items-center xl:gap-2">
                  {navLinks.map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`} className="inline-flex h-11 items-center rounded-full px-3 transition-colors hover:bg-[#eef0f6] lg:px-4">
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <ShareButton title={name} className="h-11 rounded-full border border-[#d9dce6] px-4 transition-colors hover:bg-[#eef0f6]" />
            </div>
          </header>

          <div className={photoSlot ? "mt-4 grid grid-cols-1 items-center md:mt-12 md:grid-cols-[minmax(0,1fr)_auto] md:gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:mt-[calc(56*var(--u))] lg:gap-12" : "mt-8 grid grid-cols-1 md:mt-14 lg:mt-[calc(64*var(--u))]"}>
            <div className={photoSlot ? "relative z-10 -mt-11 flex min-w-0 flex-col items-center gap-6 md:mt-0 md:items-start md:gap-10 lg:gap-[calc(48*var(--u))]" : "relative z-10 flex min-w-0 flex-col items-center gap-6 md:gap-10 lg:gap-[calc(48*var(--u))]"}>
              <div className={photoSlot ? "biz-enter @container mx-auto flex w-[92%] max-w-[440px] justify-start md:mx-0 md:w-full md:max-w-none" : "biz-enter @container mx-auto flex w-[92%] max-w-[440px] justify-center md:w-full md:max-w-[620px] lg:max-w-[calc(640*var(--u))]"}>
                <NameCard name={name} category={category} logo={media.logo} verified={verified} />
              </div>
              <p className={`biz-enter max-w-[867px] text-center text-balance ${photoSlot ? "md:text-left" : ""} [animation-delay:120ms] font-heading leading-none font-extrabold break-words ${textOn(f.primaryColour) === "#ffffff" ? "[text-shadow:0_4px_4px_rgb(0_0_0/0.25)]" : ""} ${tagline.length > 50 ? "text-[clamp(2rem,1.47rem+2.25vw,2.75rem)] md:text-[clamp(2.25rem,3.6vw,3.25rem)] lg:text-[calc(52*var(--u))]" : "text-[clamp(2.25rem,1.28rem+4.13vw,3.25rem)] md:text-[clamp(2.75rem,4.8vw,4.5rem)] lg:text-[calc(70*var(--u))]"}`}>{tagline}</p>
              <ul aria-label="Right now" className={`biz-enter flex flex-wrap items-center justify-center gap-2 [animation-delay:180ms] lg:gap-3 ${photoSlot ? "md:justify-start" : ""}`}>
                <li className="inline-flex items-center gap-2 rounded-full bg-current/10 px-3.5 py-1.5 text-sm font-semibold ring-1 ring-current/20 backdrop-blur-sm lg:px-4 lg:py-2 lg:text-base">
                  <span aria-hidden="true" className="relative flex size-2.5">
                    {status.open ? <span className="absolute inset-0 animate-ping rounded-full bg-[#3ddc84] opacity-75" /> : null}
                    <span className={`relative size-2.5 rounded-full ${status.open ? "bg-[#3ddc84]" : "bg-[#ff6b6b]"}`} />
                  </span>
                  {status.text}
                </li>
                {place ? (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-current/10 px-3.5 py-1.5 text-sm font-semibold ring-1 ring-current/20 backdrop-blur-sm lg:px-4 lg:py-2 lg:text-base">
                    <MapPin className="size-4" aria-hidden="true" />
                    {place}
                  </li>
                ) : null}
              </ul>
              {/* Phones and tablets have the same two buttons fixed at the bottom of the screen */}
              <div className={`biz-enter hidden flex-wrap gap-4 [animation-delay:240ms] lg:flex ${photoSlot ? "" : "justify-center"}`}>
                <a href={hello} className="inline-flex h-14 items-center gap-2.5 rounded-sheet bg-white px-7 text-xl font-bold text-[#212738] transition hover:bg-[#eef0f6]">
                  <MessageCircle className="size-6" aria-hidden="true" />
                  Chat
                </a>
                <a href={callHref} className="inline-flex h-14 items-center gap-2.5 rounded-sheet border-2 border-current px-7 text-xl font-bold transition hover:bg-current/10">
                  <Phone className="size-6" aria-hidden="true" />
                  Call
                </a>
              </div>
            </div>

            {/* Phones: photo first, with the name card over its bottom edge. Wider screens: one plain rounded photo, no panel behind it */}
            {photoSlot ? (
              <div className="biz-enter order-first mx-auto w-[84%] max-w-[400px] [animation-delay:200ms] md:order-none md:w-72 lg:w-[calc(510*var(--u))] lg:max-w-none">
                <div className="relative h-[min(88vw,400px)] md:aspect-[4/5] md:h-auto lg:aspect-[510/550]">
                  {heroPhoto ? (
                    // A thin frosted frame in the page's own colour, so a photo on a white background still looks set, not pasted on.
                    <div className="absolute inset-0 rounded-[calc(var(--radius-sheet)+10px)] bg-white/15 p-2.5 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.55)] ring-1 ring-white/30 backdrop-blur-sm md:p-3 xl:rounded-[42px]">
                      {/* eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it */}
                      <img src={heroPhoto} alt={`Photo of ${name}`} className="size-full rounded-sheet bg-white object-cover xl:rounded-[32px]" />
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-sheet border-2 border-dashed border-current/50 bg-[color-mix(in_srgb,var(--primary)_88%,#000)] p-6 text-center xl:rounded-[32px]">
                      <span className="flex size-14 items-center justify-center rounded-2xl bg-current/15">
                        <Camera className="size-7" aria-hidden="true" />
                      </span>
                      <p className="text-lg leading-snug font-bold lg:text-xl">Add a main photo</p>
                      <p className="inline-flex items-center gap-1.5 text-sm opacity-85">
                        <EyeOff className="size-4" aria-hidden="true" />
                        Only you can see this
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Moving highlights: two identical halves, so sliding by one half loops without a jump */}
      <div className="overflow-hidden border-b bg-surface motion-reduce:overflow-x-auto">
        <div className="biz-marquee flex w-max" style={{ animationDuration: `${strip.length * 4}s` }}>
          {[0, 1].map((half) => (
            <ul key={half} aria-hidden={half === 1} className="flex h-14 shrink-0 items-center gap-10 pr-10 xl:h-16 xl:gap-[60px] xl:pr-[60px]">
              {strip.map(({ icon: Icon, text }, i) => (
                <li key={`${text}-${i}`} aria-hidden={i >= highlights.length || undefined} className="flex shrink-0 items-center gap-3 text-base font-semibold whitespace-nowrap text-ink xl:gap-4 xl:text-xl">
                  <Icon className="size-6 shrink-0 xl:size-8" strokeWidth={1.5} style={{ color: "var(--primary-text)" }} aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <main className="relative isolate flex-1 overflow-x-clip bg-[color-mix(in_srgb,#212738_6%,var(--canvas))] pb-1 lg:bg-canvas lg:pb-0">
        {description ? <About name={name} text={description} /> : null}

        {services.length > 0 ? <Services services={services} ask={ask} panel={brandPanel} /> : null}
        {products.length > 0 || productKinds.length > 0 ? <Products products={products} kinds={productKinds} ask={ask} /> : null}

        <WhyChoose name={name} summary={whyText} facts={facts} cta={{ label: cta.label, href: ask(cta.text, cta.about) }} brands={brands} stocks={sellsProducts(f.businessModel)} ask={ask} panel={brandPanel} />

        <Gallery name={name} photos={galleryPhotos} caption={galleryCaption} owner={owner} />

        {verified ? <Verification name={name} checks={checks} /> : null}

        {/* Two crossing lines */}
        <CrossingLines />

        {/* Let's Connect */}
        <section id="connect" aria-labelledby="connect-title" className={`${PANEL} scroll-mt-6 py-4 md:py-6 lg:py-8`}>
          <div className={WIDE}>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch lg:gap-6">
              {/* Left: Rich brand-coloured Connect hub */}
              <div
                className="biz-grain relative flex flex-col justify-between gap-6 overflow-hidden rounded-sheet p-6 shadow-lift md:p-8 xl:p-10"
                style={{ backgroundColor: "var(--primary)", backgroundImage: "var(--hero-shade)", color: "var(--on-primary)" }}
              >
                <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-white/10 blur-3xl" />

                <div className="relative flex flex-col gap-3">
                  <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold tracking-wide backdrop-blur-sm md:text-sm">
                    <span aria-hidden="true" className="size-2 rounded-full bg-[#7cfc00] animate-pulse" />
                    Quick replies on WhatsApp
                  </span>
                  <h2 id="connect-title" className="font-heading text-3xl leading-tight font-extrabold md:text-4xl xl:text-[44px]">
                    Let&apos;s Connect
                  </h2>
                  <p className="max-w-lg text-base opacity-90 md:text-lg">Have a question? We&apos;d love to hear from you!</p>
                </div>

                <div className="relative grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div className="flex items-start gap-3.5 rounded-2xl bg-white/12 p-4 backdrop-blur-sm md:col-span-2 lg:col-span-1 xl:col-span-2">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20" aria-hidden="true">
                      <MapPin className="size-5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold tracking-wider uppercase opacity-75">Visit us</p>
                      <p className="mt-0.5 text-base leading-snug font-semibold break-words md:text-lg">{address || "We operate online"}</p>
                      {o.hideExactAddress ? <p className="mt-1 text-xs opacity-80 md:text-sm">Message us on WhatsApp for the exact address.</p> : null}
                    </div>
                  </div>

                  {whatsapp ? (
                    <a href={whatsappHref} target="_blank" rel="noreferrer" className="group flex items-center gap-3.5 rounded-2xl bg-white/12 p-4 backdrop-blur-sm transition hover:bg-white/20">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 transition group-hover:scale-105" aria-hidden="true">
                        <MessageCircle className="size-5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold tracking-wider uppercase opacity-75">WhatsApp</p>
                        <p className="truncate text-sm font-semibold md:text-base">{showNumber(whatsapp)}</p>
                      </div>
                    </a>
                  ) : null}

                  <a href={callHref} className="group flex items-center gap-3.5 rounded-2xl bg-white/12 p-4 backdrop-blur-sm transition hover:bg-white/20">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 transition group-hover:scale-105" aria-hidden="true">
                      <Phone className="size-5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold tracking-wider uppercase opacity-75">Call</p>
                      <p className="truncate text-sm font-semibold md:text-base">{showNumber(f.phone)}</p>
                    </div>
                  </a>

                  {f.businessEmail.trim() ? (
                    <a href={`mailto:${f.businessEmail.trim()}`} className={`group flex items-center gap-3.5 rounded-2xl bg-white/12 p-4 backdrop-blur-sm transition hover:bg-white/20 ${whatsapp ? "md:col-span-2 lg:col-span-1 xl:col-span-2" : ""}`}>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 transition group-hover:scale-105" aria-hidden="true">
                        <Mail className="size-5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold tracking-wider uppercase opacity-75">Email</p>
                        <p className="truncate text-sm font-semibold md:text-base">{f.businessEmail.trim()}</p>
                      </div>
                    </a>
                  ) : null}
                </div>

                <div className="relative grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-white px-5 text-base font-bold text-[#212738] shadow-sm transition hover:-translate-y-0.5 hover:bg-white/95 hover:shadow-md md:h-14"
                  >
                    <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
                    Message on WhatsApp
                  </a>
                  <a
                    href={ask(cta.text, cta.about)}
                    className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full border-2 border-white/60 bg-white/10 px-5 text-base font-bold backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white/20 md:h-14"
                    style={{ color: "var(--on-primary)" }}
                  >
                    {/visit/i.test(cta.label) ? <CalendarCheck className="size-5 shrink-0" aria-hidden="true" /> : <MessageCircle className="size-5 shrink-0" aria-hidden="true" />}
                    {cta.label}
                  </a>
                </div>
              </div>

              {/* Right: Interactive map when coordinates are saved; otherwise a styled street-grid map preview */}
              <div className="relative flex min-h-[300px] items-center justify-center overflow-hidden rounded-sheet border bg-surface shadow-sm md:min-h-[360px] lg:min-h-full" style={{ borderColor: "color-mix(in srgb, var(--primary) 24%, transparent)" }}>
                {place ? (
                  <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-2 rounded-full bg-surface/95 px-3.5 py-1.5 text-xs font-bold text-ink shadow-sm backdrop-blur-sm md:text-sm">
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: "var(--primary)" }} />
                    {place}
                  </span>
                ) : null}
                {directions && f.latitude !== null && f.longitude !== null ? (
                  <>
                    <BusinessMap lat={f.latitude} lng={f.longitude} colour={f.primaryColour} label={`Map showing ${name}`} />
                    <a href={directions} target="_blank" rel="noreferrer" className="relative z-10 mt-auto mr-auto mb-4 ml-4 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-bold shadow-lg transition hover:brightness-95 md:h-12 md:text-base" style={PRIMARY}>
                      <Navigation className="size-4 md:size-5" aria-hidden="true" />
                      Get directions
                    </a>
                  </>
                ) : (
                  <div className="relative flex size-full min-h-[300px] flex-col items-center justify-center gap-4 p-6 text-center md:min-h-[360px]" style={{ backgroundColor: "var(--tint)" }}>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-50 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:32px_32px]" />
                    <span aria-hidden="true" className="relative flex size-16 items-center justify-center">
                      <span className="absolute inset-0 rounded-full opacity-35 animate-ping" style={{ backgroundColor: "var(--primary)" }} />
                      <span className="relative flex size-16 items-center justify-center rounded-full shadow-lg" style={PRIMARY}>
                        <MapPin className="size-8" strokeWidth={1.75} />
                      </span>
                    </span>
                    <div className="relative z-10 flex flex-col items-center gap-2">
                      <p className="font-heading text-xl font-bold text-ink md:text-2xl">{place || "Online service"}</p>
                      {address && !o.hideExactAddress ? (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm transition hover:brightness-95"
                          style={PRIMARY}
                        >
                          <Navigation className="size-4" aria-hidden="true" />
                          Open in Google Maps
                        </a>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter name={name} slug={f.slug} reportHref={reportHref} owner={owner} />

      {/* Owner only: floats above the Chat and Call bar on phones and tablets, in the corner on desktop. */}
      {owner && SAVING_CONNECTED ? (
        <Link
          href={`/${f.slug}/edit`}
          aria-label="Edit my page"
          title="Edit my page"
          className="fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 inline-flex size-14 items-center justify-center rounded-full bg-petspots text-white shadow-[0_10px_28px_-6px_rgb(33_39_56/0.55)] ring-2 ring-white transition hover:scale-105 hover:bg-[#2f43d9] active:scale-95 md:right-6 lg:right-8 lg:bottom-[84px] lg:size-16"
        >
          <Paintbrush className="size-6 lg:size-7" aria-hidden="true" />
        </Link>
      ) : null}

      {/* Phones: Chat and Call stay one tap away while scrolling. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
          <a
            href={hello}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold"
            style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
          >
            <MessageCircle className="size-5" aria-hidden="true" />
            Chat
          </a>
          <a href={callHref} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-surface text-[15px] font-semibold text-ink">
            <Phone className="size-5" aria-hidden="true" />
            Call
          </a>
        </div>
      </div>
    </div>
  );
}

// --u is one Figma pixel. From 1024px up, sizes are multiples of it, so sections shrink on narrower or shorter screens.
const SCALE = "[--u:clamp(0.72px,min(100vw/1440,100svh/920),1px)]";

// Figma's content width: 1440px with 45px side margins.
const WIDE = "mx-auto w-full max-w-[1440px] px-4 md:px-8 xl:px-[45px]";

const PRIMARY = { backgroundColor: "var(--primary)", color: "var(--on-primary)" };
const OUTLINE = { borderColor: "var(--primary-text)" };
const ICON = { color: "var(--primary-text)" };
const HEADING_SIZE = "text-display";
const HEADING = `font-heading font-bold text-ink ${HEADING_SIZE}`;
// Phones and tablets: each section is a rounded panel on the grey page. Desktop: full-width bands, like a shop's landing page.
const PANEL = "mx-auto my-3 w-[calc(100%-24px)] overflow-hidden rounded-[28px] bg-canvas shadow-lift md:my-4 md:w-[calc(100%-32px)] lg:my-0 lg:w-full lg:rounded-none lg:shadow-none";
// One vertical rhythm for every content section: 64px phones, 80px tablets, about 104px desktop.
const SECTION_Y = "py-16 md:py-20 lg:py-[calc(104*var(--u))]";

const WAVES = [
  { file: "wave-layer-3", top: "0", bottom: "0", height: "70.9vw", drift: "21s" },
  { file: "wave-layer-2", top: "2.72vw", bottom: "34px", height: "65.9vw", drift: "16s" },
  { file: "wave-layer-1", top: "6.5vw", bottom: "58px", height: "60.5vw", drift: "26s" },
];
const WAVE_STEP = 450;
const WALL_START = WAVE_STEP * 2 + 450;
const WALL = [
  { icon: Dog, turn: -4 },
  { icon: Cat, turn: 3 },
  { icon: Bird, turn: -2 },
  { icon: PawPrint, turn: 4 },
];

// A photo that fails to load (moved or missing file) leaves no broken frame behind.
// Item width by how many there are, so one or two items fill the space instead of sitting small and alone.
const GALLERY_WIDTH: Record<number, string> = {
  1: "w-[68%] max-w-[260px] md:max-w-[280px]",
  2: "w-[calc(50%-0.5rem)] max-w-[240px]",
  3: "w-[calc(50%-0.5rem)] max-w-[230px] md:w-[calc(33.333%-1rem)]",
  4: "w-[calc(50%-0.5rem)] max-w-[220px] lg:w-[calc(25%-1.125rem)]",
  5: "w-[calc(50%-0.5rem)] max-w-[200px] md:w-[calc(33.333%-1rem)] lg:w-[calc(20%-1.2rem)]",
};

function GalleryPhoto({ src, style, width }: { src: string; style: React.CSSProperties; width: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  const frame = "aspect-[4/5] w-full rounded-[12px] bg-black/5 object-cover";
  return (
    <li className={`${width} rounded-[18px] bg-white p-1.5 shadow-[0_14px_30px_-18px_rgb(33_39_56/0.45)]`} style={style}>
      {isVideo(src) ? (
        <GalleryVideo src={src} className={frame} onBroken={() => setBroken(true)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className={frame} />
      )}
    </li>
  );
}

// A gallery video waits on its first frame with a play button; once started it has the usual controls, and starting one pauses any other.
function GalleryVideo({ src, className, onBroken }: { src: string; className: string; onBroken: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const start = () => {
    const v = video.current;
    if (!v) return;
    document.querySelectorAll<HTMLVideoElement>("video[data-gallery]").forEach((other) => other !== v && other.pause());
    void v.play().catch(() => undefined);
  };
  return (
    <div className="relative">
      <video
        ref={video}
        data-gallery=""
        // "#t=0.1" makes phones show the first frame instead of a blank box.
        src={`${src}#t=0.1`}
        playsInline
        preload="metadata"
        controls={playing}
        onPlay={() => setPlaying(true)}
        onEnded={() => setPlaying(false)}
        onError={onBroken}
        className={className}
      />
      {playing ? null : (
        <button type="button" onClick={start} aria-label="Play video" className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-black/15 transition hover:bg-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <span className="flex size-14 items-center justify-center rounded-full bg-white/95 text-[#212738] shadow-lg md:size-16">
            <Play className="ml-1 size-6 fill-current md:size-7" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}

// The gallery's three waves rise one at a time, back to front, then the photos (or the photo wall) and the line follow.
function Gallery({ name, photos, caption, owner }: { name: string; photos: string[]; caption: string; owner: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);
  const [still, setStill] = useState(false);

  // Plays each time the section comes into view and resets once it is fully off screen; reduced motion gets fades only.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.intersectionRatio >= 0.12) setEntered(true);
        else if (!entry.isIntersecting) setEntered(false);
      },
      { threshold: [0, 0.12] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const after = (ms: number): React.CSSProperties => ({
    opacity: entered ? 1 : 0,
    transform: entered || still ? "none" : "translateY(28px)",
    transition: entered ? `opacity 600ms ease-out ${ms}ms, transform 700ms cubic-bezier(0.22, 1, 0.36, 1) ${ms}ms` : "none",
  });

  return (
    <section ref={ref} aria-label={`Photos from ${name}`} className="relative isolate overflow-x-clip pt-[max(13vw,5rem)] pb-28 md:pb-32 xl:pb-36" style={{ color: "var(--on-wave)" }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        {WAVES.map((wave, i) => (
          <div
            key={wave.file}
            className="absolute -right-[3vw] -left-[3vw]"
            style={{
              top: wave.top,
              bottom: wave.bottom,
              opacity: entered ? 0.2 : 0,
              transform: entered || still ? "none" : "translateY(110px)",
              transition: entered ? `transform 1000ms cubic-bezier(0.22, 1, 0.36, 1) ${i * WAVE_STEP}ms, opacity 800ms ease-out ${i * WAVE_STEP}ms` : "none",
            }}
          >
            <div
              className="biz-drift absolute inset-0"
              style={{
                maskImage: `url(/business-template/${wave.file}.svg), linear-gradient(#000, #000)`,
                maskSize: `100% ${wave.height}, 100% calc(100% - 23vw)`,
                maskPosition: "top, bottom",
                maskRepeat: "no-repeat",
                animationDuration: wave.drift,
              }}
            >
              <div className="absolute inset-0" style={{ backgroundColor: "var(--primary)" }} />
            </div>
          </div>
        ))}
      </div>

      <div className={`${WIDE} flex flex-col items-center gap-6 xl:gap-8`}>
        {photos.length > 0 ? (
          <ul aria-label="Photos" className="flex w-full flex-wrap justify-center gap-4 md:gap-6">
            {photos.map((src, i) => (
              <GalleryPhoto key={src} src={src} width={GALLERY_WIDTH[Math.min(photos.length, 5)]} style={after(WALL_START + i * 140)} />
            ))}
          </ul>
        ) : (
          <div className="flex w-full flex-col items-center gap-6 md:gap-8">
            {owner ? (
              <div className="flex w-full max-w-[760px] flex-col items-center gap-4 rounded-sheet bg-surface p-5 text-center shadow-lift md:flex-row md:gap-5 md:p-6 md:text-left" style={after(WAVE_STEP * 2 + 250)}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: "var(--tint)", ...ICON }}>
                  <EyeOff className="size-6" aria-hidden="true" />
                </span>
                <p className="flex-1 text-base leading-snug text-ink md:text-lg">
                  <strong className="font-bold">Only you can see this.</strong> Pages with photos get more enquiries. Add at least 4.
                </p>
              </div>
            ) : null}
            <ul aria-label={owner ? "Photo slots" : "Photo wall"} className="grid w-full max-w-[920px] grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4 md:gap-x-5 lg:gap-x-8">
              {WALL.map(({ icon: Icon, turn }, i) => (
                <li key={i} className="flex justify-center" style={after(WALL_START + i * 140)}>
                  {owner ? (
                    <div className="flex aspect-[4/5] w-full max-w-[150px] flex-col md:max-w-[200px] items-center justify-center gap-2 rounded-card border-2 border-dashed bg-white/75 p-3 text-center" style={{ borderColor: "var(--primary-text)" }}>
                      <span className="flex size-12 items-center justify-center rounded-full md:size-14" style={{ backgroundColor: "var(--tint)", ...ICON }}>
                        <Camera className="size-6" aria-hidden="true" />
                      </span>
                      <span className="text-base font-bold text-ink">Add a photo</span>
                      <span className="text-sm text-ink-muted">{`Photo ${i + 1} of 4`}</span>
                    </div>
                  ) : (
                    <div className="relative w-full max-w-[150px] rounded-[6px] bg-white p-2 pb-7 shadow-lift md:max-w-[200px] md:p-2.5 md:pb-9" style={{ rotate: `${turn}deg` }}>
                      <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-3 rounded-[3px]" style={{ backgroundColor: "color-mix(in srgb, var(--accent) 75%, transparent)" }} />
                      <div className="flex aspect-[4/5] items-center justify-center rounded-[3px]" style={stage("var(--primary)")}>
                        <Icon className="size-[38%]" strokeWidth={1.25} aria-hidden="true" style={ICON} />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {owner ? null : (
              <p className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-center text-sm font-semibold text-ink shadow-sm md:text-base" style={after(WALL_START + 600)}>
                <Camera className="size-4 shrink-0" aria-hidden="true" style={ICON} />
                {`Photos from ${name} are coming soon`}
              </p>
            )}
          </div>
        )}
        <p className={`max-w-[760px] text-center font-heading text-2xl leading-snug font-semibold text-balance md:text-3xl lg:text-4xl`} style={after(WALL_START + 750)}>
          {caption}
        </p>
      </div>
    </section>
  );
}

// The real PetSpots mark (mmp-mark.svg), shown in place of the pen stroke once it is complete.
const PETSPOTS_MARK = "M78.6182 17.4023C97.0912 0.85372 118.389 -4.92875 134.871 4.58398C160.413 19.3259 164.715 65.2167 144.479 107.084C128.417 140.319 101.72 161.027 78.6182 160.779C55.5161 161.027 28.8198 140.319 12.7568 107.084C-7.47818 65.2167 -3.17622 19.3259 22.3652 4.58398C38.847 -4.92875 60.1452 0.853726 78.6182 17.4023ZM78.6182 32.1104C71.6745 39.145 65.352 48.0708 60.3096 58.5039C43.7169 92.8351 47.2444 130.465 68.1885 142.554C71.4608 144.442 74.9648 145.596 78.6113 146.066H78.625C82.2715 145.596 85.7755 144.442 89.0479 142.554C109.992 130.465 113.519 92.8351 96.9268 58.5039C91.8843 48.0708 85.5618 39.145 78.6182 32.1104ZM70.833 25.2109C56.7446 14.404 41.2264 11.1497 28.96 18.2295C8.01623 30.318 4.48843 67.9483 21.0811 102.279C27.041 114.611 34.7867 124.839 43.2363 132.324C35.9153 111.261 38.5065 81.5876 51.9854 53.6992C57.2818 42.7405 63.7344 33.1437 70.833 25.2109ZM128.276 18.2295C116.01 11.1496 100.491 14.4037 86.4023 25.2109C93.5011 33.1438 99.9544 42.7403 105.251 53.6992C118.73 81.5878 121.32 111.261 113.999 132.324C122.449 124.839 130.195 114.611 136.155 102.279C152.748 67.9482 149.22 30.318 128.276 18.2295Z";
// The mark's left loop as a brush stroke, evenly spaced from its foot and back: x, y, half thickness. The right loop is its mirror image.
type Dab = readonly [number, number, number];
// prettier-ignore
const LEFT_LOOP: readonly Dab[] = [[79,153.4,7.4],[84.4,152.5,7.5],[89.6,150.6,7.5],[94.3,147.8,7.3],[98.6,144.3,7.1],[102.3,140.2,6.9],[105.4,135.6,6.6],[107.8,130.7,6.4],[109.7,125.5,6.1],[111.1,120.1,5.9],[112,114.7,5.7],[112.5,109.2,5.5],[112.7,103.6,5.3],[112.5,98.1,5.2],[112,92.6,5.1],[111.2,87.2,5],[110.1,81.7,4.9],[108.7,76.4,4.9],[107.2,71.1,4.8],[105.3,65.9,4.8],[103.2,60.8,4.8],[100.9,55.8,4.8],[98.4,50.8,4.8],[95.6,46.1,4.9],[92.7,41.4,4.9],[89.4,36.9,5],[86,32.6,5.1],[82.3,28.5,5.2],[78.3,24.6,5.4],[74.2,20.9,5.5],[69.9,17.6,5.7],[65.2,14.5,6],[60.4,11.9,6.2],[55.3,9.8,6.5],[50,8.3,6.8],[44.5,7.4,7.1],[39,7.4,7.4],[33.5,8.2,7.6],[28.3,10,7.6],[23.5,12.8,7.5],[19.3,16.3,7.3],[15.7,20.5,7],[12.6,25.1,6.7],[10.2,30,6.4],[8.3,35.2,6.1],[7,40.6,5.9],[6,46,5.7],[5.5,51.5,5.5],[5.3,57.1,5.3],[5.5,62.6,5.2],[6,68.1,5.1],[6.8,73.5,5],[7.9,79,4.9],[9.2,84.3,4.9],[10.8,89.6,4.8],[12.7,94.8,4.8],[14.8,99.9,4.8],[17.1,105,4.8],[19.6,109.9,4.8],[22.3,114.7,4.9],[25.3,119.3,4.9],[28.5,123.8,5],[32,128.1,5.1],[35.6,132.3,5.2],[39.5,136.2,5.4],[43.7,139.8,5.5],[48.1,143.2,5.7],[52.7,146.2,5.9],[57.6,148.8,6.2],[62.7,150.9,6.6],[68,152.4,6.9],[73.4,153.3,7.2],[79,153.4,7.4]];
const RIGHT_LOOP: readonly Dab[] = LEFT_LOOP.map(([x, y, w]): Dab => [157.2 - x, y, w]).reverse();
// Steps over which the stroke swells from the line's thickness to the logo's, and is filled in when the pen comes back past the foot.
const SWELL = 9;
const LOOP_STEPS = LEFT_LOOP.length - 1;

// The outline of a brush stroke along the first `length` steps, with a round tip.
function brush(dabs: readonly Dab[], length: number): string {
  const n = Math.min(length, dabs.length - 1);
  if (n <= 0) return "";
  const whole = Math.floor(n);
  const shown = dabs.slice(0, whole + 1).map((d) => [...d]);
  if (n > whole) shown.push([0, 1, 2].map((k) => dabs[whole][k] + (dabs[whole + 1][k] - dabs[whole][k]) * (n - whole)));
  const near: string[] = [];
  const far: string[] = [];
  shown.forEach(([x, y, w], i) => {
    const a = shown[Math.max(0, i - 1)];
    const b = shown[Math.min(shown.length - 1, i + 1)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / size) * w;
    const ny = ((b[0] - a[0]) / size) * w;
    near.push(`${(x - nx).toFixed(2)} ${(y - ny).toFixed(2)}`);
    far.push(`${(x + nx).toFixed(2)} ${(y + ny).toFixed(2)}`);
  });
  const tip = shown[shown.length - 1][2].toFixed(2);
  return `M${near.join("L")}A${tip} ${tip} 0 0 1 ${far.reverse().join("L")}Z`;
}

// The first loop leaves the line at the line's own thickness, keeping its outer edge, then runs on past the foot to fill that stretch in.
function firstLoop(lineHalf: number): readonly Dab[] {
  const start = LEFT_LOOP.slice(0, SWELL).map(([x, y, w], i): Dab => {
    const [ax, ay] = LEFT_LOOP[Math.max(0, i - 1)];
    const [bx, by] = LEFT_LOOP[i + 1];
    const size = Math.hypot(bx - ax, by - ay);
    const u = i / SWELL;
    const thin = lineHalf + (w - lineHalf) * u * u * (3 - 2 * u);
    return [x - ((by - ay) / size) * (w - thin), y + ((bx - ax) / size) * (w - thin), thin];
  });
  return [...start, ...LEFT_LOOP.slice(SWELL), ...LEFT_LOOP.slice(1, SWELL + 2)];
}

// The lowest point of the mark, where the line meets it.
const FOOT = [78.6, 160.8] as const;

// Shares of the time: each half of the line, and the logo between them.
const LINE_SHARE = 0.29;
const LOGO_SHARE = 1 - 2 * LINE_SHARE;

// One pen: the line runs to the middle, curls up into the real mark, and carries on from its foot to the end.
function FooterDivider({ onDrawn }: { onDrawn: (drawn: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const art = useRef<SVGSVGElement>(null);
  const leftLoop = useRef<SVGPathElement>(null);
  const rightLoop = useRef<SVGPathElement>(null);
  const mark = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = ref.current;
    const l = line.current;
    const svg = art.current;
    if (!el || !l || !svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const part = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));
    let raf = 0;
    let at = 0;
    const paint = (t: number) => {
      at = t;
      const unit = svg.clientHeight / 165;
      const half = el.clientWidth / 2 / unit;
      const lineHalf = (el.clientWidth >= 768 ? 2 : 1.5) / unit;
      const [[x0, y0], [x1, y1]] = LEFT_LOOP;
      const logoLength = Math.hypot(x1 - x0, y1 - y0) * LOOP_STEPS * 2 * unit;
      // The line eases to the logo's pace before the join and picks up from it after, so the pen never jerks.
      const pace = Math.max(0.3, Math.min(1.7, logoLength / LOGO_SHARE / (el.clientWidth / 2 / LINE_SHARE)));
      const ease = (u: number) => (2 - pace) * u + (pace - 1) * u * u;
      const run = ease(part(t, 0, LINE_SHARE)) / 2 + (1 - ease(1 - part(t, 1 - LINE_SHARE, 1))) / 2;
      // Drawn in the same picture as the mark, bottom edges level, so there is never a gap or a step between them.
      l.setAttribute("d", run > 0 ? `M${FOOT[0] - half} ${FOOT[1] - lineHalf}H${FOOT[0] - half + run * half * 2}` : "");
      l.setAttribute("stroke-width", String(lineHalf * 2));
      const steps = part(t, LINE_SHARE, 1 - LINE_SHARE) * LOOP_STEPS * 2;
      const whole = steps >= LOOP_STEPS * 2;
      leftLoop.current?.setAttribute("d", whole ? "" : brush(firstLoop(lineHalf), steps));
      rightLoop.current?.setAttribute("d", whole ? "" : brush(RIGHT_LOOP, steps - LOOP_STEPS));
      if (mark.current) mark.current.style.visibility = whole ? "visible" : "hidden";
    };
    const play = () => {
      cancelAnimationFrame(raf);
      // The footer text comes in as the line starts, not after it.
      onDrawn(true);
      if (still) {
        paint(1);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / 4000));
        paint(t);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const reset = () => {
      cancelAnimationFrame(raf);
      paint(0);
      onDrawn(false);
    };
    paint(0);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.intersectionRatio >= 0.6) play();
        else if (!entry.isIntersecting) reset();
      },
      { threshold: [0, 0.6] },
    );
    observer.observe(el);
    // The line's length is measured, so a resized window needs it drawn again.
    const refit = () => paint(at);
    window.addEventListener("resize", refit, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refit);
      cancelAnimationFrame(raf);
    };
  }, [onDrawn]);

  return (
    <div ref={ref} aria-hidden="true" className="relative z-10 flex w-full justify-center overflow-x-clip pt-8 md:pt-10">
      <svg ref={art} viewBox="-12 -2 181.2 165" className="relative h-14 w-[62px] shrink-0 overflow-visible md:h-[72px] md:w-[79px]">
        {/* The mark's foot sits level with the bottom of the line, so one flows into the other */}
        <g data-footer-mark transform="translate(0 2.2)" fill="var(--petspots-text)">
          <path ref={line} stroke="var(--petspots-text)" strokeLinecap="round" />
          <path ref={leftLoop} />
          <path ref={rightLoop} />
          <path ref={mark} d={PETSPOTS_MARK} style={{ visibility: "hidden" }} />
        </g>
      </svg>
    </div>
  );
}

// Figma's footer: PetSpots logo on the left, the MeetMyPets app on the right, then a dark bar with the legal links.
function SiteFooter({ name, slug, reportHref, owner }: { name: string; slug: string; reportHref: string; owner: boolean }) {
  const [drawn, setDrawn] = useState(false);
  const arrive = (ms: number): React.CSSProperties => ({
    opacity: drawn ? 1 : 0,
    transform: drawn ? "none" : "translateY(14px)",
    transition: drawn ? `opacity 600ms ease-out ${ms}ms, transform 700ms cubic-bezier(0.22, 1, 0.36, 1) ${ms}ms` : "none",
  });
  const store = "group inline-flex h-14 w-full items-center gap-3 rounded-2xl bg-[#212738] px-5 text-white shadow-lift transition md:h-[60px]";
  return (
    <footer className="pb-24 lg:pb-0">
      <FooterDivider onDrawn={setDrawn} />
      <div className={`${WIDE} flex flex-col items-center gap-8 py-10 md:flex-row md:items-center md:justify-between md:gap-12 md:py-14 lg:py-16`}>
        <div className="flex flex-col items-center gap-5 md:items-start">
          <Link href="/" aria-label={`${site.name} home`} className="flex items-center gap-3 md:gap-4 lg:gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/business-template/mmp-mark.svg"
              alt=""
              className="h-[77px] w-auto shrink-0 md:h-[98px] lg:h-[128px]"
              style={{
                opacity: drawn ? 1 : 0,
                transform: drawn ? "none" : "scale(0.6) rotate(-14deg)",
                transition: drawn ? "opacity 500ms ease-out, transform 900ms cubic-bezier(0.34, 1.56, 0.64, 1)" : "none",
              }}
            />
            <span className="flex flex-col gap-2" style={arrive(160)}>
              <span className="font-heading text-[46px] leading-none font-extrabold text-petspots-text md:text-6xl lg:text-[80px]">{site.name}</span>
              <span className="text-[23px] leading-none font-bold text-ink first-letter:uppercase md:text-3xl lg:text-[40px]">{site.family}</span>
            </span>
          </Link>
          <p className="max-w-xs text-center text-base text-ink-muted md:text-left" style={arrive(320)}>
            Every happy pet has a favourite Spot.
          </p>
          {/* An owner on a new device has no paint button yet; this is their way in. */}
          {!owner && SAVING_CONNECTED ? (
            <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-base text-ink-muted md:justify-start" style={arrive(400)}>
              Own this business?
              <Link href={`/${slug}/edit`} rel="nofollow" className="inline-flex min-h-11 items-center font-semibold text-petspots-text underline underline-offset-4">
                Log in to edit
              </Link>
            </p>
          ) : null}
        </div>

        <div className="flex w-full max-w-[320px] flex-col items-center gap-3.5 md:w-[300px] lg:w-[320px]" style={arrive(420)}>
          <a href={site.appUrl} target="_blank" rel="noreferrer" className="mb-1 inline-flex items-center gap-2.5" aria-label="MeetMyPets app">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/meetmypets-mark.webp" alt="" className="size-9 lg:size-11" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/photos/meetmypets-wordmark.webp" alt="MeetMyPets" className="h-7 w-auto lg:h-9" />
          </a>
          <a href={site.appUrl} target="_blank" rel="noreferrer" className={`${store} hover:-translate-y-0.5 hover:bg-[#2c344a]`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/business-template/playstore-icon.png" alt="" className="size-7 object-contain" />
            <span className="flex flex-col text-left leading-tight">
              <span className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Get it on</span>
              <span className="text-lg font-bold">Play Store</span>
            </span>
            <ChevronRight className="ml-auto size-5 text-white/50 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
          </a>
          <span className={`${store} opacity-90`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/business-template/appstore-icon.svg" alt="" className="-mx-2 size-11" />
            <span className="flex flex-col text-left leading-tight">
              <span className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Coming soon</span>
              <span className="text-lg font-bold">App Store</span>
            </span>
          </span>
        </div>
      </div>

      <div className="biz-grain bg-[#212738] text-white">
        <div className={`${WIDE} flex flex-col items-center justify-between gap-3 py-5 md:flex-row md:py-4`}>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-base font-bold transition hover:text-white/80 md:text-lg">
            <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full border-2 border-current text-xs font-extrabold">
              ©
            </span>
            {`${site.name} ${site.family}`.replace(" by ", " By ")}
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm font-medium text-white/80 md:text-base">
            <a href={site.termsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center transition hover:text-white">
              Terms
            </a>
            <a href={site.privacyUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center transition hover:text-white">
              Privacy
            </a>
            <a href={site.appUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center transition hover:text-white">
              MeetMyPets
            </a>
            <ShareButton title={name} className="inline-flex min-h-11 items-center gap-1.5 transition hover:text-white" />
            <ReportButton slug={slug} name={name} emailHref={reportHref} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 transition hover:text-white" />
          </div>
        </div>
      </div>
    </footer>
  );
}

// Two full-width crossing SVG waves that draw toward each other on scroll and float gently in opposite phases.
function CrossingLines() {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(() => (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0));

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const raw = (vh - rect.top) / (vh * 0.55);
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const p1 = Math.min(1, progress * 1.15);
  const p2 = Math.max(0, Math.min(1, (progress - 0.1) * 1.12));

  return (
    <div ref={ref} aria-hidden="true" className="relative h-20 w-full overflow-x-clip md:h-28 lg:h-32">
      <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="biz-line-a absolute inset-0 size-full overflow-visible">
        <path
          d="M-20,56 C240,12 460,126 740,86 C1020,46 1220,120 1460,44"
          fill="none"
          stroke="var(--primary-text)"
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - p1}
          style={{ opacity: Math.min(1, p1 * 1.5), filter: "drop-shadow(0 4px 10px color-mix(in srgb, var(--primary) 30%, transparent))" }}
        />
      </svg>
      <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="biz-line-b absolute inset-0 size-full overflow-visible">
        <path
          d="M-20,114 C260,148 520,24 780,74 C1040,124 1240,26 1460,96"
          fill="none"
          stroke="var(--primary-text)"
          strokeWidth="2"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={-(1 - p2)}
          style={{ opacity: Math.min(0.55, p2 * 0.85) }}
        />
      </svg>
    </div>
  );
}


const MORE_BUTTON = "mx-auto mt-8 flex h-12 items-center gap-2 rounded-sheet border-2 px-7 text-lg font-bold text-ink transition hover:bg-surface-subtle";

// A drawn sign for a service without a photo, picked from words in its name.
const SERVICE_ICONS: [RegExp, LucideIcon][] = [
  [/vaccin|inject|jab|shot/i, Syringe],
  [/surg|operat|neuter|spay|steril/i, HeartPulse],
  [/emergenc|urgent|ambulance/i, Ambulance],
  [/dental|teeth|tooth|oral/i, Smile],
  [/consult|check|health|vet|clinic|exam|deworm|weight/i, Stethoscope],
  [/bath|wash|shampoo|spa\b|condition/i, Bath],
  [/groom|hair|cut|trim|nail|styl|shav/i, Scissors],
  [/board|overnight|hostel|hotel|stay/i, House],
  [/day ?care|sitt|creche/i, Sun],
  [/train|obedien|behavio|class/i, GraduationCap],
  [/walk/i, Footprints],
  [/taxi|transport|pick ?up|drop/i, Car],
  [/photo|shoot|portrait/i, Camera],
];
const serviceIcon = (service: string) => SERVICE_ICONS.find(([words]) => words.test(service))?.[1] ?? PawPrint;

// Owners type names in any case; the page always starts them with a capital.
const sentenceStart = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The owner's photo; without one (or if it fails to load) a light stage in their colour with the service's sign, never a stand-in photo.
function ServiceMedia({ service, imgClass = "", iconClass }: { service: FormOne["services"][number]; imgClass?: string; iconClass: string }) {
  const [broken, setBroken] = useState(false);
  const src = mediaUrl(service.photoPath ?? null);
  if (src && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
    return <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className={`absolute inset-0 size-full object-cover ${imgClass}`} />;
  }
  return (
    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={stage("var(--primary)")}>
      <span className={`flex items-center justify-center rounded-full shadow-[0_16px_30px_-12px_rgb(0_0_0/0.4)] ${iconClass}`} style={PRIMARY}>
        {createElement(serviceIcon(service.name), { className: "size-1/2", strokeWidth: 1.6 })}
      </span>
    </span>
  );
}

const hasPhoto = (service: FormOne["services"][number]) => Boolean(service.photoPath);

// A very dark version of the brand colour, so white text always reads on it.
const SHADE = "color-mix(in srgb, var(--primary) 32%, #000)";
const FADE = `linear-gradient(to top, ${SHADE}, color-mix(in srgb, ${SHADE} 78%, transparent) calc(100% - 5rem), transparent)`;

// Phones, tablets and the "View all" grid: the picture on top and the words on their own white panel below, so a long
// description can never cover the photo. Descriptions stop at three lines with "Read more"; the button asks on WhatsApp.
function ServiceCard({ service, compact, href }: { service: FormOne["services"][number]; compact: boolean; href: string }) {
  const note = service.note.trim();
  const [more, setMore] = useState(false);
  const [long, setLong] = useState(false);
  const text = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    const el = text.current;
    if (!el || more) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, note]);

  return (
    <article className={`group flex w-full flex-col overflow-hidden border bg-surface text-ink shadow-lift transition duration-300 hover:shadow-lift-hover ${compact ? "rounded-card" : "rounded-sheet"}`}>
      <a href={href} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" className={`relative block shrink-0 overflow-hidden ${compact ? "h-32 md:h-40 lg:h-44" : "h-56"}`}>
        <ServiceMedia service={service} imgClass="transition-transform duration-500 motion-safe:group-hover:scale-105" iconClass={compact ? "size-16 md:size-20" : "size-24"} />
        <span className={`absolute rounded-full bg-white leading-none font-bold text-[#212738] shadow-md ${compact ? "top-2.5 left-2.5 px-2.5 py-1.5 text-[13px]" : "top-3.5 left-3.5 px-3.5 py-2 text-[15px]"}`}>{price(service.priceType, service.price)}</span>
      </a>
      <div className={`flex flex-1 flex-col items-start ${compact ? "gap-1.5 p-3 md:p-4" : "gap-2 p-5"}`}>
        <h3 className={`w-full font-heading leading-tight font-bold [overflow-wrap:break-word] ${compact ? "text-base md:text-lg" : "text-[22px]"}`}>{sentenceStart(service.name)}</h3>
        {note ? (
          <>
            <span ref={text} id={id} className={`w-full leading-snug break-words text-ink-muted ${compact ? "text-sm" : "text-[15px]"} ${more ? "" : "line-clamp-3"}`}>
              {note}
            </span>
            {long || more ? (
              <button type="button" onClick={() => setMore(!more)} aria-expanded={more} aria-controls={id} className={`-my-1 inline-flex min-h-9 items-center gap-1 font-bold text-ink underline underline-offset-4 ${compact ? "text-[13px]" : "text-sm"}`}>
                {more ? "Show less" : "Read more"}
              </button>
            ) : null}
          </>
        ) : null}
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Ask about ${service.name} in chat`}
          className={`mt-auto inline-flex items-center gap-2 rounded-full font-bold transition hover:brightness-95 ${compact ? "min-h-9 pt-1 text-sm" : "mt-auto h-11 px-5 text-base"}`}
          style={compact ? ICON : PRIMARY}
        >
          <MessageCircle className={`shrink-0 ${compact ? "size-4" : "size-5"}`} aria-hidden="true" />
          Ask in chat
        </a>
      </div>
    </article>
  );
}

// Frame 135's card on wide screens: narrow until it is looked at, then wide with its price and description. On touch
// screens the first tap opens it and the second asks on WhatsApp.
function ServicePanel({ service, open, onOpen, href }: { service: FormOne["services"][number]; open: boolean; onOpen: () => void; href: string }) {
  const note = service.note.trim();
  const photo = hasPhoto(service);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onMouseEnter={onOpen}
      onFocus={onOpen}
      onClick={(e) => {
        if (open) return;
        e.preventDefault();
        onOpen();
      }}
      aria-expanded={open}
      className={`group @container relative flex h-full w-full flex-col justify-end overflow-hidden rounded-sheet shadow-lift ${photo ? "text-white" : "biz-light text-ink ring-1 ring-line"}`}
    >
      <ServiceMedia
        service={service}
        imgClass="transition-transform duration-700 motion-safe:group-hover:scale-105"
        iconClass={`absolute top-[22%] transition-all duration-500 ${open ? "size-[min(calc(150*var(--u)),36cqw)]" : "size-[min(calc(110*var(--u)),58cqw)]"}`}
      />
      <span
        aria-hidden="true"
        className="absolute top-[calc(18*var(--u))] right-[calc(18*var(--u))] flex size-[max(44px,calc(52*var(--u)))] items-center justify-center rounded-full bg-white text-[#212738] shadow-md transition-colors duration-300 group-hover:bg-(--primary) group-hover:text-(--on-primary) group-focus-visible:bg-(--primary) group-focus-visible:text-(--on-primary)"
      >
        <MessageCircle className="size-[max(22px,calc(26*var(--u)))]" />
      </span>
      <span
        className="relative flex flex-col gap-[calc(10*var(--u))] px-[min(calc(24*var(--u)),9cqw)] pt-[calc(110*var(--u))] pb-[calc(28*var(--u))]"
        style={photo ? { backgroundImage: FADE } : undefined}
      >
        {/* Name above the price on a narrow card; side by side, as in Figma, once the card is wide enough */}
        <span className="flex flex-col gap-[calc(10*var(--u))] @[26rem]:flex-row @[26rem]:items-end @[26rem]:justify-between @[26rem]:gap-[calc(20*var(--u))]">
          <h3 className="min-w-0 font-heading leading-[1.04] font-bold [overflow-wrap:break-word]" style={{ fontSize: titleSize(service.name) }}>
            {sentenceStart(service.name)}
          </h3>
          <span
            className={`w-fit shrink-0 rounded-full px-3 py-1.5 text-[max(14px,calc(17*var(--u)))] leading-none font-bold whitespace-nowrap @[26rem]:bg-transparent @[26rem]:p-0 @[26rem]:text-[calc(32*var(--u))] ${photo ? "bg-white/20 backdrop-blur-sm" : ""}`}
            style={photo ? undefined : ICON}
          >
            {price(service.priceType, service.price)}
          </span>
        </span>
        {note ? (
          <span className={`grid transition-[grid-template-rows,opacity] duration-500 motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <span className="min-h-0 overflow-hidden">
              {/* At most four lines over the photo; phones and "View all" show every word */}
              <span className={`line-clamp-4 max-w-[52ch] text-[max(15px,calc(18*var(--u)))] leading-snug break-words ${photo ? "text-white/90" : "text-ink-muted"}`} title={note}>
                {note}
              </span>
            </span>
          </span>
        ) : null}
      </span>
    </a>
  );
}

// How many the phone list shows before "Show more".
const PHONE_SHOWN = 5;

// Phones and tablets: Frame 135 turned on its side. Each service is a slim row; the one tapped opens downwards with its
// photo, full description and WhatsApp button, and the one open before closes.
function ServiceRow({ service, index, open, onToggle, href }: { service: FormOne["services"][number]; index: number; open: boolean; onToggle: () => void; href: string }) {
  const id = useId();
  const note = service.note.trim();
  return (
    <li className={`overflow-hidden rounded-sheet border bg-surface transition-shadow duration-300 ${open ? "shadow-lift" : "shadow-lift"}`} style={open ? { borderColor: "var(--primary)" } : undefined}>
      <h3>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-[76px] w-full items-center gap-3.5 p-2.5 pr-4 text-left">
          <span className={`relative shrink-0 overflow-hidden rounded-2xl transition-all duration-300 ${open ? "size-12" : "size-14"}`}>
            <ServiceMedia service={service} iconClass="size-9" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold tracking-wider text-ink-muted tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="block font-heading text-lg leading-tight font-bold [overflow-wrap:break-word] text-ink">{sentenceStart(service.name)}</span>
            <span className="mt-0.5 block text-sm leading-tight font-bold" style={ICON}>
              {price(service.priceType, service.price)}
            </span>
          </span>
          <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ${open ? "rotate-180" : ""}`} style={open ? PRIMARY : { backgroundColor: "var(--tint)", color: "var(--primary-text)" }}>
            <ChevronDown className="size-5" />
          </span>
        </button>
      </h3>
      <div id={id} className={`grid transition-[grid-template-rows] duration-400 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="px-2.5 pb-3">
            <div className="relative h-52 overflow-hidden rounded-card md:h-64">
              <ServiceMedia service={service} iconClass="size-24" />
            </div>
            <div className="flex flex-col items-start gap-3 px-2 pt-4 pb-1">
              {note ? <p className="text-[15px] leading-relaxed break-words text-ink-muted">{note}</p> : null}
              <a href={href} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-base font-bold transition hover:brightness-95" style={PRIMARY}>
                <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
                Ask in chat
              </a>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

// Figma's 40px, smaller for long names, and never wider than the card fits its longest word (a wide bold letter is up to 0.72 of the size).
function titleSize(name: string): string {
  const longest = Math.max(6, ...name.split(/\s+/).map((word) => word.length));
  const most = name.length > 40 ? 28 : name.length > 22 ? 34 : 40;
  return `min(calc(${most} * var(--u)), ${(82 / (0.72 * longest)).toFixed(1)}cqw)`;
}

// Figma's narrow and open card widths (240 and 560); the open card takes the rest of the row.
const PANEL_OPEN = 560;
const PANEL_SHUT = 240;
const PER_ROW = 5;

const ARROW = "flex size-11 items-center justify-center rounded-full border-2 text-ink transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent lg:size-[max(44px,calc(52*var(--u)))]";

// Up to 20 services. Wide screens: Frame 135's row, five at a time with one opened wide, and arrows to the next five;
// "View all" lays them out as a grid. Phones and tablets: a list that opens one service at a time.
function Services({ services, ask, panel }: { services: FormOne["services"]; ask: Ask; panel: string }) {
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState(0);
  const [rowOpen, setRowOpen] = useState(0);
  const section = useRef<HTMLElement>(null);
  const total = services.length;
  const pages = Math.ceil(total / PER_ROW);
  const onPage = services.slice(page * PER_ROW, page * PER_ROW + PER_ROW);
  const askAbout = (name: string) => ask(`Hi, I'd like to know more about ${name}`, { type: "service", name });

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const turn = (to: number) => {
    setPage(to);
    setOpened(0);
  };
  function showFewer() {
    setAll(false);
    section.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" });
  }

  const firstOnPage = page * PER_ROW + 1;
  const lastOnPage = Math.min(total, firstOnPage + PER_ROW - 1);
  const aside = all ? null : (
    <>
      {/* Wide screens: arrows turn to the next five */}
      {pages > 1 ? (
        <div className="hidden items-center gap-3 lg:flex">
          <p aria-live="polite" className="text-[max(16px,calc(18*var(--u)))] font-semibold whitespace-nowrap text-ink-muted tabular-nums">
            {firstOnPage === lastOnPage ? firstOnPage : `${firstOnPage}–${lastOnPage}`} of {total}
          </p>
          <button type="button" onClick={() => turn(page - 1)} disabled={page === 0} aria-label="Previous services" className={ARROW} style={OUTLINE}>
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => turn(page + 1)} disabled={page === pages - 1} aria-label="Next services" className={ARROW} style={OUTLINE}>
            <ChevronRight className="size-6" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );

  return (
    <section ref={section} id="services" aria-labelledby="services-title" className={`${PANEL} ${panel} ${SCALE} ${SECTION_Y} scroll-mt-6`}>
      <div className={WIDE}>
        <SectionHeading id="services-title" eyebrow="What we offer" lead="Clear prices, no surprises. Tap any service to ask us in chat." aside={aside}>
          Our services
        </SectionHeading>

        <ul aria-label={`${total} services`} className="mt-7 flex max-w-3xl flex-col gap-3 md:mt-8 lg:hidden">
          {(all ? services : services.slice(0, PHONE_SHOWN)).map((s, i) => (
            <ServiceRow key={`${s.name}-${i}`} service={s} index={i} open={i === rowOpen} onToggle={() => setRowOpen(i === rowOpen ? -1 : i)} href={askAbout(s.name)} />
          ))}
        </ul>

        {all ? (
          <ul className="mt-[calc(42*var(--u))] hidden grid-cols-4 items-stretch gap-[calc(20*var(--u))] lg:grid xl:grid-cols-5">
            {services.map((s, i) => (
              <li key={`${s.name}-${i}`} className="flex min-w-0">
                <ServiceCard service={s} compact href={askAbout(s.name)} />
              </li>
            ))}
          </ul>
        ) : (
          <>
            <ul key={page} aria-label={`Services ${firstOnPage} to ${lastOnPage} of ${total}`} className="mt-[calc(42*var(--u))] hidden h-[calc(536*var(--u))] gap-[calc(20*var(--u))] motion-safe:animate-[step-in_300ms_ease-out] lg:flex">
              {onPage.map((s, i) => (
                <li key={`${s.name}-${i}`} className="flex min-w-0 basis-0 transition-[flex-grow] duration-500 ease-out motion-reduce:transition-none" style={{ flexGrow: i === opened || onPage.length === 1 ? PANEL_OPEN : PANEL_SHUT }}>
                  <ServicePanel service={s} open={i === opened || onPage.length === 1} onOpen={() => setOpened(i)} href={askAbout(s.name)} />
                </li>
              ))}
              {/* Fewer than five: the cards keep their size and start from the left, the rest of the row stays empty */}
              {onPage.length < PER_ROW ? <li aria-hidden="true" className="basis-0" style={{ flexGrow: (PER_ROW - onPage.length) * PANEL_SHUT }} /> : null}
            </ul>
            {pages > 1 ? (
              <div className="mt-[calc(24*var(--u))] hidden justify-center gap-2 lg:flex">
                {Array.from({ length: pages }, (_, i) => (
                  <button key={i} type="button" onClick={() => turn(i)} aria-label={`Services ${i * PER_ROW + 1} to ${Math.min(total, i * PER_ROW + PER_ROW)}`} aria-current={i === page ? "true" : undefined} className="flex size-11 items-center justify-center">
                    <span className={`block h-2.5 rounded-full transition-all duration-300 ${i === page ? "w-8" : "w-2.5 bg-line"}`} style={i === page ? PRIMARY : undefined} />
                  </button>
                ))}
              </div>
            ) : null}
          </>
        )}

        {total > PHONE_SHOWN || total > PER_ROW ? (
          <button type="button" onClick={all ? showFewer : () => setAll(true)} aria-expanded={all} className={`${MORE_BUTTON} ${total > PER_ROW ? "" : "lg:hidden"} ${total > PHONE_SHOWN ? "" : "max-lg:hidden"}`} style={OUTLINE}>
            {all ? (
              "Show fewer"
            ) : (
              <>
                <span className="lg:hidden">Show more</span>
                <span className="hidden lg:inline">{`View all ${total} services`}</span>
              </>
            )}
            {all ? <ChevronUp className="size-5" aria-hidden="true" /> : <><ChevronDown className="size-5 lg:hidden" aria-hidden="true" /><LayoutGrid className="hidden size-5 lg:block" aria-hidden="true" /></>}
          </button>
        ) : null}
      </div>
    </section>
  );
}

// A picture for a product until owners can upload photos, picked from words in its name.
const PRODUCT_ICONS: [RegExp, LucideIcon][] = [
  // A bed goes first: its name often mentions a washable cover.
  [/bed|mat\b|cushion|blanket|sofa/i, BedDouble],
  [/shampoo|soap|spray|wash|brush|comb|groom|wipe|perfume/i, SprayCan],
  [/aquarium|fish|tank/i, Fish],
  [/tablet|medicin|supplement|syrup|vitamin|deworm|tick|flea|cone|ointment/i, Pill],
  [/toy|ball|rope|chew/i, Volleyball],
  [/house|kennel|cage|crate|litter/i, House],
  [/food|treat|biscuit|kibble|snack|bone|meal|feed/i, Bone],
];
const productIcon = (product: string) => PRODUCT_ICONS.find(([words]) => words.test(product))?.[1] ?? ShoppingBag;

// A light stage in the brand colour, brightest behind the product — matching Services when no photo is uploaded.
const stage = (colour: string) => ({ backgroundImage: `radial-gradient(circle at 50% 42%, #fff 8%, color-mix(in srgb, ${colour} 14%, #fff) 52%, color-mix(in srgb, ${colour} 34%, #fff) 100%)` });

type Product = Optional["products"][number] & { description?: string };

const priceText = (p: Product) => (p.price.trim() ? `₹${Number(p.price).toLocaleString("en-IN")}` : "Ask price");
const buyMessage = (p: Product) => (p.inStock ? `Hi, I'd like to buy ${p.name}` : `Hi, when will ${p.name} be back in stock?`);

// The product photo multiplied onto the stage (a white photo background disappears into it); without one, its drawn sign.
function ProductPicture({ product, iconClass, zoom }: { product: Product; iconClass: string; zoom?: { on: boolean; x: number; y: number } }) {
  const [broken, setBroken] = useState(false);
  const src = mediaUrl(product.photoPath ?? null);
  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
      <img
        src={src}
        alt={product.name}
        loading="lazy"
        onError={() => setBroken(true)}
        className="relative size-full object-contain mix-blend-multiply transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={zoom ? { transform: zoom.on ? "scale(2.2)" : "none", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
      />
    );
  }
  return (
    <span aria-hidden="true" className={`relative flex items-center justify-center rounded-full shadow-[0_16px_30px_-12px_rgb(0_0_0/0.4)] ${iconClass}`} style={PRIMARY}>
      {createElement(productIcon(product.name), { className: "size-1/2", strokeWidth: 1.6 })}
    </span>
  );
}

function StockLabel({ inStock, className = "" }: { inStock: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-tight font-semibold ${inStock ? "bg-[#bdfd80] text-[#36520f]" : "bg-surface-subtle text-ink-muted"} ${className}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {inStock ? "In stock" : "Out of stock"}
    </span>
  );
}

// The large view: the whole name, price, stock, description when there is one, and a photo that zooms where it is
// tapped or pointed at. A native dialog, so focus stays inside and Escape closes it.
function ProductView({ product, href, onClose }: { product: Product; href: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState({ on: false, x: 50, y: 50 });
  const hasPhoto = Boolean(product.photoPath);
  const titleId = useId();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const aim = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(100%-1.5rem,960px)] overflow-hidden rounded-sheet bg-surface p-0 text-ink shadow-2xl backdrop:bg-[#212738]/70 backdrop:backdrop-blur-sm open:motion-safe:animate-[step-in_250ms_ease-out]"
    >
      <div className="grid max-h-[calc(100dvh-1.5rem)] grid-cols-1 overflow-y-auto md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div
          className={`relative flex aspect-square items-center justify-center overflow-hidden p-6 md:aspect-auto md:min-h-[480px] ${hasPhoto ? (zoom.on ? "cursor-zoom-out touch-none" : "cursor-zoom-in") : ""} ${product.inStock ? "" : "grayscale"}`}
          style={stage("var(--primary)")}
          onPointerDown={(e) => hasPhoto && setZoom({ on: !zoom.on, ...aim(e) })}
          onPointerMove={(e) => zoom.on && setZoom({ on: true, ...aim(e) })}
        >
          <ProductPicture product={product} iconClass="size-40 md:size-52" zoom={zoom} />
          {hasPhoto ? (
            <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#212738] shadow-sm">
              {zoom.on ? <ZoomOut className="size-4" aria-hidden="true" /> : <ZoomIn className="size-4" aria-hidden="true" />}
              {zoom.on ? "Tap to zoom out" : "Tap to zoom in"}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col items-start gap-4 p-5 md:p-8">
          <StockLabel inStock={product.inStock} />
          <h3 id={titleId} className="font-heading text-2xl leading-tight font-bold [overflow-wrap:anywhere] md:text-3xl">
            {sentenceStart(product.name)}
          </h3>
          <p className="font-heading text-2xl leading-none font-extrabold md:text-3xl" style={product.price.trim() ? ICON : undefined}>
            {priceText(product)}
          </p>
          {product.description?.trim() ? <p className="text-base leading-relaxed whitespace-pre-line text-ink-muted">{product.description.trim()}</p> : null}
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className={`mt-auto inline-flex h-12 items-center gap-2 rounded-full px-7 text-lg font-bold transition hover:brightness-95 ${product.inStock ? "" : "border-2 text-ink"}`}
            style={product.inStock ? PRIMARY : OUTLINE}
          >
            {product.inStock ? <ShoppingBag className="size-5" aria-hidden="true" /> : <MessageCircle className="size-5" aria-hidden="true" />}
            {product.inStock ? "Buy in chat" : "Ask when it's back"}
          </a>
        </div>
      </div>
      <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-white text-[#212738] shadow-md hover:bg-[#eef0f6]">
        <X className="size-5" aria-hidden="true" />
      </button>
    </dialog>
  );
}

// One product card: the photo fills the top (the large view shows it uncropped), a thin line in the brand colour, then
// the price tag. The picture opens the large view.
function ProductTile({ product: p, onOpen, href }: { product: Product; onOpen: () => void; href: string }) {
  const [broken, setBroken] = useState(false);
  const src = mediaUrl(p.photoPath ?? null);
  const photo = Boolean(src && !broken);
  return (
    <div className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-sheet border bg-surface shadow-lift transition duration-300 hover:shadow-lift-hover motion-safe:hover:-translate-y-1">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`See ${p.name} larger`}
        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden ${p.inStock ? "" : "grayscale"}`}
        style={photo ? { backgroundColor: "#fff" } : stage("var(--primary)")}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
          <img src={src!} alt="" loading="lazy" onError={() => setBroken(true)} className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-105" />
        ) : (
          <>
            <span aria-hidden="true" className="absolute bottom-[9%] h-[6%] w-[42%] rounded-[50%] bg-black/25 blur-[8px]" />
            <span className="relative flex size-full items-center justify-center transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:scale-105">
              <ProductPicture product={p} iconClass="size-[44%]" />
            </span>
          </>
        )}
        <span aria-hidden="true" className="absolute top-2.5 right-2.5 flex size-9 items-center justify-center rounded-full bg-white/95 text-[#212738] shadow-sm lg:top-[calc(12*var(--u))] lg:right-[calc(12*var(--u))] lg:size-[max(36px,calc(42*var(--u)))]">
          <ZoomIn className="size-[18px]" />
        </span>
        {p.inStock ? null : <StockLabel inStock={false} className="absolute top-2.5 left-2.5 bg-white/95 lg:top-[calc(12*var(--u))] lg:left-[calc(12*var(--u))]" />}
        <span aria-hidden="true" className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 translate-y-2 items-center gap-1.5 rounded-full bg-[#212738]/85 px-3.5 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur-sm transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 pointer-fine:flex">
          <ZoomIn className="size-3.5" />
          View
        </span>
      </button>
      <span aria-hidden="true" className="h-1 shrink-0 lg:h-[max(4px,calc(5*var(--u)))]" style={{ backgroundImage: "linear-gradient(90deg, var(--primary), color-mix(in srgb, var(--primary) 45%, transparent))" }} />
      <div className="@container flex flex-1 flex-col gap-2 px-3 pt-3 pb-3 lg:gap-[calc(10*var(--u))] lg:px-[calc(16*var(--u))] lg:pt-[calc(14*var(--u))] lg:pb-[calc(16*var(--u))]">
        <h3 className="line-clamp-2 font-heading text-[15px] leading-tight font-bold [overflow-wrap:anywhere] text-ink md:text-base lg:text-[max(15px,calc(20*var(--u)))]" title={p.name}>
          {sentenceStart(p.name)}
        </h3>
        <div className="mt-auto flex flex-col items-stretch gap-2 @[12.5rem]:flex-row @[12.5rem]:items-center @[12.5rem]:justify-between">
          <span className={`font-heading text-lg leading-none font-extrabold lg:text-[max(18px,calc(24*var(--u)))] ${p.price.trim() ? "" : "text-base text-ink-muted"}`} style={p.price.trim() ? ICON : undefined}>
            {priceText(p)}
          </span>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={p.inStock ? `Buy ${p.name} in chat` : `Ask in chat when ${p.name} is back`}
            className={`inline-flex h-10 min-w-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition hover:brightness-95 lg:h-[max(40px,calc(44*var(--u)))] lg:text-[max(14px,calc(16*var(--u)))] ${p.inStock ? "" : "border-2 text-ink"}`}
            style={p.inStock ? PRIMARY : OUTLINE}
          >
            {p.inStock ? <ShoppingBag className="size-4 shrink-0" aria-hidden="true" /> : <MessageCircle className="size-4 shrink-0" aria-hidden="true" />}
            {p.inStock ? "Buy" : "Ask"}
          </a>
        </div>
      </div>
    </div>
  );
}

// Up to 5 products: one row on wide screens; phones and tablets swipe through big cards, with dots to jump.
function Products({ products, kinds, ask }: { products: Product[]; kinds: string[]; ask: Ask }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const [current, setCurrent] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  const [all, setAll] = useState(false);
  const listed = products.slice(0, PRODUCTS_MAX);
  const total = listed.length;
  // Zigzag: every second card sits lower. Wide screens count along the row of five, so each column stays in line.
  const drop = (i: number) => `${i % 2 === 1 ? "max-lg:top-8 md:max-lg:top-12" : ""} ${(i % 5) % 2 === 1 ? "lg:top-[calc(72*var(--u))]" : ""}`;

  const onScroll = () => {
    const ul = track.current;
    if (!ul || ul.children.length < 2) return;
    const step = (ul.children[1] as HTMLElement).offsetLeft - (ul.children[0] as HTMLElement).offsetLeft;
    const atEnd = ul.scrollLeft >= ul.scrollWidth - ul.clientWidth - 2;
    setCurrent(atEnd ? total - 1 : Math.min(total - 1, Math.max(0, Math.round(ul.scrollLeft / step))));
  };

  const goTo = (i: number) => {
    const ul = track.current;
    const card = ul?.children[i] as HTMLElement | undefined;
    if (!ul || !card) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ul.scrollTo({ left: card.offsetLeft - parseFloat(getComputedStyle(ul).paddingLeft), behavior: still ? "auto" : "smooth" });
  };

  return (
    <section id="products" aria-labelledby="products-title" className={`${PANEL} ${SCALE} ${SECTION_Y} scroll-mt-6`}>
      <div className={WIDE}>
        <SectionHeading id="products-title" eyebrow="Shop" lead="Tap a product to see it up close, then order it in chat.">
          Our products
        </SectionHeading>
        {total === 0 ? (
          <div className="mt-6 flex flex-col items-start gap-5 rounded-sheet border bg-surface p-6 shadow-sm md:flex-row md:items-center md:justify-between md:p-8">
            <div className="flex flex-col gap-3">
              <p className="font-heading text-lg font-bold text-ink md:text-xl">Available in store</p>
              <ul aria-label="What we sell" className="flex flex-wrap gap-2.5">
                {kinds.map((kind) => (
                  <li key={kind} className="max-w-full rounded-full px-4 py-2 text-sm leading-tight font-semibold break-words text-ink md:text-base" style={{ backgroundColor: "var(--tint)" }}>
                    {kind}
                  </li>
                ))}
              </ul>
            </div>
            <a href={ask("Hi, what do you have in stock?")} target="_blank" rel="noreferrer" className="inline-flex h-12 shrink-0 items-center gap-2.5 rounded-full px-6 text-base font-bold transition hover:brightness-95" style={PRIMARY}>
              <MessageCircle className="size-5" aria-hidden="true" />
              Ask what&apos;s in stock
            </a>
          </div>
        ) : (
          <>
            <ul
              ref={track}
              onScroll={onScroll}
              aria-label={`Products, ${total}`}
              className={`relative -mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3.5 overflow-x-auto overscroll-x-contain px-4 pt-2 pb-5 [scrollbar-width:none] md:-mx-8 md:mt-6 md:scroll-px-8 md:gap-5 md:px-8 lg:mx-0 lg:mt-[calc(40*var(--u))] lg:grid lg:grid-cols-5 lg:gap-[calc(22*var(--u))] lg:overflow-visible lg:px-0 lg:pt-0 [&::-webkit-scrollbar]:hidden ${total > 1 ? "max-lg:pb-13 md:max-lg:pb-17 lg:pb-[calc(72*var(--u))]" : "lg:pb-0"} ${total === 2 ? "max-lg:mx-0 max-lg:grid max-lg:grid-cols-2 max-lg:gap-3 max-lg:overflow-visible max-lg:px-0 md:max-lg:max-w-[600px] md:max-lg:gap-5" : ""}`}
            >
              {listed.map((p, i) => (
                <li key={`${p.name}-${i}`} className={`rise relative flex min-w-0 shrink-0 snap-start lg:w-auto ${drop(i)} ${total === 2 ? "w-auto" : "w-[min(78%,320px)] md:w-[min(42%,340px)]"} ${!all && i >= PRODUCTS_DESK ? "lg:hidden" : ""}`} aria-label={`${i + 1} of ${total}`}>
                  <ProductTile product={p} onOpen={() => setViewing(i)} href={ask(buyMessage(p), { type: "product", name: p.name })} />
                </li>
              ))}
            </ul>
            {total > 8 ? (
              <div className="mt-1 flex items-center justify-center gap-3 lg:hidden">
                <button type="button" onClick={() => goTo(Math.max(0, current - 1))} disabled={current === 0} aria-label="Previous product" className="flex size-11 items-center justify-center rounded-full border bg-surface text-ink transition disabled:opacity-40">
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
                <span className="min-w-16 text-center text-base font-bold text-ink tabular-nums" aria-live="polite">{`${current + 1} / ${total}`}</span>
                <button type="button" onClick={() => goTo(Math.min(total - 1, current + 1))} disabled={current === total - 1} aria-label="Next product" className="flex size-11 items-center justify-center rounded-full border bg-surface text-ink transition disabled:opacity-40">
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
              </div>
            ) : total > 2 ? (
              <div className="mt-1 flex items-center justify-center gap-1 lg:hidden">
                {listed.map((p, i) => (
                  <button key={`dot-${p.name}-${i}`} type="button" onClick={() => goTo(i)} aria-label={`Show ${p.name}`} aria-current={i === current ? "true" : undefined} className="flex h-11 w-7 items-center justify-center">
                    <span aria-hidden="true" className={`h-2 rounded-full transition-all duration-300 ${i === current ? "w-6" : "w-2 opacity-30"}`} style={{ backgroundColor: "var(--primary-text)" }} />
                  </button>
                ))}
              </div>
            ) : null}
            {total > PRODUCTS_DESK ? (
              <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className={`${MORE_BUTTON} hidden lg:flex`} style={OUTLINE}>
                {all ? "Show fewer" : `View all ${total} products`}
                {all ? <ChevronUp className="size-5" aria-hidden="true" /> : <LayoutGrid className="size-5" aria-hidden="true" />}
              </button>
            ) : null}
          </>
        )}
      </div>
      {viewing !== null && listed[viewing] ? <ProductView key={viewing} product={listed[viewing]} href={ask(buyMessage(listed[viewing]), { type: "product", name: listed[viewing].name })} onClose={() => setViewing(null)} /> : null}
    </section>
  );
}

const LONG_ABOUT = 320;

// The owner's story in a card beside its title; long text folds behind Read more on phones.
function About({ name, text }: { name: string; text: string }) {
  // The owner's lines become paragraphs, each starting with a capital; the first reads as the lead.
  const paragraphs = text
    .split(/\n+/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((line) => line.charAt(0).toUpperCase() + line.slice(1));
  const [lead, ...rest] = paragraphs;
  const long = text.length > LONG_ABOUT;
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = body.current;
    if (!el || !long || open) return;
    const observer = new ResizeObserver(() => setOverflows(el.scrollHeight > el.clientHeight + 2));
    observer.observe(el);
    return () => observer.disconnect();
  }, [long, open]);

  return (
    <section id="about" aria-labelledby="about-title" className={`${PANEL} relative isolate scroll-mt-6 ${SCALE} ${SECTION_Y}`}>
      <PawPrint aria-hidden="true" className="absolute -right-10 -bottom-12 -z-10 size-56 -rotate-12 opacity-[0.08] md:size-72" style={ICON} />
      <div className={`${WIDE} grid grid-cols-1 items-start gap-6 md:gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:items-center lg:gap-[calc(72*var(--u))]`}>
        <div className="flex min-w-0 flex-col items-start gap-3 lg:gap-[calc(18*var(--u))]">
          <p className="inline-flex items-center gap-2.5 text-xs font-bold tracking-[0.14em] uppercase md:text-sm" style={ICON}>
            <span aria-hidden="true" className="h-0.5 w-6 rounded-full" style={PRIMARY} />
            Our story
          </p>
          <h2 id="about-title" className={`${HEADING} [overflow-wrap:anywhere]`}>
            About {name}
          </h2>
        </div>
        <div className="relative mt-3 min-w-0 rounded-sheet bg-surface p-6 shadow-lift md:p-10 lg:p-[calc(52*var(--u))]">
          <Quote aria-hidden="true" className="absolute -top-5 left-6 size-11 rounded-2xl p-2.5 md:left-10 md:size-12" style={PRIMARY} />
          <div ref={body} id="about-text" className={`flex flex-col gap-4 break-words text-ink lg:gap-[calc(18*var(--u))] ${open ? "" : "line-clamp-[9] md:line-clamp-none"}`}>
            {lead ? <p className="font-heading text-xl leading-snug font-semibold md:text-2xl lg:text-[max(22px,calc(28*var(--u)))]">{lead}</p> : null}
            {rest.map((line, i) => (
              <p key={i} className="text-base leading-relaxed text-ink/80 md:text-lg lg:text-[max(17px,calc(19*var(--u)))]">
                {line}
              </p>
            ))}
          </div>
          {overflows || open ? (
            <button type="button" aria-expanded={open} aria-controls="about-text" onClick={() => setOpen(!open)} className="mt-3 inline-flex h-11 items-center gap-1.5 text-base font-bold underline underline-offset-4 md:hidden" style={ICON}>
              {open ? "Show less" : "Read more"}
              {open ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
            </button>
          ) : null}
          <p className="mt-6 flex items-center gap-3 border-t pt-5 text-sm font-semibold text-ink-muted md:text-base">
            <span aria-hidden="true" className="h-0.5 w-8 rounded-full" style={PRIMARY} />
            {`The ${name} team`}
          </p>
        </div>
      </div>
    </section>
  );
}

type Fact = { icon: LucideIcon; label: string; value: string };

// Editorial Why Choose + Dark-contrast Top Brands showcase, fully responsive across 375 / 768 / 1024 / 1440.
function WhyChoose({ name, summary, facts, cta, brands, stocks, ask, panel }: { name: string; summary: string; facts: Fact[]; cta: { label: string; href: string }; brands: string[]; stocks: boolean; ask: Ask; panel: string }) {
  const odd = facts.length % 2 === 1;
  return (
    <section aria-labelledby="why-title" className={`${PANEL} ${panel} ${SCALE} ${SECTION_Y}`}>
      <div className={`${WIDE} flex flex-col gap-12 md:gap-14`}>
        {/* Part 1: Open editorial layout + Bento fact grid */}
        <div className={`grid grid-cols-1 items-center gap-8 md:gap-10 ${facts.length > 0 ? "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12" : ""}`}>
          <div className={`flex min-w-0 flex-col gap-4 md:gap-5 ${facts.length > 0 ? "items-start" : "mx-auto max-w-3xl items-center text-center"}`}>
            <p className="inline-flex items-center gap-2.5 text-xs font-bold tracking-[0.14em] uppercase md:text-sm" style={ICON}>
              <span aria-hidden="true" className="h-0.5 w-6 rounded-full" style={PRIMARY} />
              Why choose us
            </p>
            <h2 id="why-title" className="font-heading text-3xl leading-tight font-extrabold [overflow-wrap:anywhere] text-ink md:text-4xl lg:text-[44px]">
              {`Why choose ${name}?`}
            </h2>
            <p className="max-w-[44ch] text-base leading-relaxed text-ink-muted md:text-lg lg:text-xl">{summary}</p>
            <a
              href={cta.href}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full px-7 text-base font-bold shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:brightness-95 sm:w-auto md:h-14 md:text-lg"
              style={PRIMARY}
            >
              <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
              {cta.label}
            </a>
          </div>

          {facts.length > 0 ? (
            <ul aria-label="At a glance" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4">
              {facts.map(({ icon: Icon, label, value }, i) => (
                <li
                  key={label}
                  className={`group relative flex min-w-0 items-center gap-4 overflow-hidden rounded-sheet border bg-surface p-4 shadow-lift transition duration-300 hover:-translate-y-1 hover:shadow-lift-hover md:p-5 ${odd && i === facts.length - 1 ? "sm:col-span-2" : ""}`}
                >
                  <div className="flex shrink-0 items-center justify-between gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl transition group-hover:scale-105" style={{ backgroundColor: "var(--tint)", color: "var(--primary-text)" }}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold tracking-wider text-ink-muted uppercase md:text-xs">{label}</span>
                    <p className="mt-0.5 font-heading text-base leading-snug font-bold break-words text-ink md:text-lg">{value}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* Part 2: Dynamic deep-tinted Top Brands showcase (adapts to each business's primary colour) */}
        {brands.length > 0 ? (
          <div
            className="biz-grain relative overflow-hidden rounded-sheet p-6 text-white shadow-lift md:p-8 lg:p-10"
            style={{ backgroundColor: "color-mix(in srgb, var(--primary) 26%, #141824)" }}
          >
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 size-64 rounded-full opacity-35 blur-3xl" style={{ backgroundColor: "var(--primary)" }} />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-white" aria-hidden="true">
                    <Award className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-heading text-2xl font-bold md:text-3xl">{stocks ? "Top brands we stock" : "Brands we trust"}</h3>
                    <p className="text-sm text-white/70">{`${brands.length} ${brands.length === 1 ? "brand" : "brands"} ${stocks ? "in store" : "we use for your pet"}`}</p>
                  </div>
                </div>
              </div>
              <a
                href={ask(stocks ? "Hi, do you stock this brand: " : "Hi, do you use this brand: ", { type: "brand" })}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#212738] transition hover:bg-white/90 sm:w-auto md:text-base"
              >
                <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                Ask about a brand
              </a>
            </div>

            <ul aria-label={stocks ? "Top brands we stock" : "Brands we trust"} className="relative mt-6 flex flex-wrap gap-3 [--c:1] [--g:0.75rem] sm:[--c:var(--two)] lg:[--c:var(--wide)]" style={{ "--two": brands.length === 1 ? 1 : 2, "--wide": brands.length <= 3 ? brands.length : brands.length === 4 ? 2 : 3 } as React.CSSProperties}>
              {brands.map((raw, i) => {
                const brand = raw.charAt(0).toUpperCase() + raw.slice(1);
                return (
                  <li key={`${raw}-${i}`} className="flex min-w-0 grow basis-[calc((100%-(var(--c)-1)*var(--g))/var(--c)-0.5px)] items-center gap-3.5 rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-sm transition hover:bg-white/14">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl font-heading text-lg font-extrabold" style={PRIMARY}>
                      {brand.charAt(0)}
                    </span>
                    <span className="line-clamp-2 min-w-0 text-base font-bold [overflow-wrap:anywhere] text-white" title={brand}>
                      {brand}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

// A certificate-style card listing what MeetMyPets checked, with the seal, and the ribbon across its foot.
function Verification({ name, checks }: { name: string; checks: Fact[] }) {
  const odd = checks.length % 2 === 1;
  return (
    <section id="verification" aria-labelledby="verification-title" className={`${PANEL} ${SCALE} scroll-mt-6 pt-16 pb-6 md:pt-20 md:pb-8 lg:pt-[calc(104*var(--u))]`}>
      <div className={WIDE}>
        <SectionHeading id="verification-title" eyebrow="Trust & safety" lead="Every verified business is reviewed by the MeetMyPets team before it gets the badge.">
          Business verification
        </SectionHeading>
        <div className="relative mx-auto mt-10 max-w-[1120px] md:mt-14 lg:mt-[calc(64*var(--u))]">
          <div className="rounded-sheet border bg-surface p-2 shadow-lift md:p-3">
            <div
              className="relative grid grid-cols-1 items-center gap-8 rounded-sheet border px-5 pt-6 pb-20 md:px-10 md:pt-10 md:pb-24 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-[calc(48*var(--u))] lg:px-[calc(56*var(--u))] lg:pt-[calc(52*var(--u))] lg:pb-[calc(120*var(--u))]"
              style={{ borderColor: "color-mix(in srgb, var(--primary) 30%, transparent)", backgroundImage: "repeating-radial-gradient(circle at 86% 42%, transparent 0 13px, color-mix(in srgb, var(--primary) 7%, transparent) 13px 14px), radial-gradient(circle at 100% 0%, var(--tint), transparent 50%)" }}
            >
              <div className="flex min-w-0 flex-col gap-5 lg:gap-[calc(28*var(--u))]">
                <p className="inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-xs font-bold tracking-wide whitespace-nowrap uppercase md:px-3.5 md:text-sm" style={{ backgroundColor: "var(--tint)", ...ICON }}>
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Checked by MeetMyPets
                </p>
                <div className="-mt-2 flex items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-col items-start gap-3">
                    <p className="font-heading text-2xl leading-tight font-bold [overflow-wrap:anywhere] text-ink md:text-3xl lg:text-[max(26px,calc(38*var(--u)))]">{`What we checked about ${name}`}</p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/business-template/verified-seal.svg" alt="" className="size-32 shrink-0 rotate-[-12deg] md:size-40 lg:hidden" />
                </div>
                <dl className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:gap-[calc(16*var(--u))]">
                  {checks.map(({ icon: Icon, label, value }, i) => (
                    <div key={label} className={`flex min-w-0 items-center gap-4 rounded-2xl border bg-surface p-4 lg:p-[calc(20*var(--u))] ${odd && i === checks.length - 1 ? "md:col-span-2" : ""}`}>
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl lg:size-[max(44px,calc(52*var(--u)))]" style={PRIMARY}>
                        <Icon className="size-5 lg:size-6" aria-hidden="true" />
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <dt className="text-sm font-semibold tracking-wide text-ink-muted uppercase">{label}</dt>
                        <dd className={`text-base leading-snug font-bold [overflow-wrap:anywhere] text-ink md:text-lg lg:text-[max(16px,calc(20*var(--u)))] ${label === "GSTIN" ? "font-mono tracking-wider" : ""}`}>{value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/business-template/verified-seal.svg" alt="MeetMyPets verified seal" className="hidden rotate-[-12deg] lg:block lg:size-[calc(220*var(--u))]" />
            </div>
          </div>

          {/* Ribbon sized in em, so the folded ends and the banner scale together (10px = 1:1 with Figma) */}
          <div className="relative mx-auto -mt-12 mb-[5em] max-w-[1180px] px-[17.2em] text-[3px] md:-mt-14 md:text-[6px] lg:-mt-[calc(80*var(--u))] lg:text-[8px] xl:text-[10px]">
            {(["left", "right"] as const).map((side) => (
              <span key={side} aria-hidden="true" className={`absolute -bottom-[5em] hidden h-[14.18em] w-[21.12em] items-center justify-center md:flex ${side === "left" ? "left-0" : "right-0"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/business-template/ribbon-${side}.svg`} alt="" className="h-[19.46em] w-[10.75em] max-w-none shrink-0" style={{ transform: side === "left" ? "rotate(79.31deg)" : "rotate(100.69deg) scaleY(-1)" }} />
              </span>
            ))}
            {/* Phones: a real ribbon. The ends, as tall as the banner, sit a little lower behind it, and a dark fold shows where each tucks under */}
            {(["left", "right"] as const).map((side) => (
              <span
                key={`tail-${side}`}
                aria-hidden="true"
                className={`absolute top-[3.3em] -bottom-[3.3em] w-[25em] bg-[#eba900] md:hidden ${side === "left" ? "-left-[4.5em]" : "-right-[4.5em]"}`}
                style={{ clipPath: side === "left" ? "polygon(0 0, 100% 0, 100% 100%, 0 100%, 22% 50%)" : "polygon(0 0, 100% 0, 78% 50%, 100% 100%, 0 100%)" }}
              />
            ))}
            {(["left", "right"] as const).map((side) => (
              <span
                key={`fold-${side}`}
                aria-hidden="true"
                className={`absolute top-full h-[3.3em] w-[3.3em] bg-[#9c7000] md:hidden ${side === "left" ? "left-[17.2em]" : "right-[17.2em]"}`}
                style={{ clipPath: side === "left" ? "polygon(0 0, 100% 0, 100% 100%)" : "polygon(0 0, 100% 0, 0 100%)" }}
              />
            ))}
            <div className="relative flex min-h-[9.2em] items-center justify-center bg-[#ffc107] px-[3em] py-[1.5em] text-center text-[#212738] shadow-[0_4px_4px_rgb(0_0_0/0.25)]">
              {/* Lines balanced to the same width, so a two-line ribbon looks even */}
              <p className="min-w-0 font-heading text-base leading-tight font-semibold text-balance break-words md:text-xl lg:text-[24px] xl:text-[30px] xl:leading-tight">{`${name} is officially verified by MeetMyPets.`}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Every section opens the same way: a small label in the business colour, the title, then one line of context.
function SectionHeading({ id, eyebrow, lead, children, aside }: { id: string; eyebrow?: string; lead?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="rise relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
      <div className="flex max-w-3xl min-w-0 flex-col gap-3 lg:gap-[calc(14*var(--u))]">
        {eyebrow ? (
          <p className="inline-flex items-center gap-2.5 text-xs font-bold tracking-[0.14em] uppercase md:text-sm" style={ICON}>
            <span aria-hidden="true" className="h-0.5 w-6 rounded-full" style={PRIMARY} />
            {eyebrow}
          </p>
        ) : null}
        <h2 id={id} className="font-heading text-display font-bold [overflow-wrap:anywhere] text-ink">
          {children}
        </h2>
        {lead ? <p className="max-w-[60ch] text-base leading-relaxed text-ink-muted md:text-lg">{lead}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </div>
  );
}

// Figma's logo circle joined to a name bar. Sized in em, so the whole card scales from one font size (12.75px = 1:1 with Figma).
function NameCard({ name, category, logo, verified }: { name: string; category: string; logo: string | null; verified: boolean }) {
  const nameSize = name.length <= 12 ? "text-[3.7em]" : name.length <= 24 ? "text-[2.6em]" : name.length <= 36 ? "text-[2em]" : "text-[1.6em]";
  return (
    <div className="relative flex h-[13em] w-[45.2em] max-w-full items-center text-[calc(100cqw/47)] text-[#212738] md:text-[clamp(8.2px,1.1vw,12.75px)] lg:text-[calc(12.75*var(--u))]">
      <div className="absolute inset-y-0 left-0 z-10 flex w-[13em] items-center justify-center rounded-full bg-white">
        <BrandMark name={name} logo={logo} className="size-[10.4em] rounded-full" initialsClassName="text-[4em]" />
      </div>
      <div className="ml-[6.5em] flex h-[9.25em] min-w-0 flex-1 flex-col justify-center gap-[0.5em] rounded-[1.8em] bg-white pr-[7em] pl-[7.75em] text-center">
        <h1 id="business-name" className="min-w-0">
          <span className={`line-clamp-3 font-heading leading-[1.05] font-extrabold break-words ${nameSize}`}>{name}</span>
        </h1>
        {category ? (
          <p className="flex items-center gap-[0.8em]">
            <span aria-hidden="true" className="h-0.5 min-w-[1em] flex-1" style={{ backgroundColor: "var(--primary)" }} />
            <span className="text-[max(1.65em,13px)] leading-tight font-semibold">{category}</span>
            <span aria-hidden="true" className="h-0.5 min-w-[1em] flex-1" style={{ backgroundColor: "var(--primary)" }} />
          </p>
        ) : null}
      </div>
      {verified ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/business-template/verified-badge.svg" alt="Verified business" className="absolute top-1/2 right-[-1.8em] h-[10.4em] w-[7.53em] max-w-none -translate-y-1/2" />
      ) : (
        <span className="absolute right-3 bottom-[81%] inline-flex items-center gap-1 rounded-full border border-[#e7e9f0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#646b7e]">
          <CircleAlert className="size-3.5" aria-hidden="true" />
          Unverified
        </span>
      )}
    </div>
  );
}

// Their logo when uploaded, otherwise initials on their primary colour.
function BrandMark({ name, logo, className, initialsClassName }: { name: string; logo: string | null; className: string; initialsClassName: string }) {
  const [broken, setBroken] = useState(false);
  // Logos close to square, and tall photos, fill the circle; wide wordmarks are shown whole instead of losing their ends.
  const [wide, setWide] = useState(false);
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "PS";
  if (logo && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- preview blob URL, not optimisable
    return <img src={logo} alt="" onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.4)} onError={() => setBroken(true)} className={`shrink-0 ${className} ${wide ? "object-contain" : "bg-white object-cover"}`} />;
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center font-heading font-semibold ${className}`}
      style={{ backgroundColor: "var(--primary)", color: "var(--on-primary)" }}
      aria-hidden="true"
    >
      <span className={initialsClassName}>{initials}</span>
    </span>
  );
}

// Phones open the share sheet; desktops copy the link.
function ShareButton({ title, className = "hover:underline" }: { title: string; className?: string }) {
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
      className={`inline-flex items-center gap-1.5 ${className}`}
    >
      {copied ? <Link2 className="size-4 xl:size-5" aria-hidden="true" /> : <Share2 className="size-4 xl:size-5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

export function Unavailable() {
  return (
    <main id="main" className="flex min-h-svh flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Link href="/" aria-label="PetSpots home" className="rounded-sm">
        <Logo />
      </Link>
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="font-heading text-[28px] leading-tight font-semibold text-ink">This page isn&apos;t available</h1>
        <p className="text-[15px] text-ink-muted">Check the address, or the business may have closed its page.</p>
      </div>
      <ButtonLink href="/" variant="secondary">
        Go to PetSpots
      </ButtonLink>
    </main>
  );
}
