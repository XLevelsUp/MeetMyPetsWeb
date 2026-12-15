import { describe, expect, it } from "vitest";

import { safeLink } from "@/components/businesses/business-format";

describe("safeLink", () => {
  it("keeps normal web links", () => {
    expect(safeLink("https://instagram.com/visgroom")).toBe("https://instagram.com/visgroom");
    expect(safeLink("http://example.com")).toBe("http://example.com/");
  });

  it("refuses anything that could run code or isn't a link", () => {
    for (const bad of [null, "", "javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,<script>", "vbscript:x", "instagram.com/visgroom", "/relative"]) {
      expect(safeLink(bad)).toBeNull();
    }
  });
});
