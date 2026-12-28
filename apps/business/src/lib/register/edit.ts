import { encryptText, ownerNameAad } from "@/lib/cipher";
import {
  isOnlineOnly,
  isVet,
  offersServices,
  phoneDigits,
  scheduleFromHours,
  sellsProducts,
  validateOptional,
  validateProducts,
  validateStep,
  type Errors,
  type FormFiles,
  type FormOne,
  type Optional,
} from "@/lib/register/form-state";
import type { RowPhoto } from "@/lib/register/row-photos";
import { biz, keys, loadLookups, num, phone, replaceHours, replaceRows, run, SaveError, saveGallery, text, uploadImage, withPhotos } from "@/lib/register/save";

// "Edit my page": saves one section at a time and writes only what changed, because rewriting an unchanged core detail would remove the Verified badge.

export type Section = "about" | "look" | "offer" | "hours" | "contact" | "details";
export type Answers = { f: FormOne; o: Optional };

const F_KEYS: Record<Section, (keyof FormOne)[]> = {
  about: ["description", "petTypes", "allPets"],
  look: ["primaryColour", "secondaryColour"],
  offer: ["fulfilmentModes", "deliveryRadiusKm", "productCategories", "otherProductCategory", "serviceModes", "serviceAreaKm", "services"],
  hours: ["hours", "openingSchedule"],
  contact: ["phone", "whatsappSameAsPhone", "whatsapp"],
  details: [
    "businessModel", "categories", "otherCategory", "primaryCategory", "businessName", "slug", "slugEdited", "locationTypes", "addressLine1", "area", "city", "state", "pinCode", "latitude", "longitude",
    "ownerName", "gstNumber", "noGst",
  ],
};
const O_KEYS: Record<Section, (keyof Optional)[]> = {
  about: ["tagline", "establishedYear", "socialUrl"],
  look: ["gallery"],
  offer: ["bookingModes", "topBrands", "products", "emergency"],
  hours: ["holidays"],
  contact: [],
  details: ["hideExactAddress"],
};
const PHOTO_COLUMNS = { logo: "logo_path", cover: "cover_image_path", hero: "hero_photo_path" } as const;
const PHOTOS = ["logo", "cover", "hero"] as const;

const pick = <T extends object>(from: T, names: (keyof T)[]) => Object.fromEntries(names.map((k) => [k, from[k]])) as Partial<T>;

// `from`'s answers for one section on top of `onto`; each section is checked and saved without the others' unsaved answers.
export function withSection(section: Section, from: Answers, onto: Answers): Answers {
  return { f: { ...onto.f, ...pick(from.f, F_KEYS[section]) }, o: { ...onto.o, ...pick(from.o, O_KEYS[section]) } };
}

const sorted = (list: readonly string[]) => [...list].sort();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const brandsOf = (o: Optional) => o.topBrands.split(",").map((b) => b.trim()).filter(Boolean);

// The section's columns on business.businesses; lists are sorted, so choosing the same options in another order is no change.
function columns(section: Section, { f, o }: Answers): Record<string, unknown> {
  if (section === "about") {
    return { description: f.description.trim(), tagline: text(o.tagline), established_year: o.establishedYear ? Number(o.establishedYear) : null, social_media_url: text(o.socialUrl), serves_all_pet_types: f.allPets };
  }
  if (section === "look") return { brand_primary_color: f.primaryColour, brand_secondary_color: f.secondaryColour };
  if (section === "offer") {
    // A side the business doesn't offer is left as it is in the database.
    return {
      ...(sellsProducts(f.businessModel)
        ? { fulfilment_modes: sorted(f.fulfilmentModes), delivery_radius_km: f.fulfilmentModes.includes("local_delivery") ? num(f.deliveryRadiusKm) : null, top_brands_stocked: brandsOf(o) }
        : {}),
      ...(offersServices(f.businessModel)
        ? { service_modes: sorted(f.serviceModes), service_area_km: f.serviceModes.includes("home_visit") ? num(f.serviceAreaKm) : null, booking_modes: sorted(o.bookingModes) }
        : {}),
      ...(isVet(f) ? { emergency_available: o.emergency } : {}),
    };
  }
  if (section === "hours") return { opening_schedule: f.openingSchedule || scheduleFromHours(f.hours) };
  if (section === "contact") {
    return { primary_phone: phone(f.phone), whatsapp_same_as_primary: f.whatsappSameAsPhone, whatsapp_number: f.whatsappSameAsPhone ? phone(f.phone) : (phone(f.whatsapp) ?? phone(f.phone)) };
  }
  const online = isOnlineOnly(f);
  return {
    business_name: f.businessName.trim(),
    slug: f.slug,
    business_model: f.businessModel || null,
    // Kept as a code here; turned into its id when saved.
    primary_category_id: f.primaryCategory || null,
    location_types: sorted(f.locationTypes),
    address_line1: online ? null : text(f.addressLine1),
    area: online ? null : text(f.area),
    city: text(f.city),
    state: online ? null : f.state || null,
    pin_code: text(f.pinCode),
    latitude: online ? null : f.latitude,
    longitude: online ? null : f.longitude,
    hide_exact_address: o.hideExactAddress,
  };
}

const petsOf = (f: FormOne) => (f.allPets ? [] : sorted(f.petTypes));
const prodCatsOf = (f: FormOne) => [sorted(f.productCategories), f.productCategories.includes("other") ? f.otherProductCategory.trim() : ""];
const catsOf = (f: FormOne) => [sorted(f.categories), f.categories.includes("other") ? f.otherCategory.trim() : ""];
const servicesOf = (f: FormOne) => f.services.filter((s) => s.name.trim());
const productsOf = (o: Optional) => o.products.filter((p) => p.name.trim());
const openDays = (f: FormOne) => f.hours.map((h) => h.open);
const galleryOf = (o: Optional) => o.gallery.map((g) => g.id ?? g.photoKey);
const gstOf = (f: FormOne) => f.gstNumber.trim().toUpperCase();
const nameOf = (f: FormOne) => f.ownerName.trim();

const serviceRow = (s: FormOne["services"][number]) => ({ name: s.name.trim(), short_description: text(s.note), price_type: s.priceType, price: s.priceType === "on_request" ? null : num(s.price) });
const productRow = (p: Optional["products"][number]) => ({ name: p.name.trim(), price: num(p.price), in_stock: p.inStock });
const compare = <T extends RowPhoto>(rows: T[], row: (r: T) => object) => rows.map((r) => [r.id ?? null, row(r), r.photoKey ?? r.photoPath ?? null]);

type Part = "pets" | "photos" | "gallery" | "productCategories" | "services" | "products" | "hours" | "holidays" | "categories" | "ownerName" | "gst";
export type Changes = { row: Record<string, unknown>; parts: Part[]; any: boolean; needsReview: boolean };

// Changing one of these takes a verified business back to review (business._guard_business and _child_back_to_review).
const CORE = ["business_name", "business_model", "primary_category_id", "location_types", "address_line1", "area", "city", "state", "pin_code", "latitude", "longitude"];
const CORE_PARTS: Part[] = ["categories", "ownerName", "gst"];

export function changesIn(section: Section, base: Answers, now: Answers, files: FormFiles): Changes {
  const next = withSection(section, now, base);
  const before = columns(section, base);
  const row = Object.fromEntries(Object.entries(columns(section, next)).filter(([k, v]) => !same(v, before[k])));
  const parts: Part[] = [];
  const check = (part: Part, a: unknown, b: unknown) => {
    if (!same(a, b)) parts.push(part);
  };
  if (section === "about") check("pets", petsOf(base.f), petsOf(next.f));
  if (section === "look") {
    if (PHOTOS.some((k) => files[k])) parts.push("photos");
    check("gallery", galleryOf(base.o), galleryOf(next.o));
  }
  if (section === "offer") {
    if (sellsProducts(next.f.businessModel)) {
      check("productCategories", prodCatsOf(base.f), prodCatsOf(next.f));
      check("products", compare(base.o.products, productRow), compare(productsOf(next.o), productRow));
    }
    if (offersServices(next.f.businessModel)) check("services", compare(servicesOf(base.f), serviceRow), compare(servicesOf(next.f), serviceRow));
  }
  if (section === "hours") {
    check("hours", [before.opening_schedule, openDays(base.f)], [columns("hours", next).opening_schedule, openDays(next.f)]);
    check("holidays", base.o.holidays, next.o.holidays);
  }
  if (section === "details") {
    check("categories", catsOf(base.f), catsOf(next.f));
    check("ownerName", nameOf(base.f), nameOf(next.f));
    // Our rule: a GST number can be added once and is locked after that.
    if (!gstOf(base.f) && gstOf(next.f)) parts.push("gst");
  }
  return { row, parts, any: Object.keys(row).length > 0 || parts.length > 0, needsReview: Object.keys(row).some((k) => CORE.includes(k)) || parts.some((p) => CORE_PARTS.includes(p)) };
}

export function sectionErrors(section: Section, base: Answers, now: Answers, ownerNameHidden: boolean): Errors {
  const { f, o } = withSection(section, now, base);
  const only = (all: Errors, keep: (key: string) => boolean) => Object.fromEntries(Object.entries(all).filter(([k]) => keep(k)));
  if (section === "about") return { ...only(validateStep(1, f), (k) => k === "description"), ...only(validateOptional(o), (k) => ["tagline", "establishedYear", "socialUrl"].includes(k)) };
  if (section === "look") return validateStep(2, f);
  if (section === "offer") {
    const e = { ...validateStep(3, f), ...(sellsProducts(f.businessModel) ? validateProducts(o.products, true) : {}) };
    // An emptied name must not quietly delete a saved service; the bin button does that.
    if (offersServices(f.businessModel)) f.services.forEach((s, i) => { if (s.id && !s.name.trim()) e[`services.${i}.price`] = "Enter a service name."; });
    return e;
  }
  if (section === "hours") return { ...validateStep(5, f), ...only(validateOptional(o), (k) => k.startsWith("holidays.")) };
  if (section === "contact") return { ...(phoneDigits(f.phone) ? {} : { phone: "Enter a phone number with 10 digits." }), ...only(validateStep(4, f), (k) => k === "whatsapp") };
  return {
    ...only(validateStep(1, f), (k) => k !== "description"),
    ...only(validateStep(4, f), (k) => k !== "whatsapp"),
    ...(ownerNameHidden || nameOf(f) ? {} : { ownerName: "Enter the owner's full name." }),
    ...(!gstOf(base.f) && gstOf(f) && validateStep(6, { ...f, noGst: false }).gstNumber ? { gstNumber: "Enter a valid 15-character GST number." } : {}),
  };
}

const NOT_SAVED = "We couldn't save this. Reload the page and try again, or sign in with the email you registered with.";

// A write the database's rules hide from us changes no rows and gives no error, so the changed rows are asked for and counted.
async function mustChange(query: PromiseLike<{ error: { code?: string; message?: string } | null; data?: unknown }>) {
  const { data } = await run(query);
  if (!Array.isArray(data) || data.length === 0) throw new SaveError(NOT_SAVED);
  return data as Record<string, unknown>[];
}

// Removed rows go first (to free places), changed rows keep their id, and new rows go in together last.
async function saveRows<T extends RowPhoto>(table: "services" | "products", businessId: string, before: T[], rows: T[], columnsOf: (r: T) => object): Promise<T[]> {
  const next = await withPhotos(businessId, table === "services" ? "service" : "product", rows);
  const values = (r: T, i: number) => ({ ...columnsOf(r), photo_path: r.photoPath ?? null, sort_order: i });
  const kept = new Set(next.map((r) => r.id).filter(Boolean));
  const gone = before.map((r) => r.id).filter((id): id is string => Boolean(id) && !kept.has(id));
  if (gone.length > 0) await run(biz().from(table).delete().eq("business_id", businessId).in("id", gone));
  for (const [i, r] of next.entries()) {
    if (!r.id) continue;
    const old = before.findIndex((b) => b.id === r.id);
    if (old >= 0 && same(values(before[old], old), values(r, i))) continue;
    await mustChange(biz().from(table).update(values(r, i)).eq("id", r.id).select("id"));
  }
  const fresh = next.map((r, i) => ({ r, i })).filter(({ r }) => !r.id);
  if (fresh.length === 0) return next;
  const added = await mustChange(biz().from(table).insert(fresh.map(({ r, i }) => ({ business_id: businessId, ...values(r, i) }))).select("id, sort_order"));
  return next.map((r, i) => (r.id ? r : { ...r, id: String(added.find((a) => Number(a.sort_order) === i)?.id ?? "") || null }));
}

// Saves one section. `saved` hands back rows as soon as they exist, so trying again after a failure never adds them twice.
export async function saveSection(section: Section, businessId: string, base: Answers, now: Answers, files: FormFiles, hasVerification: boolean, saved: (patch: { f?: Partial<FormOne>; o?: Partial<Optional> }) => void): Promise<void> {
  const { row, parts } = changesIn(section, base, now, files);
  const { f, o } = withSection(section, now, base);
  const has = (part: Part) => parts.includes(part);
  const L = await loadLookups();
  const values: Record<string, unknown> = { ...row };
  if (typeof values.primary_category_id === "string") values.primary_category_id = L.categories.byCode.get(values.primary_category_id) ?? null;

  if (has("photos")) {
    for (const k of PHOTOS) {
      const file = files[k];
      if (file) values[PHOTO_COLUMNS[k]] = await uploadImage(businessId, k, file);
    }
  }
  const categoryRow = (code: string) => ({ business_id: businessId, category_id: L.categories.byCode.get(code), other_text: code === "other" ? text(f.otherCategory) : null });
  const categoryIds = (codes: string[]) => codes.map((c) => L.categories.byCode.get(c)).filter(Boolean);
  // New categories go in before the main category can point at one, and old ones leave after it no longer does.
  const added = f.categories.filter((c) => !base.f.categories.includes(c));
  if (has("categories") && added.length > 0) await mustChange(biz().from("business_categories").insert(added.map(categoryRow)).select("category_id"));

  if (Object.keys(values).length > 0) await mustChange(biz().from("businesses").update(values).eq("id", businessId).select("id"));

  if (has("categories")) {
    const removed = base.f.categories.filter((c) => !f.categories.includes(c));
    if (removed.length > 0) await mustChange(biz().from("business_categories").delete().eq("business_id", businessId).in("category_id", categoryIds(removed)).select("category_id"));
    if (base.f.categories.includes("other") && f.categories.includes("other") && base.f.otherCategory.trim() !== f.otherCategory.trim()) {
      await mustChange(biz().from("business_categories").delete().eq("business_id", businessId).in("category_id", categoryIds(["other"])).select("category_id"));
      await mustChange(biz().from("business_categories").insert(categoryRow("other")).select("category_id"));
    }
  }
  if (has("ownerName") || has("gst")) {
    const check: Record<string, unknown> = {};
    if (has("ownerName")) {
      const k = await keys();
      check.owner_name_enc = await encryptText(k.key, nameOf(f), ownerNameAad(k.accountId, businessId));
    }
    if (has("gst")) Object.assign(check, { gst_number: gstOf(f), no_gst: false });
    const table = biz().from("verification");
    await mustChange(hasVerification ? table.update(check).eq("business_id", businessId).select("business_id") : table.insert({ business_id: businessId, ...check }).select("business_id"));
  }
  if (has("pets")) {
    const ids = petsOf(f).map((c) => L.petTypes.byCode.get(c)).filter(Boolean);
    await replaceRows("business_pet_types", businessId, ids.map((id) => ({ business_id: businessId, pet_type_id: id })));
  }
  if (has("productCategories")) {
    await replaceRows(
      "business_product_categories",
      businessId,
      f.productCategories.map((code) => ({ business_id: businessId, product_category_id: L.productCategories.byCode.get(code), other_text: code === "other" ? text(f.otherProductCategory) : null })),
    );
  }
  if (has("services")) saved({ f: { services: await saveRows("services", businessId, servicesOf(base.f), servicesOf(f), serviceRow) } });
  if (has("products")) saved({ o: { products: await saveRows("products", businessId, base.o.products, productsOf(o), productRow) } });
  if (has("gallery")) saved({ o: { gallery: await saveGallery(businessId, o.gallery, new Set(base.o.gallery.map((g) => g.id).filter((id): id is string => Boolean(id)))) } });
  if (has("hours")) await replaceHours(businessId, f);
  if (has("holidays")) {
    await replaceRows(
      "holiday_hours",
      businessId,
      o.holidays.map((h) => ({ business_id: businessId, date: h.date, is_closed: h.closed, opens_at: h.closed ? null : h.opensAt, closes_at: h.closed ? null : h.closesAt, note: text(h.note) })),
    );
  }
}
