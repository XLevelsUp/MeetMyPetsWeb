import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Switch off must keep today's signed links; switch on must never sign, and must pass the unlocked file straight through.
const requireRoleMock = vi.fn();
const refMock = vi.fn();
const signMock = vi.fn();
const openMock = vi.fn();

vi.mock("@/lib/dal", () => ({ requireRole: (...args: unknown[]) => requireRoleMock(...args) }));
vi.mock("@/lib/verifications", () => ({ getCertificateDocumentRef: (id: string) => refMock(id) }));
vi.mock("@/lib/storage", () => ({ signDocument: (...args: unknown[]) => signMock(...args) }));
vi.mock("@/lib/locked-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/locked-data")>()),
  openCertificateFile: (...args: unknown[]) => openMock(...args),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { GET, POST } from "./route";

const ID = "11111111-2222-3333-4444-555555555555";
const ctx = { params: Promise.resolve({ id: ID }) };
const post = (body: unknown) =>
  POST(new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: ID }) });

describe("certificate document route", () => {
  beforeEach(() => {
    requireRoleMock.mockReset().mockResolvedValue({ ok: true, userId: "u", email: "m@x", role: "moderator" });
    refMock.mockReset().mockResolvedValue({ ok: true, data: { filePath: "a/b.jpg.enc", mimeType: "image/jpeg" } });
    signMock.mockReset().mockResolvedValue({ ok: true, data: { url: "https://signed", mimeType: "image/jpeg", expiresInSeconds: 300 } });
    openMock.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("switch off: GET returns a signed link as today", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "");
    const res = await GET(new Request("http://x"), ctx);
    expect(await res.json()).toMatchObject({ url: "https://signed" });
  });

  it("switch on: GET says locked and never signs", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    const res = await GET(new Request("http://x"), { params: Promise.resolve({ id: ID }) });
    expect(await res.json()).toEqual({ locked: true, mimeType: "image/jpeg" });
    expect(signMock).not.toHaveBeenCalled();
  });

  it("switch on: POST with a reason streams the file with no-store", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    openMock.mockResolvedValue({ ok: true, body: new Uint8Array([7, 8]).buffer, contentType: "image/png" });
    const res = await post({ reason: "Reviewing this certificate" });

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([7, 8]));
    expect(openMock).toHaveBeenCalledWith(ID, "Reviewing this certificate");
  });

  it("POST refuses a short reason without calling the backend", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    const res = await post({ reason: "short" });
    expect(res.status).toBe(400);
    expect(openMock).not.toHaveBeenCalled();
  });

  it("POST is closed while the switch is off", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "");
    expect((await post({ reason: "Reviewing this certificate" })).status).toBe(400);
    expect(openMock).not.toHaveBeenCalled();
  });

  it("POST shows a plain message when the backend refuses the role", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    openMock.mockResolvedValue({ ok: false, reason: "forbidden", status: 403, detail: "role_not_allowed" });
    const res = await post({ reason: "Reviewing this certificate" });
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("Your role can't open certificate documents.");
  });

  it("support role is stopped before the backend is called", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    requireRoleMock.mockResolvedValue({ ok: false, reason: "forbidden", message: "no" });
    expect((await post({ reason: "Reviewing this certificate" })).status).toBe(403);
    expect(openMock).not.toHaveBeenCalled();
  });
});
