import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { requireRole } from "@/lib/dal";
import { isMfaRequired } from "@/lib/mfa-switch";
import { SETTINGS_ROLES } from "@/lib/roles";
import { listStaffMfa } from "@/lib/staff-mfa";

export const dynamic = "force-dynamic";

// Settings → Two-step login: every staff account and its authenticator devices (super admin only).
export async function GET() {
  const session = await requireRole(...SETTINGS_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError({ error: session.reason, message: session.message }, { status });
  }

  const result = await listStaffMfa();
  if (!result.ok) {
    return apiError({ error: result.reason, message: result.message }, { status: result.reason === "unconfigured" ? 503 : 500 });
  }
  return NextResponse.json({ required: isMfaRequired(), staff: result.data }, { headers: { "Cache-Control": "no-store, private" } });
}
