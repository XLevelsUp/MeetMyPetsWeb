import "server-only";

import { createClient } from "@supabase/supabase-js";

// Anonymous, read-only access to public business pages for the sitemap and page titles; never throws.

type Row = Record<string, unknown>;

export type SitemapBusiness = { slug: string; lastModified: Date | undefined };

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function businessSchema() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).schema("business");
}

// Same rule as the page's badge: only staff-verified businesses are offered to search engines.
export function isVerified(b: Row): boolean {
  return b.is_verified === undefined ? Boolean(b.verified_at) : Boolean(b.is_verified);
}

export async function publicBusiness(slug: string): Promise<Row | null> {
  const biz = businessSchema();
  if (!biz || !slug) return null;
  try {
    const { data, error } = await biz.rpc("public_businesses", { p_slug: slug }).maybeSingle();
    return error || !data ? null : (data as Row);
  } catch {
    return null;
  }
}

// Lists every public business if the backend allows a list (no slug); otherwise an empty list, so the sitemap still works.
export async function verifiedBusinessesForSitemap(): Promise<SitemapBusiness[]> {
  const biz = businessSchema();
  if (!biz) return [];
  for (const args of [{ p_slug: null }, undefined]) {
    try {
      const { data, error } = await biz.rpc("public_businesses", args as { p_slug: string | null } | undefined);
      if (error || !Array.isArray(data)) continue;
      return (data as Row[])
        .filter((b) => isVerified(b) && str(b.slug))
        .map((b) => {
          const when = str(b.updated_at || b.verified_at);
          return { slug: str(b.slug), lastModified: when ? new Date(when) : undefined };
        });
    } catch {
      continue;
    }
  }
  return [];
}

export function businessSummary(b: Row): { name: string; city: string; description: string } {
  return {
    name: str(b.business_name).trim(),
    city: str(b.city).trim(),
    description: str(b.description).replace(/\s+/g, " ").trim().slice(0, 160),
  };
}
