import { describe, expect, it } from "vitest";

import { hoursByDay } from "@/components/businesses/business-format";
import { openingText } from "@/lib/opening-schedule";

const week = (days: number[], opensAt = "09:00", closesAt = "20:00") =>
  days.map((d, i) => ({ day: i + 1, open: d === 1, allDay: false, opensAt: d ? opensAt : null, closesAt: d ? closesAt : null }));

describe("openingText", () => {
  it("lists custom days from Sunday, or Every day", () => {
    expect(openingText("custom", week([1, 0, 1, 0, 0, 0, 1]))).toBe("Sun, Mon, Wed");
    expect(openingText("custom", week([1, 1, 1, 1, 1, 1, 1]))).toBe("Every day");
  });

  it("uses the choice's own words, worked out from the days when none is saved", () => {
    expect(openingText("weekdays", week([1, 1, 1, 1, 1, 0, 0]))).toBe("Monday to Friday");
    expect(openingText(null, week([1, 1, 1, 1, 1, 1, 0]))).toBe("Monday to Saturday");
  });
});

describe("hoursByDay", () => {
  it("never shows the stand-in times", () => {
    const rows = hoursByDay(week([0, 1, 1, 0, 0, 0, 0]), "custom");
    expect(rows.map((r) => r.value)).toEqual(["Closed", "Closed", "Open", "Open", "Closed", "Closed", "Closed"]);
    expect(rows[0].day).toBe("Sunday");
  });

  it("keeps the times that belong to Mornings and Evenings", () => {
    expect(hoursByDay(week([1, 1, 1, 1, 1, 1, 1], "06:00", "12:00"), "mornings")[0].value).toBe("06:00–12:00");
  });
});
