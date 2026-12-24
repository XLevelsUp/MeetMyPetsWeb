"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import { copyBusinessSchema, copySaveResultSchema, type CopySaveRequest } from "@/lib/business-copy-contract";

const url = (id: string) => `/api/v1/admin/business-copy/${id}`;

export function useCopyBusiness(id: string | null) {
  return useQuery({
    queryKey: ["business-copy", id],
    enabled: Boolean(id),
    // New data starts a fresh draft, so nothing may reload behind staff who are still typing; opening a business always loads it anew.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
    queryFn: async () => {
      const res = await fetch(url(id!), { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return copyBusinessSchema.parse(await res.json());
    },
  });
}

// A save changes the page everywhere staff look at it, so the copy, review and directory data all refetch.
export function useSaveCopy(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: CopySaveRequest) => {
      const res = await fetch(url(id), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return copySaveResultSchema.parse(await res.json());
    },
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["business-copy", id] }),
        client.invalidateQueries({ queryKey: ["businesses"] }),
        client.invalidateQueries({ queryKey: ["business-review"] }),
      ]),
  });
}
