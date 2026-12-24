import "server-only";

import type {
  BusinessCounts,
  BusinessDetail,
  BusinessesQuery,
  BusinessesResponse,
  BusinessFilterOptions,
  BusinessSummary,
} from "@/lib/business-contract";
import { publicSlug } from "@/lib/business-contract";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";

// Business Directory adapter: reads the backend's `business` schema (Spots). Read-only; never throws.

export type BusinessResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "unconfigured" | "unavailable" | "not_found" | "query_failed"; message: string };

type Row = Record<string, unknown>;
type DbError = { code?: string; message?: string } | null;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIA_BUCKET = "business-media";
// Schema, table or grant missing: the business backend isn't on this database (Production today).
const MISSING_CODES = new Set(["PGRST106", "PGRST205", "42P01", "3F000"]);

const UNCONFIGURED = { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." } as const;

export class QueryError extends Error {
  constructor(readonly error: NonNullable<DbError>) {
    super(error.message ?? "query failed");
  }
}

export function db() {
  return createAdminClient();
}

export function biz() {
  return db().schema("business");
}

export async function rows<T = Row>(request: PromiseLike<{ data: unknown; error: DbError }>): Promise<T[]> {
  const { data, error } = await request;
  if (error) throw new QueryError(error);
  return (data ?? []) as T[];
}

export function failure<T>(error: unknown): BusinessResult<T> {
  const code = error instanceof QueryError ? error.error.code : undefined;
  if (code && MISSING_CODES.has(code)) {
    return { ok: false, reason: "unavailable", message: "Businesses aren't set up on this database yet. They are on Staging only for now." };
  }
  if (code === "42501") {
    return { ok: false, reason: "unavailable", message: "The admin panel isn't allowed to read business data yet. Ask the backend team to grant it access." };
  }
  console.error("Business directory query failed:", error);
  return { ok: false, reason: "query_failed", message: "Could not load businesses. Please try again." };
}

export const str = (v: unknown): string | null => (v === null || v === undefined || v === "" ? null : String(v));
export const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

export function sanitizeSearch(term: string): string {
  return term.replace(/[,()"\\*%]/g, "").trim();
}

export function mediaUrl(path: unknown): string | null {
  const p = str(path);
  if (!p) return null;
  if (/^https?:\/\//.test(p)) return p;
  return db().storage.from(MEDIA_BUCKET).getPublicUrl(p).data.publicUrl;
}

// Lookup rows carry a code and, depending on the table, a display name; fall back to a readable code.
function lookupName(row: Row): string {
  const named = str(row.name) ?? str(row.label) ?? str(row.display_name);
  if (named) return named;
  const code = str(row.code) ?? "";
  return code.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export async function lookup(table: string): Promise<Map<string, string>> {
  const list = await rows(biz().from(table).select("*"));
  return new Map(list.map((r) => [String(r.id), lookupName(r)]));
}

export async function owners(ids: string[]): Promise<Map<string, BusinessSummary["owner"]>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  try {
    const list = await rows(db().schema("identity").from("accounts").select("id, display_name, email").in("id", unique));
    return new Map(list.map((r) => [String(r.id), { id: String(r.id), displayName: str(r.display_name), email: str(r.email) }]));
  } catch (error) {
    // The owner column is a convenience; a failed lookup must not hide the directory.
    console.error("Business owner lookup failed:", error);
    return new Map();
  }
}

function toSummary(b: Row, categories: Map<string, string>, ownerMap: Map<string, BusinessSummary["owner"]>): BusinessSummary {
  const ownerId = str(b.owner_account_id);
  return {
    id: String(b.id),
    name: str(b.business_name),
    slug: publicSlug(str(b.slug)),
    logoUrl: mediaUrl(b.logo_path),
    category: categories.get(String(b.primary_category_id)) ?? null,
    city: str(b.city),
    state: str(b.state),
    status: str(b.status),
    closed: Boolean(b.deleted_at),
    email: str(b.email),
    phone: str(b.primary_phone),
    owner: ownerId ? (ownerMap.get(ownerId) ?? { id: ownerId, displayName: null, email: null }) : null,
    createdAt: str(b.created_at),
    onboardingStep: num(b.onboarding_step),
    trustScore: num(b.trust_score),
  };
}

export async function listBusinesses(query: BusinessesQuery): Promise<BusinessResult<BusinessesResponse>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  const { page, pageSize, q, status, sort, dir, categoryId, state, joinedFrom, joinedTo } = query;
  const offset = (page - 1) * pageSize;

  try {
    let request = biz().from("businesses").select("*", { count: "exact" });

    if (status === "closed") request = request.not("deleted_at", "is", null);
    else {
      request = request.is("deleted_at", null);
      if (status !== "all") request = request.eq("status", status);
    }

    if (q) {
      const term = sanitizeSearch(q);
      if (term) {
        request = UUID_RE.test(term)
          ? request.or(`id.eq.${term},owner_account_id.eq.${term}`)
          : request.or(`business_name.ilike.*${term}*,slug.ilike.*${term}*,city.ilike.*${term}*,email.ilike.*${term}*`);
      }
    }

    if (categoryId !== "all") request = request.eq("primary_category_id", categoryId);
    if (state) request = request.eq("state", state);
    if (joinedFrom) request = request.gte("created_at", `${joinedFrom}T00:00:00.000Z`);
    if (joinedTo) request = request.lte("created_at", `${joinedTo}T23:59:59.999Z`);

    const { data, error, count } = await request
      .order(sort, { ascending: dir === "asc", nullsFirst: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new QueryError(error);

    const list = (data ?? []) as Row[];
    const [categories, ownerMap] = await Promise.all([
      lookup("categories"),
      owners(list.map((b) => String(b.owner_account_id ?? ""))),
    ]);

    return {
      ok: true,
      data: { items: list.map((b) => toSummary(b, categories, ownerMap)), page, pageSize, total: count ?? list.length },
    };
  } catch (error) {
    return failure(error);
  }
}

async function countOpen(status?: string): Promise<number> {
  let request = biz().from("businesses").select("id", { count: "exact", head: true }).is("deleted_at", null);
  if (status) request = request.eq("status", status);
  const { count, error } = await request;
  if (error) throw new QueryError(error);
  return count ?? 0;
}

export async function getBusinessCounts(): Promise<BusinessResult<BusinessCounts>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  try {
    const [total, verified, underReview, changesNeeded, suspended, draft] = await Promise.all([
      countOpen(),
      countOpen("verified"),
      countOpen("under_review"),
      countOpen("changes_needed"),
      countOpen("suspended"),
      countOpen("draft"),
    ]);
    return { ok: true, data: { total, verified, underReview, changesNeeded, suspended, draft } };
  } catch (error) {
    return failure(error);
  }
}

export async function getBusinessFilterOptions(): Promise<BusinessResult<BusinessFilterOptions>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  try {
    const [categories, places] = await Promise.all([
      lookup("categories"),
      rows(biz().from("businesses").select("state").not("state", "is", null)),
    ]);
    const states = [...new Set(places.map((r) => str(r.state)).filter((s): s is string => Boolean(s)))].sort();
    return {
      ok: true,
      data: {
        categories: [...categories].map(([id, name]) => ({ id, name })).sort((a, z) => a.name.localeCompare(z.name)),
        states,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

export async function getBusinessDetail(id: string): Promise<BusinessResult<BusinessDetail>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(id)) return { ok: false, reason: "not_found", message: "No business with that id." };

  try {
    const { data, error } = await biz().from("businesses").select("*").eq("id", id).maybeSingle();
    if (error) throw new QueryError(error);
    if (!data) return { ok: false, reason: "not_found", message: "That business no longer exists." };
    const b = data as Row;

    const of = (table: string) => rows(biz().from(table).select("*").eq("business_id", id));
    const [categories, petTypes, productTypes, ownerMap, cats, pets, prodCats, products, hours, services, documents] = await Promise.all([
      lookup("categories"),
      lookup("pet_types"),
      lookup("product_categories"),
      owners([String(b.owner_account_id ?? "")]),
      of("business_categories"),
      of("business_pet_types"),
      of("business_product_categories"),
      of("products"),
      of("opening_hours"),
      of("services"),
      // Metadata only: the files themselves are encrypted and opened from Business Verification.
      rows(biz().from("documents").select("id, document_type, status, created_at").eq("business_id", id).order("created_at", { ascending: false })),
    ]);

    const summary = toSummary(b, categories, ownerMap);
    const hide = Boolean(b.hide_exact_address);
    const address = [str(b.address_line1), str(b.area), str(b.city), str(b.state)].filter(Boolean).join(", ") || null;

    return {
      ok: true,
      data: {
        ...summary,
        coverUrl: mediaUrl(b.cover_image_path),
        tagline: str(b.tagline),
        description: str(b.description),
        statusReason: str(b.status_reason),
        businessModel: str(b.business_model),
        categories: cats.map((r) => (str(r.other_text) ? `Other: ${str(r.other_text)}` : (categories.get(String(r.category_id)) ?? ""))).filter(Boolean),
        petTypes: pets.map((r) => petTypes.get(String(r.pet_type_id)) ?? "").filter(Boolean),
        servesAllPets: Boolean(b.serves_all_pet_types),
        whatsapp: str(b.whatsapp_number),
        website: str(b.social_media_url),
        address,
        pinCode: str(b.pin_code),
        hideExactAddress: hide,
        primaryColor: str(b.brand_primary_color),
        secondaryColor: str(b.brand_secondary_color),
        establishedYear: num(b.established_year),
        updatedAt: str(b.updated_at),
        closedAt: str(b.deleted_at),
        openingSchedule: str(b.opening_schedule),
        hours: hours
          .sort((a, z) => Number(a.day_of_week) - Number(z.day_of_week) || Number(a.shift_no) - Number(z.shift_no))
          .map((h) => ({
            day: Number(h.day_of_week),
            open: Boolean(h.is_open),
            allDay: Boolean(h.is_24_hours),
            opensAt: str(h.opens_at)?.slice(0, 5) ?? null,
            closesAt: str(h.closes_at)?.slice(0, 5) ?? null,
          })),
        services: services
          .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
          .map((s) => ({ name: String(s.name ?? ""), note: str(s.short_description), priceType: str(s.price_type), price: num(s.price) })),
        productCategories: prodCats
          .map((r) => (str(r.other_text) ? `Other: ${str(r.other_text)}` : (productTypes.get(String(r.product_category_id)) ?? "")))
          .filter(Boolean),
        products: products
          .sort((a, z) => Number(a.sort_order) - Number(z.sort_order))
          .map((p) => ({ name: String(p.name ?? ""), price: num(p.price), inStock: p.in_stock !== false })),
        documents: documents.map((d) => ({ id: String(d.id), type: str(d.document_type), status: str(d.status), createdAt: str(d.created_at) })),
      },
    };
  } catch (error) {
    return failure(error);
  }
}
