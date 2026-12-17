import { describe, expect, it } from "vitest";

import { stoppedAt } from "@/components/businesses/business-format";
import { publicSlug } from "@/lib/business-contract";

describe("publicSlug", () => {
  it("hides the placeholder address of a draft that has none yet", () => {
    expect(publicSlug("draft-0a1b2c3d4e5f")).toBeNull();
  });

  it("keeps real addresses, including ones that start with draft", () => {
    for (const slug of ["kc-pet-shop", "draft-dogs", "draft-0a1b2c3d4e5f-x", "my-draft-0a1b2c3d4e5f"]) expect(publicSlug(slug)).toBe(slug);
    expect(publicSlug(null)).toBeNull();
  });
});

describe("stoppedAt", () => {
  it("names the step the owner still has to do", () => {
    expect(stoppedAt(1)).toBe("Your business");
    expect(stoppedAt(4)).toBe("Location");
    expect(stoppedAt(5)).toBe("Opening hours or documents");
  });

  it("never fails on a missing or unexpected step", () => {
    expect(stoppedAt(null)).toBe("Your business");
    expect(stoppedAt(0)).toBe("Your business");
    expect(stoppedAt(9)).toBe("Opening hours or documents");
  });
});
