"use client";

import { ShieldCheck, Smartphone, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { type SetupStart } from "@/app/login/mfa/actions";
import { CodeInput } from "@/app/login/mfa/code-input";
import { Spinner } from "@/components/shared/spinner";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";

import { confirmBackupSetup, removeDevice, startBackupSetup } from "./actions";

const t = copy.security;
const m = copy.login.mfa;

function addedOn(value: string): string {
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP", easier to type by hand.
function grouped(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

export function DeviceManager({ devices, max }: { devices: { id: string; addedAt: string }[]; max: number }) {
  const [adding, setAdding] = useState(false);
  const canAdd = devices.length > 0 && devices.length < max;

  return (
    <div className="flex flex-col gap-4">
      {devices.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {devices.map((device, i) => (
            <DeviceRow key={device.id} device={device} index={i} onlyOne={devices.length <= 1} />
          ))}
        </ul>
      )}

      {devices.length >= max ? (
        <p className="text-xs text-muted-foreground">{t.max.replace("{max}", String(max))}</p>
      ) : null}

      {canAdd && !adding ? (
        <Button className="self-start" variant="outline" onClick={() => setAdding(true)}>
          <Smartphone className="mr-1.5 size-4" aria-hidden="true" />
          {t.add}
        </Button>
      ) : null}

      {adding ? <AddBackup onDone={() => setAdding(false)} /> : null}
    </div>
  );
}

function DeviceRow({ device, index, onlyOne }: { device: { id: string; addedAt: string }; index: number; onlyOne: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await removeDevice(device.id);
      if (result.ok) {
        toast.success(t.removed);
        router.refresh();
      } else {
        toast.error(result.message);
      }
      setConfirming(false);
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="size-4 text-approved-fg" aria-hidden="true" />
        <div className="flex flex-col">
          <span className="text-sm font-medium">{t.device.replace("{n}", String(index + 1))}</span>
          <span className="text-xs text-muted-foreground">{t.added.replace("{date}", addedOn(device.addedAt))}</span>
        </div>
      </div>
      {onlyOne ? (
        <span className="max-w-xs text-xs text-muted-foreground">{t.lastOne}</span>
      ) : confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{t.removeConfirm}</span>
          <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={pending}>
            {t.cancel}
          </Button>
          <Button size="sm" variant="destructive" onClick={remove} disabled={pending}>
            {pending ? t.removing : t.remove}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
          {t.remove}
        </Button>
      )}
    </li>
  );
}

function AddBackup({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupStart | null>(null);
  const [starting, startTransition] = useTransition();
  const [state, formAction, confirming] = useActionState(confirmBackupSetup, null);
  const ready = setup?.ok ? setup : null;

  useEffect(() => {
    if (state?.ok) {
      toast.success(t.addedOk);
      router.refresh();
      onDone();
    }
  }, [state, router, onDone]);

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{t.addTitle}</p>
        <p className="text-xs text-muted-foreground">{t.addHint}</p>
      </div>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
        <li>{m.steps.install}</li>
        <li>{m.steps.scan}</li>
        <li>{m.steps.enter}</li>
      </ol>
      <p className="flex items-start gap-2 rounded-md border border-amber-300/80 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {m.steps.notCamera}
      </p>

      {!ready ? (
        <div className="flex flex-wrap gap-2">
          <Button disabled={starting} onClick={() => startTransition(async () => setSetup(await startBackupSetup()))}>
            {starting ? <Spinner size="sm" className="mr-1.5" /> : <Smartphone className="mr-1.5 size-4" aria-hidden="true" />}
            {starting ? m.preparing : m.showQr}
          </Button>
          <Button variant="outline" onClick={onDone}>
            {t.cancel}
          </Button>
          {setup && !setup.ok ? (
            <p role="alert" className="w-full text-sm text-destructive">
              {setup.message}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns the QR as an inline SVG data URL; next/image would not help. */}
            <img src={ready.qrCode} alt={m.qrAlt} className="size-48 rounded-md border bg-white p-2" />
            <div className="w-full rounded-md bg-muted/50 p-3 text-xs">
              <p className="text-muted-foreground">{m.cantScan}</p>
              <p className="mt-1 font-mono text-sm font-semibold tracking-wider break-all select-all">{grouped(ready.secret)}</p>
            </div>
          </div>
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="factorId" value={ready.factorId} />
            <CodeInput id="mfa-backup-code" />
            {state && !state.ok ? (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={confirming}>
                {confirming ? <Spinner size="sm" className="mr-1.5" /> : <ShieldCheck className="mr-1.5 size-4" aria-hidden="true" />}
                {confirming ? m.confirming : m.confirm}
              </Button>
              <Button type="button" variant="outline" onClick={onDone}>
                {t.cancel}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
