import { NextResponse } from "next/server";

import { copy } from "@/config/admin";
import { apiError } from "@/lib/api-errors";
import { requireRole } from "@/lib/dal";
import { isValidUnlockReason, openBusinessDocument } from "@/lib/locked-data";
import { BUSINESS_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Opens one encrypted business document through business-document, which records the reason before answering.
export async function POST(request: Request, { params }: { params: Promise<{ docId: string }> }) {
  const errors = copy.verifications.review.unlock.errors;
  const session = await requireRole(...BUSINESS_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  if (!isValidUnlockReason(body?.reason)) {
    return apiError({ error: "invalid_reason", message: errors.reason }, { status: 400 });
  }

  const { docId } = await params;
  const file = await openBusinessDocument(docId, body.reason);
  if (!file.ok) {
    console.error(`[business-document ${file.status}] ${docId}: ${file.detail}`);
    const message =
      file.reason === "forbidden" ? errors.forbidden
      : file.reason === "not_found" ? errors.notFound
      : file.reason === "unauthenticated" ? errors.signedOut
      : file.reason === "bad_request" ? errors.reason
      : errors.failed;
    return apiError({ error: file.reason, message }, { status: file.status });
  }

  // Passed straight through, never stored.
  return new NextResponse(file.body, {
    headers: { "Content-Type": file.contentType, "Content-Disposition": "inline", "Cache-Control": "no-store, private" },
  });
}
