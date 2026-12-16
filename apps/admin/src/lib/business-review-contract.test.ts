import { describe, expect, it } from "vitest";

import { changeRequestDecisionSchema, DEFAULT_REVIEW_QUEUE_QUERY, reviewQueueQuerySchema } from "@/lib/business-review-contract";

describe("changeRequestDecisionSchema", () => {
  it("accepts without a reason", () => {
    expect(changeRequestDecisionSchema.safeParse({ accept: true }).success).toBe(true);
  });

  it("needs a real reason to reject", () => {
    expect(changeRequestDecisionSchema.safeParse({ accept: false }).success).toBe(false);
    expect(changeRequestDecisionSchema.safeParse({ accept: false, reason: "no" }).success).toBe(false);
    expect(changeRequestDecisionSchema.safeParse({ accept: false, reason: "The new name doesn't match your documents." }).success).toBe(true);
  });
});

describe("reviewQueueQuerySchema", () => {
  it("defaults to the waiting queue with no extra filters", () => {
    expect(DEFAULT_REVIEW_QUEUE_QUERY).toMatchObject({ status: "under_review", categoryId: "all", licence: "all", dir: "asc" });
    expect(DEFAULT_REVIEW_QUEUE_QUERY.state).toBeUndefined();
  });

  it("falls back to defaults on bad values", () => {
    const q = reviewQueueQuerySchema.parse({ status: "nope", categoryId: "not-a-uuid", licence: "maybe" });
    expect(q).toMatchObject({ status: "under_review", categoryId: "all", licence: "all" });
  });

  it("keeps the change-requests view and a real category", () => {
    const id = "3f6c1a2e-9b4d-4c1e-8a7f-2d5e6b7c8d9e";
    expect(reviewQueueQuerySchema.parse({ status: "change_requests", categoryId: id, licence: "needed" })).toMatchObject({
      status: "change_requests",
      categoryId: id,
      licence: "needed",
    });
  });
});
