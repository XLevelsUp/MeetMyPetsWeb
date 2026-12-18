import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-errors";
import { fetchBusinessVipCount } from "@/lib/public-stats";

// Unauthenticated like the other /api/public routes: one count for the PetSpots landing page, never a row.
// PetSpots reads it from its own server, so no browser origin needs CORS access.
export const dynamic = "force-dynamic";

export async function GET() {
  const result = await fetchBusinessVipCount();
  // The database's own error text stays in our logs, not in a public response.
  if (!result.ok) {
    console.error("Business count failed:", result.message);
    return apiError({ error: result.reason, message: "The count isn't available right now." }, { status: 500 });
  }
  return NextResponse.json(result.data, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
