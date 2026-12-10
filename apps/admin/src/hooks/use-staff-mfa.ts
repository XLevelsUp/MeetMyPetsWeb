"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import { resetMfaResponseSchema, staffMfaResponseSchema } from "@/lib/staff-mfa-contract";

const KEY = ["settings", "staff-mfa"] as const;

export function useStaffMfa() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/staff-mfa", { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return staffMfaResponseSchema.parse(await res.json());
    },
    staleTime: 15_000,
  });
}

export function useResetStaffMfa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { userId: string; reason: string }) => {
      const res = await fetch(`/api/v1/admin/staff-mfa/${input.userId}/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: input.reason }),
      });
      if (!res.ok) await throwApiError(res);
      return resetMfaResponseSchema.parse(await res.json());
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
