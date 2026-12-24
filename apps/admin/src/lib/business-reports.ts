import "server-only";

import type { PageReportsQuery, PageReportsResponse, ReportDecisionRequest } from "@/lib/business-reports-contract";
import { biz, failure, mediaUrl, rows, sanitizeSearch, str, UUID_RE, type BusinessResult } from "@/lib/businesses";
import { isSupabaseConfigured } from "@/lib/supabase/reference";

type Row = Record<string, unknown>;
// Caps how many matching businesses go into the request URL.
const SEARCH_BUSINESSES = 100;

// Reports matching the filters, with the reported business's name and logo.
export async function listPageReports(query: PageReportsQuery): Promise<BusinessResult<PageReportsResponse>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  const { page, pageSize, q, status, reason, sort, dir } = query;
  const offset = (page - 1) * pageSize;
  try {
    let request = biz().from("page_reports").select("*", { count: "exact" });
    if (status !== "all") request = request.eq("status", status);
    if (reason !== "all") request = request.eq("reason", reason);
    const term = q ? sanitizeSearch(q) : "";
    if (UUID_RE.test(term)) request = request.or(`id.eq.${term},business_id.eq.${term}`);
    else if (term) {
      const found = await rows(biz().from("businesses").select("id").or(`business_name.ilike.*${term}*,slug.ilike.*${term}*`).limit(SEARCH_BUSINESSES));
      const inBusinesses = found.length ? `business_id.in.(${found.map((b) => String(b.id)).join(",")}),` : "";
      request = request.or(`${inBusinesses}details.ilike.*${term}*`);
    }
    request = request.order(sort, { ascending: dir === "asc" });
    if (sort !== "created_at") request = request.order("created_at", { ascending: true });
    const { data, error, count } = await request.order("id", { ascending: true }).range(offset, offset + pageSize - 1);
    if (error) throw error;
    const list = (data ?? []) as Row[];
    const ids = [...new Set(list.map((r) => String(r.business_id)))];
    const [businesses, pendingRows] = await Promise.all([
      ids.length ? rows(biz().from("businesses").select("id, business_name, slug, logo_path, status, deleted_at").in("id", ids)) : Promise.resolve([] as Row[]),
      ids.length ? rows(biz().from("page_reports").select("business_id").eq("status", "pending").in("business_id", ids)) : Promise.resolve([] as Row[]),
    ]);
    const byId = new Map((businesses as Row[]).map((b) => [String(b.id), b]));
    const waiting = new Map<string, number>();
    for (const r of pendingRows as Row[]) waiting.set(String(r.business_id), (waiting.get(String(r.business_id)) ?? 0) + 1);

    return {
      ok: true,
      data: {
        items: list.map((r) => {
          const b = byId.get(String(r.business_id));
          const own = r.status === "pending" ? 1 : 0;
          return {
            id: String(r.id),
            businessId: String(r.business_id),
            businessName: str(b?.business_name),
            businessSlug: str(b?.slug),
            businessLogoUrl: mediaUrl(b?.logo_path),
            businessStatus: str(b?.status),
            businessClosed: Boolean(b?.deleted_at),
            reason: String(r.reason ?? "other"),
            details: str(r.details),
            reporterAccountId: str(r.reporter_account_id),
            status: String(r.status ?? "pending"),
            staffNote: str(r.staff_note),
            reviewedAt: str(r.reviewed_at),
            createdAt: str(r.created_at),
            sameBusinessPending: Math.max(0, (waiting.get(String(r.business_id)) ?? 0) - own),
          };
        }),
        page,
        pageSize,
        total: count ?? list.length,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

export type ReportActionResult = { ok: true } | { ok: false; status: number; message: string };

// Closing a report goes through the backend, which records it in Audit Logs; actions on the business itself use the existing tools.
export async function decidePageReport(actorId: string, reportId: string, input: ReportDecisionRequest): Promise<ReportActionResult> {
  if (!isSupabaseConfigured()) return { ok: false, status: 500, message: "Supabase env vars are not set." };
  if (!UUID_RE.test(reportId)) return { ok: false, status: 404, message: "No report with that id." };
  const { error } = await biz().rpc("review_page_report", {
    p_report_id: reportId,
    p_status: input.status,
    p_note: input.note?.trim() || null,
    p_actor_id: actorId,
  });
  if (!error) return { ok: true };
  const m = error.message ?? "";
  if (error.code === "42501" || /not_allowed/.test(m)) return { ok: false, status: 403, message: "You aren't allowed to review reports. Only super admins and moderators can." };
  if (error.code === "P0002") return { ok: false, status: 404, message: "This report no longer exists." };
  if (/not pending|already/i.test(m)) return { ok: false, status: 409, message: "Someone already handled this report. Reload to see it." };
  console.error("review_page_report failed:", error);
  return { ok: false, status: 500, message: "Something went wrong and nothing was changed. Please try again." };
}
