import { describe, expect, it } from "vitest";

import { base32Decode, totp } from "@/test/totp";

// RFC 6238 Appendix B test vectors (SHA-1), cut to the 6 digits an authenticator app shows.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"

describe("totp for e2e sign-in", () => {
  it("matches the RFC 6238 vectors", () => {
    expect(totp(RFC_SECRET, 59_000)).toBe("287082");
    expect(totp(RFC_SECRET, 1_111_111_109_000)).toBe("081804");
    expect(totp(RFC_SECRET, 2_000_000_000_000)).toBe("279037");
  });

  it("accepts the key the way the setup screen shows it", () => {
    expect(base32Decode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq").toString()).toBe("12345678901234567890");
    expect(() => base32Decode("not!base32")).toThrow();
  });
});
