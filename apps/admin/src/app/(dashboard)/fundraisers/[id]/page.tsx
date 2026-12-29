import { redirect } from "next/navigation";

import { FundraiserEditor } from "@/components/fundraisers/fundraiser-editor";
import { requireRole } from "@/lib/dal";
import { FUNDRAISER_VIEW_ROLES } from "@/lib/roles";

// The campaign is fetched client-side through the gated API, like every other detail screen.
export default async function EditFundraiserPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...FUNDRAISER_VIEW_ROLES);
  if (!session.ok) redirect("/");

  const { id } = await params;
  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto w-full max-w-screen-2xl">
        <FundraiserEditor id={id} />
      </div>
    </main>
  );
}
