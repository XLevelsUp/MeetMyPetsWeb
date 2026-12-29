import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { copySaveSchema } from "@/lib/business-copy-contract";
import { getCopyBusiness, saveCopy } from "@/lib/business-copy";
import { requireRole } from "@/lib/dal";
import { BUSINESS_ROLES, BUSINESS_VIEW_ROLES, type AdminRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

async function staff(allowed: readonly AdminRole[]) {
  const session = await requireRole(...allowed);
  if (!session.ok) return { session: null, denied: apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 }) };
  return { session, denied: null };
}

// One business's page as staff can edit it.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await staff(BUSINESS_VIEW_ROLES);
  if (denied) return denied;
  const { id } = await params;
  const result = await getCopyBusiness(id);
  if (!result.ok) return apiError({ error: result.reason, message: result.message }, { status: result.reason === "not_found" ? 404 : 500 });
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store, private" } });
}

// Save staff edits (reason required); the backend records each one in Audit Logs.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await staff(BUSINESS_ROLES);
  if (denied || !session) return denied;
  const parsed = copySaveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError({ error: "invalid", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  const { id } = await params;
  const result = await saveCopy(session.userId, id, parsed.data);
  if (!result.ok) return apiError({ error: "failed", message: result.message }, { status: result.status });
  return NextResponse.json({ changed: result.changed });
}
