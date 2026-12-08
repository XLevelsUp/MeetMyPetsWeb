import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { findInactive, type InactiveAccountRow } from "@/lib/inactive-people";
import { inactiveQuerySchema } from "@/lib/team-messages-contract";

const NOW = new Date("2026-12-10T12:00:00Z");

function account(id: string, over: Partial<InactiveAccountRow> = {}): InactiveAccountRow {
  return {
    id,
    display_name: id,
    email: `${id}@x.dev`,
    phone_number: null,
    status: "active",
    created_at: "2026-10-01T00:00:00Z",
    last_login_at: null,
    deleted_at: null,
    ...over,
  };
}

describe("findInactive", () => {
  it("uses the latest of sign-in, app use on any device, and sign-up", () => {
    const people = findInactive(
      [
        // Signed in 9 days ago but opened the app yesterday on a phone: active.
        account("phoneUser", { last_login_at: "2026-12-01T10:00:00Z" }),
        // Signed in 9 days ago, nothing since: inactive for 7+.
        account("quiet", { last_login_at: "2026-12-01T10:00:00Z" }),
        // Joined 2 days ago and never came back: not yet 7 days.
        account("newcomer", { created_at: "2026-12-08T10:00:00Z" }),
        // Joined in October and never signed in again: inactive.
        account("neverBack"),
      ],
      [
        { account_id: "phoneUser", last_active_at: "2026-12-09T20:00:00Z" },
        { account_id: "phoneUser", last_active_at: "2026-11-01T00:00:00Z" },
        { account_id: "quiet", last_active_at: null },
      ],
      7,
      NOW,
    );
    // Longest inactive first.
    expect(people.map((p) => p.id)).toEqual(["neverBack", "quiet"]);
    expect(people[1]).toMatchObject({ name: "quiet", email: "quiet@x.dev", lastActiveAt: "2026-12-01T10:00:00Z" });
  });

  it("treats exactly N days ago as inactive, and a minute less as active", () => {
    const people = findInactive(
      [
        account("exact", { last_login_at: "2026-12-07T12:00:00Z" }),
        account("almost", { last_login_at: "2026-12-07T12:01:00Z" }),
      ],
      [],
      3,
      NOW,
    );
    expect(people.map((p) => p.id)).toEqual(["exact"]);
  });

  it("skips deleted and archived accounts, which cannot receive messages", () => {
    const people = findInactive(
      [
        account("gone", { deleted_at: "2026-11-01T00:00:00Z" }),
        account("archived", { status: "archived" }),
        account("noStatus", { status: null }),
      ],
      [],
      7,
      NOW,
    );
    expect(people.map((p) => p.id)).toEqual(["noStatus"]);
  });

  it("only accepts a sensible number of days", () => {
    expect(inactiveQuerySchema.parse({ days: "3" }).days).toBe(3);
    expect(inactiveQuerySchema.parse({ days: "0" }).days).toBe(7);
    expect(inactiveQuerySchema.parse({ days: "abc" }).days).toBe(7);
    expect(inactiveQuerySchema.parse({ days: "9999" }).days).toBe(7);
  });
});
