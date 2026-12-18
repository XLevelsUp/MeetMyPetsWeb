import type { Metadata } from "next";

import { BusinessSite } from "@/components/business-site";
import { listed, site } from "@/config/business";
import { businessSummary, isVerified, publicBusiness } from "@/lib/public-directory";

// Title and description come from the database on the server, so search engines and link previews see the business, not "Business".
export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const b = await publicBusiness(slug);
  if (!b) return { title: "Business", robots: { index: false, follow: false } };

  const { name, city, description } = businessSummary(b);
  const title = name ? (city ? `${name}, ${city}` : name) : "Business";
  const url = `${site.url}/${encodeURIComponent(slug)}`;
  return {
    title,
    description: description || undefined,
    alternates: { canonical: url },
    // Only staff-verified businesses go into search; others stay reachable by link but unlisted.
    robots: isVerified(b) && listed ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { type: "website", url, title, description: description || undefined, siteName: site.name },
  };
}

// A business's own website. The page content still loads in the browser; the metadata above is server-rendered.
export default async function BusinessPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  return <BusinessSite slug={slug} />;
}
