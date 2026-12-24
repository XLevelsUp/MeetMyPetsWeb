"use client";

import { ArrowDown, Mail, ShieldAlert } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { useChangeBusinessEmail } from "@/hooks/use-business-review";
import { changeEmailSchema } from "@/lib/business-review-contract";

const text = copy.businesses.detail.changeEmail;

function ChangeEmailDialog({ businessId, current, onClose }: { businessId: string; current: string | null; onClose: () => void }) {
  const change = useChangeBusinessEmail(businessId);
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ids = { email: useId(), reason: useId(), hint: useId() };

  const typed = email.trim().toLowerCase();
  const parsed = changeEmailSchema.safeParse({ email, reason });
  const emailOk = changeEmailSchema.shape.email.safeParse(email).success;
  const same = emailOk && typed === (current ?? "").trim().toLowerCase();
  const ready = parsed.success && !same;

  async function confirm() {
    if (!parsed.success || same) return;
    setError(null);
    try {
      await change.mutateAsync(parsed.data);
      toast.success(text.done);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !change.isPending && onClose()}>
      <AlertDialogContent className="data-[size=default]:sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{text.title}</AlertDialogTitle>
          <AlertDialogDescription>{text.description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-3 py-2.5">
            <span className="text-xs text-muted-foreground">{text.current}</span>
            <span className="text-sm font-medium [overflow-wrap:anywhere]">{current || text.none}</span>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.email}>{text.newEmail}</Label>
            <Input
              id={ids.email}
              type="email"
              inputMode="email"
              autoComplete="off"
              spellCheck={false}
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={text.placeholder}
              aria-invalid={same || undefined}
            />
            {same ? <p className="text-xs text-destructive">{text.same}</p> : null}
          </div>

          {emailOk && !same ? (
            <div className="flex flex-col items-start gap-1 rounded-lg border border-waiting/40 bg-waiting-soft/50 px-3 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">{text.check}</span>
              <span className="text-sm text-muted-foreground line-through decoration-rejected/50 [overflow-wrap:anywhere]">{current || text.none}</span>
              <ArrowDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="text-base font-semibold [overflow-wrap:anywhere]">{typed}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.reason}>{text.reasonLabel}</Label>
            <Textarea
              id={ids.reason}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={text.reasonPlaceholder}
              aria-describedby={ids.hint}
            />
            <ReasonHint id={ids.hint} reason={reason} />
          </div>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {text.safety}
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={change.isPending}>{text.cancel}</AlertDialogCancel>
          <AlertDialogAction disabled={change.isPending || !ready} onClick={confirm}>
            {change.isPending ? text.working : text.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Staff-only email fix for when an owner asks; the backend records who changed it and why.
export function ChangeEmailButton({ businessId, current }: { businessId: string; current: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" className="w-fit gap-1.5" onClick={() => setOpen(true)}>
        <Mail className="size-3.5" aria-hidden="true" />
        {text.button}
      </Button>
      {open ? <ChangeEmailDialog businessId={businessId} current={current} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
