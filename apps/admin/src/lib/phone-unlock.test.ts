import { describe, expect, it } from "vitest";

import { isValidUnlockReason, UNLOCK_REASON_MAX } from "@/lib/locked-data-constants";
import { buildPhoneReason, parseReasonRef, reasonRefLabel, withReasonRef } from "@/lib/phone-unlock";
import { PERSONAL_DATA_UNLOCK_ROLES, PHONE_UNLOCK_ROLES } from "@/lib/roles";

const REPORT_ID = "1a2b3c4d-1111-2222-3333-444455556666";

describe("phone unlock roles", () => {
  it("lets super admins and moderators unlock a phone, never support", () => {
    expect(PHONE_UNLOCK_ROLES).toEqual(["super_admin", "moderator"]);
  });

  it("keeps date of birth and location super admin only", () => {
    expect(PERSONAL_DATA_UNLOCK_ROLES).toEqual(["super_admin"]);
  });
});

describe("reason ref link", () => {
  it("round-trips through the user link", () => {
    const href = withReasonRef("/users/abc", "report", REPORT_ID);
    expect(href).toBe(`/users/abc?ref=report%3A${REPORT_ID}`);
    expect(parseReasonRef(new URLSearchParams(href.split("?")[1]).get("ref"))).toEqual({ kind: "report", id: REPORT_ID });
  });

  it("appends to an existing query", () => {
    expect(withReasonRef("/users/abc?from=x", "ai", "42")).toBe("/users/abc?from=x&ref=ai%3A42");
  });

  it("ignores anything that isn't a known kind and a plain id", () => {
    for (const bad of [undefined, "", "report:", "other:123", "report:12 3", "report:<script>", `report:${"a".repeat(65)}`]) {
      expect(parseReasonRef(bad)).toBeNull();
    }
  });

  it("labels the ref with a short id", () => {
    expect(reasonRefLabel({ kind: "report", id: REPORT_ID })).toBe("content report #1a2b3c4d");
    expect(reasonRefLabel({ kind: "ai", id: "42" })).toBe("AI report #42");
  });
});

describe("buildPhoneReason", () => {
  it("adds the report to a picked reason", () => {
    const reason = buildPhoneReason("report", "", "content report #1a2b3c4d");
    expect(reason).toBe("Calling about a report (content report #1a2b3c4d)");
    expect(isValidUnlockReason(reason)).toBe(true);
  });

  it("every dropdown reason is long enough on its own", () => {
    for (const choice of ["report", "verify", "userAsked"] as const) {
      expect(isValidUnlockReason(buildPhoneReason(choice, "", null))).toBe(true);
    }
  });

  it("Other uses the typed text and needs 10 characters", () => {
    expect(buildPhoneReason("other", "  ", null)).toBe("");
    expect(isValidUnlockReason(buildPhoneReason("other", "short", null))).toBe(false);
    expect(buildPhoneReason("other", " Refund follow-up ", "AI report #42")).toBe("Refund follow-up (AI report #42)");
  });

  it("never goes past the backend's 500 limit", () => {
    expect(buildPhoneReason("other", "x".repeat(600), "content report #1a2b3c4d")).toHaveLength(UNLOCK_REASON_MAX);
  });
});
