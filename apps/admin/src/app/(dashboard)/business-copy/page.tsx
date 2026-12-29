import { redirect } from "next/navigation";

import { BusinessCopy } from "@/components/business-copy/business-copy";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Business Copywriting: staff correct what a business page says (not email, GST or the page link).
export default async function BusinessCopyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireRole(...BUSINESS_VIEW_ROLES);
  if (!session.ok) redirect("/");
  const raw = (await searchParams).id;
  const id = typeof raw === "string" && UUID_RE.test(raw) ? raw : null;

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">Business Copywriting</h1>
          <p className="text-sm text-muted-foreground">Correct what a business page says: text, contact, address, services, products and hours. Every change needs a reason.</p>
        </div>
        <BusinessCopy initialId={id} />
      </div>
    </main>
  );
}
