import { redirect } from "next/navigation";

import { BusinessDetail } from "@/components/businesses/business-detail";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Next 16: route params are async.
export default async function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) redirect("/");

  const { id } = await params;

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto w-full max-w-screen-2xl">
        <BusinessDetail id={id} />
      </div>
    </main>
  );
}
