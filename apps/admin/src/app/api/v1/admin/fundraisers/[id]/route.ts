import { NextResponse } from "next/server";

import { failureResponse, fundraiserSession, fundraiserViewSession, hideEditor, readJson } from "@/lib/fundraiser-api";
import { fundraiserSaveBodySchema } from "@/lib/fundraiser-contract";
import { getFundraiser, updateFundraiser } from "@/lib/fundraisers";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const gate = await fundraiserViewSession();
  if (!gate.ok) return gate.response;

  const { id } = await params;
  const result = await getFundraiser(id);
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json(hideEditor(result.data, gate.actor));
}

// POST, not PATCH: every mutation in this panel is a POST.
export async function POST(request: Request, { params }: Params) {
  const gate = await fundraiserSession();
  if (!gate.ok) return gate.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = fundraiserSaveBodySchema.safeParse(json.body);
  if (!parsed.success) return failureResponse("invalid", parsed.error.issues[0]?.message ?? "Invalid fundraiser.");

  const { id } = await params;
  const { intent, ...input } = parsed.data;
  const result = await updateFundraiser(id, input, intent, gate.actor);
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json(result);
}
