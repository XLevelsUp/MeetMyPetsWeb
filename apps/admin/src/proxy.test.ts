import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The front gate: with two-step login on, password-only sessions go to the code screen (pages) or get 403 (APIs).
const getClaimsMock = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({ auth: { getClaims: getClaimsMock } })),
}));

import { config, proxy } from "@/proxy";

const req = (path: string) => new NextRequest(new URL(path, "http://admin.test"));
const claims = (aal: string) => ({ data: { claims: { sub: "u1", aal } }, error: null });

describe("proxy and two-step login", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk");
    getClaimsMock.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("switch off: password-only sessions pass through, as today", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    const res = await proxy(req("/users"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("switch on: a password-only page visit is sent to the code screen", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    const res = await proxy(req("/users?page=2"));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login/mfa");
  });

  it("switch on: a password-only API call gets 403 mfa_required, no data", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal1"));
    const res = await proxy(req("/api/v1/admin/users"));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "mfa_required" });
  });

  it("switch on: a session that entered the code passes", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    getClaimsMock.mockResolvedValue(claims("aal2"));
    const res = await proxy(req("/users"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("never runs on the login screens or the website's public routes", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/login")).toBe(false);
    expect(matcher.test("/login/mfa")).toBe(false);
    expect(matcher.test("/login/mfa/setup")).toBe(false);
    expect(matcher.test("/api/public/leaderboard")).toBe(false);
    expect(matcher.test("/users")).toBe(true);
  });
});
