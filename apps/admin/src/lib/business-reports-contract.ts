import { z } from "zod";

import { listQuerySchema, paginated, SORT_DIRECTIONS } from "@/lib/contract-shared";

// Business Content Reports: what visitors sent from "Report this page" (business.page_reports).

export const PAGE_REPORT_REASONS = ["wrong_information", "fake_or_scam", "offensive_content", "animal_welfare", "closed_or_moved", "other"] as const;
export const REPORT_DECISIONS = ["reviewed", "actioned", "dismissed"] as const;
export type ReportDecision = (typeof REPORT_DECISIONS)[number];
export const REPORT_FILTERS = ["pending", ...REPORT_DECISIONS, "all"] as const;
export const PAGE_REPORT_SORTS = ["created_at", "reason", "status"] as const;

export const pageReportSchema = z.object({
  id: z.string(),
  businessId: z.string(),
  businessName: z.string().nullable(),
  businessSlug: z.string().nullable(),
  businessLogoUrl: z.string().nullable(),
  businessStatus: z.string().nullable(),
  businessClosed: z.boolean(),
  reason: z.string(),
  details: z.string().nullable(),
  reporterAccountId: z.string().nullable(),
  status: z.string(),
  staffNote: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string().nullable(),
  // Other reports about the same page still waiting, so staff see a pattern.
  sameBusinessPending: z.number().int(),
});
export type PageReport = z.infer<typeof pageReportSchema>;

export const pageReportsResponseSchema = paginated(pageReportSchema);
export type PageReportsResponse = z.infer<typeof pageReportsResponseSchema>;

export const pageReportsQuerySchema = listQuerySchema.extend({
  status: z.enum(REPORT_FILTERS).catch("pending"),
  reason: z.enum(["all", ...PAGE_REPORT_REASONS]).catch("all"),
  sort: z.enum(PAGE_REPORT_SORTS).catch("created_at"),
  // Oldest first, so the report that has waited longest is on top.
  dir: z.enum(SORT_DIRECTIONS).catch("asc"),
});
export type PageReportsQuery = z.infer<typeof pageReportsQuerySchema>;
export const DEFAULT_PAGE_REPORTS_QUERY: PageReportsQuery = pageReportsQuerySchema.parse({});

// A note is required for "actioned" and "dismissed" so the audit log says what happened.
export const reportDecisionSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("reviewed"), note: z.string().trim().max(500).optional() }),
  z.object({ status: z.literal("actioned"), note: z.string().trim().min(10, "Say what you did, at least 10 characters.").max(500) }),
  z.object({ status: z.literal("dismissed"), note: z.string().trim().min(10, "Say why, at least 10 characters.").max(500) }),
]);
export type ReportDecisionRequest = z.infer<typeof reportDecisionSchema>;
