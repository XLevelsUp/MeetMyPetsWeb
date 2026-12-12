import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Unlock details must send exactly one certificate value with the AAD the backend expects, and only while the switch is on.
const requireRoleMock = vi.fn();
const refMock = vi.fn();
const fetchMock = vi.fn();
const getSessionMock = vi.fn();

vi.mock("@/lib/dal", () => ({ requireRole: (...args: unknown[]) => requireRoleMock(...args) }));
vi.mock("@/lib/verifications", () => ({ getCertificateDetailsRef: (id: string) => refMock(id) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getSession: getSessionMock } })),
}));

import { POST } from "./route";

const ID = "11111111-2222-3333-4444-555555555555";
const OWNER = "AAAAAAAA-0000-0000-0000-000000000001";
const PET = "BBBBBBBB-0000-0000-0000-000000000002";
const post = (body: unknown) =>
  POST(new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: ID }) });

describe("certificate details route", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://stg.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    getSessionMock.mockReset().mockResolvedValue({ data: { session: { access_token: "staff-token" } } });
    requireRoleMock.mockReset().mockResolvedValue({ ok: true, userId: "u", email: "m@x", role: "moderator" });
    refMock.mockReset().mockResolvedValue({
      ok: true,
      data: { petId: PET, certificateType: "vaccination", ownerAccountId: OWNER, detailsEnc: "v1:abc" },
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("asks admin-decrypt for the owner's certificate value and returns the readable fields", async () => {
    const text = JSON.stringify({ certificate_number: "VAC-1", veterinarian: "Dr Rao", clinic_name: "Paws", issued_by: "", notes: null });
    fetchMock.mockResolvedValue(Response.json({ results: { certificate_details: { text } } }));

    const res = await post({ reason: "Reviewing this certificate" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      certificateNumber: "VAC-1",
      issuedBy: null,
      veterinarian: "Dr Rao",
      clinicName: "Paws",
      notes: null,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://stg.supabase.co/functions/v1/admin-decrypt");
    expect(init.headers.Authorization).toBe("Bearer staff-token");
    expect(JSON.parse(init.body)).toEqual({
      target_type: "account",
      target_id: OWNER.toLowerCase(),
      reason: "Reviewing this certificate",
      values: [
        {
          name: "certificate_details",
          aad: `account:${OWNER.toLowerCase()}:certificate:${PET.toLowerCase()}:vaccination`,
          value: "v1:abc",
        },
      ],
    });
  });

  it("reports a value the backend could not unlock instead of showing blanks", async () => {
    fetchMock.mockResolvedValue(Response.json({ results: { certificate_details: { error: "cannot_decrypt" } } }));
    const res = await post({ reason: "Reviewing this certificate" });
    expect(res.status).toBe(502);
  });

  it("passes on a role refusal with a plain message", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "forbidden" }, { status: 403 }));
    const res = await post({ reason: "Reviewing this certificate" });
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("Your role can't unlock certificate details.");
  });

  it("does not call the backend when nothing is locked", async () => {
    refMock.mockResolvedValue({ ok: true, data: { petId: PET, certificateType: "vaccination", ownerAccountId: OWNER, detailsEnc: null } });
    expect((await post({ reason: "Reviewing this certificate" })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a short reason and stays closed while the switch is off", async () => {
    expect((await post({ reason: "short" })).status).toBe(400);
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "");
    expect((await post({ reason: "Reviewing this certificate" })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
