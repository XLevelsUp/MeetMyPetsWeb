import { describe, expect, it } from "vitest";

import { businessBackPath, withBusinessBack } from "@/lib/back-link";

const ID = "3f6c1a2e-9b4d-4c1e-8a7f-2d5e6b7c8d9e";

describe("businessBackPath", () => {
  it("accepts a business detail path", () => {
    expect(businessBackPath(`/businesses/${ID}`)).toBe(`/businesses/${ID}`);
    expect(businessBackPath([`/businesses/${ID}`])).toBe(`/businesses/${ID}`);
  });

  it("rejects anything else", () => {
    for (const bad of [undefined, "", "/users", "//evil.com", "https://evil.com", `/businesses/${ID}/x`, `/businesses/${ID}?a=1`, "/businesses/not-an-id"]) {
      expect(businessBackPath(bad)).toBeNull();
    }
  });
});

describe("withBusinessBack", () => {
  it("adds from with the right separator", () => {
    expect(withBusinessBack("/users/1", ID)).toBe(`/users/1?from=%2Fbusinesses%2F${ID}`);
    expect(withBusinessBack("/x?a=1", ID)).toBe(`/x?a=1&from=%2Fbusinesses%2F${ID}`);
  });
});
