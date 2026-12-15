import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { getBusinessDashboard } from "@/lib/business-dashboard";
import { requireRole } from "@/lib/dal";
import { BUSINESS_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// The Dashboard's Business tab: counts, queue head, funnel, review time, weekly trend, breakdowns and recent decisions.
export async function GET() {
  const session = await requireRole(...BUSINESS_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const result = await getBusinessDashboard();
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: 500 });
  return NextResponse.json(result.data);
}
