import { beforeEach, describe, expect, it, vi } from "vitest";

// Reset must only ever reach staff accounts, remove every authenticator, and write one mfa.reset row per device.
const admin = {
  listUsers: vi.fn(),
  getUserById: vi.fn(),
  mfa: { listFactors: vi.fn(), deleteFactor: vi.fn() },
};
const writeAuditLogMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ auth: { admin } }) }));
vi.mock("@/lib/supabase/reference", () => ({ isSupabaseConfigured: () => true }));
vi.mock("@/lib/audit", () => ({ writeAuditLog: (entry: unknown) => writeAuditLogMock(entry) }));

import { listStaffMfa, resetStaffMfa } from "@/lib/staff-mfa";

const ACTOR = { userId: "boss", email: "boss@x.dev", role: "super_admin" as const };
const STAFF_ID = "11111111-2222-3333-4444-555555555555";
const totp = (id: string, status = "verified") => ({ id, friendly_name: `name-${id}`, factor_type: "totp", status, created_at: "2026-12-01T00:00:00Z" });

describe("staff two-step login", () => {
  beforeEach(() => {
    Object.values(admin).forEach((fn) => typeof fn === "function" && fn.mockReset());
    admin.mfa.listFactors.mockReset();
    admin.mfa.deleteFactor.mockReset().mockResolvedValue({ error: null });
    writeAuditLogMock.mockReset().mockResolvedValue({ ok: true });
  });

  it("lists only staff, with their verified phones", async () => {
    admin.listUsers.mockResolvedValue({
      data: {
        users: [
          { id: "m", email: "mod@x.dev", app_metadata: { role: "moderator" }, factors: [totp("f1"), totp("half", "unverified")] },
          { id: "app", email: "user@x.dev", app_metadata: {}, factors: [totp("f2")] },
          { id: "s", email: "sup@x.dev", app_metadata: { role: "support" } },
        ],
      },
      error: null,
    });
    const result = await listStaffMfa();
    expect(result.ok && result.data.map((s) => [s.email, s.devices.length])).toEqual([
      ["mod@x.dev", 1],
      ["sup@x.dev", 0],
    ]);
  });

  it("refuses to touch an app user's account", async () => {
    admin.getUserById.mockResolvedValue({ data: { user: { id: STAFF_ID, app_metadata: {} } }, error: null });
    expect(await resetStaffMfa(ACTOR, STAFF_ID, "Lost phone, confirmed")).toMatchObject({ ok: false, reason: "not_staff" });
    expect(admin.mfa.deleteFactor).not.toHaveBeenCalled();
    expect(writeAuditLogMock).not.toHaveBeenCalled();
  });

  it("removes every phone and logs each as mfa.reset with the backend's fields", async () => {
    admin.getUserById.mockResolvedValue({ data: { user: { id: STAFF_ID, email: "mod@x.dev", app_metadata: { role: "moderator" } } }, error: null });
    admin.mfa.listFactors.mockResolvedValue({ data: { factors: [totp("p1"), totp("p2")] }, error: null });

    expect(await resetStaffMfa(ACTOR, STAFF_ID, "Lost phone, confirmed")).toEqual({ ok: true, data: { removed: 2 } });
    expect(admin.mfa.deleteFactor).toHaveBeenCalledWith({ id: "p1", userId: STAFF_ID });
    expect(admin.mfa.deleteFactor).toHaveBeenCalledWith({ id: "p2", userId: STAFF_ID });
    expect(writeAuditLogMock).toHaveBeenCalledTimes(2);
    expect(writeAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "mfa.reset",
        targetType: "account",
        targetId: STAFF_ID,
        reason: "Lost phone, confirmed",
        metadata: expect.objectContaining({ factor_id: "p1", factor_name: "name-p1" }),
      }),
    );
  });

  it("says so when there is nothing to reset", async () => {
    admin.getUserById.mockResolvedValue({ data: { user: { id: STAFF_ID, app_metadata: { role: "support" } } }, error: null });
    admin.mfa.listFactors.mockResolvedValue({ data: { factors: [] }, error: null });
    expect(await resetStaffMfa(ACTOR, STAFF_ID, "Lost phone, confirmed")).toMatchObject({ ok: false, reason: "nothing_to_reset" });
  });

  it("reports a reset whose audit row failed instead of hiding it", async () => {
    admin.getUserById.mockResolvedValue({ data: { user: { id: STAFF_ID, app_metadata: { role: "moderator" } } }, error: null });
    admin.mfa.listFactors.mockResolvedValue({ data: { factors: [totp("p1")] }, error: null });
    writeAuditLogMock.mockResolvedValue({ ok: false, message: "insert failed" });
    expect(await resetStaffMfa(ACTOR, STAFF_ID, "Lost phone, confirmed")).toMatchObject({ ok: false, reason: "unaudited" });
  });
});
