import { redirect } from "next/navigation";

import { BusinessesTable } from "@/components/businesses/businesses-table";
import { copy } from "@/config/admin";
import { businessesQuerySchema } from "@/lib/business-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Business Directory; filters, sort and page come from the URL, parsed here like /users.
export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) redirect("/");

  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value) && value[0]) params.set(key, value[0]);
  }

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">{copy.businesses.title}</h1>
          <p className="text-sm text-muted-foreground">{copy.businesses.subtitle}</p>
        </div>
        <BusinessesTable initialQuery={searchParamsToQuery(businessesQuerySchema, params)} />
      </div>
    </main>
  );
}
