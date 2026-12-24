import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { changeEmailSchema } from "@/lib/business-review-contract";
import { changeBusinessEmail } from "@/lib/business-review";
import { requireRole } from "@/lib/dal";
import { BUSINESS_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

const STATUS = { unconfigured: 500, not_found: 404, invalid: 400, forbidden: 403, conflict: 409, failed: 500 } as const;

// Change a business's email (reason required); the backend records it in the review log and Audit Logs.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_ROLES);
  if (!session.ok) {
    return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  }

  const parsed = changeEmailSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError({ error: "invalid", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { id } = await params;
  const result = await changeBusinessEmail(session.userId, id, parsed.data);
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: STATUS[result.reason] });
  return NextResponse.json({ ok: true });
}
