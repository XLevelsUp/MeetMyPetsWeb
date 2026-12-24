import { z } from "zod";

import { listQuerySchema, paginated, SORT_DIRECTIONS } from "@/lib/contract-shared";

// Typed contract for the Business Directory API (Spots businesses, `business` schema, Staging only for now).

// The backend's business.status values; "closed" is ours and means deleted_at is set.
export const BUSINESS_STATUSES = ["draft", "under_review", "changes_needed", "verified", "suspended"] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const BUSINESS_STATUS_FILTERS = ["all", ...BUSINESS_STATUSES, "closed"] as const;
export type BusinessStatusFilter = (typeof BUSINESS_STATUS_FILTERS)[number];

export const BUSINESS_SORTS = ["created_at", "business_name", "city"] as const;
export type BusinessSort = (typeof BUSINESS_SORTS)[number];

// PetSpots saves a draft before the owner picks an address; that placeholder ("draft-" + 12 hex) is never a real page.
export function publicSlug(slug: string | null): string | null {
  return slug && /^draft-[0-9a-f]{12}$/.test(slug) ? null : slug;
}

const ownerSchema = z.object({
  id: z.string(),
  displayName: z.string().nullable(),
  email: z.string().nullable(),
});

export const businessSummarySchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  slug: z.string().nullable(),
  logoUrl: z.string().nullable(),
  category: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  // Raw backend value, so an unexpected status still shows instead of failing the page.
  status: z.string().nullable(),
  closed: z.boolean(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  owner: ownerSchema.nullable(),
  createdAt: z.string().nullable(),
  // The registration step the owner still has to do (1-5); only meaningful for a draft.
  onboardingStep: z.number().nullable(),
  // The backend's automatic score; staff only, never sent to the public site.
  trustScore: z.number().nullable(),
});
export type BusinessSummary = z.infer<typeof businessSummarySchema>;

export const businessesResponseSchema = paginated(businessSummarySchema);
export type BusinessesResponse = z.infer<typeof businessesResponseSchema>;

export const businessCountsSchema = z.object({
  total: z.number().int(),
  verified: z.number().int(),
  underReview: z.number().int(),
  changesNeeded: z.number().int(),
  suspended: z.number().int(),
  draft: z.number().int(),
});
export type BusinessCounts = z.infer<typeof businessCountsSchema>;

const hoursSchema = z.object({
  day: z.number().int(),
  open: z.boolean(),
  allDay: z.boolean(),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
});

const serviceSchema = z.object({
  name: z.string(),
  note: z.string().nullable(),
  priceType: z.string().nullable(),
  price: z.number().nullable(),
});

const documentSchema = z.object({
  id: z.string(),
  type: z.string().nullable(),
  status: z.string().nullable(),
  createdAt: z.string().nullable(),
});

export const businessDetailSchema = businessSummarySchema.extend({
  coverUrl: z.string().nullable(),
  tagline: z.string().nullable(),
  description: z.string().nullable(),
  statusReason: z.string().nullable(),
  businessModel: z.string().nullable(),
  categories: z.array(z.string()),
  petTypes: z.array(z.string()),
  servesAllPets: z.boolean(),
  whatsapp: z.string().nullable(),
  website: z.string().nullable(),
  address: z.string().nullable(),
  pinCode: z.string().nullable(),
  hideExactAddress: z.boolean(),
  primaryColor: z.string().nullable(),
  secondaryColor: z.string().nullable(),
  establishedYear: z.number().nullable(),
  updatedAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  openingSchedule: z.string().nullable(),
  hours: z.array(hoursSchema),
  services: z.array(serviceSchema),
  productCategories: z.array(z.string()),
  products: z.array(z.object({ name: z.string(), price: z.number().nullable(), inStock: z.boolean() })),
  documents: z.array(documentSchema),
});
export type BusinessDetail = z.infer<typeof businessDetailSchema>;

export const categoryOptionSchema = z.object({ id: z.string(), name: z.string() });
export const businessFilterOptionsSchema = z.object({
  categories: z.array(categoryOptionSchema),
  states: z.array(z.string()),
});
export type BusinessFilterOptions = z.infer<typeof businessFilterOptionsSchema>;

const dateFilter = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const businessesQuerySchema = listQuerySchema.extend({
  status: z.enum(BUSINESS_STATUS_FILTERS).catch("all"),
  sort: z.enum(BUSINESS_SORTS).catch("created_at"),
  dir: z.enum(SORT_DIRECTIONS).catch("desc"),
  // A category id or "all"; a stale id simply matches nothing.
  categoryId: z.union([z.literal("all"), z.guid()]).catch("all"),
  state: z.string().trim().min(1).max(80).optional().catch(undefined),
  joinedFrom: dateFilter,
  joinedTo: dateFilter,
});
export type BusinessesQuery = z.infer<typeof businessesQuerySchema>;

export const DEFAULT_BUSINESSES_QUERY: BusinessesQuery = businessesQuerySchema.parse({});
