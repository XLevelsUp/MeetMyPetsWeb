import { NextResponse, type NextRequest } from "next/server";

import { apiError } from "@/lib/api-errors";
import { businessesQuerySchema } from "@/lib/business-contract";
import { listBusinesses } from "@/lib/businesses";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Auth cookies + business contact details on every hit — never cacheable.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
  }

  const query = searchParamsToQuery(businessesQuerySchema, request.nextUrl.searchParams);
  const result = await listBusinesses(query);
  if (!result.ok) {
    return apiError({ error: result.reason, message: result.message }, { status: result.reason === "unavailable" ? 503 : 500 });
  }
  return NextResponse.json(result.data);
}
