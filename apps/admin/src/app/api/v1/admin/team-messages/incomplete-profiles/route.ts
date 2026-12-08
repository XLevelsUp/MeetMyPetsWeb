import type { NextRequest } from "next/server";

import { searchParamsToQuery } from "@/lib/contract-shared";
import { listIncompletePets } from "@/lib/incomplete-profiles";
import { incompleteQuerySchema } from "@/lib/team-messages-contract";
import { teamResponse, teamSession } from "@/lib/team-messages-http";

export const dynamic = "force-dynamic";

// Active pets whose profile completion is below `below` percent, for the composer's "Incomplete pet profiles" audience.
export async function GET(request: NextRequest) {
  const session = await teamSession();
  if (!session.ok) return session.response;
  const { below } = searchParamsToQuery(incompleteQuerySchema, request.nextUrl.searchParams);
  return teamResponse(await listIncompletePets(below));
}
