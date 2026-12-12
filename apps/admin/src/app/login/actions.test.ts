import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Admins and app users share one Supabase Auth: signing out here must never end their mobile-app session.
const signOutMock = vi.fn().mockResolvedValue({ error: null });
const signInMock = vi.fn();
const listFactorsMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { signOut: signOutMock, signInWithPassword: signInMock, mfa: { listFactors: listFactorsMock } },
  })),
}));

import { signIn, signOut } from "@/app/login/actions";

function form(email: string, password: string): FormData {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
}

const admin = { data: { user: { app_metadata: { role: "moderator" } } }, error: null };

describe("admin sign-out scope", () => {
  beforeEach(() => {
    signOutMock.mockClear();
    signInMock.mockReset();
  });

  it("signs out of this browser only when an admin clicks Sign out", async () => {
    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(signOutMock).toHaveBeenCalledWith({ scope: "local" });
  });

  it("turns away a non-admin without signing them out of the app", async () => {
    signInMock.mockResolvedValue({ data: { user: { app_metadata: {} } }, error: null });
    const result = await signIn(null, form("someone@example.com", "secret"));
    expect(result).toMatchObject({ ok: false, reason: "not-admin" });
    expect(signOutMock).toHaveBeenCalledWith({ scope: "local" });
  });

  it("never signs out an admin who signs in", async () => {
    signInMock.mockResolvedValue(admin);
    await expect(signIn(null, form("admin@example.com", "secret"))).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    expect(signOutMock).not.toHaveBeenCalled();
  });
});

describe("where an admin goes after the password", () => {
  beforeEach(() => {
    signInMock.mockReset().mockResolvedValue(admin);
    listFactorsMock.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("switch off: straight into the panel, no two-step lookup", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "");
    await expect(signIn(null, form("admin@example.com", "secret"))).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    expect(listFactorsMock).not.toHaveBeenCalled();
  });

  it("switch on, no authenticator yet: the setup screen", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    listFactorsMock.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    await expect(signIn(null, form("admin@example.com", "secret"))).rejects.toThrow(/^NEXT_REDIRECT \/login\/mfa\/setup$/);
  });

  it("switch on, authenticator set up: the code screen", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    listFactorsMock.mockResolvedValue({ data: { all: [{ id: "f1" }], totp: [{ id: "f1" }] }, error: null });
    await expect(signIn(null, form("admin@example.com", "secret"))).rejects.toThrow(/^NEXT_REDIRECT \/login\/mfa$/);
  });
});
