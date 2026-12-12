import type { BlogDoc } from "@/lib/blog-content";

// The live fundraiser, read with the publishable key; RLS returns only the live row inside its dates.
// Server-only by usage. Any failure (incl. a database without the table) hides the fundraiser rather than breaking the page.

export const FUNDRAISER_TAG = "fundraiser";
// Short, so a campaign appears and disappears close to its start and end times.
export const FUNDRAISER_REVALIDATE_SECONDS = 300;

// Shown when the admin leaves the matching field empty; keep in step with apps/admin/src/lib/fundraiser-contract.ts.
const DEFAULT_PHOTO_CAPTION = "Every paw deserves care";
const DEFAULT_THANKS_TITLE = "Every rupee is a wag of the tail.";
const DEFAULT_THANKS_TEXT = "Thank you for helping them heal, eat and feel safe again.";

// Photos per screen size (each may be missing; the renderer falls back), or one video.
export type FundraiserMediaData =
  | { type: "image"; mobile: string | null; tablet: string | null; desktop: string | null; alt: string | null }
  | { type: "video"; src: string; poster: string | null };

export type LiveFundraiser = {
  id: string;
  title: string;
  cause: string | null;
  summary: string;
  content: BlogDoc;
  media: FundraiserMediaData;
  // Best single photo for link previews (desktop first), or null.
  shareImage: string | null;
  shareImageAlt: string | null;
  photoCaption: string;
  thanksTitle: string;
  thanksText: string;
  goalAmount: number;
  raisedAmount: number;
  donateUrl: string;
  viewButtonLabel: string;
  donateButtonLabel: string;
  startsAt: string;
  endsAt: string;
  updatedAt: string;
  // Whole days until the end, at least 1, as of render time (pages re-render every 5 minutes).
  daysLeft: number;
  // "12 days left", or on the last day "4 hours left" / "Ends within the hour" (pages re-render every 5 minutes).
  timeLeft: string;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// Rounded up, so the last day never reads "0"; under a day counts hours rather than claiming "1 day left".
export function timeLeftLabel(ms: number): string {
  if (ms >= DAY) {
    const days = Math.ceil(ms / DAY);
    return `${days} ${days === 1 ? "day" : "days"} left`;
  }
  if (ms > HOUR) return `${Math.ceil(ms / HOUR)} hours left`;
  return "Ends within the hour";
}

type Row = {
  id: string;
  title: string;
  cause: string | null;
  summary: string;
  content: BlogDoc | null;
  media_type: "image" | "video" | null;
  featured_image: string | null;
  featured_image_tablet: string | null;
  featured_image_mobile: string | null;
  featured_image_alt: string | null;
  featured_video: string | null;
  photo_caption: string | null;
  thanks_title: string | null;
  thanks_text: string | null;
  goal_amount: number;
  raised_amount: number;
  donate_url: string | null;
  view_button_label: string;
  donate_button_label: string;
  starts_at: string;
  ends_at: string;
  updated_at: string;
};

// Explicit list: anon has column grants only, so select=* would be refused.
const COLUMNS = [
  "id,title,cause,summary,content",
  "media_type,featured_image,featured_image_tablet,featured_image_mobile,featured_image_alt,featured_video",
  "photo_caption,thanks_title,thanks_text",
  "goal_amount,raised_amount,donate_url,view_button_label,donate_button_label,starts_at,ends_at,updated_at",
].join(",");

function config(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key ? { url, key } : null;
}

function isSafeLink(value: string | null): value is string {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function mediaFrom(row: Row): FundraiserMediaData {
  const desktop = row.featured_image ?? row.featured_image_tablet ?? row.featured_image_mobile;
  // A video campaign without a usable video falls back to its photos rather than an empty frame.
  if (row.media_type === "video" && isSafeLink(row.featured_video)) {
    return { type: "video", src: row.featured_video, poster: desktop };
  }
  return {
    type: "image",
    mobile: row.featured_image_mobile,
    tablet: row.featured_image_tablet,
    desktop: row.featured_image,
    alt: row.featured_image_alt,
  };
}

export async function getLiveFundraiser(): Promise<LiveFundraiser | null> {
  const cfg = config();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.url}/rest/v1/fundraisers?select=${COLUMNS}&limit=1`, {
      headers: { apikey: cfg.key, Accept: "application/json" },
      next: { revalidate: FUNDRAISER_REVALIDATE_SECONDS, tags: [FUNDRAISER_TAG] },
    });
    if (!res.ok) throw new Error(`Fundraiser source returned HTTP ${res.status}.`);
    const row = ((await res.json()) as Row[])[0];
    if (!row || !isSafeLink(row.donate_url)) return null;

    // The cached copy can outlive the end date by a few minutes; re-check the window here.
    const now = Date.now();
    if (now < new Date(row.starts_at).getTime() || now >= new Date(row.ends_at).getTime()) return null;

    return {
      id: row.id,
      title: row.title,
      cause: row.cause,
      summary: row.summary,
      content: row.content ?? { type: "doc", content: [] },
      media: mediaFrom(row),
      shareImage: row.featured_image ?? row.featured_image_tablet ?? row.featured_image_mobile,
      shareImageAlt: row.featured_image_alt,
      photoCaption: row.photo_caption?.trim() || DEFAULT_PHOTO_CAPTION,
      thanksTitle: row.thanks_title?.trim() || DEFAULT_THANKS_TITLE,
      thanksText: row.thanks_text?.trim() || DEFAULT_THANKS_TEXT,
      goalAmount: Number(row.goal_amount),
      raisedAmount: Number(row.raised_amount),
      donateUrl: row.donate_url,
      viewButtonLabel: row.view_button_label,
      donateButtonLabel: row.donate_button_label,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      updatedAt: row.updated_at,
      daysLeft: Math.max(1, Math.ceil((new Date(row.ends_at).getTime() - now) / 86_400_000)),
      timeLeft: timeLeftLabel(new Date(row.ends_at).getTime() - now),
    };
  } catch (error) {
    console.error("[fundraiser]", error instanceof Error ? error.message : error);
    return null;
  }
}

const RUPEES = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function formatInr(amount: number): string {
  return RUPEES.format(amount);
}

export function percentRaised(raised: number, goal: number): number {
  return goal > 0 ? Math.round((raised / goal) * 100) : 0;
}
