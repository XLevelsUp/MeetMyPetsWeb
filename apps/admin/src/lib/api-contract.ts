import { z } from "zod";

import { PERSON_AGE_BUCKETS } from "@/lib/age-demographics";
import { BUCKETS, DEFAULT_RANGE_PRESET, RANGE_PRESETS } from "@/lib/analytics-constants";

/**
 * Typed contract for the admin analytics API.
 *
 * Single source of truth for BOTH sides: route handlers build these shapes,
 * React Query hooks zod-parse responses against them. If the backend ever
 * moves to api.meetmypets.app (FastAPI), this file is the contract the
 * Python side must honour — nothing else in the app knows payload shapes.
 *
 * Privacy: aggregates only. No user ids, emails, or any other PII may ever
 * be added to these payloads — they reach every moderator role.
 */

export const METRIC_KEYS = [
  "totalUsers",
  "activePets",
  "totalMatches",
  "activeChats",
  "pendingVerifications",
  "openReports",
  /** A PERCENTAGE, not a count — `likes / (likes + passes)`. Cards format it. */
  "likeRate",
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

/**
 * `changePct` compares the selected range against the window immediately
 * before it, and is null when that prior window is zero — rendering "—" beats
 * rendering "Infinity%" on a pre-launch database.
 */
export const metricValueSchema = z.object({
  current: z.number(),
  previous: z.number(),
  changePct: z.number().nullable(),
  // Queue cards: items that came in during the selected period (the big number is the queue right now).
  added: z.number().optional(),
  // Users / Active pets / Matches: the all-time total (the big number is what was added in the period).
  total: z.number().optional(),
});
export type MetricValue = z.infer<typeof metricValueSchema>;

export const speciesCountSchema = z.object({
  species: z.string(),
  count: z.number(),
});
export type SpeciesCount = z.infer<typeof speciesCountSchema>;

/**
 * Three standing facts that do not fit the metric cards.
 *
 * Each is a state of the world right now, not a count over the selected
 * window, so none of them carries a period-over-period delta — a "+12% vs
 * previous 30 days" on "oldest item waiting" would be meaningless.
 */
export const operationsSchema = z.object({
  /** AI moderation items with review_status = pending. */
  aiQueue: z.number().int().min(0),
  /** User-filed reports still unresolved. */
  openReports: z.number().int().min(0),
  /** Hours the oldest unreviewed item of either kind has waited; null when clear. */
  oldestWaitingHours: z.number().nullable(),
  /** Accounts that can receive a push: active device AND notifications not disabled. */
  reachableAccounts: z.number().int().min(0),
  totalAccounts: z.number().int().min(0),
  /** Registered ACTIVE devices — devices, not people; some accounts own several. */
  devicesAndroid: z.number().int().min(0),
  devicesIos: z.number().int().min(0),
  /** Accounts owning at least one pet. NOT the pet count — one owner may have up to 20. */
  accountsWithPet: z.number().int().min(0),
});
export type Operations = z.infer<typeof operationsSchema>;

// Age bands as counts only; every band present, in order. Keys map to copy.dashboard.charts.peopleAges.
export const personAgeCountSchema = z.object({ key: z.enum(PERSON_AGE_BUCKETS), count: z.number().int().min(0) });

export const analyticsSummarySchema = z.object({
  generatedAt: z.iso.datetime(),
  metrics: z.record(z.enum(METRIC_KEYS), metricValueSchema),
  activePetsBySpecies: z.array(speciesCountSchema),
  // `.default([])` so an older server response still parses during a deploy.
  accountsByAge: z.array(personAgeCountSchema).default([]),
  // Set instead of accountsByAge when birth dates are encrypted: 5-year birth groups shown as age ranges.
  accountsByAgeGroup: z
    .array(
      z.object({
        key: z.string(),
        minAge: z.number().int().nullable(),
        maxAge: z.number().int().nullable(),
        count: z.number().int().min(0),
      }),
    )
    .optional(),
  operations: operationsSchema,
  /** The window the deltas were computed over, echoed for the card labels. */
  from: z.string(),
  to: z.string(),
});
export type AnalyticsSummaryResponse = z.infer<typeof analyticsSummarySchema>;

const count = z.number().int().min(0);

// Counts only — coordinates never leave the server; located + outsideIndia + unknown === totalAccounts.
export const locationBreakdownSchema = z.object({
  generatedAt: z.iso.datetime(),
  /** Accounts not deleted. The denominator for every share on the card. */
  totalAccounts: count,
  /** Resolved to an Indian state, from GPS or from the typed state. */
  located: count,
  /** Profile says another country, or GPS falls outside India. */
  outsideIndia: count,
  /** No profile, no coordinates and no recognisable state. */
  unknown: count,
  /** How `located` was resolved: GPS is trusted over the typed state. */
  fromCoordinates: count,
  fromText: count,
  /** Only states with at least one account, largest first. */
  byState: z.array(z.object({ state: z.string(), count })),
  /** Every district with an account, GPS-placed only; a state's shortfall vs byState had no GPS. */
  byDistrict: z.array(
    z.object({
      state: z.string(),
      district: z.string(),
      count,
      // The city names its users wrote, largest first; the rest of `count` wrote another town or none.
      cities: z.array(z.object({ city: z.string(), count })).optional(),
    }),
  ),
  /** Top cities, largest first. `state` is null when the city could not be placed. */
  byCity: z.array(z.object({ city: z.string(), state: z.string().nullable(), count })),
});
export type LocationBreakdown = z.infer<typeof locationBreakdownSchema>;

export const timeseriesPointSchema = z.object({
  /** YYYY-MM-DD — the START of the bucket, whichever granularity is in play. */
  date: z.string(),
  value: z.number(),
});
export type TimeseriesPoint = z.infer<typeof timeseriesPointSchema>;

export const analyticsTimeseriesSchema = z.object({
  /** Echoed back because the server may CLAMP `from` — see `dataStartsAt`. */
  from: z.string(),
  to: z.string(),
  bucket: z.enum(BUCKETS),
  /**
   * Earliest row in either source table, or null on an empty database.
   *
   * Drives the clamp: a 12-month range against a product that is seven weeks
   * old would otherwise render nine empty buckets, which reads as an outage
   * rather than as a launch.
   */
  dataStartsAt: z.string().nullable(),
  userAcquisition: z.array(timeseriesPointSchema),
  /**
   * Swipes split by direction. The TOTAL is deliberately absent — it is
   * `likes + passes`, and a derivable third series is a third thing that can
   * drift out of agreement with the other two. The stacked chart shows it.
   */
  swipeLikes: z.array(timeseriesPointSchema),
  swipePasses: z.array(timeseriesPointSchema),
});
export type AnalyticsTimeseriesResponse = z.infer<typeof analyticsTimeseriesSchema>;

/** Body shape of every non-2xx response from these endpoints. */
export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** The proxy's 401 body reads "Sign in required", which says nothing about why it just happened. */
export const SESSION_EXPIRED_MESSAGE = "Your session expired. Sign in again.";

/** Throws the message a moderator should read for any non-2xx response. */
export async function throwApiError(res: Response): Promise<never> {
  if (res.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  const parsed = apiErrorSchema.safeParse(await res.json().catch(() => null));
  throw new Error(parsed.success ? parsed.data.message : `Request failed (${res.status}).`);
}

/**
 * The dashboard's range selection, as it travels in the query string.
 *
 * `.catch()` on every field mirrors `users-contract.ts`: a hand-edited or stale
 * URL degrades to the default view rather than 400-ing an admin out of a page
 * they can otherwise use. `from`/`to` only mean anything when `preset` is
 * "custom"; `resolveRange` ignores them otherwise.
 */
const rangeDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const analyticsRangeQuerySchema = z.object({
  preset: z.enum(RANGE_PRESETS).catch(DEFAULT_RANGE_PRESET),
  from: rangeDate,
  to: rangeDate,
});
export type AnalyticsRangeQuery = z.infer<typeof analyticsRangeQuerySchema>;

export const DEFAULT_ANALYTICS_RANGE_QUERY: AnalyticsRangeQuery =
  analyticsRangeQuerySchema.parse({});
