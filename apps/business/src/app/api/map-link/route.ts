import { NextResponse } from "next/server";

import { coordsFromText, GOOGLE_HOSTS, isShortMapLink } from "@/lib/register/map-link";

export const dynamic = "force-dynamic";

const MAX_HOPS = 5;
const TIMEOUT_MS = 6000;

// Opens a short Google Maps share link and reads the point from where it leads. Only Google hosts are ever fetched, never the page body.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  const start = typeof body?.url === "string" ? body.url.trim().slice(0, 2000) : "";
  if (!isShortMapLink(start)) return NextResponse.json({ error: "not_a_map_link" }, { status: 400 });

  let current = start;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const found = coordsFromText(current);
    if (found) return NextResponse.json(found, { headers: { "Cache-Control": "no-store" } });

    let next: string | null = null;
    try {
      const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "Mozilla/5.0" } });
      const location = res.headers.get("location");
      next = location ? new URL(location, current).toString() : null;
      // A short link Google doesn't know (mistyped or expired) ends here.
      if (!next && res.status >= 400) return NextResponse.json({ error: "link_not_found" }, { status: 404 });
    } catch {
      return NextResponse.json({ error: "unreachable" }, { status: 502 });
    }
    if (!next) break;
    const host = new URL(next).hostname;
    if (!GOOGLE_HOSTS.test(host)) break;
    current = next;
  }

  const last = coordsFromText(current);
  return last ? NextResponse.json(last, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ error: "no_location" }, { status: 422 });
}
