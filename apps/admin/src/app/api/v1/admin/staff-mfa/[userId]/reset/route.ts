import { NextResponse } from "next/server";

import { copy } from "@/config/admin";
import { apiError } from "@/lib/api-errors";
import { reasonSchema } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { SETTINGS_ROLES } from "@/lib/roles";
import { resetStaffMfa } from "@/lib/staff-mfa";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Lost phone: a super admin removes a staff member's authenticator, with a reason that goes to Audit logs as mfa.reset.
export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const errors = copy.settings.mfa.errors;
  const session = await requireRole(...SETTINGS_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
  }

  const { userId } = await params;
  if (!UUID_RE.test(userId)) return apiError({ error: "not_found", message: errors.notFound }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = reasonSchema.safeParse(body?.reason);
  if (!reason.success) {
    return apiError({ error: "invalid_reason", message: reason.error.issues[0]?.message ?? errors.reason }, { status: 400 });
  }

  const result = await resetStaffMfa(
    { userId: session.userId, email: session.email, role: session.role },
    userId,
    reason.data,
  );
  if (!result.ok) {
    const status =
      result.reason === "not_found" ? 404
      : result.reason === "not_staff" ? 403
      : result.reason === "nothing_to_reset" ? 409
      : result.reason === "unconfigured" ? 503
      : 500;
    const message =
      result.reason === "not_found" ? errors.notFound
      : result.reason === "not_staff" ? errors.notStaff
      : result.reason === "nothing_to_reset" ? errors.nothingToReset
      : result.reason === "unaudited" ? errors.unaudited
      : result.message;
    return apiError({ error: result.reason, message }, { status });
  }
  return NextResponse.json(result.data);
}
