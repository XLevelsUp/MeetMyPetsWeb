"use client";

import { Ban, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import { useCloseBusiness } from "@/hooks/use-business-review";

const text = copy.businesses.detail.closeBusiness;

// Closes a business for good; typing its name guards against a slip, since the backend has no reopen.
export function CloseBusinessButton({ businessId, name, status }: { businessId: string; name: string | null; status: string | null }) {
  const close = useCloseBusiness(businessId);
  const [open, setOpen] = useState(false);
  const label = name?.trim() || text.unnamed;
  const canSuspend = status === "verified";

  return (
    <>
      <Button size="sm" variant="reject" className="gap-2" onClick={() => setOpen(true)}>
        <Ban className="size-4" aria-hidden="true" />
        {text.button}
      </Button>
      {open ? (
        <ReasonDialog
          open
          onOpenChange={setOpen}
          title={text.title.replace("{name}", label)}
          description={text.description}
          confirmLabel={text.confirm}
          variant="reject"
          presets={text.presets}
          confirmPhrase={name?.trim() || undefined}
          confirmPhraseLabel={text.typeName}
          notice={
            <div className="flex flex-col gap-1.5 rounded-lg border border-rejected/40 bg-rejected-soft/40 px-3 py-2.5 text-sm">
              <p className="flex items-start gap-2 font-medium text-rejected-fg">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {text.warning}
              </p>
              {canSuspend ? <p className="pl-6 text-muted-foreground">{text.suspendHint}</p> : null}
            </div>
          }
          isPending={close.isPending}
          onConfirm={async (reason) => {
            await close.mutateAsync({ reason });
            toast.success(text.done);
          }}
        />
      ) : null}
    </>
  );
}
