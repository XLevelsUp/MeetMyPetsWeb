import { NextResponse } from "next/server";

import { copy } from "@/config/admin";
import { apiError } from "@/lib/api-errors";
import { requireRole } from "@/lib/dal";
import { isEncryptedDataOn, isValidUnlockReason, unlockValues } from "@/lib/locked-data";
import { PERSONAL_DATA_UNLOCK_ROLES } from "@/lib/roles";
import { combinePhone, getPhoneRef } from "@/lib/users";

export const dynamic = "force-dynamic";

const PHONE_FIELD = "phone_number";

// Unlocks one person's phone through admin-decrypt; only super admins may, and the backend audits first.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const errors = copy.users.unlockPhone.errors;
  const session = await requireRole(...PERSONAL_DATA_UNLOCK_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: status === 403 ? errors.forbidden : session.message }, { status });
  }
  if (!isEncryptedDataOn()) {
    return apiError({ error: "not_locked", message: errors.notLocked }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = body?.reason;
  if (!isValidUnlockReason(reason)) {
    return apiError({ error: "invalid_reason", message: copy.verifications.review.unlock.errors.reason }, { status: 400 });
  }

  const { id } = await params;
  const ref = await getPhoneRef(id);
  if (!ref.ok) {
    const status = ref.reason === "not_found" ? 404 : 500;
    return apiError({ error: ref.reason, message: ref.message }, { status });
  }
  if (!ref.data.phoneEnc?.trim()) {
    return apiError({ error: "not_found", message: errors.noPhone }, { status: 404 });
  }

  const unlocked = await unlockValues({ type: "account", id }, reason, [
    { name: PHONE_FIELD, aad: `account:${id.toLowerCase()}:phone_number`, value: ref.data.phoneEnc },
  ]);
  if (!unlocked.ok) {
    console.error(`[admin-decrypt ${unlocked.status}] phone ${id}: ${unlocked.detail}`);
    const message =
      unlocked.reason === "forbidden" ? errors.forbidden
      : unlocked.reason === "not_found" ? errors.noPhone
      : unlocked.reason === "unauthenticated" ? copy.verifications.review.unlock.errors.signedOut
      : unlocked.reason === "bad_request" ? copy.verifications.review.unlock.errors.reason
      : errors.failed;
    return apiError({ error: unlocked.reason, message }, { status: unlocked.status });
  }

  const number = unlocked.results[PHONE_FIELD];
  if (!number) {
    console.error(`[admin-decrypt] phone ${id}: value could not be unlocked`);
    return apiError({ error: "cannot_decrypt", message: errors.failed }, { status: 502 });
  }

  return NextResponse.json({ phone: combinePhone(ref.data.countryCode, number) }, { headers: { "Cache-Control": "no-store, private" } });
}
