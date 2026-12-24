import "server-only";

import { COPY_FIELDS, PRICE_TYPES, type CopyBusiness, type CopySaveRequest, type PriceType } from "@/lib/business-copy-contract";
import { biz, failure, rows, UUID_RE, type BusinessResult } from "@/lib/businesses";
import { isSupabaseConfigured } from "@/lib/supabase/reference";

type Row = Record<string, unknown>;
const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const hhmm = (v: unknown) => (v ? String(v).slice(0, 5) : null);
const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export type CopyActionResult = { ok: true; changed: string[] } | { ok: false; status: number; message: string };

// The editable page of one business, read with the secret key; ids are kept so edits and deletes reach the right rows.
export async function getCopyBusiness(id: string): Promise<BusinessResult<CopyBusiness>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  if (!UUID_RE.test(id)) return { ok: false, reason: "not_found", message: "No business with that id." };
  try {
    const [business] = await rows(biz().from("businesses").select("*").eq("id", id).limit(1));
    if (!business) return { ok: false, reason: "not_found", message: "No business with that id." };
    const of = (table: string, order = "sort_order") => rows(biz().from(table).select("*").eq("business_id", id).order(order, { ascending: true }));
    const [services, products, hours, holidays, publicNames] = await Promise.all([
      of("services"),
      of("products"),
      of("opening_hours", "day_of_week"),
      of("holiday_hours", "date"),
      rows(biz().from("owner_public_names").select("owner_name").eq("business_id", id).limit(1)).catch(() => [] as Row[]),
    ]);
    const b = business as Row;
    const model = text(b.business_model);
    return {
      ok: true,
      data: {
        id,
        slug: text(b.slug) || null,
        status: text(b.status) || null,
        closed: Boolean(b.deleted_at),
        sellsProducts: model === "products" || model === "both",
        offersServices: model === "services" || model === "both",
        name: text(b.business_name),
        tagline: text(b.tagline),
        description: text(b.description),
        establishedYear: text(b.established_year),
        socialUrl: text(b.social_media_url),
        addressLine1: text(b.address_line1),
        area: text(b.area),
        city: text(b.city),
        state: text(b.state),
        pinCode: text(b.pin_code),
        latitude: text(b.latitude),
        longitude: text(b.longitude),
        hideExactAddress: Boolean(b.hide_exact_address),
        phone: text(b.primary_phone),
        whatsapp: text(b.whatsapp_number),
        whatsappSameAsPhone: b.whatsapp_same_as_primary !== false,
        ownerPublicName: text((publicNames[0] as Row | undefined)?.owner_name),
        services: (services as Row[]).map((s) => ({
          id: text(s.id),
          name: text(s.name),
          note: text(s.short_description),
          priceType: ((PRICE_TYPES as readonly string[]).includes(text(s.price_type)) ? text(s.price_type) : "fixed") as PriceType,
          price: num(s.price),
        })),
        products: (products as Row[]).map((p) => ({ id: text(p.id), name: text(p.name), price: num(p.price), inStock: p.in_stock !== false })),
        hours: (hours as Row[])
          .map((h) => ({ day: Number(h.day_of_week), shift: Number(h.shift_no ?? 1), open: h.is_open !== false, opensAt: hhmm(h.opens_at), closesAt: hhmm(h.closes_at) }))
          .sort((a, z) => a.day - z.day || a.shift - z.shift),
        holidays: (holidays as Row[]).map((h) => ({ date: text(h.date).slice(0, 10), closed: Boolean(h.is_closed), opensAt: hhmm(h.opens_at), closesAt: hhmm(h.closes_at), note: text(h.note) })),
      },
    };
  } catch (error) {
    return failure(error);
  }
}

// The backend's refusals (staff_update_business) as sentences staff can act on.
function copyFailure(error: { code?: string; message?: string }): CopyActionResult {
  const m = error.message ?? "";
  const key = (prefix: string) => m.split(`${prefix}:`)[1]?.trim().replace(/_/g, " ");
  if (error.code === "42501" || /not_allowed/.test(m)) return { ok: false, status: 403, message: "You aren't allowed to edit businesses. Only super admins and moderators can." };
  if (error.code === "P0002") return { ok: false, status: 404, message: "This business no longer exists." };
  if (/field_locked/.test(m)) return { ok: false, status: 400, message: `"${key("field_locked")}" can't be changed by staff.` };
  if (/field_not_allowed/.test(m)) return { ok: false, status: 400, message: `"${key("field_not_allowed")}" can't be changed here.` };
  if (/nothing_to_change/.test(m)) return { ok: false, status: 400, message: "Nothing has changed, so nothing was saved." };
  if (/reason_required/.test(m)) return { ok: false, status: 400, message: "Please write a reason first." };
  if (/services_full/.test(m)) return { ok: false, status: 400, message: "This business already has the most services allowed." };
  if (/products_full/.test(m)) return { ok: false, status: 400, message: "This business already has the most products allowed." };
  if (/item_not_found/.test(m)) return { ok: false, status: 409, message: `A ${key("item_not_found") ?? "list item"} you edited was removed meanwhile. Reload and try again.` };
  if (/bad_list/.test(m)) return { ok: false, status: 400, message: `The ${key("bad_list") ?? "list"} has a value the backend didn't accept. Check prices and times.` };
  if (/bad_photo_path/.test(m)) return { ok: false, status: 400, message: "A photo isn't in this business's own folder." };
  if (error.code === "22001") return { ok: false, status: 400, message: "One of the texts is too long. Shorten it and try again." };
  if (error.code === "23514" || error.code === "22023" || error.code === "22P02") return { ok: false, status: 400, message: "One of the values isn't accepted (for example a negative price or a bad time). Check and try again." };
  console.error("staff_update_business failed:", error);
  return { ok: false, status: 500, message: "Something went wrong and nothing was changed. Please try again." };
}

// Saves through the backend, which checks the staff role, writes the audit log and tells the owner about phone changes.
export async function saveCopy(actorId: string, id: string, input: CopySaveRequest): Promise<CopyActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, status: 500, message: "Supabase env vars are not set." };
  if (!UUID_RE.test(id)) return { ok: false, status: 404, message: "No business with that id." };
  const changes = Object.fromEntries(Object.entries(input.changes).filter(([k]) => (COPY_FIELDS as readonly string[]).includes(k)));
  const { data, error } = await biz().rpc("staff_update_business", {
    p_business_id: id,
    p_changes: changes,
    p_reason: input.reason.trim(),
    p_actor_id: actorId,
  });
  if (error) return copyFailure(error);
  const changed = Array.isArray((data as { changed?: unknown } | null)?.changed) ? ((data as { changed: unknown[] }).changed.map(String)) : Object.keys(changes);
  return { ok: true, changed };
}
