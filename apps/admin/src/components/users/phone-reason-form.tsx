"use client";

import { Lock } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { isValidUnlockReason, UNLOCK_REASON_MAX } from "@/lib/locked-data-constants";
import { buildPhoneReason, PHONE_REASON_CHOICES, type PhoneReasonChoice } from "@/lib/phone-unlock";

const text = copy.users.unlockPhone;

// Picks why the phone is needed; the report the moderator came from is added to the audited reason.
export function PhoneReasonForm({
  reasonRef,
  isPending,
  error,
  onSubmit,
}: {
  reasonRef: string | null;
  isPending: boolean;
  error: string | null;
  onSubmit: (reason: string) => void;
}) {
  const id = useId();
  const [choice, setChoice] = useState<PhoneReasonChoice>(reasonRef ? "report" : "verify");
  const [other, setOther] = useState("");
  const reason = buildPhoneReason(choice, other, reasonRef);
  const valid = isValidUnlockReason(reason);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !isPending) onSubmit(reason);
      }}
    >
      <div className="flex items-start gap-2">
        <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">{text.title}</p>
          <p className="text-xs text-muted-foreground">{text.hint}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-choice`}>{text.reasonLabel}</Label>
        <Select value={choice} onValueChange={(value) => value && setChoice(value as PhoneReasonChoice)}>
          <SelectTrigger id={`${id}-choice`} className="w-full">
            <SelectValue>{(value: string) => text.reasons[value as PhoneReasonChoice]}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            {PHONE_REASON_CHOICES.map((key) => (
              <SelectItem key={key} value={key}>
                {text.reasons[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {reasonRef ? <p className="text-xs text-muted-foreground">{text.refNote.replace("{ref}", reasonRef)}</p> : null}
      </div>

      {choice === "other" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-other`}>{text.otherLabel}</Label>
          <Textarea
            id={`${id}-other`}
            value={other}
            maxLength={UNLOCK_REASON_MAX}
            placeholder={text.otherPlaceholder}
            onChange={(event) => setOther(event.target.value)}
            rows={3}
            autoFocus
          />
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="sm" className="self-start" disabled={!valid || isPending}>
        {isPending ? text.unlocking : text.button}
      </Button>
    </form>
  );
}
