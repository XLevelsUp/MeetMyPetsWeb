"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import { pageReportsResponseSchema, type PageReportsQuery, type ReportDecisionRequest } from "@/lib/business-reports-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

const BASE = "/api/v1/admin/business-reports";

export function usePageReports(query: PageReportsQuery) {
  return useQuery({
    queryKey: ["business-reports", query],
    queryFn: async () => {
      const res = await fetch(`${BASE}?${queryToSearchParams(query).toString()}`, { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return pageReportsResponseSchema.parse(await res.json());
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
}

export function useDecidePageReport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: ReportDecisionRequest }) => {
      const res = await fetch(`${BASE}/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), cache: "no-store" });
      if (!res.ok) await throwApiError(res);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["business-reports"] }),
  });
}
