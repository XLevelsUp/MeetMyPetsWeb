import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { reportDecisionSchema } from "@/lib/business-reports-contract";
import { decidePageReport } from "@/lib/business-reports";
import { requireRole } from "@/lib/dal";
import { BUSINESS_ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

// Close a report as reviewed, actioned or dismissed; the backend records it in Audit Logs.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_ROLES);
  if (!session.ok) return apiError({ error: session.reason, message: session.message }, { status: session.reason === "unauthenticated" ? 401 : 403 });
  const parsed = reportDecisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError({ error: "invalid", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  const { id } = await params;
  const result = await decidePageReport(session.userId, id, parsed.data);
  if (!result.ok) return apiError({ error: "failed", message: result.message }, { status: result.status });
  return NextResponse.json({ ok: true });
}
