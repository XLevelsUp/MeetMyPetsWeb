import {
  BadgeCheck,
  Bone,
  Camera,
  Check,
  Clock,
  Fish,
  Flower2,
  GraduationCap,
  HeartHandshake,
  House,
  LayoutList,
  MapPin,
  PawPrint,
  Phone,
  Pill,
  Scissors,
  Search,
  Stethoscope,
  Store,
  ToyBrick,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { BusinessPreview } from "@/components/business-preview";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { copy, site } from "@/config/business";

// One outline icon per category, in the order of copy.audience.items.
const AUDIENCE_ICONS: LucideIcon[] = [
  Stethoscope,
  Scissors,
  GraduationCap,
  House,
  Store,
  Bone,
  Pill,
  PawPrint,
  HeartHandshake,
  ToyBrick,
  Camera,
  Truck,
  Fish,
  Flower2,
];

const FEATURE_ICONS: LucideIcon[] = [Store, LayoutList, Clock, Phone, BadgeCheck, Search];

function SectionHeading({ id, title, lead }: { id: string; title: string; lead: string }) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className="font-heading text-section font-semibold text-ink">
        {title}
      </h2>
      <p className="mt-3 text-base text-ink-muted md:text-lg">{lead}</p>
    </div>
  );
}

export default function HomePage() {
  const year = new Date().getFullYear();

  return (
    <>
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* Hero: the ask and the example side by side from 1024px; stacked below. */}
        <section aria-labelledby="hero-title" className="mx-auto w-full max-w-6xl px-4 pt-12 pb-16 md:px-6 md:pt-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-selected px-3 py-1 text-sm font-semibold text-primary-text">
                <PawPrint className="size-4" aria-hidden="true" />
                {copy.home.eyebrow}
              </p>
              <h1 id="hero-title" className="mt-5 max-w-xl font-heading text-hero font-semibold text-ink">
                {copy.home.title}
              </h1>
              <p className="mt-5 max-w-xl text-base text-ink-muted md:text-lg">{copy.home.lead}</p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/register" className="w-full sm:w-auto">
                  {copy.home.primaryCta}
                </ButtonLink>
                <ButtonLink href="#how-it-works" variant="secondary" className="w-full sm:w-auto">
                  {copy.home.secondaryCta}
                </ButtonLink>
              </div>

              <ul className="mt-8 flex flex-col gap-2.5 md:flex-row md:flex-wrap md:gap-x-6">
                {copy.home.reassurance.map((line) => (
                  <li key={line} className="flex items-center gap-2 text-sm text-ink-muted">
                    <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            <BusinessPreview />
          </div>
        </section>

        {/* Who it's for */}
        <section aria-labelledby="audience-title" className="border-y bg-surface-subtle">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6 md:py-20">
            <SectionHeading id="audience-title" title={copy.audience.title} lead={copy.audience.lead} />
            <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {copy.audience.items.map((item, i) => {
                const Icon = AUDIENCE_ICONS[i] ?? PawPrint;
                return (
                  <li key={item} className="flex min-h-14 items-center gap-3 rounded-card border bg-surface px-4 py-3">
                    <Icon className="size-5 shrink-0 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-[15px] font-semibold text-ink">{item}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* What you get */}
        <section id="features" aria-labelledby="features-title" className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6 md:py-24">
          <SectionHeading id="features-title" title={copy.features.title} lead={copy.features.lead} />
          <ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {copy.features.items.map((f, i) => {
              const Icon = FEATURE_ICONS[i] ?? Check;
              return (
                <li key={f.title} className="rounded-card border bg-surface p-5">
                  <span className="flex size-11 items-center justify-center rounded-control bg-selected text-primary-text">
                    <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-heading text-lg font-semibold text-ink">{f.title}</h3>
                  <p className="mt-2 text-[15px] text-ink-muted">{f.body}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* How it works + what to keep ready */}
        <section id="how-it-works" aria-labelledby="steps-title" className="border-y bg-surface-subtle">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-12 px-4 py-16 md:px-6 md:py-24 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <div>
              <SectionHeading id="steps-title" title={copy.steps.title} lead={copy.steps.lead} />
              <ol className="mt-10 flex flex-col gap-6">
                {copy.steps.items.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-base font-semibold text-on-primary"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-heading text-lg font-semibold text-ink">{s.title}</h3>
                      <p className="mt-1 text-[15px] text-ink-muted">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-8 rounded-card border bg-surface p-4 text-sm text-ink-muted">{copy.steps.later}</p>
            </div>

            <aside aria-labelledby="checklist-title" className="h-fit rounded-card border bg-surface p-5 md:p-6">
              <h3 id="checklist-title" className="font-heading text-xl font-semibold text-ink">
                {copy.checklist.title}
              </h3>
              <p className="mt-1.5 text-sm text-ink-muted">{copy.checklist.lead}</p>
              <ul className="mt-5 flex flex-col gap-3">
                {copy.checklist.items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[15px] text-ink">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        {/* FAQ: native disclosure, keyboard-ready without script */}
        <section id="faq" aria-labelledby="faq-title" className="mx-auto w-full max-w-3xl px-4 py-16 md:px-6 md:py-24">
          <h2 id="faq-title" className="font-heading text-section font-semibold text-ink">
            {copy.faq.title}
          </h2>
          <div className="mt-8 flex flex-col gap-3">
            {copy.faq.items.map((item) => (
              <details key={item.q} className="group rounded-card border bg-surface px-5 open:pb-4">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span
                    className="text-xl leading-none text-ink-muted transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="text-[15px] text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing ask */}
        <section aria-labelledby="closing-title" className="mx-auto w-full max-w-6xl px-4 pb-20 md:px-6">
          <div className="flex flex-col items-start gap-6 rounded-sheet border bg-selected p-6 md:flex-row md:items-center md:justify-between md:p-10">
            <div>
              <h2 id="closing-title" className="font-heading text-section font-semibold text-ink">
                {copy.closing.title}
              </h2>
              <p className="mt-2 text-base text-ink-muted">{copy.closing.lead}</p>
            </div>
            <ButtonLink href="/register" className="w-full shrink-0 md:w-auto">
              {copy.home.primaryCta}
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-muted md:flex-row md:items-center md:justify-between md:px-6">
          <p className="flex items-center gap-2">
            <MapPin className="size-4" aria-hidden="true" />
            {copy.footer.rights.replace("{year}", String(year))}
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <a href={site.privacyUrl} className="font-semibold hover:text-ink">
              {copy.footer.privacy}
            </a>
            <a href={site.termsUrl} className="font-semibold hover:text-ink">
              {copy.footer.terms}
            </a>
            <a href={site.appUrl} className="font-semibold hover:text-ink">
              {copy.footer.app}
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
