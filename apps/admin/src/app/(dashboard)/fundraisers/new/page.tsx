import { redirect } from "next/navigation";

import { FundraiserEditor } from "@/components/fundraisers/fundraiser-editor";
import { requireRole } from "@/lib/dal";
import { FUNDRAISER_ROLES } from "@/lib/roles";

export default async function NewFundraiserPage() {
  const session = await requireRole(...FUNDRAISER_ROLES);
  if (!session.ok) redirect("/");

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto w-full max-w-screen-2xl">
        <FundraiserEditor id={null} />
      </div>
    </main>
  );
}
