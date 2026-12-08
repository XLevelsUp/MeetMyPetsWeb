"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import {
  analyticsSummarySchema,
  analyticsTimeseriesSchema,
  locationBreakdownSchema,
  throwApiError,
  type AnalyticsRangeQuery,
} from "@/lib/api-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

/**
 * React Query hooks for the analytics endpoints. Responses are zod-parsed
 * against the shared contract — a drifting backend fails loudly here, not
 * as NaN cards.
 */

async function fetchJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url);

  if (!res.ok) {
    await throwApiError(res);
  }

  return schema.parse(await res.json());
}

/**
 * `keepPreviousData` on both: changing the range must hold the previous render
 * rather than flashing a skeleton and collapsing the page height. The charts
 * dim while `isFetching` instead — see `metric-grid.tsx`.
 */
// `tz` is the viewer's zone so days start at their midnight; null (before hydration) holds the query.
function rangeSearch(range: AnalyticsRangeQuery, tz: string | null): string {
  const params = queryToSearchParams(range);
  if (tz) params.set("tz", tz);
  return params.toString();
}

export function useAnalyticsSummary(range: AnalyticsRangeQuery, tz: string | null) {
  const search = rangeSearch(range, tz);
  return useQuery({
    queryKey: ["analytics", "summary", range, tz],
    queryFn: () => fetchJson(`/api/v1/admin/analytics/summary?${search}`, analyticsSummarySchema),
    enabled: tz !== null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

// Locations move slowly and ignore the range, so this refetches far less often than the cards.
export function useLocationBreakdown() {
  return useQuery({
    queryKey: ["analytics", "locations"],
    queryFn: () => fetchJson("/api/v1/admin/analytics/locations", locationBreakdownSchema),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useAnalyticsTimeseries(range: AnalyticsRangeQuery, tz: string | null) {
  const search = rangeSearch(range, tz);
  return useQuery({
    queryKey: ["analytics", "timeseries", range, tz],
    queryFn: () =>
      fetchJson(`/api/v1/admin/analytics/timeseries?${search}`, analyticsTimeseriesSchema),
    enabled: tz !== null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
