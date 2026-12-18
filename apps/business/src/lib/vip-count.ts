import "server-only";

export type VipCount = { remaining: number; cap: number };

// Places left in the first-1,000 offer, from the admin app's public count. Unset or unreachable gives null: the offer shows with no number.
export async function fetchVipCount(): Promise<VipCount | null> {
  const endpoint = process.env.BUSINESS_COUNT_ENDPOINT;
  if (!endpoint) return null;
  try {
    const res = await fetch(endpoint, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { claimed?: unknown; cap?: unknown } | null;
    if (typeof body?.claimed !== "number" || typeof body.cap !== "number" || body.cap <= 0) return null;
    return { remaining: Math.max(0, body.cap - body.claimed), cap: body.cap };
  } catch {
    return null;
  }
}
