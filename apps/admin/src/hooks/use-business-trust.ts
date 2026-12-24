"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import { businessTrustDetailSchema, businessTrustResponseSchema, type BusinessTrustAction, type BusinessTrustQuery } from "@/lib/business-trust-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

const BASE = "/api/v1/admin/business-trust";

export function useBusinessTrustList(query: BusinessTrustQuery) {
  return useQuery({
    queryKey: ["business-trust", query],
    queryFn: async () => {
      const res = await fetch(`${BASE}?${queryToSearchParams(query).toString()}`, { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return businessTrustResponseSchema.parse(await res.json());
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
}

// Loaded only when a reviewer opens the history.
export function useBusinessTrustDetail(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["business-trust", "detail", id],
    queryFn: async () => {
      const res = await fetch(`${BASE}/${id}`, { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return businessTrustDetailSchema.parse(await res.json());
    },
    enabled,
  });
}

export function useChangeBusinessTrust(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: BusinessTrustAction) => {
      const res = await fetch(`${BASE}/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), cache: "no-store" });
      if (!res.ok) await throwApiError(res);
    },
    // Also after a failure: the score may have changed even when saving the audit log did not work.
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: ["business-trust"] }), client.invalidateQueries({ queryKey: ["businesses"] })]),
  });
}
