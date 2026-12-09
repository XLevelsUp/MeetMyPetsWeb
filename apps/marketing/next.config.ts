import path from "node:path";
import type { NextConfig } from "next";

// Blog images uploaded through the admin are served from the public
// `blog-images` bucket. Only that bucket's path is allowlisted for next/image —
// an arbitrary remote URL would turn the optimiser into an open image proxy.
//
// The production project is listed unconditionally: this file is evaluated
// once, when `next dev` / `next build` starts, so a host read only from
// SUPABASE_URL silently vanishes whenever that var is missing at startup —
// and every uploaded image then crashes the page with "hostname is not
// configured". SUPABASE_URL can still ADD a host (a staging project).
const BLOG_IMAGE_HOSTS = [
  ...new Set(
    ["https://owfrnkafevdfzduuqnic.supabase.co", process.env.SUPABASE_URL]
      .map((value) => {
        try {
          return value ? new URL(value).hostname : null;
        } catch {
          return null;
        }
      })
      .filter((host): host is string => Boolean(host)),
  ),
];

// Browser security rules for every website response. Kept in this file: in dev, next.config.ts cannot import other .ts files.
// CSP is Report-Only for now: the browser logs what it would block but blocks nothing, so it cannot break the site.

type Header = { key: string; value: string };

function origin(value: string | undefined): string | null {
  try {
    return value ? new URL(value).origin : null;
  } catch {
    return null;
  }
}

const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))];

// Google Analytics loads only after cookie consent, but must be allowed for when it does.
const GA_SCRIPT = "https://www.googletagmanager.com";
const GA_DATA = ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"];
// Instagram reel cover images come straight from Instagram's CDN; the videos go through our own proxy.
const INSTAGRAM_IMAGES = ["https://*.cdninstagram.com", "https://*.fbcdn.net"];

export function contentSecurityPolicy(env: {
  supabaseUrl?: string;
  adminEndpoints?: (string | undefined)[];
  isDev?: boolean;
}): string {
  // App storage (pet photos, blog, fundraiser photos and videos): production always, plus this environment's project.
  const storage = unique([origin("https://owfrnkafevdfzduuqnic.supabase.co"), origin(env.supabaseUrl)]);
  // Leaderboard, match-count and VIP numbers come from the admin app's public routes.
  const admin = unique([
    "https://admin.meetmypets.app",
    "https://stg-admin.meetmypets.app",
    ...(env.adminEndpoints ?? []).map(origin),
  ]);
  // Vercel's analytics script is same-origin when deployed; the dev fallback loads it from va.vercel-scripts.com.
  const vercelDev = env.isDev ? ["https://va.vercel-scripts.com"] : [];

  return [
    "default-src 'self'",
    ["script-src 'self' 'unsafe-inline'", ...(env.isDev ? ["'unsafe-eval'"] : []), GA_SCRIPT, ...vercelDev].join(" "),
    "style-src 'self' 'unsafe-inline'",
    ["img-src 'self' data: blob:", ...storage, ...INSTAGRAM_IMAGES, ...GA_DATA].join(" "),
    ["media-src 'self' blob:", ...storage].join(" "),
    // A script on the home page starts a background worker from a blob: URL; without this it falls back to script-src.
    "worker-src 'self' blob:",
    ["connect-src 'self'", ...admin, ...storage, ...GA_DATA, ...vercelDev].join(" "),
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// HSTS is left to the host: Vercel already sends max-age=63072000.
export function securityHeaders(env: Parameters<typeof contentSecurityPolicy>[0]): Header[] {
  return [
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(env) },
    // Report-Only ignores frame-ancestors, so framing is actually blocked by this header.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ];
}

const nextConfig: NextConfig = {
  // Every response, pages and API alike.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          supabaseUrl: process.env.SUPABASE_URL,
          adminEndpoints: [
            process.env.NEXT_PUBLIC_LEADERBOARD_ENDPOINT,
            process.env.NEXT_PUBLIC_VIP_COUNT_ENDPOINT,
            process.env.NEXT_PUBLIC_MATCH_COUNT_ENDPOINT,
          ],
          isDev: process.env.NODE_ENV === "development",
        }),
      },
    ];
  },

  // npm-workspaces monorepo: the lockfile lives at the repo root, two levels
  // up. Without this Turbopack has to infer the workspace root and warns
  // about it; tracing also needs the real root to resolve hoisted packages.
  outputFileTracingRoot: path.join(__dirname, "../.."),

  // NOT a static export any more.
  //
  // `output: "export"` forbids Route Handlers, and the Instagram section needs
  // two of them. Instagram's media_url is a signed CDN link that expires within
  // hours, so a build-time fetch bakes a URL into the HTML that is dead before
  // most visitors arrive. The proxy in src/app/api/instagram/ resolves a fresh
  // one per request instead — see the comments there.
  //
  // Consequence: this app now needs a Node runtime. `next start`, not a static
  // file host.

  // Kept from the static-export era on purpose: the site has been live at
  // /privacy/ and /terms/ with trailing slashes, and dropping this would change
  // every URL that has already been shared or indexed.
  trailingSlash: true,

  productionBrowserSourceMaps: false,

  images: {
    // Next 16 only honours `quality` values listed here; anything else silently falls back to 75.
    qualities: [75, 95],
    remotePatterns: BLOG_IMAGE_HOSTS.flatMap((hostname) => [
      {
        protocol: "https" as const,
        hostname,
        pathname: "/storage/v1/object/public/blog-images/**",
      },
      // Pet profile photos served from any Supabase Storage public bucket.
      // The leaderboard's PosterCard uses next/image with fill+unoptimized, but
      // next/image still validates the hostname against this allowlist — without
      // this entry every pet photo triggers onError and shows the species-icon
      // placeholder instead of the real photo.
      {
        protocol: "https" as const,
        hostname,
        pathname: "/storage/v1/object/public/**",
      },
    ]),
  },
};

export default nextConfig;
