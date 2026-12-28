import { decryptText, documentAad, encryptFile, encryptText, fromBase64, importKey, ownerNameAad } from "@/lib/cipher";
import { hasShop, isOnlineOnly, isVet, licencesNeeded, offersServices, phoneDigits, sellsProducts, type FormFiles, type FormOne, type Optional, type StepId, applySchedule, scheduleFromHours } from "@/lib/register/form-state";
import { pickedPhoto, type RowPhoto } from "@/lib/register/row-photos";
import { LIMITS } from "@/lib/register/options";
import { site } from "@/config/business";
import { browserClient } from "@/lib/supabase/browser";

// Saves the registration to Staging, following business-backend.md §3–§8 (tables, storage, encryption).

export class SaveError extends Error {
  constructor(
    message: string,
    readonly missing: string[] = [],
  ) {
    super(message);
  }
}

type DbError = { code?: string; message?: string; details?: string | null };

export const biz = () => browserClient().schema("business");
const storage = () => browserClient().storage;

const NO_SIGNAL = "We couldn't reach our server. Check your internet connection and try again.";
const CONTACT = `If it keeps happening, email us at ${site.reportEmail}.`;

// Each database error gets a message that says what really happened; the raw error goes to the browser console.
export function friendly(error: DbError): SaveError {
  console.warn("Save failed:", error);
  const code = error.code ?? "";
  const text = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  if (text.includes("failed to fetch") || text.includes("networkerror") || text.includes("load failed")) return new SaveError(NO_SIGNAL);
  if (["PGRST106", "PGRST205", "PGRST202", "42P01", "42883", "3F000"].includes(code)) return new SaveError(`Business registration isn't available on this site yet. ${CONTACT}`);
  if (text.includes("slug")) return new SaveError("This website address is already taken. Try adding your area, like happy-paws-chennai.");
  if (code === "23505" && text.includes("email")) return new SaveError("This email is already used by another business.");
  if (code === "23502" || code === "PGRST301" || code === "PGRST303") return new SaveError("Your sign-in has expired or isn't complete. Sign out, sign in again and try once more.");
  if (code === "42501" && text.includes("locked_field")) return new SaveError("Some details are locked while our team reviews your business.");
  if (code === "42501") return new SaveError("You don't have permission to change this business. Sign in with the email you registered with.");
  if (code === "23514") return new SaveError("Some details aren't in the right format. Check this step and try again.");
  return new SaveError(`Something went wrong on our side, and this step wasn't saved. Please try again. ${CONTACT}`);
}

export async function run(query: PromiseLike<{ error: DbError | null; data?: unknown }>): Promise<{ data: unknown }> {
  let result: { error: DbError | null; data?: unknown };
  try {
    result = await query;
  } catch (e) {
    console.warn("Save request failed:", e);
    throw new SaveError(NO_SIGNAL);
  }
  if (result.error) throw friendly(result.error);
  return { data: result.data };
}

type Lookup = { byCode: Map<string, string>; byId: Map<string, string> };
type Lookups = { categories: Lookup; petTypes: Lookup; productCategories: Lookup };
let lookupCache: Promise<Lookups> | null = null;

async function lookups(): Promise<Lookups> {
  lookupCache ??= (async () => {
    const read = async (table: string): Promise<Lookup> => {
      const { data } = await run(biz().from(table).select("id, code"));
      const rows = (data ?? []) as { id: string; code: string }[];
      return { byCode: new Map(rows.map((r) => [r.code, r.id])), byId: new Map(rows.map((r) => [r.id, r.code])) };
    };
    const [categories, petTypes, productCategories] = await Promise.all([read("categories"), read("pet_types"), read("product_categories")]);
    return { categories, petTypes, productCategories };
  })().catch((e) => {
    lookupCache = null;
    throw e;
  });
  return lookupCache;
}

const idsFor = (lookup: Lookup, codes: string[]) => codes.map((c) => lookup.byCode.get(c)).filter((id): id is string => Boolean(id));

type Keys = { accountId: string; key: CryptoKey };
let keyCache: Promise<Keys> | null = null;

// The owner's account key (§8), only kept in memory for this page.
export async function keys(): Promise<Keys> {
  keyCache ??= (async () => {
    const { data, error } = await browserClient().functions.invoke("keys-get", { body: {} });
    if (error || !data?.account_key || !data?.account_id) throw new SaveError("We couldn't prepare secure saving. Try again in a moment.");
    return { accountId: String(data.account_id).toLowerCase(), key: await importKey(fromBase64(String(data.account_key))) };
  })().catch((e) => {
    keyCache = null;
    throw e;
  });
  return keyCache;
}

// The owner's phone on their account, locked like the app does (AAD account:<id>:phone_number); never replaces an existing one.
export async function saveAccountPhone(value: string): Promise<void> {
  const d = value.replace(/\D/g, "");
  const national = d.length > 10 && d.startsWith("91") ? d.slice(-10) : d;
  if (national.length !== 10) return;
  const k = await keys();
  const accounts = browserClient().schema("identity").from("accounts");
  const { data } = await run(accounts.select("phone_number_enc, phone_number").eq("id", k.accountId).maybeSingle());
  const current = data as { phone_number_enc: string | null; phone_number: string | null } | null;
  if (!current || current.phone_number_enc || current.phone_number) return;
  const locked = await encryptText(k.key, national, `account:${k.accountId}:phone_number`);
  await run(accounts.update({ phone_number_enc: locked, phone_number: null, phone_country_code: "+91" }).eq("id", k.accountId));
}

// The name pet parents see in the app; skipped when unchanged so a sent-in business doesn't file a needless review.
export async function saveDisplayName(value: string): Promise<"saved" | "pending" | "unchanged"> {
  const name = value.replace(/\s+/g, " ").trim().slice(0, 100);
  if (!name) return "unchanged";
  const k = await keys();
  const identity = browserClient().schema("identity");
  const { data } = await run(identity.from("accounts").select("display_name").eq("id", k.accountId).maybeSingle());
  if ((data as { display_name: string | null } | null)?.display_name?.trim() === name) return "unchanged";
  const { data: result } = await run(identity.rpc("set_my_display_name", { p_name: name }));
  return result === "pending" ? "pending" : "saved";
}

export function forgetSession() {
  keyCache = null;
}

export const num = (v: string) => (v.trim() === "" ? null : Number(v));
export const text = (v: string) => (v.trim() === "" ? null : v.trim());

// "+91 98765 43210" / "098765 43210" / "9876543210" → "+919876543210".
export function phone(v: string): string | null {
  const d = phoneDigits(v);
  return d ? `+91${d}` : null;
}

// Our form has 6 steps; the database counts to 5, so step 6 is kept as 5 (resume checks the hours instead).
const progress = (nextStep: number) => Math.min(nextStep, 5);

export async function replaceRows(table: string, businessId: string, rows: Record<string, unknown>[]) {
  await run(biz().from(table).delete().eq("business_id", businessId));
  if (rows.length > 0) await run(biz().from(table).insert(rows));
}

async function saveVerification(businessId: string, f: FormOne, withGst: boolean) {
  const k = await keys();
  const row: Record<string, unknown> = { business_id: businessId, owner_name_enc: await encryptText(k.key, f.ownerName.trim(), ownerNameAad(k.accountId, businessId)) };
  if (withGst) {
    row.no_gst = f.noGst;
    row.gst_number = f.noGst ? null : f.gstNumber.trim().toUpperCase();
  }
  await run(biz().from("verification").upsert(row, { onConflict: "business_id" }));
}

const PHOTO_NAMES = { logo: "logo", cover: "cover photo", hero: "main photo", gallery: "gallery photo", service: "service photo", product: "product photo" } as const;

// Browsers can't show HEIC, so every image is redrawn and saved as WebP (PNG where the browser can't make WebP), §7.1.
async function webImage(file: File, maxWidth: number): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (blob) return blob;
  } catch {
    // Fall through to the original file, which already passed the type check.
  }
  return file;
}

export async function uploadImage(businessId: string, kind: keyof typeof PHOTO_NAMES, file: File): Promise<string> {
  const blob = await webImage(file, kind === "cover" ? 2000 : kind === "logo" ? 800 : 1200);
  const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  const path = `${businessId}/${kind}-${crypto.randomUUID()}.${ext}`;
  const { error } = await storage().from("business-media").upload(path, blob, { contentType: blob.type || "image/jpeg" });
  if (error) throw new SaveError(`We couldn't upload your ${PHOTO_NAMES[kind]}. Try a JPEG or PNG under 10 MB.`);
  return path;
}

// A preview (nothing saved yet) keeps photos as data: text, which is already an address.
export function mediaUrl(path: string | null): string | null {
  if (path?.startsWith("data:image/") || /^https?:\/\//.test(path ?? "")) return path;
  return path ? storage().from("business-media").getPublicUrl(path).data.publicUrl : null;
}

// A draft saved before the business has a name gets a placeholder address; it's never shown and the owner picks the real one next.
const TEMP_SLUG_RE = /^draft-[0-9a-f]{12}$/;
const temporarySlug = () => `draft-${crypto.randomUUID().slice(-12)}`;

// Creates the draft (owner and address, plus the name when there is one); later steps update it.
async function createDraft(f: FormOne, slug = f.slug): Promise<{ id: string; slug: string }> {
  const { data: accountId } = await run(biz().rpc("_my_account_id"));
  const { data } = await run(
    biz()
      .from("businesses")
      .insert({ owner_account_id: accountId, slug, business_name: text(f.businessName), business_model: f.businessModel || null, onboarding_step: 1 })
      .select("id, slug")
      .single(),
  );
  return data as { id: string; slug: string };
}

export type SavedDraft = { f: Partial<FormOne>; o?: Optional; step: StepId; reason: string | null };

// After the account step: continues the owner's unfinished business, or saves a new draft so our team can see who started.
export async function startDraft(f: FormOne): Promise<SavedDraft & { resumed: boolean }> {
  const mine = await loadMyDraft();
  if (mine) return { ...mine, resumed: true };
  const created = await createDraft(f, temporarySlug());
  return { f: { businessId: created.id }, step: 1, reason: null, resumed: false };
}

// The owner's contact details on the draft. Each part is saved on its own: one refused part doesn't lose the other.
export async function saveOwner(businessId: string, f: FormOne): Promise<void> {
  await Promise.allSettled([
    run(biz().from("businesses").update({ primary_phone: phone(f.phone), email: f.businessEmail.trim().toLowerCase() }).eq("id", businessId)),
    saveVerification(businessId, f, false),
  ]);
}

const uploadedRows = new Map<string, string>();

// The row's stored photo, uploading a newly picked one first. Each picked file is uploaded once, even if saving is retried.
async function rowPhoto(businessId: string, kind: "service" | "product", row: RowPhoto): Promise<string | null> {
  const file = pickedPhoto(row.photoKey);
  if (!file || !row.photoKey) return row.photoPath ?? null;
  const done = uploadedRows.get(row.photoKey);
  if (done?.startsWith(`${businessId}/`)) return done;
  const path = await uploadImage(businessId, kind, file);
  uploadedRows.set(row.photoKey, path);
  return path;
}

export async function withPhotos<T extends RowPhoto>(businessId: string, kind: "service" | "product", rows: T[]): Promise<T[]> {
  const saved: T[] = [];
  for (const row of rows) saved.push({ ...row, photoPath: await rowPhoto(businessId, kind, row), photoKey: undefined });
  return saved;
}

export type Uploaded = { logo: File | null; cover: File | null; hero: File | null };

// Saves one step; returns what changed in the form (draft id, final address, photo paths).
export async function saveStep(step: StepId, f: FormOne, files: FormFiles, uploaded: Uploaded): Promise<Partial<FormOne>> {
  const L = await lookups();
  let businessId = f.businessId;
  const patch: Partial<FormOne> = {};

  if (!businessId) {
    const created = await createDraft(f);
    businessId = created.id;
    patch.businessId = created.id;
  }
  const update = (values: Record<string, unknown>) => run(biz().from("businesses").update({ ...values, onboarding_step: progress(step + 1) }).eq("id", businessId));

  if (step === 1) {
    await replaceRows(
      "business_categories",
      businessId,
      f.categories.map((code) => ({ business_id: businessId, category_id: L.categories.byCode.get(code), other_text: code === "other" ? text(f.otherCategory) : null })),
    );
    const { data } = await run(
      biz()
        .from("businesses")
        .update({
          business_model: f.businessModel || null,
          business_name: f.businessName.trim(),
          slug: f.slug,
          description: f.description.trim(),
          primary_category_id: f.primaryCategory ? (L.categories.byCode.get(f.primaryCategory) ?? null) : null,
          primary_phone: phone(f.phone),
          email: f.businessEmail.trim().toLowerCase(),
          onboarding_step: progress(2),
        })
        .eq("id", businessId)
        .select("slug")
        .single(),
    );
    patch.slug = (data as { slug: string }).slug;
    await saveVerification(businessId, f, false);
  }

  if (step === 2) {
    await replaceRows(
      "business_pet_types",
      businessId,
      f.allPets ? [] : idsFor(L.petTypes, f.petTypes).map((id) => ({ business_id: businessId, pet_type_id: id })),
    );
    const values: Record<string, unknown> = { serves_all_pet_types: f.allPets, brand_primary_color: f.primaryColour, brand_secondary_color: f.secondaryColour };
    if (files.logo && files.logo !== uploaded.logo) {
      values.logo_path = patch.logoPath = await uploadImage(businessId, "logo", files.logo);
      uploaded.logo = files.logo;
    }
    if (files.cover && files.cover !== uploaded.cover) {
      values.cover_image_path = patch.coverPath = await uploadImage(businessId, "cover", files.cover);
      uploaded.cover = files.cover;
    }
    if (files.hero && files.hero !== uploaded.hero) {
      values.hero_photo_path = patch.heroPath = await uploadImage(businessId, "hero", files.hero);
      uploaded.hero = files.hero;
    }
    await update(values);
  }

  if (step === 3) {
    const products = sellsProducts(f.businessModel);
    const services = offersServices(f.businessModel);
    await update({
      fulfilment_modes: products ? f.fulfilmentModes : [],
      delivery_radius_km: products && f.fulfilmentModes.includes("local_delivery") ? num(f.deliveryRadiusKm) : null,
      service_modes: services ? f.serviceModes : [],
      service_area_km: services && f.serviceModes.includes("home_visit") ? num(f.serviceAreaKm) : null,
    });
    await replaceRows(
      "business_product_categories",
      businessId,
      products
        ? f.productCategories.map((code) => ({
            business_id: businessId,
            product_category_id: L.productCategories.byCode.get(code),
            other_text: code === "other" ? text(f.otherProductCategory) : null,
          }))
        : [],
    );
    // Photos first: if an upload fails, the rows already saved stay as they are.
    if (services) patch.services = await withPhotos(businessId, "service", f.services);
    await replaceRows(
      "services",
      businessId,
      patch.services
        ? patch.services
            .filter((s) => s.name.trim())
            .map((s, i) => ({
              business_id: businessId,
              name: s.name.trim(),
              short_description: text(s.note),
              price_type: s.priceType,
              price: s.priceType === "on_request" ? null : Number(s.price),
              photo_path: s.photoPath ?? null,
              sort_order: i,
            }))
        : [],
    );
  }

  if (step === 4) {
    const online = isOnlineOnly(f);
    await update({
      location_types: f.locationTypes,
      address_line1: online ? null : text(f.addressLine1),
      area: online ? null : text(f.area),
      city: text(f.city),
      state: online ? null : f.state || null,
      pin_code: text(f.pinCode),
      latitude: online ? null : f.latitude,
      longitude: online ? null : f.longitude,
      primary_phone: phone(f.phone),
      whatsapp_same_as_primary: f.whatsappSameAsPhone,
      whatsapp_number: f.whatsappSameAsPhone ? phone(f.phone) : phone(f.whatsapp) ?? phone(f.phone),
    });
  }

  if (step === 5) {
    await replaceHours(businessId, f);
    await update({ opening_schedule: f.openingSchedule || scheduleFromHours(f.hours) });
  }

  if (step === 6) {
    await saveVerification(businessId, f, true);
    await update({});
  }

  return patch;
}

export async function replaceHours(businessId: string, f: FormOne) {
  const rows = applySchedule(f.openingSchedule || scheduleFromHours(f.hours), f.hours).flatMap((h, i) => {
    const timed = h.open && !h.allDay;
    const first = { business_id: businessId, day_of_week: i + 1, shift_no: 1, is_open: h.open, is_24_hours: h.open && h.allDay, opens_at: timed ? h.opensAt : null, closes_at: timed ? h.closesAt : null };
    return [first];
  });
  await replaceRows("opening_hours", businessId, rows);
}

const DOC_EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg" };

// §7.2: lock the file with the owner's key, upload it, then add the documents row (status is always pending).
async function uploadDocument(businessId: string, type: string, file: File) {
  const k = await keys();
  const docId = crypto.randomUUID();
  const path = `${businessId}/${docId}.${DOC_EXT[file.type] ?? "bin"}.enc`;
  const locked = await encryptFile(k.key, new Uint8Array(await file.arrayBuffer()), documentAad(k.accountId, businessId, docId));
  // The Blob carries the type: supabase-js sends Blobs as form data and uses the Blob's own type, not `contentType`.
  const body = new Blob([locked], { type: "application/octet-stream" });
  const { error } = await storage().from("business-documents").upload(path, body, { contentType: "application/octet-stream" });
  if (error) throw new SaveError("We couldn't upload one of your documents. Try a JPEG or PDF under 10 MB.");
  await run(biz().from("documents").insert({ id: docId, business_id: businessId, document_type: type, storage_path: path, file_name: file.name.slice(0, 200), mime_type: file.type }));
}

// Turns the submit_incomplete list (§4) into the step the owner should go back to.
export function stepForMissing(items: string[]): StepId {
  const has = (...words: string[]) => items.some((i) => words.some((w) => i.includes(w)));
  if (has("business_model", "primary_category", "business_name", "description", "categories")) return 1;
  if (has("fulfilment", "product_categories", "delivery", "service")) return 3;
  if (has("location", "address", "city", "state", "pin", "latitude", "primary_phone")) return 4;
  if (has("opening_hours")) return 5;
  return 6;
}

// Last step: documents, Terms, then submit_for_review (the website goes live, documents go to staff).
export async function submitBusiness(f: FormOne, files: FormFiles): Promise<void> {
  const businessId = f.businessId;
  if (!businessId) throw new SaveError("Your business wasn't saved yet. Go back to \"Your business\" and press Next.");
  await run(biz().from("documents").delete().eq("business_id", businessId));
  if (hasShop(f) && files.storefrontPhoto) await uploadDocument(businessId, "storefront_photo", files.storefrontPhoto);
  if (f.noGst && files.idProof) await uploadDocument(businessId, "pan_or_id_proof", files.idProof);
  if (licencesNeeded(f).length > 0 && files.licence) await uploadDocument(businessId, "category_licence", files.licence);
  await run(biz().rpc("accept_terms", { p_business_id: businessId }));

  const { error } = await biz().rpc("submit_for_review", { p_business_id: businessId });
  if (!error) return;
  if (error.message?.startsWith("submit_incomplete")) {
    let missing: string[] = [];
    try {
      missing = JSON.parse(error.details ?? "[]") as string[];
    } catch {
      missing = [];
    }
    throw new SaveError("A few details are still missing.", missing);
  }
  throw friendly(error);
}

// Form 2: allowed any time (none of these are locked after submit, §1).
// The product list (name, price, in stock, photo), saved from the Products step and again with the extra details.
export async function saveProducts(businessId: string, list: Optional["products"]): Promise<void> {
  const products = await withPhotos(businessId, "product", list.filter((p) => p.name.trim()));
  await replaceRows(
    "products",
    businessId,
    products.map((p, i) => ({ business_id: businessId, name: p.name.trim(), price: num(p.price), in_stock: p.inStock, photo_path: p.photoPath ?? null, sort_order: i })),
  );
}

// Videos go up as they are (no re-encoding in the browser); the name ending lets the page and the app play them.
async function uploadVideo(businessId: string, file: File): Promise<string> {
  const ext = file.type === "video/quicktime" ? "mov" : file.type === "video/webm" ? "webm" : "mp4";
  const path = `${businessId}/gallery-${crypto.randomUUID()}.${ext}`;
  const { error } = await storage().from("business-media").upload(path, file, { contentType: file.type });
  if (!error) return path;
  if (/mime|type/i.test(error.message ?? "")) throw new SaveError("Videos can't be uploaded from the website yet. Add them in the MeetMyPets app for now.");
  throw new SaveError("We couldn't upload your video. Try an MP4 under 10 MB.");
}

const uploadedGallery = new Map<string, Optional["gallery"][number]>();

// Brings the shared gallery (the app uses the same 5 places) in line with the form: removed photos go first to free places, then new ones are added.
export async function saveGallery(businessId: string, picked: Optional["gallery"], known?: Set<string>): Promise<Optional["gallery"]> {
  const { data } = await run(biz().from("gallery_photos").select("id, photo_path").eq("business_id", businessId));
  const saved = (data ?? []) as { id: string; photo_path: string }[];
  // A photo added just before a failed save is already there, so a retry must not add it twice.
  const list = picked.map((g) => {
    const done = g.photoKey ? uploadedGallery.get(g.photoKey) : undefined;
    return done && saved.some((s) => s.id === done.id) ? done : g;
  });
  const kept = new Set(list.map((g) => g.id).filter(Boolean));
  // `known`: only photos the owner could see are removed, never one added in the app meanwhile.
  const gone = saved.filter((g) => !kept.has(g.id) && (!known || known.has(g.id))).map((g) => g.id);
  if (gone.length > 0) await run(biz().from("gallery_photos").delete().in("id", gone));

  const out: Optional["gallery"] = [];
  for (const [i, g] of list.entries()) {
    if (g.id) {
      await run(biz().from("gallery_photos").update({ sort_order: i }).eq("id", g.id));
      out.push({ ...g, photoKey: undefined });
      continue;
    }
    const file = pickedPhoto(g.photoKey);
    if (!file) continue;
    const path = file.type.startsWith("video/") ? await uploadVideo(businessId, file) : await uploadImage(businessId, "gallery", file);
    const { data: row, error } = await biz().from("gallery_photos").insert({ business_id: businessId, photo_path: path, sort_order: i }).select("id, moderation_status").single();
    if (error) {
      if (/gallery_full/.test(error.message ?? "")) throw new SaveError(`Your gallery already has ${LIMITS.galleryMax} photos. Remove one to add another.`);
      throw friendly(error);
    }
    const r = row as { id: string; moderation_status: string | null };
    const added = { id: r.id, status: r.moderation_status, photoPath: path };
    if (g.photoKey) uploadedGallery.set(g.photoKey, added);
    out.push(added);
  }
  return out;
}

// Returns the gallery as saved (with ids), so a second save does not upload the same photos again.
export async function saveOptional(f: FormOne, o: Optional, files: FormFiles): Promise<Optional["gallery"]> {
  const businessId = f.businessId;
  if (!businessId) return o.gallery;
  await run(
    biz()
      .from("businesses")
      .update({
        tagline: text(o.tagline),
        established_year: o.establishedYear ? Number(o.establishedYear) : null,
        social_media_url: text(o.socialUrl),
        booking_modes: o.bookingModes,
        top_brands_stocked: o.topBrands.split(",").map((b) => b.trim()).filter(Boolean),
        emergency_available: isVet(f) && o.emergency,
        hide_exact_address: o.hideExactAddress,
      })
      .eq("id", businessId),
  );
  await saveProducts(businessId, o.products);
  const gallery = await saveGallery(businessId, o.gallery);
  await replaceRows(
    "holiday_hours",
    businessId,
    o.holidays
      .filter((h) => h.date)
      .map((h) => ({ business_id: businessId, date: h.date, is_closed: h.closed, opens_at: h.closed ? null : h.opensAt, closes_at: h.closed ? null : h.closesAt, note: text(h.note) })),
  );
  if (files.businessProof) await uploadDocument(businessId, "business_proof", files.businessProof);
  return gallery;
}

type BusinessRow = Record<string, unknown> & { id: string; slug: string; onboarding_step: number | null };

// True when the account signed in on this browser owns the business at this address; anyone else, or any failure, gets false.
export async function ownsBusiness(slug: string): Promise<boolean> {
  try {
    const { data: session } = await browserClient().auth.getSession();
    if (!session.session) return false;
    const { data: accountId } = await run(biz().rpc("_my_account_id"));
    if (!accountId) return false;
    const { data } = await run(biz().from("businesses").select("id").eq("slug", slug).eq("owner_account_id", accountId).is("deleted_at", null).limit(1).maybeSingle());
    return Boolean(data);
  } catch {
    return false;
  }
}

// Signed in again: the latest unfinished business (draft or changes needed), turned back into form answers.
export async function loadMyDraft(): Promise<SavedDraft | null> {
  const L = await lookups();
  const { data: accountId } = await run(biz().rpc("_my_account_id"));
  const { data } = await run(
    biz()
      .from("businesses")
      .select("*")
      .eq("owner_account_id", accountId)
      .is("deleted_at", null)
      .in("status", ["draft", "changes_needed"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  const b = data as BusinessRow | null;
  if (!b) return null;

  const { f, o, hours } = await answersFor(b, L);
  const savedStep = Number(b.onboarding_step ?? 1);
  const step = (hours.length >= 7 && savedStep >= 5 ? 6 : Math.min(Math.max(savedStep, 1), 6)) as StepId;
  return { f, o, step, reason: typeof b.status_reason === "string" ? b.status_reason : null };
}

// One business and everything saved under it, turned back into form answers.
async function answersFor(b: BusinessRow, L: Lookups) {
  const of = (table: string) => run(biz().from(table).select("*").eq("business_id", b.id)).then((r) => (r.data ?? []) as Record<string, unknown>[]);
  const [cats, pets, prodCats, services, hours, verification, products, holidays, gallery] = await Promise.all([
    of("business_categories"),
    of("business_pet_types"),
    of("business_product_categories"),
    of("services"),
    of("opening_hours"),
    of("verification"),
    of("products"),
    of("holiday_hours"),
    of("gallery_photos"),
  ]);

  const v = verification[0];
  let ownerName: string | undefined;
  if (typeof v?.owner_name_enc === "string") {
    try {
      const k = await keys();
      ownerName = await decryptText(k.key, v.owner_name_enc, ownerNameAad(k.accountId, b.id));
    } catch {
      ownerName = undefined;
    }
  }

  const f = rowToForm(b, { cats, pets, prodCats, services, hours }, L);
  if (ownerName) f.ownerName = ownerName;
  if (v) {
    f.noGst = Boolean(v.no_gst);
    f.gstNumber = String(v.gst_number ?? "");
  }
  return { f, o: rowToOptional(b, products, holidays, gallery), hours, hasVerification: Boolean(v), ownerNameHidden: typeof v?.owner_name_enc === "string" && !ownerName };
}

export type OwnedBusiness = { id: string; status: string; reason: string | null; f: Partial<FormOne>; o: Optional; hasVerification: boolean; ownerNameHidden: boolean };

// The signed-in owner's business in any status, for the edit page; null when it isn't theirs.
export async function loadOwned(by: "slug" | "id", value: string): Promise<OwnedBusiness | null> {
  const L = await lookups();
  const { data: accountId } = await run(biz().rpc("_my_account_id"));
  if (!accountId) return null;
  const { data } = await run(biz().from("businesses").select("*").eq(by, value).eq("owner_account_id", accountId).is("deleted_at", null).limit(1).maybeSingle());
  const b = data as BusinessRow | null;
  if (!b) return null;
  const { f, o, hasVerification, ownerNameHidden } = await answersFor(b, L);
  return { id: b.id, status: str(b.status), reason: str(b.status_reason) || null, f: { ...f, businessEmail: str(b.email), emailVerified: true }, o, hasVerification, ownerNameHidden };
}

type Children = { cats: Record<string, unknown>[]; pets: Record<string, unknown>[]; prodCats: Record<string, unknown>[]; services: Record<string, unknown>[]; hours: Record<string, unknown>[] };

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const hhmm = (v: unknown) => str(v).slice(0, 5);

export function hoursFromRows(rows: Record<string, unknown>[]): FormOne["hours"] {
  return Array.from({ length: 7 }, (_, i) => {
    const first = rows.find((r) => Number(r.day_of_week) === i + 1 && Number(r.shift_no) === 1);
    const second = rows.find((r) => Number(r.day_of_week) === i + 1 && Number(r.shift_no) === 2);
    return {
      open: Boolean(first?.is_open),
      allDay: Boolean(first?.is_24_hours),
      opensAt: hhmm(first?.opens_at) || "09:00",
      closesAt: hhmm(first?.closes_at) || "20:00",
      secondShift: Boolean(second),
      opens2: hhmm(second?.opens_at) || "16:00",
      closes2: hhmm(second?.closes_at) || "20:00",
    };
  });
}

// The optional details, for the public page and for an owner who comes back (saving rewrites all of them, so they must be loaded).
export function rowToOptional(b: Record<string, unknown>, products: Record<string, unknown>[], holidays: Record<string, unknown>[], gallery: Record<string, unknown>[] = []): Optional {
  return {
    tagline: str(b.tagline),
    establishedYear: str(b.established_year),
    socialUrl: str(b.social_media_url),
    bookingModes: (b.booking_modes as string[] | null) ?? [],
    topBrands: ((b.top_brands_stocked as string[] | null) ?? []).join(", "),
    hideExactAddress: Boolean(b.hide_exact_address),
    emergency: Boolean(b.emergency_available),
    products: [...products]
      .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
      .map((p) => ({ id: str(p.id), name: str(p.name), price: str(p.price), inStock: p.in_stock !== false, photoPath: (p.photo_path as string | null) ?? null })),
    holidays: holidays.map((h) => ({ date: str(h.date), closed: Boolean(h.is_closed), opensAt: hhmm(h.opens_at), closesAt: hhmm(h.closes_at), note: str(h.note) })),
    gallery: [...gallery]
      .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
      .map((g) => ({ id: str(g.id), status: (g.moderation_status as string | null) ?? null, photoPath: (g.photo_path as string | null) ?? null })),
  };
}

export function rowToForm(b: Record<string, unknown>, c: Children, L: Lookups): Partial<FormOne> {
  const catCodes = c.cats.map((r) => L.categories.byId.get(str(r.category_id))).filter(Boolean) as FormOne["categories"];
  const other = c.cats.find((r) => L.categories.byId.get(str(r.category_id)) === "other");
  const otherProd = c.prodCats.find((r) => L.productCategories.byId.get(str(r.product_category_id)) === "other");
  const services = [...c.services]
    .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
    .map((s) => ({ id: str(s.id), name: str(s.name), note: str(s.short_description), priceType: str(s.price_type) as FormOne["services"][number]["priceType"], price: str(s.price), photoPath: (s.photo_path as string | null) ?? null }));
  const slug = str(b.slug);
  const placeholder = TEMP_SLUG_RE.test(slug);
  return {
    businessId: str(b.id),
    slug: placeholder ? "" : slug,
    slugEdited: !placeholder,
    businessModel: str(b.business_model) as FormOne["businessModel"],
    businessName: str(b.business_name),
    description: str(b.description),
    categories: catCodes,
    otherCategory: str(other?.other_text),
    primaryCategory: (L.categories.byId.get(str(b.primary_category_id)) ?? "") as FormOne["primaryCategory"],
    allPets: Boolean(b.serves_all_pet_types),
    petTypes: c.pets.map((r) => L.petTypes.byId.get(str(r.pet_type_id))).filter(Boolean) as string[],
    primaryColour: str(b.brand_primary_color) || undefined,
    secondaryColour: str(b.brand_secondary_color) || undefined,
    logoPath: (b.logo_path as string | null) ?? null,
    coverPath: (b.cover_image_path as string | null) ?? null,
    heroPath: (b.hero_photo_path as string | null) ?? null,
    fulfilmentModes: (b.fulfilment_modes as string[] | null) ?? [],
    deliveryRadiusKm: str(b.delivery_radius_km),
    productCategories: c.prodCats.map((r) => L.productCategories.byId.get(str(r.product_category_id))).filter(Boolean) as string[],
    otherProductCategory: str(otherProd?.other_text),
    serviceModes: (b.service_modes as string[] | null) ?? [],
    serviceAreaKm: str(b.service_area_km),
    services: services.length > 0 ? services : [{ name: "", note: "", priceType: "fixed", price: "" }],
    locationTypes: ((b.location_types as string[] | null) ?? []).length > 0 ? (b.location_types as string[]) : ["physical_store"],
    addressLine1: str(b.address_line1),
    area: str(b.area),
    city: str(b.city),
    state: str(b.state),
    pinCode: str(b.pin_code),
    latitude: b.latitude === null || b.latitude === undefined ? null : Number(b.latitude),
    longitude: b.longitude === null || b.longitude === undefined ? null : Number(b.longitude),
    hours: c.hours.length > 0 ? hoursFromRows(c.hours) : undefined,
    openingSchedule: typeof b.opening_schedule === "string" ? b.opening_schedule : c.hours.length > 0 ? scheduleFromHours(hoursFromRows(c.hours)) : undefined,
    phone: str(b.primary_phone),
    whatsappSameAsPhone: b.whatsapp_same_as_primary === null || b.whatsapp_same_as_primary === undefined ? true : Boolean(b.whatsapp_same_as_primary),
    whatsapp: b.whatsapp_same_as_primary ? "" : str(b.whatsapp_number),
  };
}

export { lookups as loadLookups };
