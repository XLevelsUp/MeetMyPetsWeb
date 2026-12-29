import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { getBusinessFilterOptions } from "@/lib/businesses";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Category and state choices for the directory's dropdowns.
export async function GET() {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
  }

  const result = await getBusinessFilterOptions();
  if (!result.ok) {
    return apiError({ error: result.reason, message: result.message }, { status: result.reason === "unavailable" ? 503 : 500 });
  }
  return NextResponse.json(result.data);
}
