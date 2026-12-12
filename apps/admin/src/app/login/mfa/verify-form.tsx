"use client";

import { useActionState } from "react";

import { Spinner } from "@/components/shared/spinner";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";

import { verifyTotpCode, type MfaFormState } from "./actions";
import { CodeInput } from "./code-input";

const t = copy.login.mfa;

// Every sign-in after setup: type the current code from the authenticator app.
export function VerifyForm() {
  const [state, formAction, isPending] = useActionState<MfaFormState, FormData>(verifyTotpCode, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <CodeInput id="mfa-code" />
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? <Spinner size="sm" className="mr-1.5" /> : null}
        {isPending ? t.verifying : t.verify}
      </Button>
    </form>
  );
}
