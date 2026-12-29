import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { pageReportsQuerySchema } from "@/lib/business-reports-contract";
import { listPageReports } from "@/lib/business-reports";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Reports visitors sent about business pages.
export async function GET(request: Request) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  const query = searchParamsToQuery(pageReportsQuerySchema, new URL(request.url).searchParams);
  const result = await listPageReports(query);
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: 500 });
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store, private" } });
}
