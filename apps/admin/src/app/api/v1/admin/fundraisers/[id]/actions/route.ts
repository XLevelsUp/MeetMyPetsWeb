import { NextResponse } from "next/server";

import { failureResponse, fundraiserSession, readJson } from "@/lib/fundraiser-api";
import { fundraiserActionBodySchema } from "@/lib/fundraiser-contract";
import { applyFundraiserAction } from "@/lib/fundraisers";

export const dynamic = "force-dynamic";

// publish / end / delete. Delete requires a reason (enforced by the schema).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await fundraiserSession();
  if (!gate.ok) return gate.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = fundraiserActionBodySchema.safeParse(json.body);
  if (!parsed.success) return failureResponse("invalid", parsed.error.issues[0]?.message ?? "Invalid action.");

  const { id } = await params;
  const result = await applyFundraiserAction(id, parsed.data.action, parsed.data.reason, gate.actor);
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json(result);
}
