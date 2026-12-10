import { NextResponse } from "next/server";

import { requireRole } from "@/lib/dal";
import { VERIFICATION_ROLES } from "@/lib/roles";
import { signDocument } from "@/lib/storage";
import { getCertificateDocumentRef } from "@/lib/verifications";
import { apiError } from "@/lib/api-errors";
import { isEncryptedDataOn, isValidUnlockReason, openCertificateFile } from "@/lib/locked-data";
import { copy } from "@/config/admin";

export const dynamic = "force-dynamic";

/**
 * Mints a short-lived signed URL for one certificate document.
 *
 * Separate from the list endpoint on purpose: the bucket is private and the
 * URLs are deliberately short-lived, so embedding them in a page of rows would
 * hand the reviewer a set of links that expire before they reach the third one.
 * This is called when an item is actually opened, and again if it goes stale.
 *
 * The URL grants anyone holding it read access to a private document until it
 * expires, so this route is role-gated exactly like the rest of the queue and
 * is never cached.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...VERIFICATION_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  const { id } = await params;

  const ref = await getCertificateDocumentRef(id);
  if (!ref.ok) {
    const status = ref.reason === "not_found" ? 404 : 500;
    return apiError({ error: ref.reason, message: ref.message }, { status });
  }

  // Encrypted files cannot be signed; the viewer asks for a reason and POSTs it here instead.
  if (isEncryptedDataOn()) {
    if (!ref.data.filePath?.trim()) {
      return apiError({ error: "not_found", message: "This record has no document attached." }, { status: 404 });
    }
    return NextResponse.json({ locked: true, mimeType: ref.data.mimeType }, { headers: { "Cache-Control": "no-store, private" } });
  }

  const signed = await signDocument(ref.data.filePath, ref.data.mimeType);
  if (!signed.ok) {
    const status = signed.reason === "not_found" ? 404 : 500;
    return apiError(
      { error: signed.reason, message: signed.message },
      { status },
    );
  }

  return NextResponse.json(signed.data, {
    // The payload contains a live credential for a private document; it must
    // never sit in a shared cache.
    headers: { "Cache-Control": "no-store, private" },
  });
}

// Unlocks one encrypted file through the backend's certificate-file function, which audits before it answers.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const errors = copy.verifications.review.unlock.errors;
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
    return apiError({ error: "invalid_reason", message: errors.reason }, { status: 400 });
  }

  const { id } = await params;
  const file = await openCertificateFile(id, reason);
  if (!file.ok) {
    console.error(`[certificate-file ${file.status}] ${id}: ${file.detail}`);
    const message =
      file.reason === "forbidden" ? errors.forbidden
      : file.reason === "not_found" ? errors.notFound
      : file.reason === "unauthenticated" ? errors.signedOut
      : file.reason === "bad_request" ? errors.reason
      : errors.failed;
    return apiError({ error: file.reason, message }, { status: file.status });
  }

  // Passed straight through, never stored: the backend forbids caching unlocked files.
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "no-store, private",
    },
  });
}
