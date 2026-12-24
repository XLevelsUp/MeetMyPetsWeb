import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cache } from "react";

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

// "missing" only when the backend answered and has no such public page; a failed lookup is "unknown", so an outage never looks like a closed business.
const lookUp = cache(async (slug: string): Promise<Row | "missing" | "unknown"> => {
  const biz = businessSchema();
  if (!biz || !slug) return "unknown";
  try {
    const { data, error } = await biz.rpc("public_businesses", { p_slug: slug }).maybeSingle();
    if (error) return "unknown";
    return data ? (data as Row) : "missing";
  } catch {
    return "unknown";
  }
});

export async function publicBusiness(slug: string): Promise<Row | null> {
  const found = await lookUp(slug);
  return typeof found === "string" ? null : found;
}

// Closed, suspended or never existed: the page answers 404.
export async function isMissing(slug: string): Promise<boolean> {
  return (await lookUp(slug)) === "missing";
}

// The business's current address when this one is an old one the backend remembers; null when there is none or the lookup fails.
export async function movedTo(slug: string): Promise<string | null> {
  const biz = businessSchema();
  if (!biz) return null;
  try {
    const { data, error } = await biz.rpc("resolve_slug", { p_slug: slug }).maybeSingle();
    const current = error ? "" : str((data as Row | null)?.slug);
    return current && current !== slug ? current : null;
  } catch {
    return null;
  }
}

// The part after "?" as it came, so a moved link keeps its message.
export function queryOf(params: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (v === undefined ? [] : [v].flat().map((one) => [k, one]))));
  return q.size > 0 ? `?${q}` : "";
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

// The link-preview photo: the wide cover first (the shape WhatsApp and social cards use), then the main photo, then the logo.
export function previewImage(b: Row): { url: string; wide: boolean } | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  const picks: [unknown, boolean][] = [[b.cover_image_path, true], [b.hero_photo_path, true], [b.logo_path, false]];
  const [path, wide] = picks.find(([p]) => str(p).trim()) ?? [null, false];
  if (!path) return null;
  const file = str(path).split("/").map(encodeURIComponent).join("/");
  return { url: `${base.replace(/\/$/, "")}/storage/v1/object/public/business-media/${file}`, wide };
}

export function businessSummary(b: Row): { name: string; city: string; description: string } {
  return {
    name: str(b.business_name).trim(),
    city: str(b.city).trim(),
    description: str(b.description).replace(/\s+/g, " ").trim().slice(0, 160),
  };
}
