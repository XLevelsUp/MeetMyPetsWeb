import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// certificate-file must be called with the staff member's own token, and its refusals must map to clear reasons.
const getSessionMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getSession: getSessionMock } })),
}));

import { isEncryptedDataOn, isValidUnlockReason, openCertificateFile, profileLocationColumns } from "@/lib/locked-data";

const fetchMock = vi.fn();
const CERT = "11111111-2222-3333-4444-555555555555";

describe("openCertificateFile", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://stg.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    getSessionMock.mockReset().mockResolvedValue({ data: { session: { access_token: "staff-token" } } });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("posts the certificate id and trimmed reason with the staff token and returns the file", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "application/pdf" } }));
    const result = await openCertificateFile(CERT, "  Reviewing this certificate  ");

    expect(result).toMatchObject({ ok: true, contentType: "application/pdf" });
    if (result.ok) expect(new Uint8Array(result.body)).toEqual(new Uint8Array([1, 2, 3]));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://stg.supabase.co/functions/v1/certificate-file");
    expect(init.headers).toMatchObject({ Authorization: "Bearer staff-token", apikey: "sb_publishable_x" });
    expect(JSON.parse(init.body)).toEqual({ certificate_id: CERT, reason: "Reviewing this certificate" });
  });

  it.each([
    [403, "forbidden", 403],
    [404, "not_found", 404],
    [401, "unauthenticated", 401],
    [400, "bad_request", 400],
    [500, "failed", 502],
    [502, "failed", 502],
  ])("maps backend %i to %s", async (status, reason, ourStatus) => {
    fetchMock.mockResolvedValue(Response.json({ error: "x" }, { status }));
    expect(await openCertificateFile(CERT, "Reviewing this certificate")).toMatchObject({ ok: false, reason, status: ourStatus });
  });

  it("does not call the backend without a session token", async () => {
    getSessionMock.mockResolvedValue({ data: { session: null } });
    expect(await openCertificateFile(CERT, "Reviewing this certificate")).toMatchObject({ ok: false, reason: "unauthenticated" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a network failure instead of throwing", async () => {
    fetchMock.mockRejectedValue(new Error("fetch failed"));
    expect(await openCertificateFile(CERT, "Reviewing this certificate")).toMatchObject({ ok: false, reason: "failed", status: 502 });
  });
});

describe("switch and reason rule", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is on only for the exact value true", () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "");
    expect(isEncryptedDataOn()).toBe(false);
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    expect(isEncryptedDataOn()).toBe(true);
  });

  it("reads the rounded location under the usual names when on, the exact one when off", () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    expect(profileLocationColumns()).toBe("account_id,country,state,city,latitude:latitude_approx,longitude:longitude_approx");
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "");
    expect(profileLocationColumns()).toBe("account_id,country,state,city,latitude,longitude");
  });

  it("needs 10 to 500 characters after trimming", () => {
    expect(isValidUnlockReason("   short   ")).toBe(false);
    expect(isValidUnlockReason("Reviewing!")).toBe(true);
    expect(isValidUnlockReason("x".repeat(501))).toBe(false);
    expect(isValidUnlockReason(42)).toBe(false);
  });
});
