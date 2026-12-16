import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Unlock phone: super admin or moderator, the phone alone with its AAD, and the country code put back in front.
const requireRoleMock = vi.fn();
const refMock = vi.fn();
const fetchMock = vi.fn();
const getSessionMock = vi.fn();

vi.mock("@/lib/dal", () => ({ requireRole: (...args: unknown[]) => requireRoleMock(...args) }));
vi.mock("@/lib/users", () => ({
  getPhoneRef: (id: string) => refMock(id),
  combinePhone: (code: string | null, number: string | null) => (number ? (code ? `${code} ${number}` : number) : null),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getSession: getSessionMock } })),
}));

import { POST } from "./route";

const ID = "AAAAAAAA-0000-0000-0000-000000000001";
const post = (body: unknown) =>
  POST(new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: ID }) });

describe("unlock phone route", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://stg.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    getSessionMock.mockReset().mockResolvedValue({ data: { session: { access_token: "staff-token" } } });
    requireRoleMock.mockReset().mockResolvedValue({ ok: true, userId: "u", email: "s@x", role: "super_admin" });
    refMock.mockReset().mockResolvedValue({ ok: true, data: { countryCode: "+91", phoneEnc: "v1:abc" } });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is limited to super admins and moderators", async () => {
    fetchMock.mockResolvedValue(Response.json({ results: { phone_number: { text: "1" } } }));
    await post({ reason: "Contacting this person" });
    expect(requireRoleMock).toHaveBeenCalledWith("super_admin", "moderator");
  });

  it("lets a moderator unlock, still sending the phone alone", async () => {
    requireRoleMock.mockResolvedValue({ ok: true, userId: "m", email: "m@x", role: "moderator" });
    fetchMock.mockResolvedValue(Response.json({ results: { phone_number: { text: "9876543210" } } }));

    const res = await post({ reason: "Calling about a report (content report #1a2b3c4d)" });

    expect(requireRoleMock).toHaveBeenCalledWith("super_admin", "moderator");
    expect(await res.json()).toEqual({ phone: "+91 9876543210" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).values.map((v: { name: string }) => v.name)).toEqual(["phone_number"]);
  });

  it("shows the plain no-access message when the backend refuses", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "forbidden" }, { status: 403 }));
    const res = await post({ reason: "Contacting this person" });
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("You don't have access to this.");
  });

  it("unlocks the phone with its AAD and returns it with the country code", async () => {
    fetchMock.mockResolvedValue(Response.json({ results: { phone_number: { text: "9876543210" } } }));
    const res = await post({ reason: "Contacting this person" });

    expect(await res.json()).toEqual({ phone: "+91 9876543210" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      target_type: "account",
      target_id: ID.toLowerCase(),
      reason: "Contacting this person",
      values: [{ name: "phone_number", aad: `account:${ID.toLowerCase()}:phone_number`, value: "v1:abc" }],
    });
  });

  it("a role without access is refused before the backend is called", async () => {
    requireRoleMock.mockResolvedValue({ ok: false, reason: "forbidden", message: "no" });
    const res = await post({ reason: "Contacting this person" });
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("You don't have access to this.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says so when there is no phone, without calling the backend", async () => {
    refMock.mockResolvedValue({ ok: true, data: { countryCode: null, phoneEnc: null } });
    expect((await post({ reason: "Contacting this person" })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a value the backend could not unlock", async () => {
    fetchMock.mockResolvedValue(Response.json({ results: { phone_number: { error: "cannot_decrypt" } } }));
    expect((await post({ reason: "Contacting this person" })).status).toBe(502);
  });
});
