import { redirect } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { copy } from "@/config/admin";
import { verifySession } from "@/lib/dal";
import { isMfaRequired } from "@/lib/mfa-switch";
import { MAX_MFA_DEVICES } from "@/lib/staff-mfa-contract";
import { createClient } from "@/lib/supabase/server";

import { DeviceManager } from "./device-manager";

const t = copy.security;

// Each admin's own authenticator phones. Open to every role; the actions re-check everything server-side.
export default async function SecurityPage() {
  const session = await verifySession();
  if (!session.ok) redirect(session.reason === "mfa_required" ? "/login/mfa" : "/login");

  const required = isMfaRequired();
  let devices: { id: string; addedAt: string }[] = [];
  if (required) {
    const supabase = await createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    devices = (data?.totp ?? [])
      .map((f) => ({ id: f.id, addedAt: f.created_at }))
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  }

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.description}</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t.devicesHeading}</CardTitle>
          </CardHeader>
          <CardContent>
            {required ? (
              <DeviceManager devices={devices} max={MAX_MFA_DEVICES} />
            ) : (
              <p className="text-sm text-muted-foreground">{t.switchOff}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
