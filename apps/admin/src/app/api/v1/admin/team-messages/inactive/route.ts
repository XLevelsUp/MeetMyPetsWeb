import type { NextRequest } from "next/server";

import { searchParamsToQuery } from "@/lib/contract-shared";
import { listInactivePeople } from "@/lib/inactive-people";
import { inactiveQuerySchema } from "@/lib/team-messages-contract";
import { teamResponse, teamSession } from "@/lib/team-messages-http";

export const dynamic = "force-dynamic";

// People inactive for at least `days` days, for the composer's "Inactive people" audience.
export async function GET(request: NextRequest) {
  const session = await teamSession();
  if (!session.ok) return session.response;
  const { days } = searchParamsToQuery(inactiveQuerySchema, request.nextUrl.searchParams);
  return teamResponse(await listInactivePeople(days));
}
