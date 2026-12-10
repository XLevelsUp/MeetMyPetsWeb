"use client";

import { CategoryChart } from "@/components/dashboard/category-chart";
import { copy } from "@/config/admin";
import type { AnalyticsSummaryResponse } from "@/lib/api-contract";

const c = copy.dashboard.charts;

// Ordered data gets one hue, light (young) to dark (old); "Not given" is neutral grey so it never reads as an age.
// Indigo = people, the same meaning that hue carries on the Team messages screens.
const PEOPLE_RAMP = ["#c7d2fe", "#a5b4fc", "#818cf8", "#6366f1", "#4338ca", "#312e81"];
const UNKNOWN = "#94a3b8";

type AgeGroup = NonNullable<AnalyticsSummaryResponse["accountsByAgeGroup"]>[number];

function groupLabel(group: AgeGroup): string {
  if (group.key === "under18") return c.peopleAges.under18;
  if (group.key === "unknown") return c.peopleAges.unknown;
  if (group.maxAge === null) return `${group.minAge}+`;
  return `${group.minAge}–${group.maxAge}`;
}

export function PeopleAgeChart({
  data,
  groups,
}: {
  data: AnalyticsSummaryResponse["accountsByAge"];
  groups?: AnalyticsSummaryResponse["accountsByAgeGroup"];
}) {
  // Encrypted birth dates: bars follow the backend's 5-year birth groups, so every person sits in exactly one bar.
  if (groups) {
    const ramp = groups.filter((g) => g.key !== "unknown");
    return (
      <CategoryChart
        chartId="people-age"
        title={c.peopleAgeTitle}
        description={c.peopleAgeGroupDescription}
        unit={c.unitAccounts}
        defaultType="bar"
        items={groups.map((group) => ({
          label: groupLabel(group),
          count: group.count,
          color:
            group.key === "unknown"
              ? UNKNOWN
              : PEOPLE_RAMP[Math.min(PEOPLE_RAMP.length - 1, Math.floor((ramp.indexOf(group) * PEOPLE_RAMP.length) / Math.max(ramp.length, 1)))],
        }))}
      />
    );
  }

  return (
    <CategoryChart
      chartId="people-age"
      title={c.peopleAgeTitle}
      description={c.peopleAgeDescription}
      unit={c.unitAccounts}
      defaultType="bar"
      items={data.map((row, i) => ({
        label: c.peopleAges[row.key],
        count: row.count,
        color: row.key === "unknown" ? UNKNOWN : PEOPLE_RAMP[i % PEOPLE_RAMP.length],
      }))}
    />
  );
}
