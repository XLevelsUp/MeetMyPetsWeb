import "server-only";

import { writeAuditLog } from "@/lib/audit";
import { isAdminRole, type AdminRole } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import type { StaffMember } from "@/lib/staff-mfa-contract";

// Staff two-step login, read and reset with the service key; only staff accounts (an admin role) are ever touched.

const PER_PAGE = 1000;

export type StaffMfaResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "unconfigured" | "not_found" | "not_staff" | "nothing_to_reset" | "failed" | "unaudited"; message: string };

type AuthFactor = { id: string; friendly_name?: string | null; factor_type: string; status: string; created_at: string };
type AuthUser = { id: string; email?: string | null; app_metadata?: { role?: unknown } | null; factors?: AuthFactor[] | null; last_sign_in_at?: string | null };

function verifiedTotp(user: AuthUser): AuthFactor[] {
  return (user.factors ?? []).filter((f) => f.factor_type === "totp" && f.status === "verified");
}

export function toStaffMember(user: AuthUser): StaffMember | null {
  const role = user.app_metadata?.role;
  if (!isAdminRole(role)) return null;
  const devices = verifiedTotp(user);
  return {
    userId: user.id,
    email: user.email ?? null,
    role,
    lastSignInAt: user.last_sign_in_at ?? null,
    devices: devices.map((f) => ({ id: f.id, name: f.friendly_name ?? null, addedAt: f.created_at })),
  };
}

// Pages through the login system's users; staff are few, but the app's users share the same list.
export async function listStaffMfa(): Promise<StaffMfaResult<StaffMember[]>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  try {
    const auth = createAdminClient().auth.admin;
    const staff: StaffMember[] = [];
    for (let page = 1; ; page += 1) {
      const { data, error } = await auth.listUsers({ page, perPage: PER_PAGE });
      if (error) throw new Error(`auth.listUsers: ${error.message}`);
      const users = (data?.users ?? []) as AuthUser[];
      for (const user of users) {
        const member = toStaffMember(user);
        if (member) staff.push(member);
      }
      if (users.length < PER_PAGE) break;
    }
    staff.sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
    return { ok: true, data: staff };
  } catch (error) {
    return { ok: false, reason: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}

type Actor = { userId: string; email: string; role: AdminRole };

// Removes every authenticator of one staff member; they set up a new one at their next sign-in. One audit row per device.
export async function resetStaffMfa(actor: Actor, userId: string, reason: string): Promise<StaffMfaResult<{ removed: number }>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  try {
    const auth = createAdminClient().auth.admin;
    const { data, error } = await auth.getUserById(userId);
    if (error || !data?.user) return { ok: false, reason: "not_found", message: "No account with that id." };
    const user = data.user as AuthUser;
    // Never reaches an app user's account, even with a hand-made request.
    if (!isAdminRole(user.app_metadata?.role)) return { ok: false, reason: "not_staff", message: "This account is not staff." };

    const { data: listed, error: listError } = await auth.mfa.listFactors({ userId });
    if (listError) throw new Error(`auth.mfa.listFactors: ${listError.message}`);
    const factors = ((listed?.factors ?? []) as AuthFactor[]).filter((f) => f.factor_type === "totp");
    if (factors.length === 0) return { ok: false, reason: "nothing_to_reset", message: "Two-step login is not set up for this account." };

    let unaudited = false;
    for (const factor of factors) {
      const { error: deleteError } = await auth.mfa.deleteFactor({ id: factor.id, userId });
      if (deleteError) throw new Error(`auth.mfa.deleteFactor: ${deleteError.message}`);
      const audit = await writeAuditLog({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "mfa.reset",
        targetType: "account",
        targetId: userId,
        reason,
        metadata: { factor_id: factor.id, factor_name: factor.friendly_name ?? null, staff_email: user.email ?? null },
      });
      if (!audit.ok) unaudited = true;
    }
    if (unaudited) {
      return { ok: false, reason: "unaudited", message: "Two-step login was reset, but the audit row could not be written." };
    }
    return { ok: true, data: { removed: factors.length } };
  } catch (error) {
    return { ok: false, reason: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}
