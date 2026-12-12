"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { copy } from "@/config/admin";
import { throwApiError } from "@/lib/api-contract";
import { revalidationSchema } from "@/lib/blog-contract";
import {
  fundraiserListResponseSchema,
  fundraiserMutationResponseSchema,
  fundraiserSchema,
  videoUploadRequestSchema,
  videoUploadResponseSchema,
  type FundraiserAction,
  type FundraiserMutationResponse,
  type FundraiserSaveBody,
} from "@/lib/fundraiser-contract";

const BASE = "/api/v1/admin/fundraisers";
const text = copy.fundraisers.toast;

async function request(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, init);
  if (!res.ok) await throwApiError(res);
  return res.json();
}

function postJson(url: string, body: unknown) {
  return request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function useFundraisers() {
  return useQuery({
    queryKey: ["fundraisers", "list"],
    queryFn: async () => fundraiserListResponseSchema.parse(await request(BASE)).items,
    staleTime: 15_000,
  });
}

export function useFundraiser(id: string | null) {
  return useQuery({
    queryKey: ["fundraisers", "one", id],
    queryFn: async () => fundraiserSchema.parse(await request(`${BASE}/${id}`)),
    enabled: Boolean(id),
    // The editor seeds its form once; a background refetch must not look like fresh data mid-edit.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

// A failed website refresh is a warning with a retry, never a silent success.
export function reportFundraiserRevalidation(result: FundraiserMutationResponse, success: string) {
  const { status, message } = result.revalidation;
  if (status === "failed" || status === "unconfigured") {
    toast.warning(text.stale.replace("{reason}", message ?? ""), {
      duration: 20_000,
      action: { label: text.retry, onClick: () => void retryRevalidation() },
    });
    return;
  }
  toast.success(success);
}

async function retryRevalidation() {
  try {
    const result = revalidationSchema.parse(await postJson(`${BASE}/revalidate`, {}));
    if (result.status === "ok") toast.success(text.refreshed);
    else toast.error(result.message ?? text.stale.replace("{reason}", ""));
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Refresh failed.");
  }
}

function useFundraiserMutation<TInput>(fn: (input: TInput) => Promise<FundraiserMutationResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["fundraisers", "list"] });
      void queryClient.invalidateQueries({ queryKey: ["fundraisers", "one", result.id] });
    },
  });
}

export function useSaveFundraiser() {
  return useFundraiserMutation(async ({ id, ...body }: FundraiserSaveBody & { id: string | null }) =>
    fundraiserMutationResponseSchema.parse(await postJson(id ? `${BASE}/${id}` : BASE, body)),
  );
}

// Asks the admin for a signed link, then PUTs the file straight to storage with progress (0–100).
export async function uploadFundraiserVideo(file: File, onProgress: (pct: number) => void): Promise<string> {
  const request_ = videoUploadRequestSchema.safeParse({ contentType: file.type, size: file.size });
  if (!request_.success) throw new Error(request_.error.issues[0]?.message ?? "Invalid video.");

  const { uploadUrl, publicUrl } = videoUploadResponseSchema.parse(await postJson(`${BASE}/video-upload`, request_.data));

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status}). ${xhr.responseText.slice(0, 160)}`));
    xhr.onerror = () => reject(new Error("Upload failed — check your connection and try again."));
    xhr.send(file);
  });
  return publicUrl;
}

export function useFundraiserAction() {
  return useFundraiserMutation(
    async ({ id, action, reason }: { id: string; action: FundraiserAction; reason?: string }) =>
      fundraiserMutationResponseSchema.parse(await postJson(`${BASE}/${id}/actions`, { action, reason })),
  );
}
