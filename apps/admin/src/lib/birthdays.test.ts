import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/reference", () => ({ isSupabaseConfigured: () => true }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    throw new Error("the database must not be read");
  },
}));

import { isBirthdayOn, listBirthdays, resolveBirthdayDay, turningAge } from "@/lib/birthdays";
import { birthdayQuerySchema } from "@/lib/team-messages-contract";

describe("people's birthdays with encrypted birth dates", () => {
  it("refuses without reading any birth date", async () => {
    vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
    const result = await listBirthdays("people", "today");
    vi.unstubAllEnvs();
    expect(result).toMatchObject({ ok: false, reason: "unavailable", code: "birthdays_locked" });
  });
});

describe("resolveBirthdayDay", () => {
  it("uses the India date, not the UTC one", () => {
    // 20:00 UTC on 8 Dec is already 01:30 on 9 Dec in India.
    expect(resolveBirthdayDay("today", new Date("2026-12-08T20:00:00Z"))).toBe("2026-12-09");
    expect(resolveBirthdayDay("today", new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-08");
  });

  it("rolls tomorrow over month and year ends", () => {
    expect(resolveBirthdayDay("tomorrow", new Date("2026-12-31T06:00:00Z"))).toBe("2027-01-01");
    expect(resolveBirthdayDay("tomorrow", new Date("2026-02-28T06:00:00Z"))).toBe("2026-03-01");
  });

  it("passes an explicit date through", () => {
    expect(resolveBirthdayDay("2027-02-23")).toBe("2027-02-23");
  });
});

describe("isBirthdayOn", () => {
  it("matches day and month in any year", () => {
    expect(isBirthdayOn("2005-02-23", "2026-02-23")).toBe(true);
    expect(isBirthdayOn("2005-02-23", "2026-02-24")).toBe(false);
  });

  it("celebrates 29 February on 28 February only in non-leap years", () => {
    expect(isBirthdayOn("2004-02-29", "2027-02-28")).toBe(true);
    expect(isBirthdayOn("2004-02-29", "2028-02-28")).toBe(false);
    expect(isBirthdayOn("2004-02-29", "2028-02-29")).toBe(true);
  });
});

describe("turningAge", () => {
  it("is the year difference, and null for a date of birth after the day", () => {
    expect(turningAge("2005-02-23", "2026-02-23")).toBe(21);
    expect(turningAge("2026-12-09", "2026-12-09")).toBe(0);
    expect(turningAge("2030-01-01", "2026-12-09")).toBeNull();
  });
});

describe("birthdayQuerySchema", () => {
  it("accepts today, tomorrow and a date; anything else falls back to today", () => {
    expect(birthdayQuerySchema.parse({ kind: "pets", on: "tomorrow" })).toEqual({ kind: "pets", on: "tomorrow" });
    expect(birthdayQuerySchema.parse({ kind: "people", on: "2027-02-23" }).on).toBe("2027-02-23");
    expect(birthdayQuerySchema.parse({ kind: "cats", on: "next week" })).toEqual({ kind: "people", on: "today" });
  });
});
