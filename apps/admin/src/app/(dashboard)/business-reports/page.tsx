import { redirect } from "next/navigation";

import { BusinessReports } from "@/components/business-reports/business-reports";
import { pageReportsQuerySchema } from "@/lib/business-reports-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Business Content Reports: what visitors reported about business pages, oldest waiting first.
export default async function BusinessReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) redirect("/");
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (typeof value === "string") params.set(key, value);

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">Business Content Reports</h1>
          <p className="text-sm text-muted-foreground">Reports visitors sent from &quot;Report this page&quot;. Check the page, fix it or act on the business, then close the report.</p>
        </div>
        <BusinessReports initialQuery={searchParamsToQuery(pageReportsQuerySchema, params)} />
      </div>
    </main>
  );
}
