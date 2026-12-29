import "server-only";

import { NextResponse } from "next/server";

import { requireRole } from "@/lib/dal";
import { BLOG_ROLES, BLOG_VIEW_ROLES, isViewOnly, type AdminRole } from "@/lib/roles";
import { apiError } from "@/lib/api-errors";

/**
 * Shared plumbing for the /api/v1/admin/blogs routes: the role gate, JSON body
 * parsing and the failure-reason → HTTP status map. Every route still calls
 * `blogSession()` itself, first, before touching anything else.
 */

export type BlogActor = { userId: string; email: string; role: AdminRole };

type BlogGate = { ok: true; actor: BlogActor } | { ok: false; response: NextResponse };

export const blogSession = () => gate(BLOG_ROLES);

// GET routes only: lets observer read.
export const blogViewSession = () => gate(BLOG_VIEW_ROLES);

// The last editor is a staff email, so a view-only account never receives it.
export function hideEditor<T extends { lastEditedBy: string | null }>(item: T, actor: BlogActor): T {
  return isViewOnly(actor.role) ? { ...item, lastEditedBy: null } : item;
}

async function gate(allowed: readonly AdminRole[]): Promise<BlogGate> {
  const session = await requireRole(...allowed);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return {
      ok: false,
      response: apiError({ error: session.reason, message: session.message }, { status }),
    };
  }
  return { ok: true, actor: { userId: session.userId, email: session.email, role: session.role } };
}

export async function readJson(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return {
      ok: false,
      response: apiError(
        { error: "invalid_body", message: "Expected a JSON body." },
        { status: 400 },
      ),
    };
  }
}

const STATUS: Record<string, number> = {
  not_found: 404,
  conflict: 409,
  invalid: 400,
  unconfigured: 503,
};

export function failureResponse(reason: string, message: string): NextResponse {
  return apiError({ error: reason, message }, { status: STATUS[reason] ?? 500 });
}
