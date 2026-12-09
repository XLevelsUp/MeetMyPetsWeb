import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real lock: with two-step login on, a password-only (aal1) session must be refused on every page and API.
const getUserMock = vi.fn();
const getClaimsMock = vi.fn();

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T,>(fn: T) => fn,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getUser: getUserMock, getClaims: getClaimsMock } })),
}));

import { requireRole, verifyPasswordSession, verifySession } from "@/lib/dal";

const adminUser = { data: { user: { id: "u1", email: "a@x.dev", app_metadata: { role: "moderator" } } }, error: null };
const claims = (aal: string) => ({ data: { claims: { aal } }, error: null });

describe("verifySession and two-step login", () => {
  beforeEach(() => {
    getUserMock.mockReset().mockResolvedValue(adminUser);
    getClaimsMock.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("switch off: a password-only admin is let in, as today", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    expect(await verifySession()).toMatchObject({ ok: true, role: "moderator" });
    expect(getClaimsMock).not.toHaveBeenCalled();
  });

  it("switch on: a password-only admin is refused with mfa_required", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    expect(await verifySession()).toMatchObject({ ok: false, reason: "mfa_required" });
    expect(await requireRole("moderator")).toMatchObject({ ok: false, reason: "mfa_required" });
  });

  it("switch on: an admin who entered the code is let in", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal2"));
    expect(await verifySession()).toMatchObject({ ok: true });
  });

  it("switch on: a missing assurance level counts as not done", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue({ data: null, error: { message: "bad token" } });
    expect(await verifySession()).toMatchObject({ ok: false, reason: "mfa_required" });
  });

  it("the two-step screens accept a password-only admin, but still refuse non-admins", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    expect(await verifyPasswordSession()).toMatchObject({ ok: true });
    getUserMock.mockResolvedValue({ data: { user: { id: "u2", app_metadata: {} } }, error: null });
    expect(await verifyPasswordSession()).toMatchObject({ ok: false, reason: "forbidden" });
  });
});
