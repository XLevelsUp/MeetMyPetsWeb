import { redirect } from "next/navigation";

import { FundraisersTable } from "@/components/fundraisers/fundraisers-table";
import { copy } from "@/config/admin";
import { requireRole } from "@/lib/dal";
import { FUNDRAISER_VIEW_ROLES } from "@/lib/roles";

export default async function FundraisersPage() {
  const session = await requireRole(...FUNDRAISER_VIEW_ROLES);
  if (!session.ok) redirect("/");

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">{copy.fundraisers.title}</h1>
          <p className="text-sm text-muted-foreground">{copy.fundraisers.subtitle}</p>
        </div>
        <FundraisersTable />
      </div>
    </main>
  );
}
