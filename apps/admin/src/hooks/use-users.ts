"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";

import { throwApiError } from "@/lib/api-contract";
import {
  accountDetailSchema,
  accountsResponseSchema,
  actionResponseSchema,
  petsResponseSchema,
  placeOptionsSchema,
  queryToSearchParams,
  speciesOptionsResponseSchema,
  type AccountActionRequest,
  type AccountsQuery,
  type PetActionRequest,
  type PetsQuery,
  unlockedPhoneSchema,
} from "@/lib/users-contract";

/**
 * React Query hooks for the moderation surface. Responses are zod-parsed
 * against the shared contract, so a drifting backend fails loudly here rather
 * than rendering a half-empty table.
 */

async function fetchJson<S extends z.ZodType>(url: string, schema: S): Promise<z.infer<S>> {
  const res = await fetch(url);
  if (!res.ok) {
    await throwApiError(res);
  }
  return schema.parse(await res.json());
}

async function postJson<S extends z.ZodType>(
  url: string,
  body: unknown,
  schema: S,
): Promise<z.infer<S>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    await throwApiError(res);
  }
  return schema.parse(await res.json());
}

/**
 * Every field, including the defaults — the request URL is not user-facing, and
 * being explicit means the query key and the request agree exactly. The address
 * bar gets the trimmed version (`queryToSearchParams` with defaults).
 */
function toSearchParams(query: AccountsQuery | PetsQuery): string {
  return queryToSearchParams(query).toString();
}

export function useAccounts(query: AccountsQuery) {
  return useQuery({
    queryKey: ["users", "accounts", query],
    queryFn: () => fetchJson(`/api/v1/admin/users?${toSearchParams(query)}`, accountsResponseSchema),
    // Keeps the previous page on screen while the next one loads, so paging
    // doesn't flash an empty table.
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function usePets(query: PetsQuery) {
  return useQuery({
    queryKey: ["users", "pets", query],
    queryFn: () => fetchJson(`/api/v1/admin/pets?${toSearchParams(query)}`, petsResponseSchema),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

/**
 * Species for the pets filter. Cached hard — the taxonomy changes about as
 * often as someone opens the settings screen, and this drives a dropdown.
 */
export function useSpeciesOptions() {
  return useQuery({
    queryKey: ["users", "species-options"],
    queryFn: () =>
      fetchJson("/api/v1/admin/reference/species", speciesOptionsResponseSchema),
    staleTime: 5 * 60_000,
  });
}

// State/district options with counts; locations move slowly, so a few minutes' cache is fine.
export function usePlaceOptions() {
  return useQuery({
    queryKey: ["users", "place-options"],
    queryFn: () => fetchJson("/api/v1/admin/reference/places", placeOptionsSchema),
    staleTime: 5 * 60_000,
  });
}

export function useAccountDetail(id: string) {
  return useQuery({
    queryKey: ["users", "account", id],
    queryFn: () => fetchJson(`/api/v1/admin/users/${id}`, accountDetailSchema),
    staleTime: 15_000,
  });
}

// Each call writes one audit row on the backend, so it runs only when asked.
export function useUnlockPhone(accountId: string) {
  return useMutation({
    // The number lives only in the field's own state; don't keep a copy in the mutation cache.
    gcTime: 0,
    mutationFn: async (reason: string) => {
      const res = await fetch(`/api/v1/admin/users/${accountId}/phone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
        cache: "no-store",
      });
      if (!res.ok) {
        await throwApiError(res);
      }
      return unlockedPhoneSchema.parse(await res.json());
    },
  });
}

/** Invalidates every moderation query so lists and detail agree again. */
function useInvalidateModeration() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["users"] });
}

export function useAccountAction(accountId: string) {
  const invalidate = useInvalidateModeration();
  return useMutation({
    mutationFn: (body: AccountActionRequest) =>
      postJson(`/api/v1/admin/users/${accountId}/actions`, body, actionResponseSchema),
    onSuccess: invalidate,
  });
}

export function usePetAction(petId: string) {
  const invalidate = useInvalidateModeration();
  return useMutation({
    mutationFn: (body: PetActionRequest) =>
      postJson(`/api/v1/admin/pets/${petId}/actions`, body, actionResponseSchema),
    onSuccess: invalidate,
  });
}
