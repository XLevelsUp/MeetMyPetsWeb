"use client";

import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { reasonSchema } from "@/lib/contract-shared";
import type { FundraiserAction } from "@/lib/fundraiser-contract";

// Confirms go live / end / delete; closes only on success so a server refusal stays on screen.
export function FundraiserActionDialog({
  action,
  title,
  isPending,
  onConfirm,
  onOpenChange,
}: {
  action: FundraiserAction;
  title: string;
  isPending: boolean;
  onConfirm: (reason: string | undefined) => Promise<void>;
  onOpenChange: (open: boolean) => void;
}) {
  const text = copy.fundraisers.confirm;
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const needsReason = action === "delete";
  const reasonCheck = reasonSchema.safeParse(reason);

  async function handleConfirm() {
    if (needsReason && !reasonCheck.success) {
      setError(reasonCheck.error.issues[0]?.message ?? "Enter a reason.");
      return;
    }
    setError(null);
    try {
      await onConfirm(needsReason && reasonCheck.success ? reasonCheck.data : undefined);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <AlertDialog open onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text[action].title}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="mb-2 block font-medium text-foreground">{title}</span>
            {text[action].description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {needsReason ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="fundraiser-action-reason">{text.delete.reasonLabel}</Label>
            <Textarea
              id="fundraiser-action-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={text.delete.reasonPlaceholder}
            />
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{text.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant={action === "delete" ? "destructive" : "default"}
            disabled={isPending || (needsReason && !reasonCheck.success)}
            onClick={handleConfirm}
          >
            {isPending ? text.working : text[action].confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
