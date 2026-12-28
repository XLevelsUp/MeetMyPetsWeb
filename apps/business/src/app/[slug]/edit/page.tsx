import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { EditPage } from "@/components/edit/edit-page";
import { isMissing, movedTo } from "@/lib/public-directory";

export const metadata: Metadata = { title: "Edit my page", robots: { index: false, follow: false } };

// The owner's own editor. A page visitors can't see (e.g. suspended) is not a 404 here: the browser checks who is signed in.
export default async function EditBusinessPage({ params }: PageProps<"/[slug]/edit">) {
  const { slug } = await params;
  if (await isMissing(slug)) {
    const current = await movedTo(slug);
    if (current) redirect(`/${encodeURIComponent(current)}/edit`);
  }
  return <EditPage slug={slug} />;
}
