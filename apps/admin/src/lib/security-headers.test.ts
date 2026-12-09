import { describe, expect, it } from "vitest";

// The rules live in next.config.ts (dev cannot load a config that imports other .ts files).
import { contentSecurityPolicy, securityHeaders } from "../../next.config";

const SUPABASE = "https://abcdefgh.supabase.co";

describe("securityHeaders", () => {
  it("sends CSP in report-only mode, never enforced yet", () => {
    const keys = securityHeaders({ supabaseUrl: SUPABASE }).map((h) => h.key);
    expect(keys).toContain("Content-Security-Policy-Report-Only");
    expect(keys).not.toContain("Content-Security-Policy");
  });

  it("blocks framing and sets the other browser rules", () => {
    const byKey = Object.fromEntries(securityHeaders({ supabaseUrl: SUPABASE }).map((h) => [h.key, h.value]));
    expect(byKey["X-Frame-Options"]).toBe("DENY");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Permissions-Policy"]).toContain("camera=()");
  });
});

describe("contentSecurityPolicy", () => {
  const csp = contentSecurityPolicy({ supabaseUrl: `${SUPABASE}/` });

  it("allows this environment's Supabase for images, video, data and realtime", () => {
    expect(csp).toContain(`img-src 'self' data: blob: https://tile.openstreetmap.org ${SUPABASE}`);
    expect(csp).toContain(`media-src 'self' blob: ${SUPABASE}`);
    expect(csp).toContain(`connect-src 'self' ${SUPABASE} wss://abcdefgh.supabase.co`);
  });

  it("forbids being framed and limits <object> to certificate PDFs", () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain(`object-src blob: ${SUPABASE}`);
    expect(csp).not.toMatch(/object-src[^;]*'self'/);
  });

  it("adds eval only in development", () => {
    expect(csp).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ supabaseUrl: SUPABASE, isDev: true })).toContain("'unsafe-eval'");
  });

  it("still produces a safe policy when the Supabase URL is missing", () => {
    expect(contentSecurityPolicy({})).toContain("connect-src 'self'");
  });
});
