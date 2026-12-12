import { NextResponse } from "next/server";

import { requireRole } from "@/lib/dal";
import { USERS_VIEW_ROLES, USER_ACTION_ROLES } from "@/lib/roles";
import { banAccount, restoreAccount, suspendAccount } from "@/lib/users";
import { accountActionSchema } from "@/lib/users-contract";
import { apiError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

/**
 * Moderation actions on an account.
 *
 * Two-stage authorization on purpose: the caller must be able to see this
 * surface at all (USERS_VIEW_ROLES), and then hold the specific action's role
 * (USER_ACTION_ROLES) — a support user gets 403 on every action, and a
 * moderator gets 403 on ban/restore even though they can suspend.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...USERS_VIEW_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(
      { error: "invalid_body", message: "Expected a JSON body." },
      { status: 400 },
    );
  }

  const parsed = accountActionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      { error: "invalid_body", message: parsed.error.issues[0]?.message ?? "Invalid action." },
      { status: 400 },
    );
  }

  const { action, reason } = parsed.data;
  if (!USER_ACTION_ROLES[action].includes(session.role)) {
    return apiError(
      { error: "forbidden", message: `Your role cannot perform "${action}".` },
      { status: 403 },
    );
  }

  const { id } = await params;
  const actor = { userId: session.userId, email: session.email, role: session.role };

  const result =
    action === "suspend"
      ? await suspendAccount(id, reason, parsed.data.durationHours, actor)
      : action === "ban"
        ? await banAccount(id, reason, actor)
        : await restoreAccount(id, reason, actor);

  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 500;
    return apiError(
      { error: result.reason, message: result.message },
      { status },
    );
  }

  return NextResponse.json({ ok: true });
}
