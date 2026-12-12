import { BadgeCheck, Clock, MapPin, MessageCircle, PawPrint, Phone } from "lucide-react";

import { copy } from "@/config/business";

const p = copy.home.preview;

// Illustration of the owner's future website: placeholders ("Your brand", "Your service") say what goes where.
// The teal stands in for the owner's chosen brand colour.
const EXAMPLE_BRAND = "#0f766e";

export function BusinessPreview() {
  return (
    <figure className="relative mx-auto w-full max-w-sm">
      <div className="overflow-hidden rounded-sheet border bg-surface shadow-layer">
        <div className="h-20" style={{ backgroundColor: EXAMPLE_BRAND }} aria-hidden="true" />
        <div className="px-5 pb-5">
          <div
            className="relative -mt-8 flex size-16 items-center justify-center rounded-card border-4 border-surface text-white"
            style={{ backgroundColor: EXAMPLE_BRAND }}
            aria-hidden="true"
          >
            <PawPrint className="size-7" />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="font-heading text-lg font-semibold text-ink">{p.name}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-selected px-2 py-0.5 text-xs font-semibold text-petspots-text">
              <BadgeCheck className="size-3.5" aria-hidden="true" />
              {p.verified}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
            {p.category}
            <span aria-hidden="true">·</span>
            <MapPin className="size-3.5" aria-hidden="true" />
            {p.place}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <span className="inline-flex h-11 items-center justify-center gap-1.5 rounded-control text-sm font-semibold text-white" style={{ backgroundColor: EXAMPLE_BRAND }}>
              <MessageCircle className="size-4" aria-hidden="true" />
              {p.whatsapp}
            </span>
            <span className="inline-flex h-11 items-center justify-center gap-1.5 rounded-control border text-sm font-semibold text-ink">
              <Phone className="size-4" aria-hidden="true" />
              {p.call}
            </span>
          </div>

          <div className="mt-5 rounded-card bg-surface-subtle p-4">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{p.servicesTitle}</p>
            <ul className="mt-2 flex flex-col divide-y">
              {p.services.map((s, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-ink">{s.name}</span>
                  <span className="shrink-0 font-semibold text-ink">{s.price}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-sm text-ink-muted">
            <Clock className="size-4" aria-hidden="true" />
            {p.hours}
          </p>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-ink-muted">
        {p.label} · {p.yourColours}
      </figcaption>
    </figure>
  );
}
