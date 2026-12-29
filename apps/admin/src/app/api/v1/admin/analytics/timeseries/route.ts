import { NextResponse, type NextRequest } from "next/server";

import { analyticsRangeQuerySchema } from "@/lib/api-contract";
import { parseTimeZone, resolveRange } from "@/lib/analytics-constants";
import { fetchAnalyticsTimeseries } from "@/lib/analytics";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { ANALYTICS_VIEW_ROLES } from "@/lib/roles";
import { apiError } from "@/lib/api-errors";

// Touches auth cookies on every hit — never cacheable.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await requireRole(...ANALYTICS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  // Garbage or missing params fall back to the default preset (zod .catch).
  const query = searchParamsToQuery(analyticsRangeQuerySchema, request.nextUrl.searchParams);
  const tz = parseTimeZone(request.nextUrl.searchParams.get("tz"));
  const result = await fetchAnalyticsTimeseries(resolveRange(query.preset, query.from, query.to, new Date(), tz), tz);
  if (!result.ok) {
    return apiError(
      { error: result.reason, message: result.message },
      { status: 500 },
    );
  }

  return NextResponse.json(result.data);
}
