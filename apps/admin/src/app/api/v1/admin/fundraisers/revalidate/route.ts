import { NextResponse } from "next/server";

import { fundraiserSession } from "@/lib/fundraiser-api";
import { refreshFundraiserPages } from "@/lib/fundraisers";

export const dynamic = "force-dynamic";

// Re-sends the website refresh when it failed during a save.
export async function POST() {
  const gate = await fundraiserSession();
  if (!gate.ok) return gate.response;
  return NextResponse.json(await refreshFundraiserPages());
}
