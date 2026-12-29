import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { listBusinessTrust } from "@/lib/business-trust";
import { businessTrustQuerySchema } from "@/lib/business-trust-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Businesses by trust score, for staff only.
export async function GET(request: Request) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  const result = await listBusinessTrust(searchParamsToQuery(businessTrustQuerySchema, new URL(request.url).searchParams));
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: result.reason === "unavailable" ? 503 : 500 });
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store, private" } });
}
