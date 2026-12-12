import { emptyFormOne, emptyOptional, type FormOne, type Optional } from "@/lib/register/form-state";
import { loadLookups, mediaUrl, rowToForm } from "@/lib/register/save";
import { browserClient } from "@/lib/supabase/browser";

export type PublicBusiness = { f: FormOne; o: Optional; media: { logo: string | null; cover: string | null }; verified: boolean };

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
  const [L, cats, pets, prodCats, services, hours, products, holidays] = await Promise.all([
    loadLookups(),
    of("business_categories"),
    of("business_pet_types"),
    of("business_product_categories"),
    of("services"),
    of("opening_hours"),
    of("products"),
    of("holiday_hours"),
  ]);

  const partial = rowToForm(b, { cats, pets, prodCats, services, hours }, L);
  const f = { ...emptyFormOne(), ...withoutUndefined(partial), businessEmail: str(b.email), emailVerified: true };
  const o: Optional = {
    ...emptyOptional(),
    tagline: str(b.tagline),
    establishedYear: str(b.established_year),
    socialUrl: str(b.social_media_url),
    bookingModes: (b.booking_modes as string[] | null) ?? [],
    topBrands: ((b.top_brands_stocked as string[] | null) ?? []).join(", "),
    hideExactAddress: Boolean(b.hide_exact_address),
    emergency: Boolean(b.emergency_available),
    products: [...products]
      .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
      .map((p) => ({ name: str(p.name), price: str(p.price), inStock: p.in_stock !== false })),
    holidays: holidays.map((h) => ({ date: str(h.date), closed: Boolean(h.is_closed), opensAt: str(h.opens_at).slice(0, 5), closesAt: str(h.closes_at).slice(0, 5), note: str(h.note) })),
  };
  const verified = b.is_verified === undefined ? Boolean(b.verified_at) : Boolean(b.is_verified);
  return { f, o, media: { logo: mediaUrl(f.logoPath), cover: mediaUrl(f.coverPath) }, verified };
}

export function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
