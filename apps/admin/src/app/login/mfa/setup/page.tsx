import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { copy } from "@/config/admin";
import { verifyPasswordSession } from "@/lib/dal";
import { isMfaRequired } from "@/lib/mfa-switch";
import { createClient } from "@/lib/supabase/server";

import { MfaShell } from "../mfa-shell";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Set up two-step login" };

// Setup screen. Closed while the switch is off; only for a password-signed-in admin with no authenticator yet.
export default async function MfaSetupPage() {
  if (!isMfaRequired()) redirect("/");
  const session = await verifyPasswordSession();
  if (!session.ok) redirect("/login");

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if ((factors?.totp ?? []).length > 0) redirect("/login/mfa");

  return (
    <MfaShell title={copy.login.mfa.setupTitle} subtitle={copy.login.mfa.setupSubtitle}>
      <SetupForm />
    </MfaShell>
  );
}
