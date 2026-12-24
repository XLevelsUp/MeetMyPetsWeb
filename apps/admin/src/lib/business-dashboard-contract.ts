import { z } from "zod";

import { BUCKETS, addDays, type Bucket } from "@/lib/analytics-constants";
import { locationBreakdownSchema, metricValueSchema } from "@/lib/api-contract";

// The Dashboard's Business tab: one read-only snapshot of the Spots business pipeline.

const point = z.object({ date: z.string(), value: z.number().int() });
const share = z.object({ label: z.string(), count: z.number().int() });

export const BUSINESS_METRIC_KEYS = ["total", "verified", "underReview", "overdue", "changeRequests", "changesNeeded", "suspended"] as const;
export type BusinessMetricKey = (typeof BUSINESS_METRIC_KEYS)[number];

export const businessDashboardSchema = z.discriminatedUnion("available", [
  // Production has no business backend yet; the tab says so calmly instead of erroring.
  z.object({ available: z.literal(false), message: z.string() }),
  z.object({
    available: z.literal(true),
    // Same shape as the Pet app's cards: "new" cards count the period (total = all time), "now" cards the live queue (added = arrived in the period).
    metrics: z.record(z.enum(BUSINESS_METRIC_KEYS), metricValueSchema),
    attention: z.array(
      z.object({
        id: z.string(),
        name: z.string().nullable(),
        logoUrl: z.string().nullable(),
        category: z.string().nullable(),
        city: z.string().nullable(),
        submittedAt: z.string().nullable(),
      }),
    ),
    funnel: z.object({ started: z.number().int(), submitted: z.number().int(), verified: z.number().int() }),
    // Average days from submit to verified, over businesses verified in the selected period.
    reviewTime: z.object({ days: z.number().nullable(), sample: z.number().int() }),
    // Registered and verified per bucket across the period; `from` is clamped to the first business, like the Pet app's chart.
    trend: z.object({ bucket: z.enum(BUCKETS), from: z.string(), to: z.string(), dataStartsAt: z.string().nullable(), registered: z.array(point), verified: z.array(point) }),
    byCategory: z.array(share),
    // Same shape as the Pet app's map, so the India map and its state drill-down are reused as-is.
    location: locationBreakdownSchema,
  }),
]);
export type BusinessDashboard = z.infer<typeof businessDashboardSchema>;
export type BusinessDashboardData = Extract<BusinessDashboard, { available: true }>;

export const DASHBOARD_WEEKS = 12;
export const REVIEW_TIME_DAYS = 90;

// Monday 00:00 UTC of the week containing `date`, as YYYY-MM-DD.
export function weekStart(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// Counts timestamps into the last `weeks` Monday-start weeks, oldest first, with empty weeks as 0.
export function bucketWeeks(timestamps: (string | null)[], now: Date, weeks = DASHBOARD_WEEKS): { date: string; value: number }[] {
  const first = new Date(`${weekStart(now)}T00:00:00Z`);
  first.setUTCDate(first.getUTCDate() - 7 * (weeks - 1));
  const counts = new Map<string, number>();
  for (let i = 0; i < weeks; i++) {
    const d = new Date(first);
    d.setUTCDate(d.getUTCDate() + 7 * i);
    counts.set(d.toISOString().slice(0, 10), 0);
  }
  for (const ts of timestamps) {
    if (!ts) continue;
    const parsed = new Date(ts);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = weekStart(parsed);
    if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
  }
  return [...counts].map(([date, value]) => ({ date, value }));
}

// Largest first; anything past `top` is folded into one "Other" slice so a chart stays readable.
export function topShares(values: (string | null)[], top: number, other: string, unknown: string): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v ?? unknown, (counts.get(v ?? unknown) ?? 0) + 1);
  const sorted = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  if (sorted.length <= top) return sorted;
  const rest = sorted.slice(top).reduce((sum, s) => sum + s.count, 0);
  return [...sorted.slice(0, top), { label: other, count: rest }];
}

// The bucket a calendar day belongs to: the day itself, its Monday, or the 1st of its month.
export function bucketKey(day: string, bucket: Bucket): string {
  if (bucket === "day") return day;
  if (bucket === "month") return `${day.slice(0, 8)}01`;
  const d = new Date(`${day}T00:00:00Z`);
  return addDays(day, -((d.getUTCDay() + 6) % 7));
}

// Counts calendar days into every bucket from `from` to `to`, oldest first, with empty buckets as 0.
export function bucketDays(days: (string | null)[], from: string, to: string, bucket: Bucket): { date: string; value: number }[] {
  const counts = new Map<string, number>();
  for (let key = bucketKey(from, bucket); key <= to; ) {
    counts.set(key, 0);
    if (bucket === "day") key = addDays(key, 1);
    else if (bucket === "week") key = addDays(key, 7);
    else {
      const [y, m] = key.split("-").map(Number);
      key = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    }
  }
  for (const day of days) {
    if (!day || day < from || day > to) continue;
    const key = bucketKey(day, bucket);
    if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
  }
  return [...counts].map(([date, value]) => ({ date, value }));
}
