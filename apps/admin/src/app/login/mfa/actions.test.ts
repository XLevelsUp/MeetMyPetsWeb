import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The two-step server steps: closed while the switch is off, and only for a password-signed-in admin.
const verifyPasswordSessionMock = vi.fn();
const mfa = {
  listFactors: vi.fn(),
  unenroll: vi.fn().mockResolvedValue({ error: null }),
  enroll: vi.fn(),
  challengeAndVerify: vi.fn(),
};

vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("@/lib/dal", () => ({ verifyPasswordSession: () => verifyPasswordSessionMock() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({ auth: { mfa } })) }));

import { confirmTotpSetup, mfaErrorMessage, startTotpSetup, verifyTotpCode } from "@/app/login/mfa/actions";
import { copy } from "@/config/admin";

const t = copy.login.mfa;
const codeForm = (code: string, factorId?: string) => {
  const data = new FormData();
  data.set("code", code);
  if (factorId) data.set("factorId", factorId);
  return data;
};

describe("two-step server steps", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "true");
    verifyPasswordSessionMock.mockReset().mockResolvedValue({ ok: true, userId: "u1", email: "a@x.dev", role: "moderator" });
    Object.values(mfa).forEach((fn) => fn.mockClear());
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is closed while the switch is off: nothing reaches Supabase", async () => {
    vi.stubEnv("ADMIN_REQUIRE_MFA", "");
    await expect(startTotpSetup()).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    await expect(verifyTotpCode(null, codeForm("123456"))).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    expect(mfa.listFactors).not.toHaveBeenCalled();
    expect(mfa.enroll).not.toHaveBeenCalled();
  });

  it("sends someone who is not a signed-in admin back to the login page", async () => {
    verifyPasswordSessionMock.mockResolvedValue({ ok: false, reason: "forbidden", message: "no" });
    await expect(startTotpSetup()).rejects.toThrow(/^NEXT_REDIRECT \/login$/);
    expect(mfa.enroll).not.toHaveBeenCalled();
  });

  it("setup removes a half-finished earlier setup, then returns the QR and key", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [{ id: "old", factor_type: "totp", status: "unverified" }], totp: [] }, error: null });
    mfa.enroll.mockResolvedValue({ data: { id: "new", totp: { qr_code: "data:image/svg+xml;qr", secret: "ABCD", uri: "otpauth://x" } }, error: null });
    expect(await startTotpSetup()).toEqual({ ok: true, factorId: "new", qrCode: "data:image/svg+xml;qr", secret: "ABCD" });
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: "old" });
    expect(mfa.enroll).toHaveBeenCalledWith(expect.objectContaining({ factorType: "totp", issuer: "MeetMyPets Admin" }));
  });

  it("setup never creates a second authenticator for someone already set up", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [{ id: "f1" }], totp: [{ id: "f1" }] }, error: null });
    await expect(startTotpSetup()).rejects.toThrow(/^NEXT_REDIRECT \/login\/mfa$/);
    expect(mfa.enroll).not.toHaveBeenCalled();
  });

  it("rejects anything that is not 6 digits before asking Supabase", async () => {
    expect(await verifyTotpCode(null, codeForm("12ab56"))).toEqual({ ok: false, message: t.errors.format });
    expect(await confirmTotpSetup(null, codeForm("12345", "f1"))).toEqual({ ok: false, message: t.errors.format });
    expect(mfa.challengeAndVerify).not.toHaveBeenCalled();
  });

  it("a correct code opens the panel; a wrong one explains why", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [{ id: "f1" }], totp: [{ id: "f1" }] }, error: null });
    mfa.challengeAndVerify.mockResolvedValueOnce({ data: {}, error: { code: "mfa_verification_failed", status: 422 } });
    expect(await verifyTotpCode(null, codeForm("123 456"))).toEqual({ ok: false, message: t.errors.wrongCode });
    mfa.challengeAndVerify.mockResolvedValueOnce({ data: {}, error: null });
    await expect(verifyTotpCode(null, codeForm("123456"))).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    expect(mfa.challengeAndVerify).toHaveBeenLastCalledWith({ factorId: "f1", code: "123456" });
  });

  it("accepts a code from the backup phone too", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [], totp: [{ id: "phone1" }, { id: "phone2" }] }, error: null });
    mfa.challengeAndVerify
      .mockResolvedValueOnce({ data: {}, error: { code: "mfa_verification_failed", status: 422 } })
      .mockResolvedValueOnce({ data: {}, error: null });
    await expect(verifyTotpCode(null, codeForm("654321"))).rejects.toThrow(/^NEXT_REDIRECT \/$/);
    expect(mfa.challengeAndVerify).toHaveBeenLastCalledWith({ factorId: "phone2", code: "654321" });
  });

  it("stops at a rate limit instead of spending tries on the other phone", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [], totp: [{ id: "phone1" }, { id: "phone2" }] }, error: null });
    mfa.challengeAndVerify.mockResolvedValueOnce({ data: {}, error: { code: "over_request_rate_limit", status: 429 } });
    expect(await verifyTotpCode(null, codeForm("654321"))).toEqual({ ok: false, message: t.errors.tooMany });
    expect(mfa.challengeAndVerify).toHaveBeenCalledTimes(1);
  });

  it("explains rate limits and expired setups in plain words", async () => {
    expect(await mfaErrorMessage({ code: "over_request_rate_limit", status: 429 })).toBe(t.errors.tooMany);
    expect(await mfaErrorMessage({ code: "mfa_challenge_expired" })).toBe(t.errors.expiredSetup);
    expect(await mfaErrorMessage({ code: "something_else" })).toBe(t.errors.unknown);
  });
});
