import { NextResponse } from "next/server";

import { fetchLocationBreakdown } from "@/lib/analytics";
import { requireRole } from "@/lib/dal";
import { ANALYTICS_VIEW_ROLES } from "@/lib/roles";
import { apiError } from "@/lib/api-errors";

// Touches auth cookies on every hit — never cacheable.
export const dynamic = "force-dynamic";

export async function GET() {
  // Authoritative RBAC — the proxy's 401 is only the optimistic first line.
  const session = await requireRole(...ANALYTICS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  // A standing fact, like the operations cards: deliberately not scoped by the range filter.
  const result = await fetchLocationBreakdown();
  if (!result.ok) {
    return apiError(
      { error: result.reason, message: result.message },
      { status: 500 },
    );
  }

  return NextResponse.json(result.data);
}
