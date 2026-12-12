"use client";

import { Lock } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { copy } from "@/config/admin";
import { isValidUnlockReason, UNLOCK_REASON_MAX } from "@/lib/locked-data-constants";

// Kept for the browser tab only, so a reviewer types the reason once for documents and details alike.
let lastUnlockReason = "";
const listeners = new Set<(reason: string) => void>();

export function rememberUnlockReason(reason: string) {
  lastUnlockReason = reason.trim();
  listeners.forEach((listener) => listener(lastUnlockReason));
}

// Asks why locked data is being opened; the backend writes this reason to Audit logs before unlocking.
export function UnlockReasonForm({
  id,
  title,
  hint,
  submitLabel,
  pendingLabel,
  isPending,
  error,
  onSubmit,
  compact = false,
  className = "",
  quickReason = copy.verifications.review.unlock.quickReason,
}: {
  quickReason?: string;
  id: string;
  title: string;
  hint: string;
  submitLabel: string;
  pendingLabel: string;
  isPending: boolean;
  error: string | null;
  onSubmit: (reason: string) => void;
  compact?: boolean;
  className?: string;
}) {
  const text = copy.verifications.review.unlock;
  const [reason, setReason] = useState(lastUnlockReason);
  const valid = isValidUnlockReason(reason);

  // A box still empty picks up a reason given elsewhere on the page (e.g. the document after the details).
  useEffect(() => {
    const listener = (next: string) => setReason((current) => (current.trim() === "" ? next : current));
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const remembered = lastUnlockReason !== "" && reason === lastUnlockReason;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (valid && !isPending) onSubmit(reason.trim());
  }

  return (
    <form
      onSubmit={submit}
      className={`flex flex-col gap-3 ${compact ? "items-stretch text-left" : "items-center justify-center text-center"} ${className}`}
    >
      <div className={`flex gap-2 ${compact ? "items-start" : "flex-col items-center"}`}>
        <Lock className={`${compact ? "mt-0.5 size-4" : "size-6"} shrink-0 text-muted-foreground`} aria-hidden="true" />
        <div className="flex max-w-sm flex-col gap-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className={`flex w-full flex-col gap-1.5 text-left ${compact ? "" : "max-w-sm"}`}>
        <label htmlFor={`unlock-reason-${id}`} className="text-xs font-medium">
          {text.reasonLabel}
        </label>
        <Input
          id={`unlock-reason-${id}`}
          value={reason}
          maxLength={UNLOCK_REASON_MAX}
          placeholder={text.reasonPlaceholder}
          onChange={(event) => setReason(event.target.value)}
          aria-invalid={error ? true : undefined}
        />
        {reason.trim() === "" ? (
          <button
            type="button"
            className="self-start text-left text-xs text-primary underline-offset-2 hover:underline"
            onClick={() => setReason(quickReason)}
          >
            {text.useQuickReason}: “{quickReason}”
          </button>
        ) : remembered ? (
          <p className="text-xs text-muted-foreground">{text.remembered}</p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="max-w-sm text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="sm" className={compact ? "self-start" : ""} disabled={!valid || isPending}>
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </form>
  );
}
