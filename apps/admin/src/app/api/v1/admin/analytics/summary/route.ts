import { NextResponse, type NextRequest } from "next/server";

import { analyticsRangeQuerySchema } from "@/lib/api-contract";
import { parseTimeZone, resolveRange } from "@/lib/analytics-constants";
import { fetchAnalyticsSummary } from "@/lib/analytics";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { ANALYTICS_VIEW_ROLES } from "@/lib/roles";
import { apiError } from "@/lib/api-errors";

// Touches auth cookies on every hit — never cacheable.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Authoritative RBAC — the proxy's 401 is only the optimistic first line.
  const session = await requireRole(...ANALYTICS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  // The range scopes the DELTAS, not the headline totals — see the adapter.
  const query = searchParamsToQuery(analyticsRangeQuerySchema, request.nextUrl.searchParams);
  // Days start at the viewer's midnight; an unknown or missing zone falls back to UTC.
  const tz = parseTimeZone(request.nextUrl.searchParams.get("tz"));
  const result = await fetchAnalyticsSummary(resolveRange(query.preset, query.from, query.to, new Date(), tz), tz);
  if (!result.ok) {
    return apiError(
      { error: result.reason, message: result.message },
      { status: 500 },
    );
  }

  return NextResponse.json(result.data);
}
