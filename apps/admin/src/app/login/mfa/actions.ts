"use server";

import { redirect } from "next/navigation";

import { copy } from "@/config/admin";
import { verifyPasswordSession } from "@/lib/dal";
import { isMfaRequired, MFA_ISSUER } from "@/lib/mfa-switch";
import { createClient } from "@/lib/supabase/server";

// Server steps for the two-step login screens. Closed while the switch is off, so nothing reaches the shared Supabase Auth.

const t = copy.login.mfa;

export type MfaFormState = { ok: false; message: string } | null;

export type SetupStart =
  | { ok: true; factorId: string; qrCode: string; secret: string }
  | { ok: false; message: string };

const CODE_RE = /^\d{6}$/;

// Supabase error codes → words an admin understands.
export async function mfaErrorMessage(error: { code?: string; status?: number } | null | undefined): Promise<string> {
  if (!error) return t.errors.unknown;
  if (error.code === "mfa_verification_failed" || error.code === "mfa_verification_rejected") return t.errors.wrongCode;
  if (error.code === "over_request_rate_limit" || error.status === 429) return t.errors.tooMany;
  if (error.code === "mfa_challenge_expired" || error.code === "mfa_factor_not_found") return t.errors.expiredSetup;
  return t.errors.unknown;
}

// Every step re-checks: switch on, and a password-signed-in admin. Otherwise back to the login page.
async function guard() {
  if (!isMfaRequired()) redirect("/");
  const session = await verifyPasswordSession();
  if (!session.ok) redirect("/login");
  return createClient();
}

function codeFrom(formData: FormData): string {
  return String(formData.get("code") ?? "").replace(/\s+/g, "");
}

// Creates a fresh authenticator secret; any half-finished earlier setup is removed first.
export async function startTotpSetup(): Promise<SetupStart> {
  const supabase = await guard();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: await mfaErrorMessage(listError) };
  if ((factors?.totp ?? []).length > 0) redirect("/login/mfa");

  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: MFA_ISSUER,
    issuer: MFA_ISSUER,
  });
  if (error || !data) return { ok: false, message: await mfaErrorMessage(error) };
  return { ok: true, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

// First code after scanning: proves the app is set up, and upgrades this login to two-step (aal2).
export async function confirmTotpSetup(_prev: MfaFormState, formData: FormData): Promise<MfaFormState> {
  const supabase = await guard();
  const code = codeFrom(formData);
  const factorId = String(formData.get("factorId") ?? "");
  if (!CODE_RE.test(code)) return { ok: false, message: t.errors.format };
  if (!factorId) return { ok: false, message: t.errors.expiredSetup };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ok: false, message: await mfaErrorMessage(error) };
  redirect("/");
}

// Every later sign-in: check the code against the admin's set-up authenticator.
export async function verifyTotpCode(_prev: MfaFormState, formData: FormData): Promise<MfaFormState> {
  const supabase = await guard();
  const code = codeFrom(formData);
  if (!CODE_RE.test(code)) return { ok: false, message: t.errors.format };

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: await mfaErrorMessage(listError) };
  const devices = factors?.totp ?? [];
  if (devices.length === 0) redirect("/login/mfa/setup");

  // With a backup phone the code may come from either device, so try each until one accepts it.
  let lastError: { code?: string; status?: number } | null = null;
  for (const device of devices) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: device.id, code });
    if (!error) redirect("/");
    lastError = error;
    if (error.code !== "mfa_verification_failed") break;
  }
  return { ok: false, message: await mfaErrorMessage(lastError) };
}
