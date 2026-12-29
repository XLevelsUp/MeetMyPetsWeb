import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { getBusinessReview } from "@/lib/business-review";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// One business's review: documents (metadata only), GST, required documents and history.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const { id } = await params;
  const result = await getBusinessReview(id);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : result.reason === "unavailable" ? 503 : 500;
    return apiError({ error: result.reason, message: result.message }, { status });
  }
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store, private" } });
}
