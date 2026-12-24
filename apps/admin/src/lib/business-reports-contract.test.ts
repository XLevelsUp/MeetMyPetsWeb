import { describe, expect, it } from "vitest";

import { DEFAULT_PAGE_REPORTS_QUERY, pageReportsQuerySchema, reportDecisionSchema } from "@/lib/business-reports-contract";

describe("business content reports", () => {
  it("opens on waiting reports, oldest first", () => {
    expect(DEFAULT_PAGE_REPORTS_QUERY).toMatchObject({ status: "pending", reason: "all", sort: "created_at", dir: "asc" });
  });

  it("falls back to the defaults on unknown filter values", () => {
    expect(pageReportsQuerySchema.parse({ status: "done", reason: "x", sort: "x", dir: "x" })).toMatchObject({ status: "pending", reason: "all", sort: "created_at", dir: "asc" });
  });

  it("needs a note to dismiss or action, but not to mark as reviewed", () => {
    expect(reportDecisionSchema.safeParse({ status: "reviewed" }).success).toBe(true);
    expect(reportDecisionSchema.safeParse({ status: "dismissed", note: "short" }).success).toBe(false);
    expect(reportDecisionSchema.safeParse({ status: "actioned", note: "Fixed the phone number" }).success).toBe(true);
  });
});
