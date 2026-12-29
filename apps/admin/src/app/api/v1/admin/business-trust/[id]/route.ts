import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { changeBusinessTrust, getBusinessTrust } from "@/lib/business-trust";
import { businessTrustActionSchema } from "@/lib/business-trust-contract";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES, canAct, USER_ACTION_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// One business's trust score with the history behind it.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  const { id } = await params;
  const result = await getBusinessTrust(id);
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: result.reason === "not_found" ? 404 : result.reason === "unavailable" ? 503 : 500 });
  return NextResponse.json({ ...result.data, canChange: canAct(session.role, "restore") }, { headers: { "Cache-Control": "no-store, private" } });
}

// Restore or permanently ban: super admin only, as for pets.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...USER_ACTION_ROLES.restore);
  if (!session.ok) return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  const parsed = businessTrustActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError({ error: "invalid_body", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  const { id } = await params;
  const result = await changeBusinessTrust(id, parsed.data, { userId: session.userId, email: session.email, role: session.role });
  if (!result.ok) return apiError({ error: "action_failed", message: result.message }, { status: result.status });
  return NextResponse.json({ ok: true });
}
