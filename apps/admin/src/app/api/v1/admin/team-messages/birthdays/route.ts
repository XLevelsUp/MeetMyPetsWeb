import type { NextRequest } from "next/server";

import { listBirthdays } from "@/lib/birthdays";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { birthdayQuerySchema } from "@/lib/team-messages-contract";
import { teamResponse, teamSession } from "@/lib/team-messages-http";

export const dynamic = "force-dynamic";

// People or pets with a birthday on one India-time day, for the composer's birthday audiences.
export async function GET(request: NextRequest) {
  const session = await teamSession();
  if (!session.ok) return session.response;
  const { kind, on } = searchParamsToQuery(birthdayQuerySchema, request.nextUrl.searchParams);
  return teamResponse(await listBirthdays(kind, on));
}
