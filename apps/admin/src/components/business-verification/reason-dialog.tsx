"use client";

import { Check } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { reasonSchema } from "@/lib/contract-shared";
import { cn } from "@/lib/utils";

const text = copy.businessReview.dialogs;

// Confirms one decision; stays open on failure to show the error. A reason is required unless `reasonOptional`.
// `confirmPhrase` adds a "type this to confirm" box for actions that cannot be undone.
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  variant,
  reasonOptional = false,
  defaultReason = "",
  reasonLabel = text.reasonLabel,
  presets = [],
  notice,
  confirmPhrase,
  confirmPhraseLabel,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  variant: "approve" | "reject" | "default";
  reasonOptional?: boolean;
  defaultReason?: string;
  // The default says the owner sees the reason; pass another label where they do not.
  reasonLabel?: string;
  presets?: readonly string[];
  notice?: ReactNode;
  confirmPhrase?: string;
  confirmPhraseLabel?: string;
  isPending: boolean;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState(defaultReason);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const phraseId = useId();
  const check = reasonSchema.safeParse(reason);
  // Spaces and capitals are forgiven; the words must match.
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  const phraseOk = !confirmPhrase || norm(typed) === norm(confirmPhrase);
  const ready = (reasonOptional || check.success) && phraseOk;
  const lines = reason.split("\n").map((line) => line.trim());

  // Ticking adds the reason as its own line; unticking removes that line and keeps anything typed.
  const toggle = (preset: string) =>
    setReason((prev) => {
      const kept = prev.split("\n").filter((line) => line.trim() !== preset);
      if (kept.length !== prev.split("\n").length) return kept.join("\n").trim();
      return prev.trim() ? `${prev.trimEnd()}\n${preset}` : preset;
    });

  async function confirm() {
    setError(null);
    try {
      await onConfirm(reason.trim());
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={presets.length > 0 && !reasonOptional ? "data-[size=default]:sm:max-w-lg" : undefined}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {reasonOptional ? null : (
          <div className="flex flex-col gap-4">
            {presets.length > 0 ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{text.presetsLabel}</legend>
                <div className="flex flex-col overflow-hidden rounded-lg border divide-y">
                  {presets.map((preset) => {
                    const picked = lines.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        role="checkbox"
                        aria-checked={picked}
                        onClick={() => toggle(preset)}
                        className={cn(
                          "flex w-full items-start gap-3 px-3 py-2.5 text-left text-sm transition-colors focus-visible:bg-muted focus-visible:outline-none",
                          picked ? "bg-primary/5 text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                            picked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background",
                          )}
                          aria-hidden="true"
                        >
                          {picked ? <Check className="size-3" strokeWidth={3} /> : null}
                        </span>
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <div className="flex flex-col gap-2">
              <Label htmlFor="business-review-reason">{reasonLabel}</Label>
              <Textarea
                id="business-review-reason"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={presets.length > 0 ? text.reasonPlaceholderPicked : text.reasonPlaceholder}
                aria-describedby="business-review-reason-hint"
              />
              <ReasonHint id="business-review-reason-hint" reason={reason} />
            </div>
          </div>
        )}

        {notice}

        {confirmPhrase ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor={phraseId}>{confirmPhraseLabel}</Label>
            <Input id={phraseId} value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={confirmPhrase} autoComplete="off" spellCheck={false} />
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{text.cancel}</AlertDialogCancel>
          <AlertDialogAction variant={variant} disabled={isPending || !ready} onClick={confirm}>
            {isPending ? text.working : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
