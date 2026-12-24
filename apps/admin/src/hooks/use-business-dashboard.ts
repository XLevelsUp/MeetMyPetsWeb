"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { throwApiError, type AnalyticsRangeQuery } from "@/lib/api-contract";
import { businessDashboardSchema } from "@/lib/business-dashboard-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

// Same period, time zone and 60-second refresh as the Pet app's cards; the previous period stays on screen while the next loads.
export function useBusinessDashboard(range: AnalyticsRangeQuery, tz: string | null) {
  const params = queryToSearchParams(range);
  if (tz) params.set("tz", tz);
  const search = params.toString();
  return useQuery({
    queryKey: ["businesses", "dashboard", range, tz],
    queryFn: async () => {
      const res = await fetch(`/api/v1/admin/analytics/businesses?${search}`);
      if (!res.ok) await throwApiError(res);
      return businessDashboardSchema.parse(await res.json());
    },
    enabled: tz !== null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
