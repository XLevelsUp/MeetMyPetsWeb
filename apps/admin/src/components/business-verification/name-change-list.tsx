"use client";

import { ArrowRight, CheckCircle2, UserPen, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { SectionTitle } from "@/components/businesses/section-title";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { formatWhen } from "@/components/verifications/verification-format";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/config/admin";
import { useDecideNameChange, useNameChanges } from "@/hooks/use-business-review";
import type { NameChange } from "@/lib/business-review-contract";

const text = copy.businessReview.names;
const dialogs = copy.businessReview.dialogs;
const toasts = copy.businessReview.toast;

function NameChangeRow({ item }: { item: NameChange }) {
  const decide = useDecideNameChange();
  const viewOnly = useViewOnly();
  const [action, setAction] = useState<"approve" | "reject" | null>(null);
  const d = action === "approve" ? dialogs.approveName : dialogs.rejectName;
  const oldName = item.oldName ?? text.noOldName;

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base" aria-label={text.changedTo.replace("{old}", oldName).replace("{new}", item.newName)}>
          <span className="text-muted-foreground line-through decoration-rejected/50 [overflow-wrap:anywhere]">{oldName}</span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="font-semibold [overflow-wrap:anywhere]">{item.newName}</span>
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          {item.businesses.length === 0 ? (
            <span>{text.noBusiness}</span>
          ) : (
            item.businesses.map((b, i) => (
              <span key={b.id}>
                <Link href={`/businesses/${b.id}`} className="rounded-sm text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  {b.name || copy.dashboard.noData}
                </Link>
                {i < item.businesses.length - 1 ? "," : ""}
              </span>
            ))
          )}
          <span aria-hidden="true">·</span>
          <span>
            {text.sent} {formatWhen(item.createdAt)}
          </span>
          <WaitingBadge since={item.createdAt} />
        </p>
      </div>
      {viewOnly ? null : (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="approve" onClick={() => setAction("approve")}>
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {text.approve}
          </Button>
          <Button variant="reject" onClick={() => setAction("reject")}>
            <XCircle className="size-4" aria-hidden="true" />
            {text.reject}
          </Button>
        </div>
      )}

      {action ? (
        <ReasonDialog
          key={action}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title={d.title}
          description={d.description}
          confirmLabel={d.confirm}
          variant={action === "approve" ? "approve" : "reject"}
          reasonOptional={action === "approve"}
          presets={action === "reject" ? dialogs.presets.rejectName : []}
          isPending={decide.isPending}
          onConfirm={async (reason) => {
            await decide.mutateAsync({ requestId: item.id, input: action === "approve" ? { accept: true } : { accept: false, reason } });
            toast.success(action === "approve" ? toasts.nameApproved : toasts.nameRejected);
          }}
        />
      ) : null}
    </li>
  );
}

// Owners' new display names, oldest first, each with Approve / Reject.
export function NameChangeList() {
  const names = useNameChanges();

  if (names.isError) return <QueryErrorCard message={names.error.message} onRetry={() => names.refetch()} />;

  return (
    <Card>
      <CardHeader className="gap-1">
        <SectionTitle icon={UserPen}>{text.title}</SectionTitle>
        <CardDescription>{text.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        {names.isPending ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : names.data.items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{text.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {names.data.items.map((item) => (
              <NameChangeRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
