import { NextResponse, type NextRequest } from "next/server";

import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { listAiDecisions } from "@/lib/ai-moderation";
import { aiDecisionsQuerySchema } from "@/lib/ai-moderation-contract";
import { isViewOnly, REPORTS_VIEW_ROLES } from "@/lib/roles";
import { apiError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await requireRole(...REPORTS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  // Derived from the schema's own keys, so adding a sort or a filter wires it
  // end to end rather than being silently dropped here.
  const query = searchParamsToQuery(aiDecisionsQuerySchema, request.nextUrl.searchParams);
  const result = await listAiDecisions(query);
  if (!result.ok) {
    return apiError(
      { error: result.reason, message: result.message },
      { status: 500 },
    );
  }

  // The reviewer is a staff email, so a view-only account never receives it.
  if (isViewOnly(session.role)) {
    const items = result.data.items.map((item) => ({ ...item, review: { ...item.review, reviewedByEmail: null } }));
    return NextResponse.json({ ...result.data, items });
  }
  return NextResponse.json(result.data);
}
