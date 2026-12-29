"use client";

import { Pencil } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { ReasonHint } from "@/components/shared/reason-hint";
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
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { useSetPublicOwnerName } from "@/hooks/use-business-review";
import { PUBLIC_OWNER_NAME_MAX, publicOwnerNameSchema } from "@/lib/business-review-contract";

const text = copy.businessReview.pane.publicName;
const tidy = (v: string) => v.trim().replace(/\s+/g, " ");

function PublicNameDialog({ businessId, current, onClose }: { businessId: string; current: string | null; onClose: () => void }) {
  const save = useSetPublicOwnerName(businessId);
  const [name, setName] = useState(current ?? "");
  const [reason, setReason] = useState<string>(text.reasonPreset);
  const [error, setError] = useState<string | null>(null);
  const ids = { name: useId(), reason: useId(), hint: useId() };

  const parsed = publicOwnerNameSchema.safeParse({ name, reason });
  const same = Boolean(current) && tidy(name) === tidy(current ?? "");
  const ready = parsed.success && !same;

  async function confirm() {
    if (!parsed.success || same) return;
    setError(null);
    try {
      await save.mutateAsync({ name: tidy(parsed.data.name), reason: parsed.data.reason });
      toast.success(text.done);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text.title}</AlertDialogTitle>
          <AlertDialogDescription>{text.description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-4">
          {current ? (
            <p className="text-xs text-muted-foreground">
              {text.current}: <span className="font-medium text-foreground">{current}</span>
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.name}>{text.nameLabel}</Label>
            <Input
              id={ids.name}
              value={name}
              maxLength={PUBLIC_OWNER_NAME_MAX}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
              placeholder={text.placeholder}
              aria-invalid={same || undefined}
            />
            {same ? <p className="text-xs text-destructive">{text.same}</p> : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.reason}>{text.reasonLabel}</Label>
            <Textarea id={ids.reason} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={text.reasonPlaceholder} aria-describedby={ids.hint} />
            <ReasonHint id={ids.hint} reason={reason} />
          </div>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={save.isPending}>{text.cancel}</AlertDialogCancel>
          <AlertDialogAction variant="approve" disabled={save.isPending || !ready} onClick={confirm}>
            {save.isPending ? text.working : text.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// The plain name on the verified card, beside the locked legal name; staff set it after checking the ID.
export function PublicOwnerName({ businessId, name, status }: { businessId: string; name: string | null; status: string | null }) {
  const [open, setOpen] = useState(false);
  const viewOnly = useViewOnly();
  return (
    <span className="flex flex-col items-start gap-1.5">
      {name ? <span className="font-medium [overflow-wrap:anywhere]">{name}</span> : <span className="text-muted-foreground">{text.notSet}</span>}
      {name && status !== "verified" ? <span className="text-xs text-muted-foreground">{text.onlyVerified}</span> : null}
      {viewOnly ? null : (
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setOpen(true)}>
          <Pencil className="size-3.5" aria-hidden="true" />
          {name ? text.edit : text.set}
        </Button>
      )}
      {open ? <PublicNameDialog businessId={businessId} current={name} onClose={() => setOpen(false)} /> : null}
    </span>
  );
}
