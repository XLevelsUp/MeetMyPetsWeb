import type { MetadataRoute } from "next";

import { site } from "@/config/business";

// No data dependency, so it's built once. Sign-in and the server endpoints are of no use to search engines.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/login"] },
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
