"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { throwApiError } from "@/lib/api-contract";
import {
  businessReviewSchema,
  nameChangesResponseSchema,
  reviewQueueResponseSchema,
  unlockedOwnerNameSchema,
  type ChangeEmailRequest,
  type CloseBusinessRequest,
  type PublicOwnerNameRequest,
  type ChangeRequestDecision,
  type DocumentDecisionRequest,
  type ReviewDecisionRequest,
  type ReviewQueueQuery,
} from "@/lib/business-review-contract";
import { queryToSearchParams } from "@/lib/contract-shared";

const BASE = "/api/v1/admin/business-verifications";

async function post(url: string, body: unknown): Promise<Response> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (!res.ok) await throwApiError(res);
  return res;
}

export function useReviewQueue(query: ReviewQueueQuery) {
  return useQuery({
    queryKey: ["business-review", "queue", query],
    queryFn: async () => {
      const res = await fetch(`${BASE}?${queryToSearchParams(query).toString()}`);
      if (!res.ok) await throwApiError(res);
      return reviewQueueResponseSchema.parse(await res.json());
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function useBusinessReview(id: string | null) {
  return useQuery({
    queryKey: ["business-review", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await fetch(`${BASE}/${id}`, { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return businessReviewSchema.parse(await res.json());
    },
  });
}

// Any decision changes the queue, the counts, the review and the directory, so all of them refetch.
function useRefresh() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: ["business-review"] }), client.invalidateQueries({ queryKey: ["businesses"] })]);
}

export function useDecideBusiness(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: ReviewDecisionRequest) => post(`${BASE}/${id}/decision`, input),
    onSuccess: refresh,
  });
}

export function useDecideDocument() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ documentId, input }: { documentId: string; input: DocumentDecisionRequest }) => post(`${BASE}/documents/${documentId}`, input),
    onSuccess: refresh,
  });
}

// One audit row per open, so it only runs when the reviewer asks.
export function useOpenBusinessDocument(documentId: string) {
  return useMutation({
    mutationFn: async (reason: string) => (await post(`${BASE}/documents/${documentId}/file`, { reason })).blob(),
  });
}

export function useDecideChangeRequest() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ requestId, input }: { requestId: string; input: ChangeRequestDecision }) => post(`${BASE}/change-requests/${requestId}`, input),
    onSuccess: refresh,
  });
}

// The directory, the review and the queue all show the email, so the shared refresh updates every one.
export function useChangeBusinessEmail(businessId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: ChangeEmailRequest) => post(`/api/v1/admin/businesses/${businessId}/email`, input),
    onSuccess: refresh,
  });
}

export function useCloseBusiness(businessId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: CloseBusinessRequest) => post(`/api/v1/admin/businesses/${businessId}/close`, input),
    onSuccess: refresh,
  });
}

export function useSetPublicOwnerName(businessId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: PublicOwnerNameRequest) => post(`/api/v1/admin/businesses/${businessId}/owner-public-name`, input),
    onSuccess: refresh,
  });
}

// Kept fresh while staff work, so a name sent in a minute ago shows up on its own.
export function useNameChanges() {
  return useQuery({
    queryKey: ["business-review", "name-changes"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/name-changes`, { cache: "no-store" });
      if (!res.ok) await throwApiError(res);
      return nameChangesResponseSchema.parse(await res.json());
    },
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
}

export function useDecideNameChange() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ requestId, input }: { requestId: string; input: ChangeRequestDecision }) => post(`${BASE}/name-changes/${requestId}`, input),
    onSuccess: refresh,
  });
}

export function useUnlockOwnerName(businessId: string) {
  return useMutation({
    mutationFn: async (reason: string) => unlockedOwnerNameSchema.parse(await (await post(`${BASE}/${businessId}/owner-name`, { reason })).json()),
  });
}
