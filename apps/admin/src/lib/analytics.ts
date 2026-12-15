import "server-only";

import {
  countByBirthGroup,
  countByBucket,
  PERSON_AGE_BUCKETS,
  personAgeBucket,
  personDobs,
  type AgeGroupCount,
  type AgeGroupProfile,
} from "@/lib/age-demographics";
import { isEncryptedDataOn, profileLocationColumns } from "@/lib/locked-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReferenceClient, isSupabaseConfigured } from "@/lib/supabase/reference";
import {
  analyticsTimeseriesSchema,
  type AnalyticsSummaryResponse,
  type AnalyticsTimeseriesResponse,
  type LocationBreakdown,
  type MetricKey,
  type MetricValue,
  type Operations,
} from "@/lib/api-contract";
import {
  bucketFor,
  DEFAULT_TIME_ZONE,
  previousWindow,
  rangeBounds,
  type ResolvedRange,
  type SwipeType,
} from "@/lib/analytics-constants";
import {
  buildLocationBreakdown,
  type LocationAccountRow,
  type LocationProfileRow,
} from "@/lib/geo/location-breakdown";

/**
 * Analytics query adapter — the ONE file that knows the database schema.
 *
 * SCHEMA: verified 2026-08-06, re-verified 2026-08-15 (see
 * docs/admin/schema-notes.md). The app data lives in domain schemas
 * (`identity`, `pets`, `matching`, `chat`, `social`), all exposed to the
 * Data API — NOT in `public`. The service_role read surface is deliberately
 * narrow: all of `identity`, plus SELECT on exactly `pets.pets`,
 * `matching.matches`, `matching.pet_likes`, `matching.pet_reports`, and
 * `chat.conversations`. Everything queried here must stay inside that surface
 * (or the anon-readable reference tables).
 *
 * House adapter pattern (apps/marketing/src/lib/waitlist.ts): discriminated
 * union results, never throws. Uses the service client — RLS is bypassed,
 * so nothing here may ever select PII columns; counts and aggregates only.
 */

export type AnalyticsResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "unconfigured" | "query_failed"; message: string };

/**
 * Verified table locations — one place to fix if the schema moves again.
 *
 * `createdColumn` names the timestamp the week-over-week trend measures, and
 * defaults to `created_at`. Set it ONLY where the table disagrees.
 */
const TABLES = {
  users: { schema: "identity", table: "accounts" },
  pets: { schema: "pets", table: "pets" },
  species: { schema: "pets", table: "species" },
  /**
   * ⚠️ `matching.matches` has NO `created_at` column — it records `matched_at`,
   * because a match is an event with a moment rather than a row that was
   * created. Filtering it on `created_at` returns HTTP 400 from PostgREST, and
   * since every metric here shares one Promise.all and one catch, that single
   * bad column blanked the whole dashboard. Verified live 2026-08-16: this is
   * the only analytics table without `created_at`.
   */
  matches: { schema: "matching", table: "matches", createdColumn: "matched_at" },
  chats: { schema: "chat", table: "conversations" },
  // The certificate queue the Verifications page reviews (status CHECK: pending/approved/rejected).
  verifications: { schema: "pets", table: "pet_certificates" },
  swipes: { schema: "matching", table: "pet_likes" },
  reports: { schema: "matching", table: "pet_reports" },
  /** The AI moderation queue — a newer schema, guarded by its own try/catch. */
  aiDecisions: { schema: "moderation", table: "decisions" },
  devices: { schema: "identity", table: "account_devices" },
  settings: { schema: "identity", table: "account_settings" },
  profiles: { schema: "identity", table: "account_profiles" },
} as const;

type TableRef = { schema: string; table: string; createdColumn?: string };

/** The column a trend measures. Defaults to the near-universal `created_at`. */
function createdColumn(ref: TableRef): string {
  return ref.createdColumn ?? "created_at";
}

/**
 * Summary for a selected window.
 *
 * The window scopes the COMPARISON, not the headline number: "Total Users"
 * keeps meaning total users ever, while its delta measures the selected range
 * against the equally-long window before it. Previously `current` was all-time
 * and `previous` was one hardcoded week, so the two fields never described the
 * same thing.
 */
export async function fetchAnalyticsSummary(
  range: ResolvedRange,
  timeZone: string = DEFAULT_TIME_ZONE,
): Promise<AnalyticsResult<AnalyticsSummaryResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  const supabase = createAdminClient();
  const current = rangeBounds(range, timeZone);
  const prior = rangeBounds(previousWindow(range), timeZone);

  const fromRef = (ref: TableRef) => supabase.schema(ref.schema).from(ref.table);

  // `head: true` sends no rows, only the exact count header.
  type CountQuery = ReturnType<ReturnType<typeof fromRef>["select"]>;
  const countRows = async (
    ref: TableRef,
    filter?: (q: CountQuery) => CountQuery,
  ): Promise<number> => {
    let query = fromRef(ref).select("*", { count: "exact", head: true });
    if (filter) query = filter(query);
    const { count, error } = await query;
    if (error) throw new Error(`${ref.schema}.${ref.table}: ${error.message}`);
    return count ?? 0;
  };

  /**
   * Counts rows whose `col` falls inside a window. One helper, so the current
   * and prior windows are always measured the same way.
   */
  const inWindow = (col: string, w: { start: string; endExclusive: string }) => (q: CountQuery) =>
    q.gte(col, w.start).lt(col, w.endExclusive);

  // Stock metrics: `current` = rows added in the selected period (same `filter` as the total), `total` = all time.
  const stockMetric = async (
    ref: TableRef,
    filter?: (q: CountQuery) => CountQuery,
  ): Promise<MetricValue> => {
    const col = createdColumn(ref);
    const windowed = (w: { start: string; endExclusive: string }) => (q: CountQuery) =>
      filter ? filter(inWindow(col, w)(q)) : inWindow(col, w)(q);
    const [total, inRange, inPrior] = await Promise.all([
      countRows(ref, filter),
      countRows(ref, windowed(current)),
      countRows(ref, windowed(prior)),
    ]);
    return { current: inRange, previous: inPrior, changePct: changePct(inRange, inPrior), total };
  };

  /**
   * Queue metrics report the live queue size as `current`; the trend tracks
   * incoming volume (items created in the window vs the one before) —
   * operationally more useful than the queue's own size delta, which
   * resolution work constantly moves.
   */
  const queueMetric = async (ref: TableRef, statusValue: string): Promise<MetricValue> => {
    // Reads the same per-table column as stockMetric. Both queue tables use
    // `created_at` today, but hardcoding it here is exactly what broke the
    // matches metric, so the lookup is shared rather than repeated.
    const col = createdColumn(ref);
    const [open, inRange, inPrior] = await Promise.all([
      countRows(ref, (q) => q.eq("status", statusValue)),
      countRows(ref, inWindow(col, current)),
      countRows(ref, inWindow(col, prior)),
    ]);
    return { current: open, previous: inPrior, changePct: changePct(inRange, inPrior), added: inRange };
  };

  /**
   * "Active" chats = a conversation with a message inside the window
   * (`last_message_at`, verified). Unlike the others this metric's `current`
   * IS window-scoped, because "active" has no all-time meaning.
   */
  const activeChatsMetric = async (): Promise<MetricValue> => {
    const [inRange, inPrior] = await Promise.all([
      countRows(TABLES.chats, inWindow("last_message_at", current)),
      countRows(TABLES.chats, inWindow("last_message_at", prior)),
    ]);
    return { current: inRange, previous: inPrior, changePct: changePct(inRange, inPrior) };
  };

  /**
   * Share of swipes that were a like, as a PERCENTAGE — the only metric here
   * whose `current` is not a count. Both windows are measured the same way, so
   * the delta is percentage points of selectivity, not volume.
   *
   * `rate()` guards 0/0 separately from `changePct`: the latter only protects
   * against a zero *previous* value, and a window with no swipes at all would
   * otherwise divide by zero and render NaN% on a quiet day.
   */
  const likeRateMetric = async (): Promise<MetricValue> => {
    const col = createdColumn(TABLES.swipes);
    const byType = (type: SwipeType, w: { start: string; endExclusive: string }) =>
      countRows(TABLES.swipes, (q) => inWindow(col, w)(q).eq("interaction_type", type));

    const [likesNow, passesNow, likesPrior, passesPrior] = await Promise.all([
      byType("like", current),
      byType("pass", current),
      byType("like", prior),
      byType("pass", prior),
    ]);

    const rate = (likes: number, passes: number): number => {
      const total = likes + passes;
      return total === 0 ? 0 : Math.round((likes / total) * 1000) / 10;
    };

    const now = rate(likesNow, passesNow);
    const before = rate(likesPrior, passesPrior);
    return {
      current: now,
      previous: before,
      // A rate with no swipes behind it is not "0% and falling" — it is unknown.
      changePct: likesNow + passesNow === 0 ? null : changePct(now, before),
    };
  };

  /**
   * `pets.pets` stores `species_id`, not a name; names come from the
   * anon-readable `pets.species` reference table (service_role has no
   * SELECT on it — see createReferenceClient).
   */
  const speciesBreakdown = async () => {
    // TODO(pre-launch scale): fine while pet counts are small; replace with a
    // grouped SQL function once row counts warrant it.
    const [petsRes, speciesRes] = await Promise.all([
      fromRef(TABLES.pets).select("species_id").eq("status", "active").range(0, 49_999),
      createReferenceClient()
        .schema(TABLES.species.schema)
        .from(TABLES.species.table)
        .select("id,name"),
    ]);
    if (petsRes.error) throw new Error(`${TABLES.pets.table}: ${petsRes.error.message}`);
    if (speciesRes.error) throw new Error(`${TABLES.species.table}: ${speciesRes.error.message}`);

    const names = new Map<string, string>();
    for (const row of (speciesRes.data ?? []) as { id: string; name: string | null }[]) {
      if (row.name?.trim()) names.set(row.id, row.name.trim());
    }

    const counts = new Map<string, number>();
    for (const row of (petsRes.data ?? []) as { species_id: string | null }[]) {
      const species = (row.species_id && names.get(row.species_id)) || "Unknown";
      counts.set(species, (counts.get(species) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([species, count]) => ({ species, count }))
      .sort((a, b) => b.count - a.count);
  };

  const encrypted = isEncryptedDataOn();

  // Age bands for live accounts. Isolated like operations(): a grant problem empties one chart, not the dashboard.
  const peopleByAge = async () => {
    const empty = countByBucket(PERSON_AGE_BUCKETS, [], personAgeBucket);
    // Encrypted data on: date_of_birth is never read; peopleByAgeGroup fills the chart instead.
    if (encrypted) return empty;
    try {
      const [accountsRes, profilesRes] = await Promise.all([
        fromRef(TABLES.users).select("id,deleted_at").range(0, 49_999),
        fromRef(TABLES.profiles).select("account_id,date_of_birth").range(0, 49_999),
      ]);
      if (accountsRes.error || profilesRes.error) return empty;
      const dobs = personDobs(
        (accountsRes.data ?? []) as { id: string; deleted_at: string | null }[],
        (profilesRes.data ?? []) as { account_id: string; date_of_birth: string | null }[],
      );
      return countByBucket(PERSON_AGE_BUCKETS, dobs, personAgeBucket);
    } catch {
      return empty;
    }
  };

  // Same chart from the readable helpers (5-year birth group, is_18_plus); undefined when encryption is off.
  const peopleByAgeGroup = async (): Promise<AgeGroupCount[] | undefined> => {
    if (!encrypted) return undefined;
    const empty = countByBirthGroup([], []);
    try {
      const [accountsRes, profilesRes] = await Promise.all([
        fromRef(TABLES.users).select("id,deleted_at").range(0, 49_999),
        fromRef(TABLES.profiles).select("account_id,is_18_plus,birth_year_group").range(0, 49_999),
      ]);
      if (accountsRes.error || profilesRes.error) return empty;
      return countByBirthGroup(
        (accountsRes.data ?? []) as { id: string; deleted_at: string | null }[],
        (profilesRes.data ?? []) as unknown as AgeGroupProfile[],
      );
    } catch {
      return empty;
    }
  };

  /**
   * Standing facts, not window counts.
   *
   * Isolated in its own try/catch: `moderation.decisions` is a newer schema
   * than the rest, and a missing grant there must degrade these three cards
   * rather than blank the whole dashboard the way the `matched_at` column once
   * did. Zeroes render as "—" in the UI.
   */
  const operations = async (): Promise<Operations> => {
    const empty: Operations = {
      aiQueue: 0,
      openReports: 0,
      oldestWaitingHours: null,
      reachableAccounts: 0,
      totalAccounts: 0,
      devicesAndroid: 0,
      devicesIos: 0,
      accountsWithPet: 0,
    };

    try {
      const [aiRows, reportRows, accountRows, deviceRows, settingRows, petOwnerRows] =
        await Promise.all([
        fromRef(TABLES.aiDecisions)
          .select("created_at")
          .eq("review_status", "pending")
          .order("created_at", { ascending: true })
          .limit(1000),
        fromRef(TABLES.reports)
          .select("created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: true })
          .limit(1000),
        fromRef(TABLES.users).select("id", { count: "exact", head: true }),
        fromRef(TABLES.devices).select("account_id,platform,status"),
          fromRef(TABLES.settings).select("account_id,push_notifications_enabled"),
          // Owner ids, not a count: one account may hold up to 20 pets, so the
          // pet total says nothing about how many PEOPLE added one.
          fromRef(TABLES.pets).select("owner_account_id"),
        ]);

      const ai = (aiRows.data ?? []) as { created_at: string }[];
      const reports = (reportRows.data ?? []) as { created_at: string }[];
      const devices = (deviceRows.data ?? []) as {
        account_id: string;
        platform: string | null;
        status: string | null;
      }[];
      const settings = (settingRows.data ?? []) as {
        account_id: string;
        push_notifications_enabled: boolean | null;
      }[];
      const petOwners = (petOwnerRows.data ?? []) as { owner_account_id: string | null }[];

      // The single oldest unreviewed item of either kind — a count says how
      // much work there is, this says whether any of it has been forgotten.
      const oldest = [ai[0]?.created_at, reports[0]?.created_at]
        .filter(Boolean)
        .map((value) => new Date(value as string).getTime())
        .sort((a, b) => a - b)[0];

      const live = devices.filter((device) => device.status === "active");
      const disabled = new Set(
        settings.filter((row) => row.push_notifications_enabled === false).map((r) => r.account_id),
      );
      // Reachable needs BOTH: a live device and notifications not switched off.
      const reachable = new Set(
        live.map((device) => device.account_id).filter((id) => !disabled.has(id)),
      );

      return {
        aiQueue: ai.length,
        openReports: reports.length,
        oldestWaitingHours:
          oldest === undefined ? null : Math.round((Date.now() - oldest) / 36e5),
        reachableAccounts: reachable.size,
        totalAccounts: accountRows.count ?? 0,
        devicesAndroid: live.filter((d) => d.platform === "android").length,
        devicesIos: live.filter((d) => d.platform === "ios").length,
        accountsWithPet: new Set(
          petOwners.map((row) => row.owner_account_id).filter(Boolean),
        ).size,
      };
    } catch {
      return empty;
    }
  };

  try {
    const [
      totalUsers,
      activePets,
      totalMatches,
      activeChats,
      pendingVerifications,
      openReports,
      likeRate,
      bySpecies,
      ops,
      peopleAges,
      peopleAgeGroups,
    ] = await Promise.all([
      stockMetric(TABLES.users),
      stockMetric(TABLES.pets, (q) => q.eq("status", "active")),
      stockMetric(TABLES.matches),
      activeChatsMetric(),
      // Same table and status as the Verifications page's waiting queue.
      queueMetric(TABLES.verifications, "pending"),
      // The backend's own table (adopted 2026-08-15 — we no longer plan our
      // own). "pending" here is CHECK-constrained, not assumed.
      queueMetric(TABLES.reports, "pending"),
      likeRateMetric(),
      speciesBreakdown(),
      operations(),
      peopleByAge(),
      peopleByAgeGroup(),
    ]);

    const metrics: Record<MetricKey, MetricValue> = {
      totalUsers,
      activePets,
      totalMatches,
      activeChats,
      pendingVerifications,
      openReports,
      likeRate,
    };

    return {
      ok: true,
      data: {
        generatedAt: new Date().toISOString(),
        metrics,
        activePetsBySpecies: bySpecies,
        accountsByAge: peopleAges,
        ...(peopleAgeGroups ? { accountsByAgeGroup: peopleAgeGroups } : {}),
        operations: ops,
        from: range.from,
        to: range.to,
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

export async function fetchAnalyticsTimeseries(
  range: ResolvedRange,
  timeZone: string = DEFAULT_TIME_ZONE,
): Promise<AnalyticsResult<AnalyticsTimeseriesResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  const supabase = createAdminClient();

  // Buckets at the viewer's midnight via the p_tz overload; until that SQL is applied, falls back to UTC days.
  const callTimeseries = async (args: { p_from: string; p_to: string; p_bucket: string }) => {
    if (timeZone !== DEFAULT_TIME_ZONE) {
      const zoned = await supabase.rpc("admin_analytics_timeseries", { ...args, p_tz: timeZone });
      if (zoned.error?.code !== "PGRST202") return zoned;
    }
    return supabase.rpc("admin_analytics_timeseries", args);
  };

  /**
   * Bucketing runs in Postgres via public.admin_analytics_timeseries
   * (SECURITY INVOKER, service_role-only EXECUTE — see
   * supabase/migrations/20260817000000_admin_analytics_timeseries_ranged.sql).
   * It generate_series-pre-seeds every bucket to zero and reads
   * identity.accounts + matching.pet_likes, so there is no per-row transfer or
   * .range() cap. The returned jsonb is validated against the shared contract
   * before it leaves this adapter.
   */
  try {
    const bucket = bucketFor(range.from, range.to);
    const { data, error } = await callTimeseries({
      p_from: range.from,
      p_to: range.to,
      p_bucket: bucket,
    });
    if (error) throw new Error(describeRpcError(error));

    const parsed = analyticsTimeseriesSchema.safeParse(data);
    if (!parsed.success) {
      throw new Error(`unexpected timeseries shape: ${parsed.error.message}`);
    }

    /**
     * Clamp a range that reaches back further than the product has existed.
     *
     * Asking for 12 months against seven weeks of data would otherwise draw
     * nine empty buckets — which reads as an outage rather than as a launch.
     * The re-query is skipped entirely in the common case where the requested
     * start is already inside the data.
     */
    const startsAt = parsed.data.dataStartsAt;
    if (startsAt && startsAt > range.from) {
      const clamped = { from: startsAt, to: range.to };
      const { data: reData, error: reError } = await callTimeseries({
        p_from: clamped.from,
        p_to: clamped.to,
        p_bucket: bucketFor(clamped.from, clamped.to),
      });
      if (reError) throw new Error(describeRpcError(reError));

      const reParsed = analyticsTimeseriesSchema.safeParse(reData);
      if (!reParsed.success) {
        throw new Error(`unexpected timeseries shape: ${reParsed.error.message}`);
      }
      return { ok: true, data: reParsed.data };
    }

    return { ok: true, data: parsed.data };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

const LOCATION_PAGE_SIZE = 1000;

/** Where accounts are, by state and city; coordinates are read and resolved here, never returned. */
export async function fetchLocationBreakdown(): Promise<AnalyticsResult<LocationBreakdown>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  }

  const supabase = createAdminClient();

  // PostgREST caps each response at max-rows (1000 by default), so page until a short page.
  const readAll = async <T>(ref: TableRef, columns: string, orderBy: string): Promise<T[]> => {
    const rows: T[] = [];
    for (let offset = 0; ; offset += LOCATION_PAGE_SIZE) {
      const { data, error } = await supabase
        .schema(ref.schema)
        .from(ref.table)
        .select(columns)
        .order(orderBy, { ascending: true })
        .range(offset, offset + LOCATION_PAGE_SIZE - 1);
      if (error) throw new Error(`${ref.schema}.${ref.table}: ${error.message}`);
      const page = (data ?? []) as T[];
      rows.push(...page);
      if (page.length < LOCATION_PAGE_SIZE) return rows;
    }
  };

  try {
    const [accounts, profiles] = await Promise.all([
      readAll<LocationAccountRow>(TABLES.users, "id,deleted_at", "id"),
      readAll<LocationProfileRow>(TABLES.profiles, profileLocationColumns(), "account_id"),
    ]);
    return { ok: true, data: await buildLocationBreakdown(accounts, profiles) };
  } catch (error) {
    return {
      ok: false,
      reason: "query_failed",
      message: error instanceof Error ? error.message : "Unknown query failure.",
    };
  }
}

/**
 * Turns PostgREST's function-not-found into an instruction.
 *
 * `PGRST202` here means one specific thing: the ranged overload has not been
 * applied to this database yet. The raw message is a paragraph about schema
 * cache lookups that tells a moderator nothing and sends them to us; the
 * migration filename tells whoever can actually fix it exactly what to run.
 *
 * Deliberately NOT a silent fallback to the old day-only function: that would
 * mean maintaining a second bucketing implementation whose only job is to be
 * temporary, and temporary implementations are how a codebase ends up with two
 * answers to the same question.
 */
function describeRpcError(error: { code?: string; message: string }): string {
  if (error.code === "PGRST202") {
    return (
      "The analytics range function is missing from the database. Apply " +
      "supabase/migrations/20260817000000_admin_analytics_timeseries_ranged.sql, " +
      "then reload."
    );
  }
  return error.message;
}

/** Period-over-period percentage, one decimal; null when the base is zero. */
function changePct(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
