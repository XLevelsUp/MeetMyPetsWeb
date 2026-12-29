import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { listNameChanges } from "@/lib/business-review";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Owners' new display names waiting for staff approval.
export async function GET() {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }
  const result = await listNameChanges();
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: 500 });
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store, private" } });
}
