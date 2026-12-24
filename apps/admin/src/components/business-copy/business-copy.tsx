"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { BusinessPicker } from "@/components/business-copy/business-picker";
import { CopyEditor } from "@/components/business-copy/copy-editor";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCopyBusiness } from "@/hooks/use-business-copy";

// Pick a business on the left (top on phones), edit its page on the right; the chosen one stays in the URL.
export function BusinessCopy({ initialId }: { initialId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(initialId);
  const business = useCopyBusiness(id);

  const pick = (next: string) => {
    setId(next);
    router.replace(`${pathname}?id=${next}`, { scroll: false });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <Card className="lg:sticky lg:top-4">
        <CardContent className="pt-4">
          <BusinessPicker selectedId={id} onPick={pick} />
        </CardContent>
      </Card>
      <div className="min-w-0">
        {!id ? (
          <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">Pick a business to edit its page.</p>
        ) : business.isPending ? (
          <Skeleton className="h-96 w-full rounded-xl" />
        ) : business.isError ? (
          <QueryErrorCard message={business.error.message} onRetry={() => business.refetch()} />
        ) : business.data.closed ? (
          <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">This business is closed, so its page can&apos;t be edited.</p>
        ) : (
          // Keyed by save time too, so a saved page starts a fresh draft from what the backend now has.
          <CopyEditor key={`${business.data.id}-${business.dataUpdatedAt}`} business={business.data} />
        )}
      </div>
    </div>
  );
}
