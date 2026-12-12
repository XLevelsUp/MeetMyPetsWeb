import { z } from "zod";

import { revalidationSchema } from "@/lib/blog-contract";

// Typed contract for the Fundraisers CMS (public.fundraisers, migration 20261207000000), gated by FUNDRAISER_ROLES.

export const FUNDRAISER_STATUSES = ["draft", "live", "ended"] as const;
export type FundraiserStatus = (typeof FUNDRAISER_STATUSES)[number];

// What a reader sees: a "live" row outside its dates is not on the website.
export const FUNDRAISER_STATES = ["draft", "scheduled", "live", "finished", "ended"] as const;
export type FundraiserState = (typeof FUNDRAISER_STATES)[number];

// Limits shared by the form and the server; they match the database CHECKs.
export const FUNDRAISER_LIMITS = {
  title: 200,
  cause: 60,
  summary: 320,
  buttonLabel: 40,
  alt: 300,
  url: 2048,
  // ₹1,000 crore: far above any real goal, well inside bigint and JS safe integers.
  amount: 10_000_000_000,
  contentBytes: 500_000,
} as const;

export const DEFAULT_VIEW_LABEL = "View fundraiser";
export const DEFAULT_DONATE_LABEL = "Donate now";
// Shown on the website when the matching field is left empty; keep in step with apps/marketing/src/lib/fundraiser.ts.
export const DEFAULT_PHOTO_CAPTION = "Every paw deserves care";
export const DEFAULT_THANKS_TITLE = "Every rupee is a wag of the tail.";
export const DEFAULT_THANKS_TEXT = "Thank you for helping them heal, eat and feel safe again.";

export const COPY_LIMITS = { photoCaption: 60, thanksTitle: 80, thanksText: 200 } as const;

export const MEDIA_TYPES = ["image", "video"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

// One photo per screen size; desktop is the original featured_image column.
export const IMAGE_SLOTS = ["mobile", "tablet", "desktop"] as const;
export type ImageSlot = (typeof IMAGE_SLOTS)[number];
export const IMAGE_SIZES: Record<ImageSlot, { width: number; height: number; ratio: string }> = {
  mobile: { width: 1080, height: 1350, ratio: "4:5" },
  tablet: { width: 1536, height: 1152, ratio: "4:3" },
  desktop: { width: 1920, height: 1080, ratio: "16:9" },
};

// Matches the fundraiser-videos bucket limits, so a refusal happens before the upload starts.
export const VIDEO_UPLOAD = {
  bucket: "fundraiser-videos",
  maxBytes: 20 * 1024 * 1024,
  types: ["video/mp4", "video/webm"],
} as const;

export function fundraiserState(
  row: { status: FundraiserStatus; startsAt: string | null; endsAt: string | null },
  now: number = Date.now(),
): FundraiserState {
  if (row.status !== "live") return row.status;
  if (row.startsAt && now < new Date(row.startsAt).getTime()) return "scheduled";
  if (row.endsAt && now >= new Date(row.endsAt).getTime()) return "finished";
  return "live";
}

/* Reads */

export const fundraiserSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  cause: z.string().nullable(),
  status: z.enum(FUNDRAISER_STATUSES),
  goalAmount: z.number(),
  raisedAmount: z.number(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  lastEditedBy: z.string().nullable(),
});
export type FundraiserSummary = z.infer<typeof fundraiserSummarySchema>;

export const fundraiserListResponseSchema = z.object({ items: z.array(fundraiserSummarySchema) });

export const fundraiserSchema = fundraiserSummarySchema.extend({
  summary: z.string(),
  content: z.record(z.string(), z.unknown()),
  mediaType: z.enum(MEDIA_TYPES),
  featuredImage: z.string().nullable(),
  featuredImageTablet: z.string().nullable(),
  featuredImageMobile: z.string().nullable(),
  featuredImageAlt: z.string().nullable(),
  featuredVideo: z.string().nullable(),
  photoCaption: z.string().nullable(),
  thanksTitle: z.string().nullable(),
  thanksText: z.string().nullable(),
  donateUrl: z.string().nullable(),
  viewButtonLabel: z.string(),
  donateButtonLabel: z.string(),
});
export type Fundraiser = z.infer<typeof fundraiserSchema>;

/* Writes */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

const amount = (label: string, min: number) =>
  z
    .number({ error: `Enter the ${label} as a number.` })
    .int(`The ${label} must be whole rupees.`)
    .min(min, min > 0 ? `The ${label} must be more than ₹0.` : `The ${label} can't be negative.`)
    .max(FUNDRAISER_LIMITS.amount, `The ${label} is too large.`);

const donateUrl = z
  .string()
  .trim()
  .max(FUNDRAISER_LIMITS.url)
  .nullish()
  .transform((value) => (value ? value : null))
  .refine((value) => {
    if (value === null) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "The donate link must be a full https:// address.");

const buttonLabel = (fallback: string) =>
  z
    .string()
    .trim()
    .max(FUNDRAISER_LIMITS.buttonLabel)
    .nullish()
    .transform((value) => value || fallback);

const instant = z.iso.datetime({ offset: true }).nullish().transform((value) => value ?? null);

export const fundraiserInputSchema = z
  .object({
    title: z.string().trim().min(1, "Give the fundraiser a title.").max(FUNDRAISER_LIMITS.title),
    cause: optionalText(FUNDRAISER_LIMITS.cause),
    summary: z
      .string()
      .trim()
      .min(1, "Write a short summary — it is the text in the home page section.")
      .max(FUNDRAISER_LIMITS.summary),
    content: z.record(z.string(), z.unknown()),
    mediaType: z.enum(MEDIA_TYPES).default("image"),
    featuredImage: optionalText(FUNDRAISER_LIMITS.url),
    featuredImageTablet: optionalText(FUNDRAISER_LIMITS.url),
    featuredImageMobile: optionalText(FUNDRAISER_LIMITS.url),
    featuredImageAlt: optionalText(FUNDRAISER_LIMITS.alt),
    featuredVideo: optionalText(FUNDRAISER_LIMITS.url),
    photoCaption: optionalText(COPY_LIMITS.photoCaption),
    thanksTitle: optionalText(COPY_LIMITS.thanksTitle),
    thanksText: optionalText(COPY_LIMITS.thanksText),
    goalAmount: amount("goal", 1),
    raisedAmount: amount("amount raised", 0),
    donateUrl,
    viewButtonLabel: buttonLabel(DEFAULT_VIEW_LABEL),
    donateButtonLabel: buttonLabel(DEFAULT_DONATE_LABEL),
    startsAt: instant,
    endsAt: instant,
  })
  .refine(
    (input) => !input.startsAt || !input.endsAt || new Date(input.endsAt) > new Date(input.startsAt),
    { message: "The end date must be after the start date.", path: ["endsAt"] },
  );
export type FundraiserInput = z.infer<typeof fundraiserInputSchema>;

// `publish` saves and goes live in one step, so what goes live is exactly what the editor showed.
export const fundraiserSaveBodySchema = z.intersection(
  fundraiserInputSchema,
  z.object({ intent: z.enum(["save", "publish"]).default("save") }),
);
export type FundraiserSaveBody = z.input<typeof fundraiserSaveBodySchema>;

export const FUNDRAISER_ACTIONS = ["publish", "end", "delete"] as const;
export type FundraiserAction = (typeof FUNDRAISER_ACTIONS)[number];

export const fundraiserActionBodySchema = z
  .object({
    action: z.enum(FUNDRAISER_ACTIONS),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((body) => body.action !== "delete" || (body.reason?.length ?? 0) >= 10, {
    message: "Give a reason of at least 10 characters — it goes in the audit log.",
    path: ["reason"],
  });

// Video goes browser → storage directly (too big for a server route); the admin only signs the upload.
export const videoUploadRequestSchema = z.object({
  contentType: z.enum(VIDEO_UPLOAD.types, { error: "Upload an MP4 or WebM video." }),
  size: z
    .number()
    .int()
    .positive("That file is empty.")
    .max(VIDEO_UPLOAD.maxBytes, "Videos must be 20 MB or smaller."),
});
export const videoUploadResponseSchema = z.object({ uploadUrl: z.string(), publicUrl: z.string() });

export const fundraiserMutationResponseSchema = z.object({
  ok: z.literal(true),
  id: z.string(),
  status: z.enum(FUNDRAISER_STATUSES),
  revalidation: revalidationSchema,
});
export type FundraiserMutationResponse = z.infer<typeof fundraiserMutationResponseSchema>;
