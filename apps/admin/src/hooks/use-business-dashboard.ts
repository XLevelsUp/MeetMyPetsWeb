"use client";

import { useQuery } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import { businessDashboardSchema } from "@/lib/business-dashboard-contract";

// Same 60-second refresh as the rest of the Dashboard.
export function useBusinessDashboard() {
  return useQuery({
    queryKey: ["businesses", "dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/analytics/businesses");
      if (!res.ok) await throwApiError(res);
      return businessDashboardSchema.parse(await res.json());
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
