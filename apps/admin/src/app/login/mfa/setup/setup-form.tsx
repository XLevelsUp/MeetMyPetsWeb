"use client";

import { ShieldCheck, Smartphone, TriangleAlert } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import { Spinner } from "@/components/shared/spinner";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";

import { confirmTotpSetup, startTotpSetup, type MfaFormState, type SetupStart } from "../actions";
import { CodeInput } from "../code-input";

const t = copy.login.mfa;

// "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP", easier to type by hand.
function grouped(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

// First-time setup: read the steps, show the QR on request, then confirm with the first code.
export function SetupForm() {
  const [setup, setSetup] = useState<SetupStart | null>(null);
  const [starting, startTransition] = useTransition();
  const [state, formAction, confirming] = useActionState<MfaFormState, FormData>(confirmTotpSetup, null);

  const ready = setup?.ok ? setup : null;

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
        <li>{t.steps.install}</li>
        <li>{t.steps.scan}</li>
        <li>{t.steps.enter}</li>
      </ol>
      <p className="flex items-start gap-2 rounded-md border border-amber-300/80 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {t.steps.notCamera}
      </p>

      {!ready ? (
        <>
          <Button
            type="button"
            disabled={starting}
            onClick={() => startTransition(async () => setSetup(await startTotpSetup()))}
          >
            {starting ? <Spinner size="sm" className="mr-1.5" /> : <Smartphone className="mr-1.5 size-4" aria-hidden="true" />}
            {starting ? t.preparing : t.showQr}
          </Button>
          {setup && !setup.ok ? (
            <p role="alert" className="text-sm text-destructive">
              {setup.message}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns the QR as an inline SVG data URL; next/image would not help. */}
            <img src={ready.qrCode} alt={t.qrAlt} className="size-48 rounded-md border bg-white p-2" />
            <div className="w-full rounded-md bg-muted/50 p-3 text-xs">
              <p className="text-muted-foreground">{t.cantScan}</p>
              <p className="mt-1 font-mono text-sm font-semibold tracking-wider break-all select-all">{grouped(ready.secret)}</p>
              <p className="mt-1 text-muted-foreground">{t.keyName}</p>
            </div>
          </div>
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="factorId" value={ready.factorId} />
            <CodeInput id="mfa-setup-code" />
            {state && !state.ok ? (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            ) : null}
            <Button type="submit" disabled={confirming}>
              {confirming ? <Spinner size="sm" className="mr-1.5" /> : <ShieldCheck className="mr-1.5 size-4" aria-hidden="true" />}
              {confirming ? t.confirming : t.confirm}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
