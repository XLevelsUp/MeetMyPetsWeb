// Two-step login (TOTP, Supabase aal2) on/off switch. Server-side env only; OFF unless ADMIN_REQUIRE_MFA is exactly "true".
// While OFF the panel behaves as before and the /login/mfa screens are closed, so nothing is written to the shared Supabase Auth.

export function isMfaRequired(): boolean {
  return process.env.ADMIN_REQUIRE_MFA === "true";
}

// Supabase's assurance level: "aal1" = password only, "aal2" = password + authenticator code.
export function hasCompletedMfa(claims: { aal?: unknown } | null | undefined): boolean {
  return claims?.aal === "aal2";
}

// Shown in the authenticator app next to the codes.
export const MFA_ISSUER = "MeetMyPets Admin";

export const MFA_REQUIRED_MESSAGE = "Complete two-step login to continue.";
