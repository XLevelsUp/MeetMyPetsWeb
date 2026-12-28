"use client";

import { Clock, MapPin, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useMemo } from "react";

import { DefaultCover } from "@/components/default-cover";
import { site } from "@/config/business";
import { mediaUrl } from "@/lib/register/save";
import { openingText, readableOnLight, scheduleFromHours, textOn, type FormFiles, type FormOne } from "@/lib/register/form-state";
import { CATEGORIES } from "@/lib/register/options";

const HOST = site.url.replace(/^https?:\/\//, "");

export function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}

// A small copy of their future website that changes as they type: name, colours, photos, services, hours.
function MiniSite({ f, files }: { f: FormOne; files: FormFiles }) {
  // A newly picked file wins; otherwise the photo saved on an earlier visit.
  const logo = useObjectUrl(files.logo) ?? mediaUrl(f.logoPath);
  const cover = useObjectUrl(files.cover) ?? mediaUrl(f.coverPath);
  const hero = useObjectUrl(files.hero) ?? mediaUrl(f.heroPath);
  const name = f.businessName.trim() || "Your business name";
  const initials = f.businessName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "YB";
  const category = CATEGORIES.find((c) => c.code === f.primaryCategory)?.name;
  const place = [f.area, f.city].filter((x) => x.trim()).join(", ");
  const services = f.services.filter((s) => s.name.trim()).slice(0, 3);
  const onPrimary = textOn(f.primaryColour);

  return (
    <div className="overflow-hidden rounded-card border bg-canvas shadow-sm">
      <div className="flex items-center gap-1.5 border-b bg-surface-subtle px-3 py-2">
        <span className="size-2 rounded-full bg-error/60" aria-hidden="true" />
        <span className="size-2 rounded-full bg-warning/60" aria-hidden="true" />
        <span className="size-2 rounded-full bg-success/60" aria-hidden="true" />
        <span className="ml-2 truncate rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-muted">
          {HOST}/{f.slug || "your-business"}
        </span>
      </div>

      <div className="relative isolate flex min-h-36 flex-col justify-end gap-1 overflow-hidden p-4">
        {cover ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file */}
            <img src={cover} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 to-black/10" aria-hidden="true" />
          </>
        ) : (
          <DefaultCover primary={f.primaryColour} secondary={f.secondaryColour} className="absolute inset-0 -z-20 size-full" />
        )}
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file
          <img src={hero} alt="" className="absolute top-3 right-3 bottom-3 aspect-[4/5] rounded-lg border-2 border-white object-cover shadow-md" />
        ) : null}
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file
          <img src={logo} alt="" className="size-11 rounded-[10px] border-2 border-white bg-white object-cover" />
        ) : (
          <span className="flex size-11 items-center justify-center rounded-[10px] border-2 border-white/80 text-sm font-semibold" style={{ backgroundColor: f.primaryColour, color: onPrimary }}>
            {initials}
          </span>
        )}
        <p className="mt-1 font-heading text-lg leading-tight font-bold transition-all" style={{ color: cover ? "#fff" : onPrimary }}>
          {name}
        </p>
        <p className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: cover ? "#fff" : onPrimary }}>
          {category ? (
            <span className="rounded-full px-2 py-0.5 font-semibold transition-colors" style={{ backgroundColor: f.secondaryColour, color: textOn(f.secondaryColour) }}>
              {category}
            </span>
          ) : null}
          {place ? (
            <span className="inline-flex items-center gap-1 opacity-90">
              <MapPin className="size-3" aria-hidden="true" />
              {place}
            </span>
          ) : null}
        </p>
      </div>

      <div className="flex flex-col gap-3 p-3">
        <div className="grid grid-cols-2 gap-2">
          <span className="inline-flex h-9 items-center justify-center gap-1 rounded-[10px] text-xs font-semibold" style={{ backgroundColor: f.primaryColour, color: onPrimary }}>
            <MessageCircle className="size-3.5" aria-hidden="true" />
            WhatsApp
          </span>
          <span className="inline-flex h-9 items-center justify-center gap-1 rounded-[10px] border bg-surface text-xs font-semibold text-ink">
            <Phone className="size-3.5" aria-hidden="true" />
            Call
          </span>
        </div>

        {f.description.trim() ? <p className="line-clamp-3 text-xs leading-relaxed text-ink-muted">{f.description}</p> : null}

        {services.length > 0 ? (
          <div className="flex flex-col gap-1.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-ink-muted uppercase">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: f.secondaryColour }} aria-hidden="true" />
            Services
          </p>
          <ul className="flex flex-col divide-y rounded-[10px] border bg-surface">
            {services.map((s, i) => (
              <li key={`${s.name}-${i}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-ink">{s.name}</span>
                <span className="shrink-0 font-semibold" style={{ color: readableOnLight(f.primaryColour) }}>
                  {s.priceType === "on_request" ? "On request" : s.price ? `${s.priceType === "starting_from" ? "From " : ""}₹${s.price}` : "—"}
                </span>
              </li>
            ))}
          </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <span
            className="inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors"
            style={{ backgroundColor: f.secondaryColour, color: textOn(f.secondaryColour) }}
          >
            <Clock className="size-3" aria-hidden="true" />
            Opening hours
          </span>
          <p className="text-[11px] text-ink-muted">{openingText(f.openingSchedule || scheduleFromHours(f.hours), f.hours)}</p>
        </div>
      </div>
    </div>
  );
}

// Desktop: a sticky preview beside the form. Phones and tablets: a sheet, opened from the form's bottom bar.
export function LivePreview({ f, files, open, onClose }: { f: FormOne; files: FormFiles; open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);

  return (
    <>
      <aside aria-label="Live preview of your website" className="hidden lg:block">
        <div className="sticky top-24 flex flex-col gap-2">
          <p className="flex items-center gap-1.5 self-start rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink shadow-sm">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            Live preview of your website
          </p>
          <MiniSite f={f} files={files} />
          <p className="text-xs text-ink-muted">Updates as you type.</p>
        </div>
      </aside>

      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Preview of your website" className="fixed inset-0 z-40 flex items-end bg-black/50 lg:hidden" onClick={onClose}>
          <div className="max-h-[85svh] w-full overflow-y-auto rounded-t-sheet bg-canvas p-4 motion-safe:animate-[step-in_200ms_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-heading text-lg font-semibold text-ink">Your website so far</p>
              <button type="button" onClick={onClose} aria-label="Close preview" className="flex size-11 items-center justify-center rounded-control text-ink-muted hover:bg-surface-subtle">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <MiniSite f={f} files={files} />
          </div>
        </div>
      ) : null}
    </>
  );
}
