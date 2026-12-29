import "server-only";

import { NextResponse } from "next/server";

import type { ApiError } from "@/lib/api-contract";
import type { BlogActor } from "@/lib/blog-api";
import { requireRole } from "@/lib/dal";
import { FUNDRAISER_ROLES, FUNDRAISER_VIEW_ROLES, type AdminRole } from "@/lib/roles";

export { failureResponse, hideEditor, readJson } from "@/lib/blog-api";

// Role gate for /api/v1/admin/fundraisers; every route calls it first.
export const fundraiserSession = () => gate(FUNDRAISER_ROLES);

// GET routes only: lets observer read.
export const fundraiserViewSession = () => gate(FUNDRAISER_VIEW_ROLES);

async function gate(
  allowed: readonly AdminRole[],
): Promise<{ ok: true; actor: BlogActor } | { ok: false; response: NextResponse }> {
  const session = await requireRole(...allowed);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return {
      ok: false,
      response: NextResponse.json<ApiError>({ error: session.reason, message: session.message }, { status }),
    };
  }
  return { ok: true, actor: { userId: session.userId, email: session.email, role: session.role } };
}
