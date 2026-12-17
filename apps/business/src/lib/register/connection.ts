import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

import { forgetSession } from "@/lib/register/save";
import { browserClient } from "@/lib/supabase/browser";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

// Sign-in is real once Supabase is set. The captcha is optional: off on Staging until the backend sends the site key.
export const AUTH_CONNECTED = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const CAPTCHA_ON = Boolean(TURNSTILE_SITE_KEY);

// Saving needs a signed-in owner, so it switches on together with sign-in (business-backend.md §3–§8).
export const SAVING_CONNECTED = AUTH_CONNECTED;

// Preview only: the finished registration kept in this browser, so the owner's website can be shown before saving exists.
export const PREVIEW_KEY = "petspots-preview-business";

export type EmailCheck =
  | { status: "new" }
  | { status: "existing" }
  | { status: "invalid" }
  | { status: "captcha" }
  | { status: "rate_limited"; retryAfter: number }
  | { status: "error" };

// Backend contract: POST business-email-check { email, turnstile_token } → { status: "new" | "existing" } or an error code.
export async function checkEmail(email: string, turnstileToken: string): Promise<EmailCheck> {
  if (!AUTH_CONNECTED) {
    await new Promise((r) => setTimeout(r, 400));
    return { status: "new" };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/business-email-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      // Captcha off (Staging): the backend accepts any token until it switches the check on.
      body: JSON.stringify({ email, turnstile_token: turnstileToken || "captcha-off" }),
    });
    const body = (await res.json().catch(() => ({}))) as { status?: string; error?: string; retry_after?: number };
    if (res.ok && (body.status === "new" || body.status === "existing")) return { status: body.status };
    if (res.status === 400) return { status: "invalid" };
    // Only a 403 that names the captcha is a robot-check failure; any other refusal is logged and shown as a plain error.
    if (res.status === 403 && /captcha|turnstile/i.test(body.error ?? "")) {
      console.error(`[business-email-check] HTTP 403 ${body.error}`);
      return { status: "captcha" };
    }
    if (res.status === 429) return { status: "rate_limited", retryAfter: Math.max(1, Number(body.retry_after) || 60) };
    // Kept in the console (no email in it) so a "went wrong on our side" can be traced to the backend's answer.
    console.error(`[business-email-check] HTTP ${res.status}${body.error ? ` ${body.error}` : ""}`);
    return { status: "error" };
  } catch (error) {
    console.error("[business-email-check] request failed:", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
}

// New emails only: Supabase emails a 6-digit code and creates the account; display_name is the owner's name in the app.
export async function sendEmailCode(email: string, displayName: string): Promise<"sent" | "rate_limited" | "error"> {
  if (!AUTH_CONNECTED) {
    await new Promise((r) => setTimeout(r, 500));
    return "sent";
  }
  const name = displayName.trim();
  const { error } = await browserClient().auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: name ? { display_name: name } : undefined } });
  if (!error) return "sent";
  return error.status === 429 ? "rate_limited" : "error";
}

export async function verifyEmailCode(email: string, code: string): Promise<boolean> {
  if (!AUTH_CONNECTED) {
    await new Promise((r) => setTimeout(r, 500));
    return /^\d{6}$/.test(code);
  }
  // The backend sends new accounts the sign-up code ("signup"); "email" covers an account that already existed unconfirmed.
  const auth = browserClient().auth;
  const first = await auth.verifyOtp({ email, token: code, type: "signup" });
  if (!first.error) return true;
  const second = await auth.verifyOtp({ email, token: code, type: "email" });
  return !second.error;
}

// Google sign-in leaves the page and comes back to `returnPath`; the browser client finishes the sign-in on arrival.
export async function signInWithGoogle(returnPath: string): Promise<"redirecting" | "not_ready" | "error"> {
  if (!AUTH_CONNECTED) return "not_ready";
  const { error } = await browserClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}${returnPath}` },
  });
  return error ? "error" : "redirecting";
}

// The verified email of whoever is signed in on this browser, or null.
export async function signedInEmail(): Promise<string | null> {
  if (!AUTH_CONNECTED) return null;
  const { data } = await browserClient().auth.getSession();
  const user = data.session?.user;
  return user?.email && user.email_confirmed_at ? user.email : null;
}

// Calls back whenever someone signs in on this tab (e.g. the Google return finishing after the page loaded).
export function onSignedIn(callback: (email: string) => void): () => void {
  if (!AUTH_CONNECTED) return () => {};
  const { data } = browserClient().auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
    const user = session?.user;
    if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && user?.email && user.email_confirmed_at) callback(user.email);
  });
  return () => data.subscription.unsubscribe();
}

// Supabase puts a failed Google sign-in in the address (?error_description=… or #error_description=…).
export function signInErrorFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const message = query.get("error_description") ?? hash.get("error_description") ?? query.get("error") ?? hash.get("error");
  return message ? message.replace(/\+/g, " ") : null;
}

export async function signOut(): Promise<void> {
  forgetSession();
  if (!AUTH_CONNECTED) return;
  await browserClient().auth.signOut({ scope: "local" });
}
