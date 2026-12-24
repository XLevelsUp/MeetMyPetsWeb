import { describe, expect, it, vi } from "vitest";

import { makeSupabaseMock, type SupabaseMock, type TableResult } from "@/test/supabase-mock";

const holder = vi.hoisted(() => ({ admin: null as SupabaseMock | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => holder.admin }));
vi.mock("@/lib/supabase/reference", () => ({ isSupabaseConfigured: () => true }));

import { changeBusinessTrust, scoreRange, toTrust } from "@/lib/business-trust";
import { BUSINESS_TRUST_FILTERS, DEFAULT_BUSINESS_TRUST_QUERY } from "@/lib/business-trust-contract";
import { trustStatusFor, TRUST_STATUSES } from "@/lib/trust-constants";

const inRange = (score: number, f: (typeof BUSINESS_TRUST_FILTERS)[number]) => {
  const { over = -Infinity, upTo = Infinity } = scoreRange(f);
  return score > over && score <= upTo;
};
const row = (over: Record<string, unknown>) => ({ id: "b1", business_name: "Happy Paws", slug: "happy-paws", status: "verified", trust_score: 555, ...over });

describe("business trust", () => {
  it("opens on businesses that need review", () => {
    expect(DEFAULT_BUSINESS_TRUST_QUERY.status).toBe("review");
  });

  it("puts every score in the filter of its own status, and no other", () => {
    for (const score of [-80, 0, 1, 99, 100, 250, 251, 555, 2055]) {
      expect(TRUST_STATUSES.filter((s) => inRange(score, s)), String(score)).toEqual([trustStatusFor(score)]);
      expect(inRange(score, "review"), String(score)).toBe(trustStatusFor(score) !== "normal");
      expect(inRange(score, "all")).toBe(true);
    }
  });

  it("marks a temporary ban overdue once its review date has passed", () => {
    const b = row({ trust_score: 75, temporary_banned_at: "2026-12-01T00:00:00Z", temporary_ban_until: "2026-12-08T00:00:00Z" });
    expect(toTrust(b, Date.parse("2026-12-07T00:00:00Z")).reviewOverdue).toBe(false);
    expect(toTrust(b, Date.parse("2026-12-09T00:00:00Z")).reviewOverdue).toBe(true);
  });

  it("ignores ban dates left over after the score climbed back", () => {
    expect(toTrust(row({ trust_score: 300, temporary_banned_at: "2026-12-01T00:00:00Z", temporary_ban_until: "2026-12-08T00:00:00Z" }))).toMatchObject({ status: "normal", banStartedAt: null, reviewDueAt: null, reviewOverdue: false });
  });
});

describe("changeBusinessTrust", () => {
  const ID = "11111111-1111-1111-1111-111111111111";
  const actor = { userId: "99999999-9999-9999-9999-999999999999", email: "boss@meetmypets.dev", role: "super_admin" as const };
  const reason = "The reports were false.";
  const setup = (over: Record<string, unknown> = {}, more: Record<string, TableResult> = {}) => {
    const mock = makeSupabaseMock({ "business.businesses#select": { rows: [row({ id: ID, trust_score: 75, ...over })] }, "business.businesses#update": { rows: [{ id: ID }] }, "public.admin_audit_logs": {}, ...more });
    holder.admin = mock;
    return mock;
  };
  const update = (mock: SupabaseMock) => mock.calls.find((c) => c.op === "update");

  it("restores with exactly 555 and bans with 0, touching no other column", async () => {
    let mock = setup();
    expect(await changeBusinessTrust(ID, { action: "restore", reason }, actor)).toEqual({ ok: true });
    expect(update(mock)?.values).toEqual({ trust_score: 555 });
    expect(update(mock)?.filters).toContainEqual({ method: "eq", args: ["trust_score", 75] });
    mock = setup();
    expect(await changeBusinessTrust(ID, { action: "ban", reason }, actor)).toEqual({ ok: true });
    expect(update(mock)?.values).toEqual({ trust_score: 0 });
  });

  it("records who, why and the old score", async () => {
    const mock = setup();
    await changeBusinessTrust(ID, { action: "restore", reason }, actor);
    expect(mock.calls.find((c) => c.key === "public.admin_audit_logs")?.values).toMatchObject({ actor_id: actor.userId, action: "business.trust_restore", target_type: "business", target_id: ID, reason, metadata: { previousScore: 75, newScore: 555, previousStatus: "temporary_banned" } });
  });

  it("changes nothing when there is nothing to do", async () => {
    for (const [over, action] of [[{ trust_score: 555 }, "restore"], [{ trust_score: 0 }, "ban"], [{ deleted_at: "2026-12-01T00:00:00Z" }, "restore"]] as const) {
      const mock = setup(over);
      expect(await changeBusinessTrust(ID, { action, reason }, actor)).toMatchObject({ ok: false, status: 409 });
      expect(update(mock)).toBeUndefined();
    }
  });

  it("stops when the score changed meanwhile, and says so when only the audit log failed", async () => {
    let mock = setup({}, { "business.businesses#update": { rows: [] } });
    expect(await changeBusinessTrust(ID, { action: "ban", reason }, actor)).toMatchObject({ ok: false, status: 409 });
    expect(mock.calls.some((c) => c.key === "public.admin_audit_logs")).toBe(false);
    mock = setup({}, { "public.admin_audit_logs": { error: { message: "down" } } });
    expect(await changeBusinessTrust(ID, { action: "ban", reason }, actor)).toMatchObject({ ok: false, message: expect.stringContaining("was banned, but") });
  });
});
