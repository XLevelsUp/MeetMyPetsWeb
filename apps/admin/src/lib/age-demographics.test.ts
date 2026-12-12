import { describe, expect, it } from "vitest";

import {
  ageInYears,
  birthGroupKey,
  countByBirthGroup,
  countByBucket,
  PERSON_AGE_BUCKETS,
  personAgeBucket,
  personDobs,
} from "@/lib/age-demographics";

const now = new Date(2026, 10, 24);

describe("birth groups (encrypted birth dates)", () => {
  const p = (birth_year_group: number | string | null, is_18_plus: boolean | null = true) => ({
    account_id: "a",
    birth_year_group,
    is_18_plus,
  });

  it("turns a 5-year birth group into the backend's age range", () => {
    // Backend example: 1990 = born 1990–1994 = aged 31–36 in 2026.
    expect(birthGroupKey(p(1990), now)).toEqual({ key: "31-36", minAge: 31, maxAge: 36 });
    expect(birthGroupKey(p("2000"), now)).toEqual({ key: "21-26", minAge: 21, maxAge: 26 });
  });

  it("uses is_18_plus for the exact under-18 line", () => {
    expect(birthGroupKey(p(2010, false), now).key).toBe("under18");
    // Born 2005–09 is 16–21; an adult in that group is shown as 18–21.
    expect(birthGroupKey(p(2005, true), now)).toEqual({ key: "18-21", minAge: 18, maxAge: 21 });
    expect(birthGroupKey(p(2015, null), now).key).toBe("under18");
  });

  it("folds the oldest groups together and keeps missing data apart", () => {
    expect(birthGroupKey(p(1960), now)).toEqual({ key: "oldest", minAge: 56, maxAge: null });
    expect(birthGroupKey(p(null), now).key).toBe("unknown");
    expect(birthGroupKey(undefined, now).key).toBe("unknown");
  });

  it("counts every live account once, youngest first, Under 18 and Not given always shown", () => {
    const accounts = ["a", "b", "c", "d", "gone"].map((id) => ({ id, deleted_at: id === "gone" ? "2026-01-01" : null }));
    const result = countByBirthGroup(
      accounts,
      [
        { account_id: "a", birth_year_group: 1990, is_18_plus: true },
        { account_id: "b", birth_year_group: 2000, is_18_plus: true },
        { account_id: "c", birth_year_group: 1990, is_18_plus: true },
        { account_id: "gone", birth_year_group: 1990, is_18_plus: true },
      ],
      now,
    );
    expect(result.map((g) => [g.key, g.count])).toEqual([
      ["under18", 0],
      ["21-26", 1],
      ["31-36", 2],
      ["unknown", 1],
    ]);
  });
});

describe("ageInYears", () => {
  it("counts whole years and respects the birthday", () => {
    expect(ageInYears("2002-11-24", now)).toBe(24);
    expect(ageInYears("2002-11-25", now)).toBe(23);
    expect(ageInYears("2026-06-01", now)).toBe(0);
  });

  it("treats missing, malformed, future and absurd dates as unknown", () => {
    expect(ageInYears(null, now)).toBeNull();
    expect(ageInYears("not a date", now)).toBeNull();
    expect(ageInYears("2027-01-01", now)).toBeNull();
    expect(ageInYears("1850-01-01", now)).toBeNull();
  });
});

describe("buckets", () => {
  it("puts people in the right band at each edge", () => {
    expect([16, 18, 24, 25, 34, 35, 44, 45, 54, 55, 84].map(personAgeBucket)).toEqual([
      "under18", "18to24", "18to24", "25to34", "25to34", "35to44", "35to44", "45to54", "45to54", "55plus", "55plus",
    ]);
  });

  it("returns every band in order, zeros included", () => {
    const result = countByBucket(PERSON_AGE_BUCKETS, ["2012-01-01", null, "1960-01-01"], personAgeBucket, now);
    expect(result.map((r) => r.key)).toEqual([...PERSON_AGE_BUCKETS]);
    expect(result.find((r) => r.key === "under18")?.count).toBe(1);
    expect(result.find((r) => r.key === "55plus")?.count).toBe(1);
    expect(result.find((r) => r.key === "unknown")?.count).toBe(1);
    expect(result.find((r) => r.key === "35to44")?.count).toBe(0);
  });
});

describe("personDobs", () => {
  it("counts every live account once, deleted ones not at all, missing profiles as unknown", () => {
    const dobs = personDobs(
      [
        { id: "a", deleted_at: null },
        { id: "b", deleted_at: null },
        { id: "c", deleted_at: "2026-01-01" },
      ],
      [
        { account_id: "a", date_of_birth: "1990-05-05" },
        { account_id: "c", date_of_birth: "1980-05-05" },
      ],
    );
    expect(dobs).toEqual(["1990-05-05", null]);
    const total = countByBucket(PERSON_AGE_BUCKETS, dobs, personAgeBucket, now).reduce((s, r) => s + r.count, 0);
    expect(total).toBe(2);
  });
});
