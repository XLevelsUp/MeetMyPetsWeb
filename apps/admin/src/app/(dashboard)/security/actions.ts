"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { mfaErrorMessage, type MfaFormState, type SetupStart } from "@/app/login/mfa/actions";
import { copy } from "@/config/admin";
import { verifySession } from "@/lib/dal";
import { isMfaRequired, MFA_ISSUER } from "@/lib/mfa-switch";
import { MAX_MFA_DEVICES } from "@/lib/staff-mfa-contract";
import { createClient } from "@/lib/supabase/server";

// An admin's own authenticator phones: add a backup (max 2) or remove one, never the last. Needs a two-step session.

const t = copy.security;
const CODE_RE = /^\d{6}$/;

async function guard() {
  if (!isMfaRequired()) redirect("/security");
  const session = await verifySession();
  if (!session.ok) redirect(session.reason === "mfa_required" ? "/login/mfa" : "/login");
  return createClient();
}

// A unique, readable name per device: Supabase refuses two factors with the same friendly name.
function deviceName(): string {
  const day = new Date().toISOString().slice(0, 10);
  return `${MFA_ISSUER} · ${day} · ${Math.random().toString(36).slice(2, 6)}`;
}

export async function startBackupSetup(): Promise<SetupStart> {
  const supabase = await guard();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: await mfaErrorMessage(listError) };
  if ((factors?.totp ?? []).length >= MAX_MFA_DEVICES) {
    return { ok: false, message: t.errors.max.replace("{max}", String(MAX_MFA_DEVICES)) };
  }
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: deviceName(), issuer: MFA_ISSUER });
  if (error || !data) return { ok: false, message: await mfaErrorMessage(error) };
  return { ok: true, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmBackupSetup(_prev: MfaFormState | { ok: true }, formData: FormData): Promise<MfaFormState | { ok: true }> {
  const supabase = await guard();
  const code = String(formData.get("code") ?? "").replace(/\s+/g, "");
  const factorId = String(formData.get("factorId") ?? "");
  if (!CODE_RE.test(code)) return { ok: false, message: copy.login.mfa.errors.format };
  if (!factorId) return { ok: false, message: copy.login.mfa.errors.expiredSetup };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ok: false, message: await mfaErrorMessage(error) };
  revalidatePath("/security");
  return { ok: true };
}

export async function removeDevice(factorId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = await guard();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { ok: false, message: await mfaErrorMessage(listError) };
  const devices = factors?.totp ?? [];
  if (!devices.some((d) => d.id === factorId)) return { ok: false, message: copy.login.mfa.errors.unknown };
  // Never the last phone: that would lock the admin out until a super admin resets them.
  if (devices.length <= 1) return { ok: false, message: t.errors.lastOne };

  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return { ok: false, message: error.code === "insufficient_aal" ? t.errors.needCode : await mfaErrorMessage(error) };
  revalidatePath("/security");
  return { ok: true };
}
