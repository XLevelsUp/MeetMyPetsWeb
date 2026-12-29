import { redirect } from "next/navigation";

import { BusinessTrust } from "@/components/business-trust/business-trust";
import { businessTrustQuerySchema } from "@/lib/business-trust-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Business Trust Review: businesses the backend's automatic score has warned or banned.
export default async function BusinessTrustPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) redirect("/");
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (typeof value === "string") params.set(key, value);

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">Business Trust Review</h1>
          <p className="text-sm text-muted-foreground">Businesses the app has warned or banned because of blocks and reports. Below 100, the business page is hidden from the public.</p>
        </div>
        <BusinessTrust initialQuery={searchParamsToQuery(businessTrustQuerySchema, params)} />
      </div>
    </main>
  );
}
