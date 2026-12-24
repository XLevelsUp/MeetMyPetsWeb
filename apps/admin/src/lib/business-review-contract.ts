import { z } from "zod";

import { listQuerySchema, paginated, reasonSchema } from "@/lib/contract-shared";

// Typed contract for Business Verification: the review queue, one business's review, and staff decisions.

export const REVIEW_STATUS_FILTERS = ["under_review", "change_requests", "name_changes", "changes_needed", "verified", "suspended", "all"] as const;
export type ReviewStatusFilter = (typeof REVIEW_STATUS_FILTERS)[number];

export const DOCUMENT_TYPES = ["storefront_photo", "pan_or_id_proof", "category_licence", "business_proof"] as const;

const docCountsSchema = z.object({ pending: z.number().int(), accepted: z.number().int(), rejected: z.number().int() });

export const reviewQueueItemSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  slug: z.string().nullable(),
  logoUrl: z.string().nullable(),
  category: z.string().nullable(),
  city: z.string().nullable(),
  status: z.string().nullable(),
  submittedAt: z.string().nullable(),
  documents: docCountsSchema,
  // Sent back to the owner before and submitted again.
  resubmitted: z.boolean(),
  hasChangeRequest: z.boolean(),
});
export type ReviewQueueItem = z.infer<typeof reviewQueueItemSchema>;

export const reviewCountsSchema = z.object({
  underReview: z.number().int(),
  changeRequests: z.number().int(),
  overdue: z.number().int(),
  changesNeeded: z.number().int(),
  verified: z.number().int(),
  suspended: z.number().int(),
});
export type ReviewCounts = z.infer<typeof reviewCountsSchema>;

export const reviewQueueResponseSchema = paginated(reviewQueueItemSchema).extend({ counts: reviewCountsSchema });
export type ReviewQueueResponse = z.infer<typeof reviewQueueResponseSchema>;

export const reviewDocumentSchema = z.object({
  id: z.string(),
  type: z.string(),
  fileName: z.string().nullable(),
  mimeType: z.string().nullable(),
  status: z.string(),
  rejectionReason: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string().nullable(),
});
export type ReviewDocument = z.infer<typeof reviewDocumentSchema>;

export const reviewLogEntrySchema = z.object({
  id: z.string(),
  action: z.string().nullable(),
  fromStatus: z.string().nullable(),
  toStatus: z.string().nullable(),
  actorRole: z.string().nullable(),
  reason: z.string().nullable(),
  createdAt: z.string().nullable(),
});
export type ReviewLogEntry = z.infer<typeof reviewLogEntrySchema>;

export const changeRequestSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable(),
  changes: z.array(z.object({ field: z.string(), before: z.string().nullable(), after: z.string().nullable() })),
  // The new legal name is encrypted; it is only shown through the same audited unlock as the current one.
  ownerNameChanged: z.boolean(),
  documentIds: z.array(z.string()),
});
export type ChangeRequest = z.infer<typeof changeRequestSchema>;

export const DUPLICATE_MATCHES = ["gst", "phone", "email"] as const;

export const duplicateSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  status: z.string().nullable(),
  closed: z.boolean(),
  matches: z.array(z.enum(DUPLICATE_MATCHES)),
});
export type Duplicate = z.infer<typeof duplicateSchema>;

export const ownerAccountSchema = z.object({
  status: z.string().nullable(),
  deleted: z.boolean(),
  restriction: z.object({ kind: z.string(), reason: z.string().nullable() }).nullable(),
});

export const businessReviewSchema = reviewQueueItemSchema.extend({
  statusReason: z.string().nullable(),
  verifiedAt: z.string().nullable(),
  ownerAccountId: z.string().nullable(),
  ownerEmail: z.string().nullable(),
  // True when an encrypted legal owner name exists; it is only ever shown after an audited unlock.
  ownerNameLocked: z.boolean(),
  // The plain owner name pet parents see on the verified card (business.owner_public_names); null hides the "Owner" line.
  publicOwnerName: z.string().nullable(),
  publicOwnerNameSetAt: z.string().nullable(),
  gstNumber: z.string().nullable(),
  noGst: z.boolean(),
  gstCheckStatus: z.string().nullable(),
  termsAccepted: z.boolean(),
  // Document types the backend's submit rules require for this business.
  requiredDocuments: z.array(z.string()),
  // Why each required type is needed, e.g. "Veterinary" for a licence.
  licenceFor: z.array(z.string()),
  documents: z.array(reviewDocumentSchema),
  history: z.array(reviewLogEntrySchema),
  changeRequest: changeRequestSchema.nullable(),
  duplicates: z.array(duplicateSchema),
  ownerAccount: ownerAccountSchema.nullable(),
});
export type BusinessReview = z.infer<typeof businessReviewSchema>;

export const changeRequestDecisionSchema = z.discriminatedUnion("accept", [
  z.object({ accept: z.literal(true) }),
  z.object({ accept: z.literal(false), reason: reasonSchema }),
]);
export type ChangeRequestDecision = z.infer<typeof changeRequestDecisionSchema>;

// Same shape check as the backend's set_business_email, so a bad email is caught before it is sent.
export const BUSINESS_EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const changeEmailSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).regex(BUSINESS_EMAIL_RE, "Enter a valid email address."),
  reason: reasonSchema,
});
export type ChangeEmailRequest = z.infer<typeof changeEmailSchema>;

export const closeBusinessSchema = z.object({ reason: reasonSchema });

export const PUBLIC_OWNER_NAME_MAX = 100;
export const publicOwnerNameSchema = z.object({
  name: z.string().trim().min(2, "Enter the owner's name.").max(PUBLIC_OWNER_NAME_MAX).regex(/^[^\r\n]+$/, "Keep the name on one line."),
  reason: reasonSchema,
});
export type PublicOwnerNameRequest = z.infer<typeof publicOwnerNameSchema>;
export type CloseBusinessRequest = z.infer<typeof closeBusinessSchema>;

// An owner's new display name waiting for staff (business.display_name_requests); pet parents see this name in the app.
export const nameChangeSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  oldName: z.string().nullable(),
  newName: z.string(),
  createdAt: z.string().nullable(),
  businesses: z.array(z.object({ id: z.string(), name: z.string().nullable() })),
});
export type NameChange = z.infer<typeof nameChangeSchema>;
export const nameChangesResponseSchema = z.object({ items: z.array(nameChangeSchema) });
export type NameChangesResponse = z.infer<typeof nameChangesResponseSchema>;
export const REVIEW_DECISIONS = ["verify", "request_changes", "suspend", "unsuspend"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const reviewDecisionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("verify"), reason: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("request_changes"), reason: reasonSchema }),
  z.object({ action: z.literal("suspend"), reason: reasonSchema }),
  z.object({ action: z.literal("unsuspend"), reason: z.string().trim().max(500).optional() }),
]);
export type ReviewDecisionRequest = z.infer<typeof reviewDecisionSchema>;

export const documentDecisionSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("accepted") }),
  z.object({ status: z.literal("rejected"), reason: reasonSchema }),
]);
export type DocumentDecisionRequest = z.infer<typeof documentDecisionSchema>;

export const unlockedOwnerNameSchema = z.object({ ownerName: z.string().nullable(), requestedOwnerName: z.string().nullable() });

export const LICENCE_FILTERS = ["all", "needed"] as const;

export const reviewQueueQuerySchema = listQuerySchema.extend({
  status: z.enum(REVIEW_STATUS_FILTERS).catch("under_review"),
  categoryId: z.union([z.literal("all"), z.guid()]).catch("all"),
  state: z.string().trim().min(1).max(80).optional().catch(undefined),
  licence: z.enum(LICENCE_FILTERS).catch("all"),
  // Oldest first by default: the business that has waited longest is reviewed first.
  dir: z.enum(["asc", "desc"]).catch("asc"),
});
export type ReviewQueueQuery = z.infer<typeof reviewQueueQuerySchema>;

export const DEFAULT_REVIEW_QUEUE_QUERY: ReviewQueueQuery = reviewQueueQuerySchema.parse({});
