import { NextResponse } from "next/server";

import type { ApiError } from "@/lib/api-contract";
import { requireRole } from "@/lib/dal";
import { USERS_VIEW_ROLES } from "@/lib/roles";
import { listPlaceOptions } from "@/lib/users";

// State/district options for the Users & Pets filters; same gate as the lists they filter.
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireRole(...USERS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return NextResponse.json<ApiError>({ error: session.reason, message: session.message }, { status });
  }

  const result = await listPlaceOptions();
  if (!result.ok) {
    return NextResponse.json<ApiError>({ error: result.reason, message: result.message }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
