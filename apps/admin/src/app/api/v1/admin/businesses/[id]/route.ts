import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { getBusinessDetail } from "@/lib/businesses";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Next 16: route params are async.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
  }

  const { id } = await params;
  const result = await getBusinessDetail(id);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : result.reason === "unavailable" ? 503 : 500;
    return apiError({ error: result.reason, message: result.message }, { status });
  }
  return NextResponse.json(result.data);
}
