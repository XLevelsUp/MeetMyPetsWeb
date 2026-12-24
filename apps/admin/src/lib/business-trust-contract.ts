import { z } from "zod";

import { listQuerySchema, paginated, reasonSchema } from "@/lib/contract-shared";
import { TRUST_STATUSES } from "@/lib/trust-constants";

// Business Trust Review: the backend's automatic score for a business. Staff only, never sent to the PetSpots website or the app.

// "review" is every business the backend has warned or banned.
export const BUSINESS_TRUST_FILTERS = ["review", ...TRUST_STATUSES, "all"] as const;
export type BusinessTrustFilter = (typeof BUSINESS_TRUST_FILTERS)[number];

export const businessTrustSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  slug: z.string().nullable(),
  logoUrl: z.string().nullable(),
  businessStatus: z.string().nullable(),
  closed: z.boolean(),
  score: z.number().int(),
  status: z.enum(TRUST_STATUSES),
  // The owner has closed the warning in the app, so the app shows them "normal".
  warningAcknowledged: z.boolean(),
  banStartedAt: z.string().nullable(),
  reviewDueAt: z.string().nullable(),
  reviewOverdue: z.boolean(),
});
export type BusinessTrust = z.infer<typeof businessTrustSchema>;

export const businessTrustResponseSchema = paginated(businessTrustSchema);
export type BusinessTrustResponse = z.infer<typeof businessTrustResponseSchema>;

export const businessTrustQuerySchema = listQuerySchema.extend({ status: z.enum(BUSINESS_TRUST_FILTERS).catch("review") });
export type BusinessTrustQuery = z.infer<typeof businessTrustQuerySchema>;
export const DEFAULT_BUSINESS_TRUST_QUERY: BusinessTrustQuery = businessTrustQuerySchema.parse({});

export const businessTrustEventSchema = z.object({
  id: z.string(),
  reason: z.string(),
  delta: z.number().int(),
  petName: z.string().nullable(),
  createdAt: z.string(),
});
export type BusinessTrustEvent = z.infer<typeof businessTrustEventSchema>;

export const businessTrustDetailSchema = z.object({
  business: businessTrustSchema,
  // Null while the backend doesn't let the admin panel read business.trust_events.
  events: z.array(businessTrustEventSchema).nullable(),
  // Whether the signed-in person may restore or ban; the route checks it again.
  canChange: z.boolean(),
});
export type BusinessTrustDetail = z.infer<typeof businessTrustDetailSchema>;

export const businessTrustActionSchema = z.object({ action: z.enum(["restore", "ban"]), reason: reasonSchema });
export type BusinessTrustAction = z.infer<typeof businessTrustActionSchema>;
