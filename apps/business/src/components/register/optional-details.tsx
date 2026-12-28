"use client";

import { Plus, Trash2 } from "lucide-react";

import { ChoiceChips, Field, FieldError, FileField, RequiredMark, TextInput, Toggle } from "@/components/register/fields";
import { GalleryField } from "@/components/register/gallery-field";
import { RowPhotoField } from "@/components/register/row-photo-field";
import { documentProblem, type Errors, type FormFiles, type Optional } from "@/lib/register/form-state";
import { BOOKING_MODES, LIMITS } from "@/lib/register/options";

// Everything here can be filled now or later; none of it blocks review.
export function OptionalDetails({
  o,
  set,
  files,
  setFile,
  errors,
  showProducts,
  showServices,
  showEmergency,
}: {
  o: Optional;
  set: (patch: Partial<Optional>) => void;
  files: FormFiles;
  setFile: (key: keyof FormFiles, file: File | null) => void;
  errors: Errors;
  showProducts: boolean;
  showServices: boolean;
  showEmergency: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      <section className="field-theme flex flex-col gap-6 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
        <h3 className="font-heading text-lg font-semibold text-ink">More about you</h3>
        <MoreFields o={o} set={set} errors={errors} />
        {showServices ? (
          <Field label="How do customers book?">
            {({ describedBy }) => <ChoiceChips name="bookingModes" options={BOOKING_MODES} value={o.bookingModes} onChange={(bookingModes) => set({ bookingModes })} describedBy={describedBy} />}
          </Field>
        ) : null}
        {showEmergency ? <Toggle checked={o.emergency} onChange={(emergency) => set({ emergency })} label="We take emergency cases" /> : null}
        <Toggle checked={o.hideExactAddress} onChange={(hideExactAddress) => set({ hideExactAddress })} label="Hide my exact address" />
      </section>

      <section className="field-theme flex flex-col gap-4 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
        <h3 className="font-heading text-lg font-semibold text-ink">Gallery</h3>
        <GalleryField id="gallery-photos" photos={o.gallery} onChange={(gallery) => set({ gallery })} />
      </section>

      {showProducts ? (
        <section className="field-theme flex flex-col gap-5 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
          <h3 className="font-heading text-lg font-semibold text-ink">Products</h3>
          <Field label="Top brands you stock">
            {({ id, describedBy }) => <TextInput id={id} maxLength={LIMITS.addressMax} value={o.topBrands} placeholder="e.g. Royal Canin, Pedigree, Drools" onChange={(e) => set({ topBrands: e.target.value })} aria-describedby={describedBy} />}
          </Field>
        </section>
      ) : null}

      <HolidayFields o={o} set={set} errors={errors} />

      <section className="field-theme flex flex-col gap-5 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
        <h3 className="font-heading text-lg font-semibold text-ink">Extra document</h3>
        <Field label="Business proof">
          {({ id, describedBy }) => (
            <FileField id={id} kind="document" file={files.businessProof} onChange={(file) => setFile("businessProof", file)} check={documentProblem} accept="image/jpeg,application/pdf" requirements="JPEG or PDF · up to 10 MB" describedBy={describedBy} />
          )}
        </Field>
      </section>
    </div>
  );
}

type PartProps = { o: Optional; set: (patch: Partial<Optional>) => void; errors: Errors };

// Tagline, year and social link.
export function MoreFields({ o, set, errors }: PartProps) {
  return (
    <>
      <Field label="Tagline" error={errors.tagline}>
        {({ id, describedBy, invalid }) => (
          <TextInput id={id} maxLength={LIMITS.taglineMax} value={o.tagline} placeholder="e.g. Gentle grooming for every pet" onChange={(e) => set({ tagline: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Field label="Year established" error={errors.establishedYear}>
          {({ id, describedBy, invalid }) => (
            <TextInput id={id} inputMode="numeric" maxLength={4} value={o.establishedYear} placeholder="e.g. 2018" onChange={(e) => set({ establishedYear: e.target.value.replace(/\D/g, "") })} aria-describedby={describedBy} aria-invalid={invalid} className="max-w-40" />
          )}
        </Field>
        <Field label="Instagram or social media link" error={errors.socialUrl}>
          {({ id, describedBy, invalid }) => (
            <TextInput id={id} type="url" inputMode="url" maxLength={LIMITS.urlMax} value={o.socialUrl} placeholder="https://instagram.com/yourbusiness" onChange={(e) => set({ socialUrl: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>
      </div>
    </>
  );
}

export function HolidayFields({ o, set, errors }: PartProps) {
  const updateHoliday = (i: number, patch: Partial<Optional["holidays"][number]>) => set({ holidays: o.holidays.map((h, j) => (j === i ? { ...h, ...patch } : h)) });

  return (
    <section className="field-theme flex flex-col gap-5 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
      <h3 className="font-heading text-lg font-semibold text-ink">Holidays and special days</h3>
      <div className="flex flex-col gap-3">
        {o.holidays.map((h, i) => (
          <div key={i} className="grid grid-cols-1 gap-3 rounded-control border bg-surface-subtle p-3 md:grid-cols-[auto_auto_minmax(0,1fr)_auto] md:items-end">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
              Date
              <TextInput type="date" value={h.date} onChange={(e) => updateHoliday(i, { date: e.target.value })} className="w-44" />
            </label>
            <div className="flex h-12 items-center">
              <Toggle checked={h.closed} onChange={(closed) => updateHoliday(i, { closed })} label={h.closed ? "Closed" : "Open"} />
            </div>
            {h.closed ? (
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                Note (optional)
                <TextInput value={h.note} placeholder="e.g. Diwali" onChange={(e) => updateHoliday(i, { note: e.target.value })} />
              </label>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <TextInput type="time" aria-label="Opens" value={h.opensAt} onChange={(e) => updateHoliday(i, { opensAt: e.target.value })} className="w-32" />
                to
                <TextInput type="time" aria-label="Closes" value={h.closesAt} onChange={(e) => updateHoliday(i, { closesAt: e.target.value })} className="w-32" />
              </div>
            )}
            <button type="button" onClick={() => set({ holidays: o.holidays.filter((_, j) => j !== i) })} aria-label="Remove this day" className="flex size-12 items-center justify-center justify-self-end rounded-control text-ink-muted hover:bg-surface hover:text-error">
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
            <FieldError id={`holidays-${i}-error`} message={errors[`holidays.${i}`]} />
          </div>
        ))}
        <button type="button" onClick={() => set({ holidays: [...o.holidays, { date: "", closed: true, opensAt: "10:00", closesAt: "14:00", note: "" }] })} className="inline-flex h-11 items-center gap-2 self-start rounded-control px-3 text-[15px] font-semibold text-primary-text hover:bg-selected">
          <Plus className="size-5" aria-hidden="true" />
          Add a day
        </button>
      </div>
    </section>
  );
}

// The product list: name, price, in stock and a photo, up to the plan's limit.
export function ProductShowcase({ o, set, errors }: { o: Optional; set: (patch: Partial<Optional>) => void; errors: Errors }) {
  const updateProduct = (i: number, patch: Partial<Optional["products"][number]>) => set({ products: o.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] font-semibold text-ink">
        Your products
        <RequiredMark />
      </p>
      <FieldError id="products-error" message={errors.products} />
      {o.products.map((p, i) => (
        <div key={i} className="grid grid-cols-1 gap-3 rounded-control border bg-surface-subtle p-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,0.7fr)_auto_auto] md:items-end">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            Product name
            <TextInput value={p.name} maxLength={LIMITS.serviceNameMax} onChange={(e) => updateProduct(i, { name: e.target.value })} aria-invalid={Boolean(errors[`products.${i}.name`])} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            Price (₹)
            <TextInput inputMode="decimal" maxLength={9} value={p.price} onChange={(e) => updateProduct(i, { price: e.target.value })} aria-invalid={Boolean(errors[`products.${i}.price`])} />
          </label>
          <div className="flex h-12 items-center">
            <Toggle checked={p.inStock} onChange={(inStock) => updateProduct(i, { inStock })} label={p.inStock ? "In stock" : "Out of stock"} />
          </div>
          <button type="button" onClick={() => set({ products: o.products.filter((_, j) => j !== i) })} aria-label={`Remove product ${p.name || i + 1}`} className="flex size-12 items-center justify-center justify-self-end rounded-control text-ink-muted hover:bg-surface hover:text-error">
            <Trash2 className="size-5" aria-hidden="true" />
          </button>
          <div className="md:col-span-4">
            <RowPhotoField id={`product-photo-${i}`} row={p} onChange={(patch) => updateProduct(i, patch)} label={p.name.trim() || `product ${i + 1}`} />
          </div>
          <FieldError id={`products-${i}-error`} message={errors[`products.${i}.name`] ?? errors[`products.${i}.price`]} />
        </div>
      ))}
      <button type="button" disabled={o.products.length >= LIMITS.productsMax} onClick={() => set({ products: [...o.products, { name: "", price: "", inStock: true }] })} className="inline-flex h-11 items-center gap-2 self-start rounded-control px-3 text-[15px] disabled:cursor-not-allowed disabled:opacity-50 font-semibold text-primary-text hover:bg-selected">
        <Plus className="size-5" aria-hidden="true" />
        {o.products.length >= LIMITS.productsMax ? `${LIMITS.productsMax} products added` : `Add product (${o.products.length}/${LIMITS.productsMax})`}
      </button>
    </div>
  );
}
