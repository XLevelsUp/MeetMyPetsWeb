import { NextResponse } from "next/server";

import { requireRole } from "@/lib/dal";
import { SETTINGS_ROLES } from "@/lib/roles";
import { updateBreed } from "@/lib/taxonomy";
import { updateBreedBodySchema } from "@/lib/taxonomy-contract";
import { apiError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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

  const parsed = updateBreedBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      { error: "invalid_body", message: parsed.error.issues[0]?.message ?? "Invalid update." },
      { status: 400 },
    );
  }

  const { id } = await params;
  const { reason, ...input } = parsed.data;
  const result = await updateBreed(id, input, reason, {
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
