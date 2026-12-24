import "server-only";

import { copy } from "@/config/admin";
import { bucketFor, DEFAULT_TIME_ZONE, previousWindow, rangeBounds, toIsoDate, type ResolvedRange } from "@/lib/analytics-constants";
import type { MetricValue } from "@/lib/api-contract";
import { bucketDays, topShares, type BusinessDashboard, type BusinessMetricKey } from "@/lib/business-dashboard-contract";
import { biz, failure, lookup, mediaUrl, num, QueryError, rows, str, type BusinessResult } from "@/lib/businesses";
import { DAY_THRESHOLDS } from "@/lib/day-thresholds";
import { buildLocationBreakdown } from "@/lib/geo/location-breakdown";
import { isSupabaseConfigured } from "@/lib/supabase/reference";

// Read-only numbers for the Dashboard's Business tab. Never writes; every list is capped.

const DAY_MS = 86_400_000;
const ROW_CAP = 10_000;
const text = copy.dashboard.business;

async function count(build: (q: ReturnType<typeof base>) => ReturnType<typeof base>): Promise<number> {
  const { count: n, error } = await build(base());
  if (error) throw new QueryError(error);
  return n ?? 0;
}

function base() {
  return biz().from("businesses").select("id", { count: "exact", head: true }).is("deleted_at", null);
}

async function pendingChangeRequests(): Promise<number> {
  const { count: n, error } = await biz().from("change_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) {
    console.error("Dashboard change_requests count failed:", error);
    return 0;
  }
  return n ?? 0;
}

type Window = { start: string; endExclusive: string };
type CountQuery = ReturnType<typeof base>;
const within = (col: string, w: Window) => (q: CountQuery) => q.gte(col, w.start).lt(col, w.endExclusive);

// Period-over-period percentage, one decimal; null when the base is zero (same rule as the Pet app's cards).
const changePct = (current: number, previous: number) => (previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10);

async function changeRequestsCreated(w: Window): Promise<number> {
  const { count: n, error } = await biz().from("change_requests").select("id", { count: "exact", head: true }).gte("created_at", w.start).lt("created_at", w.endExclusive);
  if (error) {
    console.error("Dashboard change_requests count failed:", error);
    return 0;
  }
  return n ?? 0;
}

// The Business tab for one period: cards like the Pet app's, and the funnel, review time, trend and breakdowns for that period.
export async function getBusinessDashboard(range: ResolvedRange, timeZone: string = DEFAULT_TIME_ZONE, now = new Date()): Promise<BusinessResult<BusinessDashboard>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };

  const overdueBefore = new Date(now.getTime() - DAY_THRESHOLDS.waiting.amber * DAY_MS).toISOString();
  const current = rangeBounds(range, timeZone);
  const prior = rangeBounds(previousWindow(range), timeZone);

  try {
    const [total, totalNow, totalPrior, verified, verifiedNow, verifiedPrior, underReview, submittedNow, submittedPrior, overdue, changesNeeded, suspended, changeRequests, requestsNow, requestsPrior] =
      await Promise.all([
        count((q) => q),
        count(within("created_at", current)),
        count(within("created_at", prior)),
        count((q) => q.eq("status", "verified")),
        count(within("verified_at", current)),
        count(within("verified_at", prior)),
        count((q) => q.eq("status", "under_review")),
        count(within("submitted_at", current)),
        count(within("submitted_at", prior)),
        count((q) => q.eq("status", "under_review").lt("submitted_at", overdueBefore)),
        count((q) => q.eq("status", "changes_needed")),
        count((q) => q.eq("status", "suspended")),
        pendingChangeRequests(),
        changeRequestsCreated(current),
        changeRequestsCreated(prior),
      ]);

    const fresh = (inRange: number, inPrior: number, all: number): MetricValue => ({ current: inRange, previous: inPrior, changePct: changePct(inRange, inPrior), total: all });
    const queue = (open: number, inRange: number, inPrior: number): MetricValue => ({ current: open, previous: inPrior, changePct: changePct(inRange, inPrior), added: inRange });
    const standing = (n: number): MetricValue => ({ current: n, previous: n, changePct: null });
    const metrics: Record<BusinessMetricKey, MetricValue> = {
      total: fresh(totalNow, totalPrior, total),
      verified: fresh(verifiedNow, verifiedPrior, verified),
      underReview: queue(underReview, submittedNow, submittedPrior),
      overdue: standing(overdue),
      changeRequests: queue(changeRequests, requestsNow, requestsPrior),
      changesNeeded: standing(changesNeeded),
      suspended: standing(suspended),
    };

    const [waiting, cohort, reviewed, verifiedInRange, first, categories] = await Promise.all([
      rows(
        biz()
          .from("businesses")
          .select("id, business_name, logo_path, primary_category_id, city, submitted_at")
          .is("deleted_at", null)
          .eq("status", "under_review")
          .order("submitted_at", { ascending: true, nullsFirst: false })
          .limit(5),
      ),
      // Businesses registered in the period: the funnel, the categories and the map all describe them.
      rows(
        biz()
          .from("businesses")
          .select("id, created_at, submitted_at, verified_at, primary_category_id, state, city, latitude, longitude")
          .is("deleted_at", null)
          .gte("created_at", current.start)
          .lt("created_at", current.endExclusive)
          .limit(ROW_CAP),
      ),
      rows(biz().from("businesses").select("submitted_at, verified_at").gte("verified_at", current.start).lt("verified_at", current.endExclusive).limit(ROW_CAP)),
      rows(biz().from("businesses").select("verified_at").gte("verified_at", current.start).lt("verified_at", current.endExclusive).limit(ROW_CAP)),
      rows(biz().from("businesses").select("created_at").order("created_at", { ascending: true }).limit(1)),
      lookup("categories"),
    ]);

    const durations = reviewed
      .map((r) => new Date(String(r.verified_at)).getTime() - new Date(String(r.submitted_at)).getTime())
      .filter((ms) => Number.isFinite(ms) && ms >= 0);
    const avgDays = durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length / DAY_MS) * 10) / 10 : null;

    // A period reaching back before the first business starts the chart at that business, so it never reads as an outage.
    const dataStartsAt = first[0]?.created_at ? toIsoDate(new Date(String(first[0].created_at)), timeZone) : null;
    const from = dataStartsAt && dataStartsAt > range.from ? dataStartsAt : range.from;
    const bucket = bucketFor(from, range.to);
    const day = (ts: unknown) => (ts ? toIsoDate(new Date(String(ts)), timeZone) : null);

    // Businesses are placed exactly like pet-app accounts: map pin first, then the typed state; Spots is India-only.
    const location = await buildLocationBreakdown(
      cohort.map((b) => ({ id: String(b.id), deleted_at: null })),
      cohort.map((b) => ({
        account_id: String(b.id),
        country: "India",
        state: str(b.state),
        city: str(b.city),
        latitude: num(b.latitude),
        longitude: num(b.longitude),
      })),
      now,
    );

    return {
      ok: true,
      data: {
        available: true,
        metrics,
        attention: waiting.map((b) => ({
          id: String(b.id),
          name: str(b.business_name),
          logoUrl: mediaUrl(b.logo_path),
          category: categories.get(String(b.primary_category_id)) ?? null,
          city: str(b.city),
          submittedAt: str(b.submitted_at),
        })),
        funnel: {
          started: cohort.length,
          submitted: cohort.filter((b) => b.submitted_at).length,
          verified: cohort.filter((b) => b.verified_at).length,
        },
        reviewTime: { days: avgDays, sample: durations.length },
        trend: {
          bucket,
          from,
          to: range.to,
          dataStartsAt,
          registered: bucketDays(cohort.map((b) => day(b.created_at)), from, range.to, bucket),
          verified: bucketDays(verifiedInRange.map((b) => day(b.verified_at)), from, range.to, bucket),
        },
        byCategory: topShares(cohort.map((b) => categories.get(String(b.primary_category_id)) ?? null), 8, text.other, text.notSet),
        location,
      },
    };
  } catch (error) {
    const result = failure<BusinessDashboard>(error);
    // No business backend on this database (Production today): a calm notice, not an error card.
    if (!result.ok && result.reason === "unavailable") return { ok: true, data: { available: false, message: result.message } };
    return result;
  }
}
