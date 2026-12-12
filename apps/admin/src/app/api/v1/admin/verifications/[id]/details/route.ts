import { NextResponse } from "next/server";

import { copy } from "@/config/admin";
import { apiError } from "@/lib/api-errors";
import { requireRole } from "@/lib/dal";
import {
  certificateDetailsAad,
  isEncryptedDataOn,
  isValidUnlockReason,
  parseCertificateDetails,
  unlockValues,
} from "@/lib/locked-data";
import { VERIFICATION_ROLES } from "@/lib/roles";
import { getCertificateDetailsRef } from "@/lib/verifications";

export const dynamic = "force-dynamic";

const DETAILS_FIELD = "certificate_details";

// Unlocks one certificate's typed details (number, vet, clinic, notes) through admin-decrypt, which audits first.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const errors = copy.verifications.review.unlockDetails.errors;
  const session = await requireRole(...VERIFICATION_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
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
  const ref = await getCertificateDetailsRef(id);
  if (!ref.ok) {
    const status = ref.reason === "not_found" ? 404 : 500;
    return apiError({ error: ref.reason, message: ref.message }, { status });
  }
  if (!ref.data.detailsEnc?.trim() || !ref.data.ownerAccountId) {
    return apiError({ error: "not_found", message: errors.nothingLocked }, { status: 404 });
  }

  const unlocked = await unlockValues({ type: "account", id: ref.data.ownerAccountId }, reason, [
    {
      name: DETAILS_FIELD,
      aad: certificateDetailsAad(ref.data.ownerAccountId, ref.data.petId, ref.data.certificateType),
      value: ref.data.detailsEnc,
    },
  ]);
  if (!unlocked.ok) {
    console.error(`[admin-decrypt ${unlocked.status}] certificate ${id}: ${unlocked.detail}`);
    const message =
      unlocked.reason === "forbidden" ? errors.forbidden
      : unlocked.reason === "not_found" ? errors.nothingLocked
      : unlocked.reason === "unauthenticated" ? copy.verifications.review.unlock.errors.signedOut
      : unlocked.reason === "bad_request" ? copy.verifications.review.unlock.errors.reason
      : errors.failed;
    return apiError({ error: unlocked.reason, message }, { status: unlocked.status });
  }

  const text = unlocked.results[DETAILS_FIELD];
  const details = text ? parseCertificateDetails(text) : null;
  if (!details) {
    console.error(`[admin-decrypt] certificate ${id}: details could not be unlocked or read`);
    return apiError({ error: "cannot_decrypt", message: errors.unreadable }, { status: 502 });
  }

  return NextResponse.json(details, { headers: { "Cache-Control": "no-store, private" } });
}
