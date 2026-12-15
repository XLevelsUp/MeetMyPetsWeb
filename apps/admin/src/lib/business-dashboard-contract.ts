import { z } from "zod";

import { locationBreakdownSchema } from "@/lib/api-contract";

// The Dashboard's Business tab: one read-only snapshot of the Spots business pipeline.

const point = z.object({ date: z.string(), value: z.number().int() });
const share = z.object({ label: z.string(), count: z.number().int() });

export const businessDashboardSchema = z.discriminatedUnion("available", [
  // Production has no business backend yet; the tab says so calmly instead of erroring.
  z.object({ available: z.literal(false), message: z.string() }),
  z.object({
    available: z.literal(true),
    counts: z.object({
      total: z.number().int(),
      verified: z.number().int(),
      underReview: z.number().int(),
      overdue: z.number().int(),
      changeRequests: z.number().int(),
      changesNeeded: z.number().int(),
      suspended: z.number().int(),
    }),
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
    // Average days from submit to verified, over businesses verified in the last 90 days.
    reviewTime: z.object({ days: z.number().nullable(), sample: z.number().int() }),
    weekly: z.object({ registered: z.array(point), verified: z.array(point) }),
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
