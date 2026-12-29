import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ReviewQueue } from "@/components/business-verification/review-queue";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import { businessBackPath } from "@/lib/back-link";
import { reviewQueueQuerySchema } from "@/lib/business-review-contract";
import { searchParamsToQuery } from "@/lib/contract-shared";
import { requireRole } from "@/lib/dal";
import { BUSINESS_VIEW_ROLES } from "@/lib/roles";

// Business Verification: the review queue (oldest first) with the selected business's review below.
export default async function BusinessVerificationsPage({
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

  const from = businessBackPath(raw.from);

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4">
        {from ? (
          <Button variant="ghost" size="sm" className="w-fit gap-2 px-2" render={<Link href={from} />}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {copy.businesses.detail.backToBusiness}
          </Button>
        ) : null}
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">{copy.businessReview.title}</h1>
          <p className="text-sm text-muted-foreground">{copy.businessReview.subtitle}</p>
        </div>
        <ReviewQueue initialQuery={searchParamsToQuery(reviewQueueQuerySchema, params)} from={from} />
      </div>
    </main>
  );
}
