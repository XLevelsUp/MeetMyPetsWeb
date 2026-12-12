import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { copy } from "@/config/admin";
import { verifyPasswordSession } from "@/lib/dal";
import { isMfaRequired } from "@/lib/mfa-switch";
import { createClient } from "@/lib/supabase/server";

import { MfaShell } from "./mfa-shell";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Two-step login" };

// Code screen. Closed while the switch is off; needs a password-signed-in admin who already set up an authenticator.
export default async function MfaVerifyPage() {
  if (!isMfaRequired()) redirect("/");
  const session = await verifyPasswordSession();
  if (!session.ok) redirect("/login");

  const supabase = await createClient();
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.currentLevel === "aal2") redirect("/");
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if ((factors?.totp ?? []).length === 0) redirect("/login/mfa/setup");

  return (
    <MfaShell title={copy.login.mfa.verifyTitle} subtitle={copy.login.mfa.verifySubtitle}>
      <VerifyForm />
    </MfaShell>
  );
}
