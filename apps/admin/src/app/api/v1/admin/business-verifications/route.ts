import { NextResponse, type NextRequest } from "next/server";

import { apiError } from "@/lib/api-errors";
import { reviewQueueQuerySchema } from "@/lib/business-review-contract";
import { listReviewQueue } from "@/lib/business-review";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// The business review queue plus its counts.
export async function GET(request: NextRequest) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const result = await listReviewQueue(searchParamsToQuery(reviewQueueQuerySchema, request.nextUrl.searchParams));
  if (!result.ok) {
    return apiError({ error: result.reason, message: result.message }, { status: result.reason === "unavailable" ? 503 : 500 });
  }
  return NextResponse.json(result.data);
}
