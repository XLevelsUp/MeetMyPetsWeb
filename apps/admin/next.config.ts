import path from "node:path";
import type { NextConfig } from "next";

// Browser security rules for every admin response. Kept in this file: in dev, next.config.ts cannot import other .ts files.
// CSP is Report-Only for now: the browser logs what it would block but blocks nothing, so it cannot break the panel.

type Header = { key: string; value: string };

const MAP_TILES = "https://tile.openstreetmap.org";

function supabaseOrigin(url: string | undefined): string | null {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

// `isDev` adds what Next's dev server needs (eval for React debugging).
export function contentSecurityPolicy(options: { supabaseUrl?: string; isDev?: boolean }): string {
  const supabase = supabaseOrigin(options.supabaseUrl);
  const supabaseWs = supabase ? supabase.replace(/^https:/, "wss:") : null;
  const withSupabase = (...sources: string[]) => [...sources, ...(supabase ? [supabase] : [])].join(" ");

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${options.isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${withSupabase("'self'", "data:", "blob:", MAP_TILES)}`,
    `media-src ${withSupabase("'self'", "blob:")}`,
    `connect-src ${[withSupabase("'self'"), ...(supabaseWs ? [supabaseWs] : [])].join(" ")}`,
    "font-src 'self'",
    // The certificate viewer shows PDFs in <object>: signed Supabase links, or unlocked files held as blob: URLs.
    `object-src ${withSupabase("blob:")}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// HSTS is left to the host: Vercel already sends max-age=63072000 on both admin domains.
export function securityHeaders(options: { supabaseUrl?: string; isDev?: boolean }): Header[] {
  return [
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(options) },
    // Report-Only ignores frame-ancestors, so framing is actually blocked by this header.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ];
}

const nextConfig: NextConfig = {
  // Unlike apps/marketing this app is server-rendered: RBAC needs proxy.ts,
  // cookies() and Route Handlers, all of which `output: "export"` forbids.

  // npm-workspaces monorepo: the lockfile lives at the repo root, two levels
  // up. Without this Turbopack has to infer the workspace root and warns
  // about it; tracing also needs the real root to resolve hoisted packages.
  outputFileTracingRoot: path.join(__dirname, "../.."),

  productionBrowserSourceMaps: false,

  // Every response, pages and API alike.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          isDev: process.env.NODE_ENV === "development",
        }),
      },
    ];
  },
};

export default nextConfig;
