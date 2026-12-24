import { describe, expect, it } from "vitest";

import { bucketDays, bucketKey, bucketWeeks, topShares, weekStart } from "@/lib/business-dashboard-contract";

describe("weekStart", () => {
  it("returns the Monday of the week", () => {
    expect(weekStart(new Date("2026-12-15T10:00:00Z"))).toBe("2026-12-14");
    expect(weekStart(new Date("2026-12-20T23:00:00Z"))).toBe("2026-12-14");
    expect(weekStart(new Date("2026-12-14T00:00:00Z"))).toBe("2026-12-14");
  });
});

describe("bucketWeeks", () => {
  const now = new Date("2026-12-15T12:00:00Z");

  it("always returns every week, oldest first, empty weeks as 0", () => {
    const weeks = bucketWeeks([], now, 3);
    expect(weeks).toEqual([
      { date: "2026-11-30", value: 0 },
      { date: "2026-12-07", value: 0 },
      { date: "2026-12-14", value: 0 },
    ]);
  });

  it("counts into the right week and ignores old, empty or bad dates", () => {
    const weeks = bucketWeeks(["2026-12-15T09:00:00Z", "2026-12-08T09:00:00Z", "2026-12-14T00:00:00Z", "2020-01-01T00:00:00Z", null, "nope"], now, 3);
    expect(weeks.map((w) => w.value)).toEqual([0, 1, 2]);
  });
});

describe("topShares", () => {
  it("sorts largest first and names missing values", () => {
    expect(topShares(["Vet", "Groomer", "Vet", null], 5, "Other", "Not set")).toEqual([
      { label: "Vet", count: 2 },
      { label: "Groomer", count: 1 },
      { label: "Not set", count: 1 },
    ]);
  });

  it("folds everything past the top into Other", () => {
    expect(topShares(["a", "a", "a", "b", "b", "c", "d"], 2, "Other", "Not set")).toEqual([
      { label: "a", count: 3 },
      { label: "b", count: 2 },
      { label: "Other", count: 2 },
    ]);
  });
});

describe("bucketKey", () => {
  it("keeps days, starts weeks on Monday and months on the 1st", () => {
    expect(bucketKey("2026-12-17", "day")).toBe("2026-12-17");
    expect(bucketKey("2026-12-17", "week")).toBe("2026-12-14");
    expect(bucketKey("2026-12-14", "week")).toBe("2026-12-14");
    expect(bucketKey("2026-12-17", "month")).toBe("2026-12-01");
  });
});

describe("bucketDays", () => {
  it("fills every day of the period, counting only days inside it", () => {
    const days = bucketDays(["2026-12-02", "2026-12-02", "2026-12-04", "2026-11-30", null], "2026-12-01", "2026-12-04", "day");
    expect(days).toEqual([
      { date: "2026-12-01", value: 0 },
      { date: "2026-12-02", value: 2 },
      { date: "2026-12-03", value: 0 },
      { date: "2026-12-04", value: 1 },
    ]);
  });

  it("groups by month across a year end", () => {
    const months = bucketDays(["2026-12-31", "2027-01-15", "2027-01-20"], "2026-11-10", "2027-01-31", "month");
    expect(months).toEqual([
      { date: "2026-11-01", value: 0 },
      { date: "2026-12-01", value: 1 },
      { date: "2027-01-01", value: 2 },
    ]);
  });

  it("groups by Monday-start weeks", () => {
    const weeks = bucketDays(["2026-12-15", "2026-12-20", "2026-12-21"], "2026-12-14", "2026-12-27", "week");
    expect(weeks).toEqual([
      { date: "2026-12-14", value: 2 },
      { date: "2026-12-21", value: 1 },
    ]);
  });
});
