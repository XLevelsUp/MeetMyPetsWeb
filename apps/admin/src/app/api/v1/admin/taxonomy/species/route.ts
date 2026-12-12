import { NextResponse, type NextRequest } from "next/server";

import { requireRole } from "@/lib/dal";
import { SETTINGS_ROLES } from "@/lib/roles";
import { createSpecies, listSpecies } from "@/lib/taxonomy";
import { createSpeciesBodySchema, speciesQuerySchema } from "@/lib/taxonomy-contract";
import { apiError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

/**
 * Taxonomy is gated to SETTINGS_ROLES (super_admin only) — stricter than any
 * moderation queue. That is deliberate: a moderator acts on one user's content,
 * whereas a species edit changes the pet-creation form for every user of the
 * mobile app, immediately.
 */

export async function GET(request: NextRequest) {
  const session = await requireRole(...SETTINGS_ROLES);
  if (!session.ok) {
    const status = session.reason === "unauthenticated" ? 401 : 403;
    return apiError(
      { error: session.reason, message: session.message },
      { status },
    );
  }

  const params = request.nextUrl.searchParams;
  const query = speciesQuerySchema.parse({
    page: params.get("page") ?? undefined,
    pageSize: params.get("pageSize") ?? undefined,
    q: params.get("q") ?? undefined,
    status: params.get("status") ?? undefined,
  });

  const result = await listSpecies(query);
  if (!result.ok) {
    return apiError(
      { error: result.reason, message: result.message },
      { status: 500 },
    );
  }

  return NextResponse.json(result.data);
}

export async function POST(request: Request) {
  const session = await requireRole(...SETTINGS_ROLES);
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

  const parsed = createSpeciesBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      { error: "invalid_body", message: parsed.error.issues[0]?.message ?? "Invalid species." },
      { status: 400 },
    );
  }

  const { reason, ...input } = parsed.data;
  const result = await createSpecies(input, reason, {
    userId: session.userId,
    email: session.email,
    role: session.role,
  });

  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : result.reason === "conflict" ? 409 : 500;
    return apiError({ error: result.reason, message: result.message }, { status });
  }

  return NextResponse.json({ ok: true });
}
