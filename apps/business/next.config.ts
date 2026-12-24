import path from "node:path";
import type { NextConfig } from "next";

// Browser security rules for every page. Kept in this file: in dev, next.config.ts cannot import other .ts files.
// CSP is Report-Only for now: the browser logs what it would block but blocks nothing.

type Header = { key: string; value: string };

function supabaseOrigin(url: string | undefined): string | null {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy(options: { supabaseUrl?: string; isDev?: boolean }): string {
  const supabase = supabaseOrigin(options.supabaseUrl);
  const supabaseWs = supabase ? supabase.replace(/^https:/, "wss:") : null;
  const withSupabase = (...sources: string[]) => [...sources, ...(supabase ? [supabase] : [])].join(" ");
  // Cloudflare Turnstile (the robot check in the register pop-up) loads a script and an iframe from here.
  const turnstile = "https://challenges.cloudflare.com";
  // The location step's map: OpenStreetMap tiles (images) and its Nominatim address search.
  const mapTiles = "https://tile.openstreetmap.org";
  const addressSearch = "https://nominatim.openstreetmap.org";

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${turnstile}${options.isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${withSupabase("'self'", "data:", "blob:", mapTiles)}`,
    `connect-src ${[withSupabase("'self'"), turnstile, addressSearch, ...(supabaseWs ? [supabaseWs] : [])].join(" ")}`,
    `frame-src ${turnstile}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(options: { supabaseUrl?: string; isDev?: boolean }): Header[] {
  return [
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(options) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ];
}

const nextConfig: NextConfig = {
  // npm-workspaces monorepo: the lockfile lives at the repo root, two levels up.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  productionBrowserSourceMaps: false,
  // Development only: lets a phone on the same Wi-Fi open the local site by its address.
  allowedDevOrigins: ["192.168.*.*"],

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
