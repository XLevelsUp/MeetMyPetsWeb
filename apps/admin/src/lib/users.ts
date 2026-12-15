import "server-only";

import {
  buildPlaceOptions,
  matchesPlace,
  placeAccounts,
  type AccountPlace,
  type LocationProfileRow,
} from "@/lib/geo/location-breakdown";
import { isEncryptedDataOn, profileLocationColumns } from "@/lib/locked-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReferenceClient, isSupabaseConfigured } from "@/lib/supabase/reference";
import { writeAuditLog, type AuditAction } from "@/lib/audit";
import { liftRestrictions, insertRestriction as writeRestriction } from "@/lib/restrictions";
import type { AdminRole } from "@/lib/roles";
import {
  TRUST_PERMANENT_BAN_SCORE,
  TRUST_REVIEW_SCORE_CEILING,
  TRUST_TEMP_BAN_BELOW,
} from "@/lib/trust-constants";
import type {
  AccountDetail,
  AccountSummary,
  AccountsQuery,
  AccountsResponse,
  PetSummary,
  PetsQuery,
  PetsResponse,
  PlaceOptions,
  Restriction,
  RestrictionKind,
  SpeciesOption,
} from "@/lib/users-contract";
import { PET_ENGAGEMENT_SORTS } from "@/lib/users-contract";

/**
 * Users & Pets moderation adapter — one of the two files that know the
 * database schema (the other is dal.ts).
 *
 * SCHEMA (verified 2026-08-06, docs/admin/schema-notes.md): accounts live in
 * `identity`, pets in `pets`, and our own moderation state in `public`.
 * PostgREST cannot join across schemas, so anything that spans them (account →
 * restriction, pet → species name) is two queries merged through a Map — the
 * same shape `analytics.ts` already uses for its species breakdown.
 *
 * WRITES: this adapter never writes `identity.accounts.status`. That column is
 * the backend's user-lifecycle vocabulary ("active"/"archived"); moderation
 * state is ours and lives in `public.admin_restrictions`. Enforcement is the
 * Supabase Auth ban, which locks the user out of the mobile app too.
 *
 * House adapter pattern: discriminated unions, never throws.
 */

export type UsersResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "unconfigured" | "not_found" | "query_failed"; message: string };

/**
 * `unaudited` means the moderation action WAS applied but the audit write
 * failed. The route turns it into a 500 so nothing is ever silently
 * unaudited — see docs/admin/README.md §5.
 */
export type ActionResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unconfigured" | "not_found" | "action_failed" | "unaudited";
      message: string;
    };

const TABLES = {
  accounts: { schema: "identity", table: "accounts" },
  profiles: { schema: "identity", table: "account_profiles" },
  verifications: { schema: "identity", table: "account_verifications" },
  pets: { schema: "pets", table: "pets" },
  species: { schema: "pets", table: "species" },
  breeds: { schema: "pets", table: "breeds" },
  /** Ours — public because that schema is already exposed to the Data API. */
  restrictions: { schema: "public", table: "admin_restrictions" },
  follows: { schema: "matching", table: "pet_follows" },
  likes: { schema: "matching", table: "pet_likes" },
  matches: { schema: "matching", table: "matches" },
} as const;

/** Caps an engagement scan, mirroring public-leaderboard.ts. */
const ENGAGEMENT_SCAN_LIMIT = 20_000;

type TableRef = { schema: string; table: string };

/** Most severe first — what a row's badge shows when several are active. */
const KIND_PRECEDENCE: RestrictionKind[] = ["banned", "suspended", "flagged"];

/** Effectively permanent; GoTrue has no "forever", so 100 years stands in. */
const BAN_FOREVER = "876000h";

type Actor = { userId: string; email: string; role: AdminRole };

function client() {
  return createAdminClient();
}

function from(ref: TableRef) {
  return client().schema(ref.schema).from(ref.table);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PostgREST's `or=(...)` mini-language uses commas and parens as structure, so
 * a search term containing them would change the filter's meaning. Strip them
 * (and quotes/backslashes) rather than trying to escape. Dots are safe: the
 * parser only splits on the first two.
 */
function sanitizeSearch(term: string): string {
  return term.replace(/[,()"\\*]/g, "").trim();
}

export function combinePhone(code: string | null, number: string | null): string | null {
  if (!number) return null;
  return code ? `${code} ${number}` : number;
}

type RestrictionRow = {
  target_id: string;
  kind: RestrictionKind;
  reason: string;
  created_at: string;
  expires_at: string | null;
  lifted_at: string | null;
};

function toRestriction(row: RestrictionRow): Restriction {
  return {
    kind: row.kind,
    reason: row.reason,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    liftedAt: row.lifted_at,
  };
}

/** Active = not lifted and not expired. Expiry is checked here, not in SQL. */
function isActive(row: RestrictionRow, now = Date.now()): boolean {
  if (row.lifted_at) return false;
  if (row.expires_at && new Date(row.expires_at).getTime() <= now) return false;
  return true;
}

/**
 * Fetches active restrictions for a set of targets and returns the
 * highest-precedence one per target id.
 */
export async function activeRestrictionsFor(
  targetType: "account" | "pet",
  ids: string[],
): Promise<Map<string, Restriction>> {
  const result = new Map<string, Restriction>();
  if (ids.length === 0) return result;

  const { data, error } = await from(TABLES.restrictions)
    .select("target_id,kind,reason,created_at,expires_at,lifted_at")
    .eq("target_type", targetType)
    .in("target_id", ids)
    .is("lifted_at", null);
  if (error) throw new Error(`admin_restrictions: ${error.message}`);

  const now = Date.now();
  for (const row of (data ?? []) as RestrictionRow[]) {
    if (!isActive(row, now)) continue;
    const existing = result.get(row.target_id);
    if (
      !existing ||
      KIND_PRECEDENCE.indexOf(row.kind) < KIND_PRECEDENCE.indexOf(existing.kind)
    ) {
      result.set(row.target_id, toRestriction(row));
    }
  }
  return result;
}

/** Target ids carrying an active restriction of the given kind. */
async function idsWithRestriction(
  targetType: "account" | "pet",
  kind: RestrictionKind,
): Promise<string[]> {
  const { data, error } = await from(TABLES.restrictions)
    .select("target_id,kind,reason,created_at,expires_at,lifted_at")
    .eq("target_type", targetType)
    .eq("kind", kind)
    .is("lifted_at", null);
  if (error) throw new Error(`admin_restrictions: ${error.message}`);

  const now = Date.now();
  return ((data ?? []) as RestrictionRow[]).filter((r) => isActive(r, now)).map((r) => r.target_id);
}

/** id → name for the anon-readable reference tables. */
async function referenceNames(ref: TableRef): Promise<Map<string, string>> {
  const { data, error } = await createReferenceClient()
    .schema(ref.schema)
    .from(ref.table)
    .select("id,name");
  if (error) throw new Error(`${ref.table}: ${error.message}`);

  const map = new Map<string, string>();
  for (const row of (data ?? []) as { id: string; name: string | null }[]) {
    if (row.name?.trim()) map.set(row.id, row.name.trim());
  }
  return map;
}

/* -------------------------------------------------------------------------
 * Reads
 * ---------------------------------------------------------------------- */

/**
 * Species for the pets filter, sorted by name.
 *
 * Reads through the anon reference client, the same path `decoratePets` uses —
 * so this exposes nothing the mobile app cannot already see, and it does not
 * need the SETTINGS_ROLES gate the taxonomy management endpoints carry.
 */
export async function listSpeciesOptions(): Promise<UsersResult<{ items: SpeciesOption[] }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  try {
    const names = await referenceNames(TABLES.species);
    const items = [...names.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, data: { items } };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

export async function listAccounts(query: AccountsQuery): Promise<UsersResult<AccountsResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  try {
    const { page, pageSize, q, status, sort, dir, emailVerified, hasPhone, hasPets, joinedFrom, joinedTo, state, district } =
      query;
    const offset = (page - 1) * pageSize;
    // Encrypted data on: phones exist only as phone_number_enc, which can be filtered on but never searched or shown.
    const phoneLocked = isEncryptedDataOn();
    const phoneColumn = phoneLocked ? "phone_number_enc" : "phone_number";
    const ascending = dir === "asc";

    /**
     * Everything that cannot be expressed as a filter on identity.accounts is
     * resolved to an id set FIRST, then intersected. Restrictions live in our
     * own schema and pet ownership lives in theirs, and PostgREST cannot join
     * across schemas — so the alternative would be filtering the fetched page,
     * which silently lies the moment there is more than one page.
     *
     * TODO(scale): both scans are unbounded. Fine at 41 accounts / 55 pets;
     * fold into a SQL function once counts warrant it. Same caveat as the
     * species breakdown in analytics.ts.
     */
    let idFilter: string[] | null = null;
    const intersect = (next: string[]) => {
      idFilter = idFilter === null ? next : idFilter.filter((id) => next.includes(id));
    };

    if (status === "suspended" || status === "banned") {
      intersect(await idsWithRestriction("account", status));
    }

    if (hasPets !== "all") {
      const owners = await petOwnerCounts();
      // "No pets" is a negation and PostgREST has no NOT EXISTS, so the
      // complement is resolved here rather than pretended to be a column.
      intersect(
        hasPets === "yes"
          ? [...owners.keys()]
          : (await allAccountIds()).filter((id) => !owners.has(id)),
      );
    }

    // Location lives in account_profiles and is resolved from GPS or typed text, so it is an id set too.
    if (state) intersect(await accountIdsInPlace(state, district));

    // An empty set after intersection means no row can match — skip the page
    // query rather than sending `in.()` and letting PostgREST decide.
    if (idFilter !== null && (idFilter as string[]).length === 0) {
      return { ok: true, data: { items: [], page, pageSize, total: 0, phoneLocked } };
    }

    /**
     * Every filter except ordering and paging, applied in one place so the
     * normal path and the pet_count path can never disagree about what
     * "matching" means.
     */
    type AccountQuery = ReturnType<ReturnType<typeof from>["select"]>;
    const applyFilters = (input: AccountQuery): AccountQuery => {
      let out = input;

      if (q) {
        const term = sanitizeSearch(q);
        if (term) {
          out = UUID_RE.test(term)
            ? out.or(`id.eq.${term},auth_user_id.eq.${term}`)
            : out.or(
                phoneLocked
                  ? `email.ilike.*${term}*,display_name.ilike.*${term}*`
                  : `email.ilike.*${term}*,display_name.ilike.*${term}*,phone_number.ilike.*${term}*`,
              );
        }
      }

      if (status === "active" || status === "archived") out = out.eq("status", status);
      if (idFilter !== null) out = out.in("id", idFilter);

      if (emailVerified !== "all") out = out.is("email_verified", emailVerified === "yes");
      if (hasPhone === "yes") out = out.not(phoneColumn, "is", null);
      if (hasPhone === "no") out = out.is(phoneColumn, null);

      // Inclusive on both ends, so `to` covers the whole of that day.
      if (joinedFrom) out = out.gte("created_at", `${joinedFrom}T00:00:00.000Z`);
      if (joinedTo) out = out.lte("created_at", `${joinedTo}T23:59:59.999Z`);

      return out;
    };

    /**
     * `pet_count` is not a column, so it gets its own path: resolve every
     * matching id, order those by the computed count, and slice the page in
     * memory. Ordering the fetched page instead would sort within the page and
     * be wrong the moment there is a second one — the exact bug this avoids.
     */
    let orderedPageIds: string[] | null = null;
    let computedTotal: number | null = null;

    if (sort === "pet_count") {
      const idRows = await applyFilters(from(TABLES.accounts).select("id"));
      const { data: idData, error: idError } = await idRows;
      if (idError) throw new Error(`identity.accounts: ${idError.message}`);

      const candidates = ((idData ?? []) as { id: string }[]).map((r) => r.id);
      const counts = await petCountsFor(candidates);
      candidates.sort((a, b) => {
        const delta = (counts.get(a) ?? 0) - (counts.get(b) ?? 0);
        // Stable tie-break by id so paging never repeats or drops a row.
        return (ascending ? delta : -delta) || a.localeCompare(b);
      });

      computedTotal = candidates.length;
      orderedPageIds = candidates.slice(offset, offset + pageSize);
      if (orderedPageIds.length === 0) {
        return { ok: true, data: { items: [], page, pageSize, total: computedTotal, phoneLocked } };
      }
    }

    const selectCols: string = phoneLocked
      ? "id,auth_user_id,email,phone_country_code,phone_number_enc,display_name,status,created_at,last_activity_at,last_login_at"
      : "id,auth_user_id,email,phone_country_code,phone_number,display_name,status,created_at,last_activity_at,last_login_at";

    let request = orderedPageIds
      ? from(TABLES.accounts).select(selectCols).in("id", orderedPageIds)
      : applyFilters(from(TABLES.accounts).select(selectCols, { count: "exact" }));

    if (!orderedPageIds) {
      // nullsFirst:false keeps un-populated values (last_login_at, display_name)
      // out of the front of an ascending list, where they read as "no data".
      request = request.order(sort, { ascending, nullsFirst: false });
      request = request.range(offset, offset + pageSize - 1);
    }

    const { data, count, error } = await request;
    if (error) throw new Error(`identity.accounts: ${error.message}`);

    let rows = (data ?? []) as unknown as {
      id: string;
      email: string | null;
      phone_country_code: string | null;
      phone_number?: string | null;
      phone_number_enc?: string | null;
      display_name: string | null;
      status: string | null;
      created_at: string | null;
      last_activity_at: string | null;
      last_login_at: string | null;
    }[];

    // PostgREST returns `in()` rows in its own order, so restore the ranking.
    if (orderedPageIds) {
      const rank = new Map(orderedPageIds.map((id, i) => [id, i]));
      rows = [...rows].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    }

    const ids = rows.map((r) => r.id);

    const [restrictions, petCounts] = await Promise.all([
      activeRestrictionsFor("account", ids),
      petCountsFor(ids),
    ]);

    const items: AccountSummary[] = rows.map((row) => ({
      id: row.id,
      email: row.email,
      phone: phoneLocked ? null : combinePhone(row.phone_country_code, row.phone_number ?? null),
      phoneLocked: phoneLocked && Boolean(row.phone_number_enc?.trim()),
      displayName: row.display_name,
      status: row.status,
      createdAt: row.created_at,
      lastActivityAt: row.last_activity_at,
      lastLoginAt: row.last_login_at,
      petCount: petCounts.get(row.id) ?? 0,
      restriction: restrictions.get(row.id) ?? null,
    }));

    // The pet_count path paginates in memory, so its total comes from the
    // candidate set rather than a PostgREST count header.
    return {
      ok: true,
      data: { items, page, pageSize, total: computedTotal ?? count ?? 0, phoneLocked },
    };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

/**
 * Owner id -> live pet count, across ALL accounts.
 *
 * Used by the "has pets" filter and the pet_count sort, both of which need the
 * whole population rather than one page. TODO(scale): unbounded scan, fine at
 * 55 pets; becomes a SQL aggregate when it isn't.
 */
async function petOwnerCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const { data, error } = await from(TABLES.pets)
    .select("owner_account_id")
    .is("deleted_at", null)
    .range(0, 49_999);
  if (error) throw new Error(`pets.pets: ${error.message}`);

  for (const row of (data ?? []) as { owner_account_id: string | null }[]) {
    if (row.owner_account_id) {
      counts.set(row.owner_account_id, (counts.get(row.owner_account_id) ?? 0) + 1);
    }
  }
  return counts;
}

/** Every account id, so "has no pets" can be expressed as a complement. */
async function allAccountIds(): Promise<string[]> {
  const { data, error } = await from(TABLES.accounts).select("id").range(0, 49_999);
  if (error) throw new Error(`identity.accounts: ${error.message}`);
  return ((data ?? []) as { id: string }[]).map((r) => r.id);
}

const PROFILE_PAGE = 1000;

// Paged: PostgREST caps a response at max-rows (1000 by default), so one big range would silently truncate.
async function allLocationProfiles(): Promise<LocationProfileRow[]> {
  const rows: LocationProfileRow[] = [];
  for (let offset = 0; ; offset += PROFILE_PAGE) {
    const { data, error } = await from(TABLES.profiles)
      .select(profileLocationColumns())
      .order("account_id")
      .range(offset, offset + PROFILE_PAGE - 1);
    if (error) throw new Error(`identity.account_profiles: ${error.message}`);
    const page = (data ?? []) as unknown as LocationProfileRow[];
    rows.push(...page);
    if (page.length < PROFILE_PAGE) return rows;
  }
}

/** State and district of every account, same rules as the dashboard map. TODO(scale): fold into SQL past a few thousand accounts. */
async function allAccountPlaces(): Promise<Map<string, AccountPlace>> {
  const [ids, profiles] = await Promise.all([allAccountIds(), allLocationProfiles()]);
  return placeAccounts(ids, profiles);
}

async function accountIdsInPlace(state: string, district?: string): Promise<string[]> {
  const places = await allAccountPlaces();
  return [...places].filter(([, where]) => matchesPlace(where, state, district)).map(([id]) => id);
}

/** Options for the State and District dropdowns, with account and pet counts. */
export async function listPlaceOptions(): Promise<UsersResult<PlaceOptions>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }
  try {
    const [places, petsByOwner] = await Promise.all([allAccountPlaces(), petOwnerCounts()]);
    return { ok: true, data: buildPlaceOptions(places, petsByOwner) };
  } catch (error) {
    return { ok: false, reason: "query_failed", message: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Followers, likes or matches per pet.
 *
 * `matching.*` holds no per-pet totals, and PostgREST cannot GROUP BY, so the
 * rows are scanned and tallied here — the same trade `public-leaderboard.ts`
 * makes. Capped: past the limit this ranks the scanned window, not the table.
 */
async function engagementCounts(
  metric: "followers" | "likes" | "matches",
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const bump = (id: string | null) => {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  };

  if (metric === "matches") {
    // A match belongs to both pets, so each row counts once on either side.
    const { data, error } = await from(TABLES.matches)
      .select("pet_1_id,pet_2_id")
      .limit(ENGAGEMENT_SCAN_LIMIT);
    if (error) throw new Error(`matching.matches: ${error.message}`);
    for (const row of (data ?? []) as { pet_1_id: string | null; pet_2_id: string | null }[]) {
      bump(row.pet_1_id);
      bump(row.pet_2_id);
    }
    return counts;
  }

  // Followers and likes are directional: the TARGET is the one receiving them.
  const ref = metric === "followers" ? TABLES.follows : TABLES.likes;
  const { data, error } = await from(ref)
    .select("target_pet_id")
    .limit(ENGAGEMENT_SCAN_LIMIT);
  if (error) throw new Error(`${ref.schema}.${ref.table}: ${error.message}`);
  for (const row of (data ?? []) as { target_pet_id: string | null }[]) bump(row.target_pet_id);
  return counts;
}

async function petCountsFor(accountIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (accountIds.length === 0) return counts;

  const { data, error } = await from(TABLES.pets)
    .select("id,owner_account_id")
    .in("owner_account_id", accountIds)
    .is("deleted_at", null);
  if (error) throw new Error(`pets.pets: ${error.message}`);

  for (const row of (data ?? []) as { owner_account_id: string | null }[]) {
    if (!row.owner_account_id) continue;
    counts.set(row.owner_account_id, (counts.get(row.owner_account_id) ?? 0) + 1);
  }
  return counts;
}

// The locked phone and its readable country code, for one super-admin unlock.
export async function getPhoneRef(
  id: string,
): Promise<UsersResult<{ countryCode: string | null; phoneEnc: string | null }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }
  if (!UUID_RE.test(id)) {
    return { ok: false, reason: "not_found", message: "No account with that id." };
  }
  try {
    const { data, error } = await from(TABLES.accounts)
      .select("id,phone_country_code,phone_number_enc")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`identity.accounts: ${error.message}`);
    if (!data) return { ok: false, reason: "not_found", message: "No account with that id." };
    const row = data as unknown as { phone_country_code: string | null; phone_number_enc: string | null };
    return { ok: true, data: { countryCode: row.phone_country_code, phoneEnc: row.phone_number_enc } };
  } catch (error) {
    return { ok: false, reason: "query_failed", message: error instanceof Error ? error.message : "Unknown query failure." };
  }
}

export async function getAccountDetail(id: string): Promise<UsersResult<AccountDetail>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }
  if (!UUID_RE.test(id)) {
    return { ok: false, reason: "not_found", message: "No account with that id." };
  }

  try {
    const phoneLocked = isEncryptedDataOn();
    const accountCols: string = phoneLocked
      ? "id,email,phone_country_code,phone_number_enc,display_name,status,created_at,last_activity_at,last_login_at,email_verified,phone_verified,deleted_at"
      : "id,email,phone_country_code,phone_number,display_name,status,created_at,last_activity_at,last_login_at,email_verified,phone_verified,deleted_at";
    const { data: account, error: accountError } = await from(TABLES.accounts)
      .select(accountCols)
      .eq("id", id)
      .maybeSingle();
    if (accountError) throw new Error(`identity.accounts: ${accountError.message}`);
    if (!account) return { ok: false, reason: "not_found", message: "No account with that id." };

    const [profileRes, petsRes, restrictionsRes, verificationsRes] = await Promise.all([
      from(TABLES.profiles)
        .select("name,bio,city,state,country,gender,avatar_url")
        .eq("account_id", id)
        .maybeSingle(),
      from(TABLES.pets)
        .select(PET_COLUMNS)
        .eq("owner_account_id", id)
        .order("created_at", { ascending: false }),
      from(TABLES.restrictions)
        .select("target_id,kind,reason,created_at,expires_at,lifted_at")
        .eq("target_type", "account")
        .eq("target_id", id)
        .order("created_at", { ascending: false }),
      from(TABLES.verifications)
        .select("id,verification_type,status,created_at,verified_at")
        .eq("account_id", id)
        .order("created_at", { ascending: false }),
    ]);

    if (profileRes.error) throw new Error(`identity.account_profiles: ${profileRes.error.message}`);
    if (petsRes.error) throw new Error(`pets.pets: ${petsRes.error.message}`);
    if (restrictionsRes.error) throw new Error(`admin_restrictions: ${restrictionsRes.error.message}`);
    if (verificationsRes.error) {
      throw new Error(`identity.account_verifications: ${verificationsRes.error.message}`);
    }

    const petRows = (petsRes.data ?? []) as PetRow[];
    const [pets, restrictionsForPets] = await Promise.all([
      decoratePets(petRows),
      activeRestrictionsFor(
        "pet",
        petRows.map((p) => p.id),
      ),
    ]);
    for (const pet of pets) {
      pet.restriction = restrictionsForPets.get(pet.id) ?? null;
    }

    const history = (restrictionsRes.data ?? []) as RestrictionRow[];
    const now = Date.now();
    const activeOnAccount = history
      .filter((r) => isActive(r, now))
      .sort((a, b) => KIND_PRECEDENCE.indexOf(a.kind) - KIND_PRECEDENCE.indexOf(b.kind))[0];

    const profile = profileRes.data as {
      name: string | null;
      bio: string | null;
      city: string | null;
      state: string | null;
      country: string | null;
      gender: string | null;
      avatar_url: string | null;
    } | null;

    const acct = account as unknown as {
      id: string;
      email: string | null;
      phone_country_code: string | null;
      phone_number?: string | null;
      phone_number_enc?: string | null;
      display_name: string | null;
      status: string | null;
      created_at: string | null;
      last_activity_at: string | null;
      last_login_at: string | null;
      email_verified: boolean | null;
      phone_verified: boolean | null;
      deleted_at: string | null;
    };

    return {
      ok: true,
      data: {
        id: acct.id,
        email: acct.email,
        phone: phoneLocked ? null : combinePhone(acct.phone_country_code, acct.phone_number ?? null),
        phoneLocked: phoneLocked && Boolean(acct.phone_number_enc?.trim()),
        displayName: acct.display_name,
        status: acct.status,
        createdAt: acct.created_at,
        lastActivityAt: acct.last_activity_at,
        lastLoginAt: acct.last_login_at,
        emailVerified: acct.email_verified,
        phoneVerified: acct.phone_verified,
        deletedAt: acct.deleted_at,
        petCount: pets.length,
        restriction: activeOnAccount ? toRestriction(activeOnAccount) : null,
        profile: profile
          ? {
              name: profile.name,
              bio: profile.bio,
              city: profile.city,
              state: profile.state,
              country: profile.country,
              gender: profile.gender,
              avatarUrl: profile.avatar_url,
            }
          : null,
        pets,
        restrictions: history.map(toRestriction),
        verifications: ((verificationsRes.data ?? []) as {
          id: string;
          verification_type: string | null;
          status: string | null;
          created_at: string | null;
          verified_at: string | null;
        }[]).map((v) => ({
          id: v.id,
          type: v.verification_type,
          status: v.status,
          createdAt: v.created_at,
          verifiedAt: v.verified_at,
        })),
      },
    };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

type PetRow = {
  id: string;
  name: string | null;
  species_id: string | null;
  breed_id: string | null;
  status: string | null;
  owner_account_id: string | null;
  created_at: string | null;
  profile_photo_url: string | null;
  trust_score: number | null;
  temporary_ban_until: string | null;
};

/**
 * Columns for a pet row. One unbroken literal — supabase-js infers the row type
 * from this string, and concatenating it degrades the result to
 * GenericStringError[] (the mistake that broke the matches metric).
 */
const PET_COLUMNS =
  "id,name,species_id,breed_id,status,owner_account_id,created_at,profile_photo_url,trust_score,temporary_ban_until";

/** Resolves species/breed ids to names via the anon reference client. */
async function decoratePets(rows: PetRow[]): Promise<PetSummary[]> {
  if (rows.length === 0) return [];
  const ownerIds = Array.from(new Set(rows.map((r) => r.owner_account_id).filter(Boolean))) as string[];
  const [species, breeds, ownersRes] = await Promise.all([
    referenceNames(TABLES.species),
    referenceNames(TABLES.breeds),
    ownerIds.length > 0
      ? from(TABLES.accounts).select("id,display_name,email").in("id", ownerIds)
      : Promise.resolve({ data: [] }),
  ]);
  const ownerNames = new Map<string, string>();
  for (const acc of (ownersRes.data ?? []) as { id: string; display_name: string | null; email: string | null }[]) {
    ownerNames.set(acc.id, acc.display_name || acc.email || "");
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    species: (row.species_id && species.get(row.species_id)) || null,
    breed: (row.breed_id && breeds.get(row.breed_id)) || null,
    status: row.status,
    ownerAccountId: row.owner_account_id,
    ownerName: row.owner_account_id ? (ownerNames.get(row.owner_account_id) || null) : null,
    createdAt: row.created_at,
    photoUrl: row.profile_photo_url,
    restriction: null,
    trustScore: row.trust_score,
    trustBannedUntil: row.temporary_ban_until,
    followers: null,
    likes: null,
    matches: null,
  }));
}

export async function listPets(query: PetsQuery): Promise<UsersResult<PetsResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  try {
    const { page, pageSize, q, status, sort, dir, speciesId, trust, ownerId, state, district } = query;
    const offset = (page - 1) * pageSize;
    const ascending = dir === "asc";

    // Same cross-schema short-circuit as listAccounts.
    let flaggedIds: string[] | null = null;
    if (status === "flagged") {
      flaggedIds = await idsWithRestriction("pet", "flagged");
      if (flaggedIds.length === 0) {
        return { ok: true, data: { items: [], page, pageSize, total: 0 } };
      }
    }

    // A pet is where its owner is: resolve the owners in that place, then filter on owner_account_id.
    let ownersInPlace: string[] | null = null;
    if (state) {
      ownersInPlace = await accountIdsInPlace(state, district);
      if (ownersInPlace.length === 0) {
        return { ok: true, data: { items: [], page, pageSize, total: 0 } };
      }
    }

    let request = from(TABLES.pets).select(PET_COLUMNS, { count: "exact" });

    if (q) {
      const term = sanitizeSearch(q);
      if (term) {
        request = UUID_RE.test(term)
          ? request.or(`id.eq.${term},owner_account_id.eq.${term}`)
          : request.ilike("name", `%${term}%`);
      }
    }

    if (status === "active" || status === "archived") {
      request = request.eq("status", status);
    } else if (flaggedIds) {
      request = request.in("id", flaggedIds);
    }

    if (ownerId && UUID_RE.test(ownerId)) request = request.eq("owner_account_id", ownerId);
    if (ownersInPlace) request = request.in("owner_account_id", ownersInPlace);

    if (speciesId !== "all" && UUID_RE.test(speciesId)) {
      request = request.eq("species_id", speciesId);
    }

    // Trust bands come straight from the score, which IS a real column — no
    // pre-resolution needed. The boundary mirrors TRUST_REVIEW_SCORE_CEILING;
    // `trustStatusFor` remains the only place the full ladder lives.
    if (trust === "at_risk") request = request.lte("trust_score", TRUST_REVIEW_SCORE_CEILING);
    if (trust === "normal") request = request.gt("trust_score", TRUST_REVIEW_SCORE_CEILING);
    // The two ban bands, on the same boundaries as trustStatusFor.
    if (trust === "temporary_banned") {
      request = request.gt("trust_score", TRUST_PERMANENT_BAN_SCORE).lt("trust_score", TRUST_TEMP_BAN_BELOW);
    }
    if (trust === "permanently_banned") request = request.lte("trust_score", TRUST_PERMANENT_BAN_SCORE);

    /**
     * Engagement sorts take the `pet_count` path: resolve every matching id,
     * order those by the computed count, then slice. Ordering the fetched page
     * would sort within the page and be wrong past the first one.
     */
    const engagement = (PET_ENGAGEMENT_SORTS as readonly string[]).includes(sort)
      ? (sort as (typeof PET_ENGAGEMENT_SORTS)[number])
      : null;

    let counts: Map<string, number> | null = null;
    let orderedPageIds: string[] | null = null;
    let computedTotal: number | null = null;

    if (engagement) {
      const { data: idData, error: idError } = await request;
      if (idError) throw new Error(`pets.pets: ${idError.message}`);

      counts = await engagementCounts(engagement);
      const candidates = ((idData ?? []) as PetRow[]).map((r) => r.id);
      candidates.sort((a, b) => {
        const delta = (counts?.get(a) ?? 0) - (counts?.get(b) ?? 0);
        // Stable tie-break by id so paging never repeats or drops a row.
        return (ascending ? delta : -delta) || a.localeCompare(b);
      });

      computedTotal = candidates.length;
      orderedPageIds = candidates.slice(offset, offset + pageSize);
      if (orderedPageIds.length === 0) {
        return { ok: true, data: { items: [], page, pageSize, total: computedTotal } };
      }
    }

    const paged = orderedPageIds
      ? from(TABLES.pets).select(PET_COLUMNS).in("id", orderedPageIds)
      : request.order(sort, { ascending, nullsFirst: false }).range(offset, offset + pageSize - 1);

    const { data, count, error } = await paged;
    if (error) throw new Error(`pets.pets: ${error.message}`);

    let rows = (data ?? []) as PetRow[];
    if (orderedPageIds) {
      // `in()` returns rows in table order; restore the ranking we computed.
      const rank = new Map(orderedPageIds.map((id, index) => [id, index]));
      rows = [...rows].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    }

    const [items, restrictions] = await Promise.all([
      decoratePets(rows),
      activeRestrictionsFor(
        "pet",
        rows.map((r) => r.id),
      ),
    ]);
    for (const pet of items) {
      pet.restriction = restrictions.get(pet.id) ?? null;
      // Only the sorted metric is filled; the others stay null rather than
      // claiming zero for a count nobody asked for.
      if (engagement) pet[engagement] = counts?.get(pet.id) ?? 0;
    }

    return {
      ok: true,
      data: { items, page, pageSize, total: computedTotal ?? count ?? 0 },
    };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

/* -------------------------------------------------------------------------
 * Actions
 *
 * Every action runs enforcement → restriction row → audit row. A failed audit
 * write returns `unaudited` (the action already happened) rather than
 * pretending nothing occurred.
 * ---------------------------------------------------------------------- */

/**
 * Thin wrapper over the shared writer in `lib/restrictions.ts`, preserving this
 * adapter's throw-on-failure contract: every caller here runs inside
 * `runAccountAction` / `runPetAction`, whose catch turns a throw into
 * `action_failed`. A duplicate is a real failure on these paths — they lift the
 * existing restriction first, so hitting the unique index means something
 * raced.
 */
async function insertRestriction(
  targetType: "account" | "pet",
  targetId: string,
  kind: RestrictionKind,
  reason: string,
  actor: Actor,
  expiresAt: string | null,
): Promise<void> {
  const result = await writeRestriction(targetType, targetId, kind, reason, actor, expiresAt);
  if (!result.ok) throw new Error(`admin_restrictions: ${result.message}`);
}

async function audit(
  actor: Actor,
  action: AuditAction,
  targetType: "account" | "pet",
  targetId: string,
  reason: string,
  metadata: Record<string, unknown>,
): Promise<ActionResult> {
  const result = await writeAuditLog({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    reason,
    metadata,
  });
  if (!result.ok) {
    return {
      ok: false,
      reason: "unaudited",
      message: `Action applied, but the audit write failed: ${result.message}`,
    };
  }
  return { ok: true };
}

/** Resolves the Supabase Auth user behind an account row. */
async function authUserIdFor(accountId: string): Promise<string | null> {
  const { data, error } = await from(TABLES.accounts)
    .select("auth_user_id")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw new Error(`identity.accounts: ${error.message}`);
  return (data as { auth_user_id: string | null } | null)?.auth_user_id ?? null;
}

async function setBan(authUserId: string, banDuration: string): Promise<void> {
  const { error } = await client().auth.admin.updateUserById(authUserId, {
    ban_duration: banDuration,
  });
  if (error) throw new Error(`auth.admin: ${error.message}`);
}

async function runAccountAction(
  accountId: string,
  actor: Actor,
  apply: (authUserId: string) => Promise<{ action: AuditAction; metadata: Record<string, unknown> }>,
  reason: string,
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }
  if (!UUID_RE.test(accountId)) {
    return { ok: false, reason: "not_found", message: "No account with that id." };
  }

  try {
    const authUserId = await authUserIdFor(accountId);
    if (!authUserId) {
      return {
        ok: false,
        reason: "not_found",
        message: "No account with that id, or it has no linked auth user.",
      };
    }
    const { action, metadata } = await apply(authUserId);
    return await audit(actor, action, "account", accountId, reason, metadata);
  } catch (error) {
    return {
      ok: false,
      reason: "action_failed",
      message: error instanceof Error ? error.message : "Unknown action failure.",
    };
  }
}

export async function suspendAccount(
  accountId: string,
  reason: string,
  durationHours: number,
  actor: Actor,
): Promise<ActionResult> {
  return runAccountAction(
    accountId,
    actor,
    async (authUserId) => {
      const expiresAt = new Date(Date.now() + durationHours * 3600_000).toISOString();
      await setBan(authUserId, `${durationHours}h`);
      // Replace any existing suspension so the partial unique index holds.
      await liftRestrictions("account", accountId, ["suspended"], actor);
      await insertRestriction("account", accountId, "suspended", reason, actor, expiresAt);
      return { action: "account.suspend", metadata: { durationHours, expiresAt } };
    },
    reason,
  );
}

export async function banAccount(
  accountId: string,
  reason: string,
  actor: Actor,
): Promise<ActionResult> {
  return runAccountAction(
    accountId,
    actor,
    async (authUserId) => {
      await setBan(authUserId, BAN_FOREVER);
      await liftRestrictions("account", accountId, ["suspended", "banned"], actor);
      await insertRestriction("account", accountId, "banned", reason, actor, null);
      return { action: "account.ban", metadata: { banDuration: BAN_FOREVER } };
    },
    reason,
  );
}

export async function restoreAccount(
  accountId: string,
  reason: string,
  actor: Actor,
): Promise<ActionResult> {
  return runAccountAction(
    accountId,
    actor,
    async (authUserId) => {
      await setBan(authUserId, "none");
      const lifted = await liftRestrictions("account", accountId, ["suspended", "banned"], actor);
      return { action: "account.restore", metadata: { liftedCount: lifted } };
    },
    reason,
  );
}

async function runPetAction(
  petId: string,
  actor: Actor,
  apply: () => Promise<{ action: AuditAction; metadata: Record<string, unknown> }>,
  reason: string,
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }
  if (!UUID_RE.test(petId)) {
    return { ok: false, reason: "not_found", message: "No pet with that id." };
  }

  try {
    const { data, error } = await from(TABLES.pets).select("id").eq("id", petId).maybeSingle();
    if (error) throw new Error(`pets.pets: ${error.message}`);
    if (!data) return { ok: false, reason: "not_found", message: "No pet with that id." };

    const { action, metadata } = await apply();
    return await audit(actor, action, "pet", petId, reason, metadata);
  } catch (error) {
    return {
      ok: false,
      reason: "action_failed",
      message: error instanceof Error ? error.message : "Unknown action failure.",
    };
  }
}

/**
 * Flag state lives only in our restrictions table — `service_role` has
 * SELECT-only on `pets.pets`, and writing the backend's `status` column would
 * overload their vocabulary anyway.
 */
export async function flagPet(petId: string, reason: string, actor: Actor): Promise<ActionResult> {
  return runPetAction(
    petId,
    actor,
    async () => {
      await liftRestrictions("pet", petId, ["flagged"], actor);
      await insertRestriction("pet", petId, "flagged", reason, actor, null);
      return { action: "pet.flag", metadata: {} };
    },
    reason,
  );
}

export async function unflagPet(petId: string, reason: string, actor: Actor): Promise<ActionResult> {
  return runPetAction(
    petId,
    actor,
    async () => {
      const lifted = await liftRestrictions("pet", petId, ["flagged"], actor);
      return { action: "pet.unflag", metadata: { liftedCount: lifted } };
    },
    reason,
  );
}
