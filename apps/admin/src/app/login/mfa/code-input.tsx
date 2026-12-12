"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/config/admin";

// One 6-digit box; the phone keyboard opens numeric and browsers can offer the code from SMS-style autofill.
export function CodeInput({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{copy.login.mfa.codeLabel}</Label>
      <Input
        id={id}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        required
        autoFocus
        placeholder="123 456"
        className="text-center font-mono text-lg tracking-[0.3em]"
      />
    </div>
  );
}
