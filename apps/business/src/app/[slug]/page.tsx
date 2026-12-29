import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BusinessSite } from "@/components/business-site";
import { listed, site } from "@/config/business";
import { businessSummary, isMissing, isVerified, movedTo, previewImage, publicBusiness, queryOf } from "@/lib/public-directory";

// Title and description come from the database on the server, so search engines and link previews see the business, not "Business".
export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const b = await publicBusiness(slug);
  if (!b) return { title: (await isMissing(slug)) ? "Page not found" : "Business", robots: { index: false, follow: false } };

  const { name, city, description } = businessSummary(b);
  const title = name ? (city ? `${name}, ${city}` : name) : "Business";
  const url = `${site.url}/${encodeURIComponent(slug)}`;
  const image = previewImage(b);
  const images = image ? [{ url: image.url, alt: title }] : undefined;
  return {
    title,
    description: description || undefined,
    alternates: { canonical: url },
    // Only staff-verified businesses go into search; others stay reachable by link but unlisted.
    robots: isVerified(b) && listed ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { type: "website", url, title, description: description || undefined, siteName: site.name, images },
    // A wide photo gets the big card; a logo alone gets the small square one.
    twitter: { card: image?.wide ? "summary_large_image" : "summary", title, description: description || undefined, images },
  };
}

// A business's own website. The page content still loads in the browser; the metadata above is server-rendered.
export default async function BusinessPage({ params, searchParams }: PageProps<"/[slug]">) {
  const { slug } = await params;
  if (await isMissing(slug)) {
    // Temporary, not permanent: the owner may change the address back, and browsers remember permanent ones.
    const current = await movedTo(slug);
    if (current) redirect(`/${encodeURIComponent(current)}${queryOf(await searchParams)}`);
    notFound();
  }
  return <BusinessSite slug={slug} />;
}
