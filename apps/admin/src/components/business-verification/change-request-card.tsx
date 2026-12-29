"use client";

import { CheckCircle2, FilePen, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { formatWhen } from "@/components/verifications/verification-format";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/businesses/section-title";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { copy } from "@/config/admin";
import { useDecideChangeRequest } from "@/hooks/use-business-review";
import type { BusinessReview, ChangeRequest } from "@/lib/business-review-contract";

const text = copy.businessReview.change;
const dialogs = copy.businessReview.dialogs;
const toasts = copy.businessReview.toast;
const docTypes = copy.businesses.detail.documentTypes;
const none = copy.dashboard.noData;

// The owner's request to change locked details, shown as before → after, with Accept / Reject.
export function ChangeRequestCard({ request, documents }: { request: ChangeRequest; documents: BusinessReview["documents"] }) {
  const decide = useDecideChangeRequest();
  const viewOnly = useViewOnly();
  const [action, setAction] = useState<"accept" | "reject" | null>(null);
  const attached = documents.filter((d) => request.documentIds.includes(d.id)).map((d) => docTypes[d.type] ?? d.type);
  const d = action === "accept" ? dialogs.acceptChange : dialogs.rejectChange;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle icon={FilePen}>
            {text.title}
          </SectionTitle>
          <span className="text-xs text-muted-foreground">
            {text.sent} {formatWhen(request.createdAt)}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium">{text.field}</th>
                <th scope="col" className="px-3 py-2 text-left font-medium">{text.now}</th>
                <th scope="col" className="px-3 py-2 text-left font-medium">{text.requested}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {request.changes.map((c) => (
                <tr key={c.field}>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{text.fields[c.field] ?? c.field}</th>
                  <td className="px-3 py-2 text-muted-foreground line-through decoration-rejected/50 [overflow-wrap:anywhere]">{c.before ?? none}</td>
                  <td className="bg-approved-soft/40 px-3 py-2 font-medium [overflow-wrap:anywhere]">{c.after ?? none}</td>
                </tr>
              ))}
              {request.ownerNameChanged ? (
                <tr>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{text.ownerName}</th>
                  <td colSpan={2} className="px-3 py-2 text-muted-foreground">{text.ownerNameNote}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {attached.length > 0 ? <p className="text-xs text-muted-foreground">{text.documents.replace("{list}", attached.join(", "))}</p> : null}

        {viewOnly ? null : (
          <div className="flex flex-wrap gap-2">
            <Button variant="approve" onClick={() => setAction("accept")}>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {text.accept}
            </Button>
            <Button variant="reject" onClick={() => setAction("reject")}>
              <XCircle className="size-4" aria-hidden="true" />
              {text.reject}
            </Button>
          </div>
        )}
      </CardContent>

      {action ? (
        <ReasonDialog
          key={action}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title={d.title}
          description={d.description}
          confirmLabel={d.confirm}
          variant={action === "accept" ? "approve" : "reject"}
          reasonOptional={action === "accept"}
          presets={action === "reject" ? dialogs.presets.rejectChange : []}
          isPending={decide.isPending}
          onConfirm={async (reason) => {
            await decide.mutateAsync({ requestId: request.id, input: action === "accept" ? { accept: true } : { accept: false, reason } });
            toast.success(action === "accept" ? toasts.changeAccepted : toasts.changeRejected);
          }}
        />
      ) : null}
    </Card>
  );
}
