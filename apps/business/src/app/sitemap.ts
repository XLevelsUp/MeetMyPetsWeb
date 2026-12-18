import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { listed, site } from "@/config/business";
import { verifiedBusinessesForSitemap } from "@/lib/public-directory";

// Built per request so a newly verified business shows up without a redeploy.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!listed) return [];
  const businesses = await verifiedBusinessesForSitemap();

  return [
    { url: `${site.url}/`, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/register`, changeFrequency: "monthly", priority: 0.6 },
    ...businesses.map((b) => ({
      url: `${site.url}/${encodeURIComponent(b.slug)}`,
      lastModified: b.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
