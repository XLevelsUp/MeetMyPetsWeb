import { NextResponse, type NextRequest } from "next/server";

import { parseTimeZone, resolveRange } from "@/lib/analytics-constants";
import { analyticsRangeQuerySchema } from "@/lib/api-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";

import { apiError } from "@/lib/api-errors";
import { getBusinessDashboard } from "@/lib/business-dashboard";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// The Dashboard's Business tab for one period: cards, queue head, funnel, review time, trend and breakdowns.
export async function GET(request: NextRequest) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  // The same ?preset=&from=&to=&tz= as the Pet app's summary, so one period drives both tabs.
  const query = searchParamsToQuery(analyticsRangeQuerySchema, request.nextUrl.searchParams);
  const tz = parseTimeZone(request.nextUrl.searchParams.get("tz"));
  const result = await getBusinessDashboard(resolveRange(query.preset, query.from, query.to, new Date(), tz), tz);
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: 500 });
  return NextResponse.json(result.data);
}
