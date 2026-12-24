import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// What the link carries and the app's limit for each.
const CARRIED = { m: 400, type: 20, name: 80 };

// Phones with the app open /chat/<business> in it before this runs; everyone else goes to that business's PetSpots chat page.
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const base = (process.env.PETSPOTS_URL || "https://spots.meetmypets.app").replace(/\/+$/, "");
  // Temporary, never cached: a cached jump would skip the app once it is installed.
  const headers = { "Cache-Control": "no-store" };
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return new Response(null, { status: 307, headers: { ...headers, Location: base } });

  // Never cut through an emoji: half of one would make encodeURIComponent throw.
  const query = Object.entries(CARRIED).flatMap(([key, max]) => {
    const value = request.nextUrl.searchParams.get(key);
    return value ? [`${key}=${encodeURIComponent(value.slice(0, max).replace(/[\uD800-\uDBFF]$/, ""))}`] : [];
  }).join("&");
  return new Response(null, { status: 307, headers: { ...headers, Location: `${base}/${slug}/chat${query ? `?${query}` : ""}` } });
}
