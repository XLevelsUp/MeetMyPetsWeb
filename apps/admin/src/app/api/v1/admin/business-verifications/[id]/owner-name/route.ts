import { NextResponse } from "next/server";

import { copy } from "@/config/admin";
import { apiError } from "@/lib/api-errors";
import { unlockOwnerName } from "@/lib/business-review";
import { requireRole } from "@/lib/dal";
import { isValidUnlockReason } from "@/lib/locked-data";
import { BUSINESS_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Unlocks the owner's legal name through admin-decrypt, which records the reason first.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const errors = copy.verifications.review.unlock.errors;
  const session = await requireRole(...BUSINESS_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  if (!isValidUnlockReason(body?.reason)) {
    return apiError({ error: "invalid_reason", message: errors.reason }, { status: 400 });
  }

  const { id } = await params;
  const result = await unlockOwnerName(id, body.reason);
  if (!result.ok) {
    console.error(`[admin-decrypt owner_name ${result.status}] ${id}: ${result.detail}`);
    const message = result.reason === "forbidden" ? errors.forbidden : result.reason === "not_found" ? errors.notFound : result.reason === "unauthenticated" ? errors.signedOut : errors.failed;
    return apiError({ error: result.reason, message }, { status: result.status });
  }
  return NextResponse.json({ ownerName: result.ownerName, requestedOwnerName: result.requestedOwnerName },{ headers: { "Cache-Control": "no-store, private" } });
}
