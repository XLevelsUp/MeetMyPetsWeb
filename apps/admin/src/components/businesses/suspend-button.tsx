"use client";

import { CirclePause, CirclePlay } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import { useDecideBusiness } from "@/hooks/use-business-review";

const pane = copy.businessReview.pane;
const dialogs = copy.businessReview.dialogs;
const toasts = copy.businessReview.toast;

// Suspend a verified business or lift a suspension, through the same set_status RPC as Business Verification.
export function SuspendButton({ businessId, status }: { businessId: string; status: string | null }) {
  const decide = useDecideBusiness(businessId);
  const [open, setOpen] = useState(false);

  if (status !== "verified" && status !== "suspended") return null;
  const action = status === "verified" ? "suspend" : "unsuspend";
  const d = dialogs[action];

  return (
    <>
      <Button size="sm" variant={action === "suspend" ? "reject" : "approve"} className="gap-2" onClick={() => setOpen(true)}>
        {action === "suspend" ? <CirclePause className="size-4" aria-hidden="true" /> : <CirclePlay className="size-4" aria-hidden="true" />}
        {action === "suspend" ? pane.suspend : pane.unsuspend}
      </Button>
      {open ? (
        <ReasonDialog
          open
          onOpenChange={setOpen}
          title={d.title}
          description={d.description}
          confirmLabel={d.confirm}
          variant={action === "suspend" ? "reject" : "approve"}
          reasonOptional={action === "unsuspend"}
          presets={dialogs.presets[action]}
          isPending={decide.isPending}
          onConfirm={async (reason) => {
            await decide.mutateAsync({ action, reason } as Parameters<typeof decide.mutateAsync>[0]);
            toast.success(toasts[action]);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
