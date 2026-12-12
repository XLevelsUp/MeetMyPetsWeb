"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import type { RejectionReason } from "@/lib/certificate-constants";
import { queryToSearchParams } from "@/lib/contract-shared";
import {
  certificateActionResponseSchema,
  certificatesResponseSchema,
  documentResponseSchema,
  unlockedDetailsSchema,
  type CertificatesQuery,
} from "@/lib/verifications-contract";

/** React Query hook for the certificate queue. Responses are zod-parsed. */
export function useCertificates(query: CertificatesQuery) {
  return useQuery({
    queryKey: ["verifications", query],
    queryFn: async () => {
      // Derived from the query object rather than hand-listed, so a new sort
      // or filter cannot be silently left out of the request.
      const params = queryToSearchParams(query);

      const res = await fetch(`/api/v1/admin/verifications?${params.toString()}`);
      if (!res.ok) {
        await throwApiError(res);
      }
      return certificatesResponseSchema.parse(await res.json());
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

/**
 * Mints a signed document URL for one certificate.
 *
 * `staleTime`/`gcTime` sit below the URL's own 300s TTL so React Query can
 * never hand back a cached link that has already expired — a stale URL renders
 * as a broken pane, which is worse than a refetch.
 */
export function useCertificateDocument(certificateId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["verifications", "document", certificateId],
    queryFn: async () => {
      const res = await fetch(`/api/v1/admin/verifications/${certificateId}/document`);
      if (!res.ok) {
        await throwApiError(res);
      }
      return documentResponseSchema.parse(await res.json());
    },
    enabled: Boolean(certificateId) && enabled,
    staleTime: 240_000,
    gcTime: 240_000,
    retry: false,
  });
}

// Each call writes one audit row on the backend, so it is a mutation the reviewer triggers, never a cached query.
export function useUnlockCertificateFile(certificateId: string) {
  return useMutation({
    mutationFn: async (reason: string) => {
      const res = await fetch(`/api/v1/admin/verifications/${certificateId}/document`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
        cache: "no-store",
      });
      if (!res.ok) {
        await throwApiError(res);
      }
      return res.blob();
    },
  });
}

// Same rule as the file: one audit row per unlock, so it only runs when the reviewer asks.
export function useUnlockCertificateDetails(certificateId: string) {
  return useMutation({
    mutationFn: async (reason: string) => {
      const res = await fetch(`/api/v1/admin/verifications/${certificateId}/details`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
        cache: "no-store",
      });
      if (!res.ok) {
        await throwApiError(res);
      }
      return unlockedDetailsSchema.parse(await res.json());
    },
  });
}

/**
 * Approve or reject. Invalidates the queue and the dashboard metrics.
 *
 * No optimistic update: an approval moves the backend's trust engine, so the
 * UI should reflect what the server actually did rather than what we assumed.
 */
export function useDecideCertificate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      decision: "approve" | "reject";
      reason: string;
      rejectionReason?: RejectionReason;
    }) => {
      const body =
        input.decision === "approve"
          ? { decision: "approve", reason: input.reason }
          : {
              decision: "reject",
              reason: input.reason,
              rejectionReason: input.rejectionReason,
            };

      const res = await fetch(`/api/v1/admin/verifications/${input.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        await throwApiError(res);
      }
      return certificateActionResponseSchema.parse(await res.json());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["verifications"] });
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
  });
}
