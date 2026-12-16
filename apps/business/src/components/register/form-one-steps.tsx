"use client";

import { CircleCheck, LocateFixed, MapPin, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";

import { BrandColours } from "@/components/register/colour-picker";
import { site } from "@/config/business";
import { cn } from "@/lib/utils";
import { ChoiceChips, Field, FieldError, FileField, RequiredMark, Select, TextArea, TextInput, Toggle } from "@/components/register/fields";
import {
  documentProblem,
  hasShop,
  imageProblem,
  isOnlineOnly,
  licencesNeeded,
  offersServices,
  hoursSummary,
  sellsProducts,
  slugify,
  slugIssue,
  type Errors,
  type FormFiles,
  type FormOne,
} from "@/lib/register/form-state";
import {
  BUSINESS_MODELS,
  CATEGORIES,
  DAYS,
  FULFILMENT_MODES,
  INDIAN_STATES,
  LIMITS,
  LOCATION_TYPES,
  PET_TYPES,
  PRICE_TYPES,
  PRODUCT_CATEGORIES,
  SERVICE_MODES,
  SERVICE_SUGGESTIONS,
  SLUG_MAX,
} from "@/lib/register/options";

export type StepProps = {
  f: FormOne;
  set: (patch: Partial<FormOne>) => void;
  files: FormFiles;
  setFile: (key: keyof FormFiles, file: File | null) => void;
  errors: Errors;
};

const SITE_HOST = site.url.replace(/^https?:\/\//, "");
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
const DOC_ACCEPT = "image/jpeg,application/pdf";

const DISTANCES = ["2", "5", "10", "20"];

// Distance in km: type a number or tap a common one; "km" sits inside the box so the unit is clear.
function DistanceInput({
  id,
  value,
  onChange,
  describedBy,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  describedBy?: string;
  invalid: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className={cn("flex h-12 w-40 items-center overflow-hidden rounded-control border bg-surface focus-within:border-primary-text", invalid && "border-error")}>
        <input
          id={id}
          inputMode="decimal"
          placeholder="e.g. 5"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-base text-ink outline-none placeholder:text-ink-faint"
        />
        <span className="flex h-full items-center border-l bg-surface-subtle px-3 text-[15px] font-semibold text-ink-muted">km</span>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Common distances">
        {DISTANCES.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onChange(d)}
            aria-pressed={value === d}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition active:scale-95",
              value === d ? "border-primary-text bg-selected text-ink" : "bg-surface text-ink hover:bg-surface-subtle",
            )}
          >
            {d} km
          </button>
        ))}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-6 rounded-card border bg-surface p-4 md:p-6">
      <legend className="sr-only">{title}</legend>
      <h3 aria-hidden="true" className="font-heading text-lg font-semibold text-ink">
        {title}
      </h3>
      {children}
    </fieldset>
  );
}

// Step 1 — what the business is, its name and website address.
export function StepBusiness({ f, set, errors }: StepProps) {
  const picked = CATEGORIES.filter((c) => f.categories.includes(c.code));
  return (
    <div className="flex flex-col gap-6">
      <Group title="About your business">
        <Field label="What does your business offer?" name="businessModel" required error={errors.businessModel}>
          {({ describedBy, invalid }) => (
            <ChoiceChips
              name="businessModel"
              multiple={false}
              options={BUSINESS_MODELS}
              value={f.businessModel ? [f.businessModel] : []}
              onChange={(v) => set({ businessModel: v[0] as FormOne["businessModel"] })}
              describedBy={describedBy}
              invalid={invalid}
            />
          )}
        </Field>

        <Field label="Categories" name="categories" required error={errors.categories}>
          {({ describedBy, invalid }) => (
            <ChoiceChips
              name="categories"
              options={CATEGORIES}
              value={f.categories}
              onChange={(v) => {
                const categories = v as FormOne["categories"];
                const primaryCategory = categories.includes(f.primaryCategory as never) ? f.primaryCategory : categories.length === 1 ? categories[0] : "";
                set({ categories, primaryCategory });
              }}
              describedBy={describedBy}
              invalid={invalid}
            />
          )}
        </Field>

        {f.categories.includes("other") ? (
          <Field label="Other category" name="otherCategory" required error={errors.otherCategory}>
            {({ id, describedBy, invalid }) => (
              <TextInput id={id} value={f.otherCategory} onChange={(e) => set({ otherCategory: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
            )}
          </Field>
        ) : null}

        {picked.length > 1 ? (
          <Field label="Main category" name="primaryCategory" required error={errors.primaryCategory}>
            {({ describedBy, invalid }) => (
              <ChoiceChips
                name="primaryCategory"
                multiple={false}
                options={picked}
                value={f.primaryCategory ? [f.primaryCategory] : []}
                onChange={(v) => set({ primaryCategory: v[0] as FormOne["primaryCategory"] })}
                describedBy={describedBy}
                invalid={invalid}
              />
            )}
          </Field>
        ) : (
          <FieldError id="primaryCategory-error" message={picked.length === 0 ? undefined : errors.primaryCategory} />
        )}

        <Field label="Business name" name="businessName" required error={errors.businessName}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              value={f.businessName}
              maxLength={LIMITS.nameMax}
              autoComplete="organization"
              // The address follows the name until the owner edits it themselves.
              onChange={(e) => set(f.slugEdited ? { businessName: e.target.value } : { businessName: e.target.value, slug: slugify(e.target.value) })}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>

        <Field label="Your website address" name="slug" required error={errors.slug}>
          {({ id, describedBy, invalid }) => (
            <div className="flex flex-col gap-2">
              <div className={cn("flex h-12 w-full items-center overflow-hidden rounded-control border bg-surface focus-within:border-primary-text", invalid && "border-error")}>
                <span className="hidden h-full shrink-0 items-center border-r bg-surface-subtle px-3 text-[15px] text-ink-muted sm:flex">{SITE_HOST}/</span>
                <input
                  id={id}
                  value={f.slug}
                  maxLength={SLUG_MAX}
                  spellCheck={false}
                  autoCapitalize="none"
                  onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-"), slugEdited: true })}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-ink outline-none"
                />
              </div>
              {f.slug && !slugIssue(f.slug) ? (
                <p className="flex items-start gap-1.5 text-sm font-semibold break-all text-success" aria-live="polite">
                  <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    Looks good: {SITE_HOST}/<span className="text-ink">{f.slug}</span>
                  </span>
                </p>
              ) : (
                <p className="text-sm break-all text-ink-muted">
                  {SITE_HOST}/<span className="font-semibold text-ink">{f.slug || "your-business"}</span>
                </p>
              )}
              {f.slugEdited && f.businessName ? (
                <button
                  type="button"
                  onClick={() => set({ slug: slugify(f.businessName), slugEdited: false })}
                  className="inline-flex h-11 items-center self-start rounded-control px-2 text-sm font-semibold text-primary-text hover:bg-selected"
                >
                  Use my business name again
                </button>
              ) : null}
            </div>
          )}
        </Field>

        <Field
          label="About the business"
         
          name="description" required error={errors.description}
        >
          {({ id, describedBy, invalid }) => (
            <TextArea
              id={id}
              value={f.description}
              min={LIMITS.descriptionMin}
              max={LIMITS.descriptionMax}
              onChange={(e) => set({ description: e.target.value })}
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
      </Group>
    </div>
  );
}

// Step 2 — how the website looks. Colours come pre-filled; the rest is recommended.
export function StepBrand({ f, set, files, setFile, errors }: StepProps) {
  return (
    <div className="flex flex-col gap-6">
      <Group title="Pets and photos">
        <Field label="Pets you serve" optional>
          {({ describedBy }) => (
            <div className="flex flex-col gap-3">
              <Toggle checked={f.allPets} onChange={(allPets) => set({ allPets, petTypes: allPets ? [] : f.petTypes })} label="All pets" />
              {!f.allPets ? (
                <ChoiceChips name="petTypes" options={PET_TYPES} value={f.petTypes} onChange={(petTypes) => set({ petTypes })} describedBy={describedBy} />
              ) : null}
            </div>
          )}
        </Field>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Field label="Logo" optional>
            {({ id, describedBy }) => (
              <FileField
                id={id}
                kind="image"
                file={files.logo}
                onChange={(file) => setFile("logo", file)}
                check={imageProblem}
                accept={IMAGE_ACCEPT}
                requirements="JPEG, PNG or WebP · up to 10 MB"
                describedBy={describedBy}
              />
            )}
          </Field>
          <Field label="Cover photo" optional>
            {({ id, describedBy }) => (
              <FileField
                id={id}
                kind="image"
                file={files.cover}
                onChange={(file) => setFile("cover", file)}
                check={imageProblem}
                accept={IMAGE_ACCEPT}
                requirements="JPEG, PNG or WebP · up to 10 MB"
                describedBy={describedBy}
              />
            )}
          </Field>
        </div>

      </Group>

      <Group title="Brand colours">
        <BrandColours
          primary={f.primaryColour}
          secondary={f.secondaryColour}
          onChange={set}
          businessName={f.businessName}
          errors={{ primary: errors.primaryColour, secondary: errors.secondaryColour }}
        />
      </Group>
    </div>
  );
}

// Step 3 — products and/or services, shown by the answer in step 1.
export function StepOffer({ f, set, errors }: StepProps) {
  const products = sellsProducts(f.businessModel);
  const services = offersServices(f.businessModel);
  const updateService = (i: number, patch: Partial<FormOne["services"][number]>) =>
    set({ services: f.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const have = new Set(f.services.map((s) => s.name.trim().toLowerCase()));
  const ideas = [...new Set(f.categories.flatMap((c) => SERVICE_SUGGESTIONS[c] ?? []))].filter((n) => !have.has(n.toLowerCase()));
  // A suggestion fills the empty first row, otherwise it's added below.
  const addService = (name: string) => {
    const blank = f.services.findIndex((s) => !s.name.trim());
    const row = { name, note: "", priceType: "fixed" as const, price: "" };
    set({ services: blank >= 0 ? f.services.map((s, j) => (j === blank ? { ...s, name } : s)) : [...f.services, row] });
  };

  return (
    <div className="flex flex-col gap-6">
      {products ? (
        <Group title="Products">
          <Field label="How do customers get your products?" name="fulfilmentModes" required error={errors.fulfilmentModes}>
            {({ describedBy, invalid }) => (
              <ChoiceChips name="fulfilmentModes" options={FULFILMENT_MODES} value={f.fulfilmentModes} onChange={(fulfilmentModes) => set({ fulfilmentModes })} describedBy={describedBy} invalid={invalid} />
            )}
          </Field>
          {f.fulfilmentModes.includes("local_delivery") ? (
            <Field label="How far do you deliver?" name="deliveryRadiusKm" required error={errors.deliveryRadiusKm}>
              {({ id, describedBy, invalid }) => (
                <DistanceInput id={id} value={f.deliveryRadiusKm} onChange={(deliveryRadiusKm) => set({ deliveryRadiusKm })} describedBy={describedBy} invalid={invalid} />
              )}
            </Field>
          ) : null}
          <Field label="What do you sell?" name="productCategories" required error={errors.productCategories}>
            {({ describedBy, invalid }) => (
              <ChoiceChips name="productCategories" options={PRODUCT_CATEGORIES} value={f.productCategories} onChange={(productCategories) => set({ productCategories })} describedBy={describedBy} invalid={invalid} />
            )}
          </Field>
          {f.productCategories.includes("other") ? (
            <Field label="Other product category" name="otherProductCategory" required error={errors.otherProductCategory}>
              {({ id, describedBy, invalid }) => (
                <TextInput id={id} value={f.otherProductCategory} onChange={(e) => set({ otherProductCategory: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
              )}
            </Field>
          ) : null}
        </Group>
      ) : null}

      {services ? (
        <Group title="Services">
          <Field label="Where do your services happen?" name="serviceModes" required error={errors.serviceModes}>
            {({ describedBy, invalid }) => (
              <ChoiceChips name="serviceModes" options={SERVICE_MODES} value={f.serviceModes} onChange={(serviceModes) => set({ serviceModes })} describedBy={describedBy} invalid={invalid} />
            )}
          </Field>
          {f.serviceModes.includes("home_visit") ? (
            <Field label="How far will you travel to a customer's home?" name="serviceAreaKm" required error={errors.serviceAreaKm}>
              {({ id, describedBy, invalid }) => (
                <DistanceInput id={id} value={f.serviceAreaKm} onChange={(serviceAreaKm) => set({ serviceAreaKm })} describedBy={describedBy} invalid={invalid} />
              )}
            </Field>
          ) : null}

          <div className="flex flex-col gap-3">
            <p className="text-[15px] font-semibold text-ink">
              Your services
              <RequiredMark />
            </p>
            {f.services.map((s, i) => (
              <div key={i} className="grid grid-cols-1 gap-3 rounded-control border bg-surface-subtle p-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.7fr)_auto] md:items-end">
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                  Service name
                  <TextInput value={s.name} maxLength={LIMITS.serviceNameMax} placeholder="e.g. Full groom" onChange={(e) => updateService(i, { name: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                  Price
                  <Select value={s.priceType} onChange={(e) => updateService(i, { priceType: e.target.value as typeof s.priceType, price: e.target.value === "on_request" ? "" : s.price })}>
                    {PRICE_TYPES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                  Amount (₹)
                  <TextInput
                    inputMode="decimal"
                    value={s.price}
                    disabled={s.priceType === "on_request"}
                    onChange={(e) => updateService(i, { price: e.target.value })}
                    aria-invalid={Boolean(errors[`services.${i}.price`])}
                    className="disabled:bg-surface-subtle disabled:text-ink-faint"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => set({ services: f.services.length > 1 ? f.services.filter((_, j) => j !== i) : [{ name: "", note: "", priceType: "fixed", price: "" }] })}
                  aria-label={`Remove service ${s.name || i + 1}`}
                  className="flex size-12 items-center justify-center justify-self-end rounded-control text-ink-muted hover:bg-surface hover:text-error"
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </button>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink md:col-span-4">
                  Short note (optional)
                  <TextInput value={s.note} maxLength={LIMITS.serviceNoteMax} placeholder="e.g. Includes bath, haircut and nail trim" onChange={(e) => updateService(i, { note: e.target.value })} />
                </label>
                <FieldError id={`services-${i}-price-error`} message={errors[`services.${i}.price`]} />
              </div>
            ))}
            <FieldError id="services-error" message={errors.services} />
            {ideas.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-control border border-dashed p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Sparkles className="size-4 text-primary-text" aria-hidden="true" />
                  Quick add: tap to add, then set your price
                </p>
                <div className="flex flex-wrap gap-2">
                  {ideas.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addService(name)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-surface px-3.5 text-sm font-semibold text-ink transition hover:border-primary-text hover:bg-selected active:scale-95"
                    >
                      <Plus className="size-4 text-primary-text" aria-hidden="true" />
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => set({ services: [...f.services, { name: "", note: "", priceType: "fixed", price: "" }] })}
              className="inline-flex h-11 items-center gap-2 self-start rounded-control px-3 text-[15px] font-semibold text-primary-text hover:bg-selected"
            >
              <Plus className="size-5" aria-hidden="true" />
              Add service
            </button>
          </div>
        </Group>
      ) : null}
    </div>
  );
}

// Step 4 — where the business is.
export function StepLocation({ f, set, errors }: StepProps) {
  const online = isOnlineOnly(f);

  const [locating, setLocating] = useState(false);
  const [locateProblem, setLocateProblem] = useState<string | null>(null);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setLocateProblem("Your browser can't share a location. Try another browser or device.");
      return;
    }
    setLocating(true);
    setLocateProblem(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({ latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) });
        setLocating(false);
      },
      () => {
        setLocateProblem("We couldn't get your location. Allow location access for this site and try again.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Group title="Location">
        <Field label="Type of location" name="locationTypes" required error={errors.locationTypes}>
          {({ describedBy, invalid }) => (
            <ChoiceChips
              name="locationTypes"
              options={LOCATION_TYPES}
              value={f.locationTypes}
              onChange={(v) => {
                // Online only stands alone: picking it clears the others, picking another clears it.
                const added = v.find((x) => !f.locationTypes.includes(x));
                set({ locationTypes: added === "online_only" ? ["online_only"] : added ? v.filter((x) => x !== "online_only") : v });
              }}
              describedBy={describedBy}
              invalid={invalid}
            />
          )}
        </Field>

        {f.locationTypes.length > 0 ? (
          <>
            {!online ? (
              <Field label="Street address" name="addressLine1" required error={errors.addressLine1}>
                {({ id, describedBy, invalid }) => (
                  <TextInput id={id} autoComplete="address-line1" value={f.addressLine1} onChange={(e) => set({ addressLine1: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
                )}
              </Field>
            ) : null}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {!online ? (
                <Field label="Area or locality">
                  {({ id }) => <TextInput id={id} value={f.area} onChange={(e) => set({ area: e.target.value })} />}
                </Field>
              ) : null}
              <Field label="City" name="city" required error={errors.city}>
                {({ id, describedBy, invalid }) => (
                  <TextInput id={id} autoComplete="address-level2" value={f.city} onChange={(e) => set({ city: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
                )}
              </Field>
              {!online ? (
                <Field label="State" name="state" required error={errors.state}>
                  {({ id, describedBy, invalid }) => (
                    <Select id={id} value={f.state} onChange={(e) => set({ state: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid}>
                      <option value="">Choose your state</option>
                      {INDIAN_STATES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </Select>
                  )}
                </Field>
              ) : null}
              <Field label="PIN code" name="pinCode" required error={errors.pinCode}>
                {({ id, describedBy, invalid }) => (
                  <TextInput id={id} inputMode="numeric" autoComplete="postal-code" maxLength={6} value={f.pinCode} onChange={(e) => set({ pinCode: e.target.value.replace(/\D/g, "") })} aria-describedby={describedBy} aria-invalid={invalid} className="max-w-40" />
                )}
              </Field>
            </div>

            {!online ? (
              <div className="flex flex-col gap-2">
                <p className="text-[15px] font-semibold text-ink">
                  Location on the map
                  <RequiredMark />
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={locating}
                    className="inline-flex h-12 items-center gap-2 rounded-control border bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-surface-subtle disabled:opacity-60"
                  >
                    <LocateFixed className="size-5" aria-hidden="true" />
                    {locating ? "Finding your location…" : f.latitude !== null ? "Update location" : "Use my current location"}
                  </button>
                  {f.latitude !== null && f.longitude !== null ? (
                    <span className="inline-flex items-center gap-1.5 text-sm text-success">
                      <MapPin className="size-4" aria-hidden="true" />
                      Location added ({f.latitude.toFixed(4)}, {f.longitude.toFixed(4)})
                    </span>
                  ) : null}
                </div>
                <FieldError id="map-error" message={locateProblem ?? errors.mapPin} />
              </div>
            ) : null}
          </>
        ) : null}
      </Group>

      <Group title="WhatsApp">
        <Toggle
          checked={f.whatsappSameAsPhone}
          onChange={(whatsappSameAsPhone) => set({ whatsappSameAsPhone })}
          label="WhatsApp is the same as my phone"
         
        />
        {!f.whatsappSameAsPhone ? (
          <Field label="WhatsApp number" optional name="whatsapp" error={errors.whatsapp}>
            {({ id, describedBy, invalid }) => (
              <TextInput id={id} type="tel" inputMode="tel" placeholder="+91 98765 43210" value={f.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
            )}
          </Field>
        ) : null}
      </Group>
    </div>
  );
}

// Step 5 — opening hours, folded to a summary of the smart default until the owner changes them.
export function StepHours({ f, set, errors }: StepProps) {
  const updateDay = (i: number, patch: Partial<FormOne["hours"][number]>) => set({ hours: f.hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) });
  const [editingHours, setEditingHours] = useState(false);
  const hoursHaveErrors = Object.keys(errors).some((k) => k.startsWith("hours."));

  return (
    <div className="flex flex-col gap-6">
      <Group title="Opening hours">
        {!editingHours && !hoursHaveErrors ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <ul className="flex flex-col gap-1 text-[15px] text-ink">
              {hoursSummary(f.hours).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setEditingHours(true)}
              className="inline-flex h-11 shrink-0 items-center self-start rounded-control border bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-surface-subtle sm:self-auto"
            >
              Change hours
            </button>
          </div>
        ) : (
        <ul className="flex flex-col divide-y">
          {f.hours.map((h, i) => (
            <li key={DAYS[i]} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="w-28 text-[15px] font-semibold text-ink">{DAYS[i]}</span>
                <div className="flex flex-wrap items-center gap-4">
                  <Toggle checked={h.open} onChange={(open) => updateDay(i, { open })} label={h.open ? "Open" : "Closed"} />
                  {h.open ? <Toggle checked={h.allDay} onChange={(allDay) => updateDay(i, { allDay })} label="24 hours" /> : null}
                </div>
              </div>
              {h.open && !h.allDay ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  <label className="sr-only" htmlFor={`opens-${i}`}>{`${DAYS[i]} opens at`}</label>
                  <TextInput id={`opens-${i}`} type="time" value={h.opensAt} onChange={(e) => updateDay(i, { opensAt: e.target.value })} className="w-36" />
                  to
                  <label className="sr-only" htmlFor={`closes-${i}`}>{`${DAYS[i]} closes at`}</label>
                  <TextInput id={`closes-${i}`} type="time" value={h.closesAt} onChange={(e) => updateDay(i, { closesAt: e.target.value })} className="w-36" />
                  {i === 0 ? (
                    <button
                      type="button"
                      onClick={() => set({ hours: f.hours.map((d) => (d.open ? { ...d, opensAt: h.opensAt, closesAt: h.closesAt, allDay: false } : d)) })}
                      className="inline-flex h-11 items-center rounded-control px-3 text-sm font-semibold text-primary-text hover:bg-selected"
                    >
                      Copy to all open days
                    </button>
                  ) : null}
                </div>
              ) : null}
              <FieldError id={`hours-${i}-error`} message={errors[`hours.${i}`]} />
            </li>
          ))}
        </ul>
        )}
        {editingHours && !hoursHaveErrors ? (
          <button
            type="button"
            onClick={() => setEditingHours(false)}
            className="inline-flex h-11 items-center self-start rounded-control px-3 text-[15px] font-semibold text-primary-text hover:bg-selected"
          >
            Done
          </button>
        ) : null}
      </Group>
    </div>
  );
}

// Step 6 — what our team checks for the Verified badge.
export function StepVerification({ f, set, files, setFile, errors }: StepProps) {
  const licences = licencesNeeded(f);
  return (
    <div className="flex flex-col gap-6">
      <Group title="GST">
        <div className="flex flex-col gap-3">
          {!f.noGst ? (
            <Field label="GST number" name="gstNumber" required error={errors.gstNumber}>
              {({ id, describedBy, invalid }) => (
                <TextInput id={id} placeholder="e.g. 29ABCDE1234F1Z5" value={f.gstNumber} maxLength={15} autoCapitalize="characters" spellCheck={false} onChange={(e) => set({ gstNumber: e.target.value.toUpperCase() })} aria-describedby={describedBy} aria-invalid={invalid} className="font-mono uppercase" />
              )}
            </Field>
          ) : null}
          <Toggle checked={f.noGst} onChange={(noGst) => set({ noGst, gstNumber: noGst ? "" : f.gstNumber })} label="I don't have GST" />
        </div>
      </Group>

      <Group title="Documents">
        {!hasShop(f) && !f.noGst && licences.length === 0 ? (
          <p className="rounded-control bg-surface-subtle p-3 text-[15px] text-ink">No documents are needed for your business. You can add business proof in the optional details.</p>
        ) : null}
        {hasShop(f) ? (
          <Field label="Shop front photo" name="storefrontPhoto" optional error={errors.storefrontPhoto}>
            {({ id, describedBy, invalid }) => (
              <FileField id={id} kind="document" file={files.storefrontPhoto} onChange={(file) => setFile("storefrontPhoto", file)} check={documentProblem} accept={DOC_ACCEPT} requirements="JPEG or PDF · up to 10 MB" invalid={invalid} describedBy={describedBy} />
            )}
          </Field>
        ) : null}
        {f.noGst ? (
          <Field label="PAN card or ID proof" name="idProof" optional error={errors.idProof}>
            {({ id, describedBy, invalid }) => (
              <FileField id={id} kind="document" file={files.idProof} onChange={(file) => setFile("idProof", file)} check={documentProblem} accept={DOC_ACCEPT} requirements="JPEG or PDF · up to 10 MB" invalid={invalid} describedBy={describedBy} />
            )}
          </Field>
        ) : null}
        {licences.length > 0 ? (
          <Field label={licences.map((l) => l.licence).join(" or ")} name="licence" optional error={errors.licence}>
            {({ id, describedBy, invalid }) => (
              <FileField id={id} kind="document" file={files.licence} onChange={(file) => setFile("licence", file)} check={documentProblem} accept={DOC_ACCEPT} requirements="JPEG or PDF · up to 10 MB" invalid={invalid} describedBy={describedBy} />
            )}
          </Field>
        ) : null}
      </Group>
    </div>
  );
}
