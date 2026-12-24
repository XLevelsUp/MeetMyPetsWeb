import { emptyFormOne, type FormOne, type Optional } from "@/lib/register/form-state";
import { loadLookups, mediaUrl, rowToForm, rowToOptional } from "@/lib/register/save";
import { browserClient } from "@/lib/supabase/browser";

export type PublicBusiness = { f: FormOne; o: Optional; media: { logo: string | null; cover: string | null; hero: string | null }; verified: boolean; publicOwner: string | null; gstin: string | null };

type Row = Record<string, unknown>;
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

// A business's public page from the database (public_businesses + its public child tables); null when not public.
export async function loadPublicBusiness(slug: string): Promise<PublicBusiness | null> {
  const biz = browserClient().schema("business");
  const { data, error } = await biz.rpc("public_businesses", { p_slug: slug }).maybeSingle();
  if (error || !data) return null;
  const b = data as Row;
  const id = str(b.id);

  const of = async (table: string) => {
    const r = await biz.from(table).select("*").eq("business_id", id);
    return (r.data ?? []) as Row[];
  };
  // Visitors read the gallery through the backend's public call, which returns approved photos only.
  const gallery = async () => {
    const r = await biz.rpc("public_gallery_photos", { p_business_id: id, p_slug: slug });
    return (Array.isArray(r.data) ? r.data : []) as Row[];
  };
  // Null when the call is missing (Production until the next app release) or fails; the choice is then worked out from the saved days.
  const schedule = async () => {
    const r = await biz.rpc("public_opening_schedule", { p_business_id: id });
    return typeof r.data === "string" && r.data ? r.data : null;
  };
  const [L, cats, pets, prodCats, services, hours, products, holidays, photos, code] = await Promise.all([
    loadLookups(),
    of("business_categories"),
    of("business_pet_types"),
    of("business_product_categories"),
    of("services"),
    of("opening_hours"),
    of("products"),
    of("holiday_hours"),
    gallery().catch(() => [] as Row[]),
    schedule().catch(() => null),
  ]);

  const partial = rowToForm(b, { cats, pets, prodCats, services, hours }, L);
  const f = { ...emptyFormOne(), ...withoutUndefined(partial), businessEmail: str(b.email), emailVerified: true };
  // Without saved days, f.hours holds the form's defaults, which must not be shown as this business's days.
  const opening = code ?? partial.openingSchedule ?? "";
  f.openingSchedule = opening === "custom" && hours.length === 0 ? "" : opening;
  const o = rowToOptional(b, products, holidays, photos.map((g) => ({ ...g, moderation_status: "approved" })));
  const verified = b.is_verified === undefined ? Boolean(b.verified_at) : Boolean(b.is_verified);
  return {
    f,
    o,
    media: { logo: mediaUrl(f.logoPath), cover: mediaUrl(f.coverPath), hero: mediaUrl(f.heroPath) },
    verified,
    // Both are null unless the business is verified; the backend decides, the page only shows them.
    publicOwner: str(b.owner_name).trim() || null,
    gstin: str(b.gstin).trim() || null,
  };
}

export function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
