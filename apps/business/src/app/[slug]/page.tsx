import type { Metadata } from "next";

import { BusinessSite } from "@/components/business-site";

// A business's own website. Until saving is connected it shows the registration from this browser tab (preview).
export const metadata: Metadata = { title: "Business", robots: { index: false, follow: false } };

export default async function BusinessPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  return <BusinessSite slug={slug} />;
}
