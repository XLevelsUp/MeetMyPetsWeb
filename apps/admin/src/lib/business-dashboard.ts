import "server-only";

import { copy } from "@/config/admin";
import {
  bucketWeeks,
  DASHBOARD_WEEKS,
  REVIEW_TIME_DAYS,
  topShares,
  type BusinessDashboard,
} from "@/lib/business-dashboard-contract";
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

export async function getBusinessDashboard(now = new Date()): Promise<BusinessResult<BusinessDashboard>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };

  const overdueBefore = new Date(now.getTime() - DAY_THRESHOLDS.waiting.amber * DAY_MS).toISOString();
  const reviewSince = new Date(now.getTime() - REVIEW_TIME_DAYS * DAY_MS).toISOString();
  const weeksSince = new Date(now.getTime() - (DASHBOARD_WEEKS * 7 + 7) * DAY_MS).toISOString();

  try {
    const [total, verified, underReview, overdue, changesNeeded, suspended, submitted, everVerified, changeRequests] = await Promise.all([
      count((q) => q),
      count((q) => q.eq("status", "verified")),
      count((q) => q.eq("status", "under_review")),
      count((q) => q.eq("status", "under_review").lt("submitted_at", overdueBefore)),
      count((q) => q.eq("status", "changes_needed")),
      count((q) => q.eq("status", "suspended")),
      count((q) => q.not("submitted_at", "is", null)),
      count((q) => q.not("verified_at", "is", null)),
      pendingChangeRequests(),
    ]);

    const [waiting, reviewed, created, verifiedRecently, all, categories] = await Promise.all([
      rows(
        biz()
          .from("businesses")
          .select("id, business_name, logo_path, primary_category_id, city, submitted_at")
          .is("deleted_at", null)
          .eq("status", "under_review")
          .order("submitted_at", { ascending: true, nullsFirst: false })
          .limit(5),
      ),
      rows(biz().from("businesses").select("submitted_at, verified_at").not("verified_at", "is", null).gte("verified_at", reviewSince).limit(ROW_CAP)),
      rows(biz().from("businesses").select("created_at").gte("created_at", weeksSince).limit(ROW_CAP)),
      rows(biz().from("businesses").select("verified_at").gte("verified_at", weeksSince).limit(ROW_CAP)),
      rows(biz().from("businesses").select("id, primary_category_id, state, city, latitude, longitude").is("deleted_at", null).limit(ROW_CAP)),
      lookup("categories"),
    ]);

    const durations = reviewed
      .map((r) => new Date(String(r.verified_at)).getTime() - new Date(String(r.submitted_at)).getTime())
      .filter((ms) => Number.isFinite(ms) && ms >= 0);
    const avgDays = durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length / DAY_MS) * 10) / 10 : null;

    // Businesses are placed exactly like pet-app accounts: map pin first, then the typed state; Spots is India-only.
    const location = await buildLocationBreakdown(
      all.map((b) => ({ id: String(b.id), deleted_at: null })),
      all.map((b) => ({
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
        counts: { total, verified, underReview, overdue, changeRequests, changesNeeded, suspended },
        attention: waiting.map((b) => ({
          id: String(b.id),
          name: str(b.business_name),
          logoUrl: mediaUrl(b.logo_path),
          category: categories.get(String(b.primary_category_id)) ?? null,
          city: str(b.city),
          submittedAt: str(b.submitted_at),
        })),
        funnel: { started: total, submitted, verified: everVerified },
        reviewTime: { days: avgDays, sample: durations.length },
        weekly: {
          registered: bucketWeeks(created.map((r) => str(r.created_at)), now),
          verified: bucketWeeks(verifiedRecently.map((r) => str(r.verified_at)), now),
        },
        byCategory: topShares(all.map((b) => categories.get(String(b.primary_category_id)) ?? null), 8, text.other, text.notSet),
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
