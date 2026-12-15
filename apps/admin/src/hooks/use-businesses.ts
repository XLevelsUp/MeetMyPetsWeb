"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { throwApiError } from "@/lib/api-contract";
import {
  businessCountsSchema,
  businessDetailSchema,
  businessesResponseSchema,
  businessFilterOptionsSchema,
  type BusinessesQuery,
} from "@/lib/business-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

// React Query hooks for the Business Directory; responses are zod-parsed against the contract.

async function fetchJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url);
  if (!res.ok) await throwApiError(res);
  return schema.parse(await res.json());
}

export function useBusinesses(query: BusinessesQuery) {
  return useQuery({
    queryKey: ["businesses", "list", query],
    queryFn: () => fetchJson(`/api/v1/admin/businesses?${queryToSearchParams(query).toString()}`, businessesResponseSchema),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function useBusinessCounts() {
  return useQuery({
    queryKey: ["businesses", "counts"],
    queryFn: () => fetchJson("/api/v1/admin/businesses/counts", businessCountsSchema),
    staleTime: 15_000,
  });
}

export function useBusinessFilterOptions() {
  return useQuery({
    queryKey: ["businesses", "filters"],
    queryFn: () => fetchJson("/api/v1/admin/businesses/filters", businessFilterOptionsSchema),
    staleTime: 5 * 60_000,
  });
}

export function useBusinessDetail(id: string) {
  return useQuery({
    queryKey: ["businesses", "detail", id],
    queryFn: () => fetchJson(`/api/v1/admin/businesses/${id}`, businessDetailSchema),
  });
}
