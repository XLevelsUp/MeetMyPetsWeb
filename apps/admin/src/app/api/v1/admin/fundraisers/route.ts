import { NextResponse } from "next/server";

import { failureResponse, fundraiserSession, fundraiserViewSession, hideEditor, readJson } from "@/lib/fundraiser-api";
import { fundraiserSaveBodySchema } from "@/lib/fundraiser-contract";
import { createFundraiser, listFundraisers } from "@/lib/fundraisers";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await fundraiserViewSession();
  if (!gate.ok) return gate.response;

  const result = await listFundraisers();
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json({ items: result.data.map((item) => hideEditor(item, gate.actor)) });
}

export async function POST(request: Request) {
  const gate = await fundraiserSession();
  if (!gate.ok) return gate.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = fundraiserSaveBodySchema.safeParse(json.body);
  if (!parsed.success) return failureResponse("invalid", parsed.error.issues[0]?.message ?? "Invalid fundraiser.");

  const { intent, ...input } = parsed.data;
  const result = await createFundraiser(input, intent, gate.actor);
  if (!result.ok) return failureResponse(result.reason, result.message);
  return NextResponse.json(result);
}
