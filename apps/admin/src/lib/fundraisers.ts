import "server-only";

import { writeAuditLog } from "@/lib/audit";
import type { AuditAction } from "@/lib/audit-actions";
import { sanitizeDoc, type BlogDoc } from "@/lib/blog-content";
import type { Revalidation } from "@/lib/blog-contract";
import { FUNDRAISER_PATHS, revalidateMarketing } from "@/lib/blog-revalidate";
import { isAllowedImageSrc } from "@/lib/blogs";
import {
  FUNDRAISER_LIMITS,
  VIDEO_UPLOAD,
  type Fundraiser,
  type FundraiserAction,
  type FundraiserInput,
  type FundraiserStatus,
  type FundraiserSummary,
  type MediaType,
} from "@/lib/fundraiser-contract";
import type { AdminRole } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";

// Fundraisers CMS adapter. Every write runs validate → write → audit → revalidate; never throws.

export type FundraiserResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "unconfigured" | "not_found" | "query_failed"; message: string };

export type FundraiserWriteResult =
  | { ok: true; id: string; status: FundraiserStatus; revalidation: Revalidation }
  | {
      ok: false;
      reason: "unconfigured" | "not_found" | "conflict" | "invalid" | "action_failed" | "unaudited";
      message: string;
    };

type Actor = { userId: string; email: string; role: AdminRole };

const TABLE = "fundraisers";
const AUDIT_TABLE = "admin_audit_logs";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIST_LIMIT = 200;

const SUMMARY_COLUMNS =
  "id,title,cause,status,goal_amount,raised_amount,starts_at,ends_at,created_at,updated_at,published_at";
const ROW_COLUMNS = `${SUMMARY_COLUMNS},summary,content,media_type,featured_image,featured_image_tablet,featured_image_mobile,featured_image_alt,featured_video,photo_caption,thanks_title,thanks_text,donate_url,view_button_label,donate_button_label`;

type Row = {
  id: string;
  title: string;
  cause: string | null;
  status: FundraiserStatus;
  goal_amount: number;
  raised_amount: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  summary: string;
  content: Record<string, unknown>;
  media_type: MediaType;
  featured_image: string | null;
  featured_image_tablet: string | null;
  featured_image_mobile: string | null;
  featured_image_alt: string | null;
  featured_video: string | null;
  photo_caption: string | null;
  thanks_title: string | null;
  thanks_text: string | null;
  donate_url: string | null;
  view_button_label: string;
  donate_button_label: string;
};

function db() {
  return createAdminClient();
}

const UNCONFIGURED = { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." } as const;
const NOT_FOUND = { ok: false, reason: "not_found", message: "No fundraiser with that id." } as const;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

// A missing table reads as a setup step, not a crash.
function readFailure(error: unknown): { ok: false; reason: "query_failed"; message: string } {
  const message = errorMessage(error, "Unknown query failure.");
  return {
    ok: false,
    reason: "query_failed",
    message: /fundraisers.*(does not exist|schema cache)|42P01|PGRST205/.test(message)
      ? "The fundraisers table is not set up on this database yet. Run migration 20261207000000_fundraisers.sql."
      : message,
  };
}

/* Reads */

async function lastEditors(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await db()
    .from(AUDIT_TABLE)
    .select("target_id,actor_email,created_at")
    .eq("target_type", "fundraiser")
    .in("target_id", ids)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`${AUDIT_TABLE}: ${error.message}`);
  const found = new Map<string, string>();
  for (const row of (data ?? []) as { target_id: string; actor_email: string }[]) {
    if (!found.has(row.target_id)) found.set(row.target_id, row.actor_email);
  }
  return found;
}

function toSummary(row: Row, editors: Map<string, string>): FundraiserSummary {
  return {
    id: row.id,
    title: row.title,
    cause: row.cause,
    status: row.status,
    goalAmount: Number(row.goal_amount),
    raisedAmount: Number(row.raised_amount),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    lastEditedBy: editors.get(row.id) ?? null,
  };
}

export async function listFundraisers(): Promise<FundraiserResult<FundraiserSummary[]>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  try {
    const { data, error } = await db()
      .from(TABLE)
      .select(SUMMARY_COLUMNS)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(LIST_LIMIT);
    if (error) throw new Error(`${TABLE}: ${error.message}`);
    const rows = (data ?? []) as Row[];
    const editors = await lastEditors(rows.map((row) => row.id));
    return { ok: true, data: rows.map((row) => toSummary(row, editors)) };
  } catch (error) {
    return readFailure(error);
  }
}

async function readRow(id: string): Promise<Row | null> {
  const { data, error } = await db().from(TABLE).select(ROW_COLUMNS).eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) throw new Error(`${TABLE}: ${error.message}`);
  return (data as Row | null) ?? null;
}

export async function getFundraiser(id: string): Promise<FundraiserResult<Fundraiser>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(id)) return NOT_FOUND;
  try {
    const row = await readRow(id);
    if (!row) return NOT_FOUND;
    const editors = await lastEditors([row.id]);
    return {
      ok: true,
      data: {
        ...toSummary(row, editors),
        summary: row.summary,
        content: row.content,
        mediaType: row.media_type ?? "image",
        featuredImage: row.featured_image,
        featuredImageTablet: row.featured_image_tablet,
        featuredImageMobile: row.featured_image_mobile,
        featuredImageAlt: row.featured_image_alt,
        featuredVideo: row.featured_video,
        photoCaption: row.photo_caption,
        thanksTitle: row.thanks_title,
        thanksText: row.thanks_text,
        donateUrl: row.donate_url,
        viewButtonLabel: row.view_button_label,
        donateButtonLabel: row.donate_button_label,
      },
    };
  } catch (error) {
    return readFailure(error);
  }
}

/* Writes */

function inputFromRow(row: Row): FundraiserInput {
  return {
    title: row.title,
    cause: row.cause,
    summary: row.summary,
    content: row.content,
    mediaType: row.media_type ?? "image",
    featuredImage: row.featured_image,
    featuredImageTablet: row.featured_image_tablet,
    featuredImageMobile: row.featured_image_mobile,
    featuredImageAlt: row.featured_image_alt,
    featuredVideo: row.featured_video,
    photoCaption: row.photo_caption,
    thanksTitle: row.thanks_title,
    thanksText: row.thanks_text,
    goalAmount: Number(row.goal_amount),
    raisedAmount: Number(row.raised_amount),
    donateUrl: row.donate_url,
    viewButtonLabel: row.view_button_label,
    donateButtonLabel: row.donate_button_label,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  };
}

// Checks Zod can't: image host, body size, and the bar for going live.
function prepare(input: FundraiserInput, goingLive: boolean): { ok: true; doc: BlogDoc } | { ok: false; message: string } {
  const photos = [
    ["Desktop photo", input.featuredImage],
    ["Tablet photo", input.featuredImageTablet],
    ["Mobile photo", input.featuredImageMobile],
  ] as const;
  for (const [label, src] of photos) {
    if (src && !isAllowedImageSrc(src)) {
      return { ok: false, message: `${label} must be uploaded here, not linked from another site.` };
    }
  }
  if (input.featuredVideo && !isAllowedVideoSrc(input.featuredVideo)) {
    return { ok: false, message: "The video must be uploaded here, not linked from another site." };
  }
  if (input.mediaType === "image" && photos.some(([, src]) => src) && !input.featuredImageAlt) {
    return { ok: false, message: "Describe the photo (image description) before saving." };
  }
  if (goingLive && input.mediaType === "video" && !input.featuredVideo) {
    return { ok: false, message: "Upload the video before going live, or switch the media to Photos." };
  }
  const doc = sanitizeDoc(input.content, isAllowedImageSrc);
  if (JSON.stringify(doc).length > FUNDRAISER_LIMITS.contentBytes) {
    return { ok: false, message: "The story is too large. Remove some images or tables." };
  }
  if (goingLive) {
    if (!input.donateUrl) return { ok: false, message: "Add the donate link before going live." };
    if (!input.startsAt || !input.endsAt) return { ok: false, message: "Set a start and an end date before going live." };
    if (new Date(input.endsAt).getTime() <= Date.now()) {
      return { ok: false, message: "The end date has already passed. Pick a later end date to go live." };
    }
  }
  return { ok: true, doc };
}

function columnsFrom(input: FundraiserInput, doc: BlogDoc) {
  return {
    title: input.title,
    cause: input.cause,
    summary: input.summary,
    content: doc,
    media_type: input.mediaType,
    featured_image: input.featuredImage,
    featured_image_tablet: input.featuredImageTablet,
    featured_image_mobile: input.featuredImageMobile,
    featured_image_alt: input.featuredImageAlt,
    featured_video: input.featuredVideo,
    photo_caption: input.photoCaption,
    thanks_title: input.thanksTitle,
    thanks_text: input.thanksText,
    goal_amount: input.goalAmount,
    raised_amount: input.raisedAmount,
    donate_url: input.donateUrl,
    view_button_label: input.viewButtonLabel,
    donate_button_label: input.donateButtonLabel,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
  };
}

function failure(error: unknown): FundraiserWriteResult {
  const message = errorMessage(error, "Unknown action failure.");
  // 23505 on fundraisers_one_live_key: someone else made another campaign live at the same moment.
  if (/fundraisers_one_live_key|23505/.test(message)) {
    return { ok: false, reason: "conflict", message: "Another fundraiser went live at the same time. Reload and try again." };
  }
  return { ok: false, reason: "action_failed", message: readFailure(error).message };
}

async function audit(
  actor: Actor,
  action: AuditAction,
  id: string,
  reason: string,
  metadata: Record<string, unknown>,
) {
  return writeAuditLog({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    targetType: "fundraiser",
    targetId: id,
    reason,
    metadata,
  });
}

// Only one campaign can be live, so going live ends whichever one currently is.
async function endOtherLive(exceptId: string | null, actor: Actor): Promise<void> {
  let request = db()
    .from(TABLE)
    .update({ status: "ended", updated_at: new Date().toISOString(), updated_by: actor.userId })
    .eq("status", "live")
    .is("deleted_at", null);
  if (exceptId) request = request.neq("id", exceptId);
  const { data, error } = await request.select("id,title");
  if (error) throw new Error(`${TABLE}: ${error.message}`);
  for (const row of (data ?? []) as { id: string; title: string }[]) {
    await audit(actor, "fundraiser.end", row.id, "Ended automatically: another fundraiser went live.", {
      title: row.title,
      previousStatus: "live",
    });
  }
}

async function finish(
  actor: Actor,
  action: AuditAction,
  row: { id: string; status: FundraiserStatus },
  reason: string,
  metadata: Record<string, unknown>,
  touchesPublic: boolean,
): Promise<FundraiserWriteResult> {
  const audited = await audit(actor, action, row.id, reason, metadata);
  const revalidation: Revalidation = touchesPublic ? await revalidateMarketing(FUNDRAISER_PATHS) : { status: "skipped" };
  if (!audited.ok) {
    return { ok: false, reason: "unaudited", message: `Saved, but the audit write failed: ${audited.message}` };
  }
  return { ok: true, ...row, revalidation };
}

export async function createFundraiser(
  input: FundraiserInput,
  intent: "save" | "publish",
  actor: Actor,
): Promise<FundraiserWriteResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  const publishing = intent === "publish";
  const prepared = prepare(input, publishing);
  if (!prepared.ok) return { ok: false, reason: "invalid", message: prepared.message };

  try {
    if (publishing) await endOtherLive(null, actor);
    const now = new Date().toISOString();
    const { data, error } = await db()
      .from(TABLE)
      .insert({
        ...columnsFrom(input, prepared.doc),
        status: publishing ? "live" : "draft",
        published_at: publishing ? now : null,
        created_at: now,
        updated_at: now,
        created_by: actor.userId,
        updated_by: actor.userId,
      })
      .select("id,status")
      .maybeSingle();
    if (error) throw new Error(`${TABLE}: ${error.message}`);
    const row = data as { id: string; status: FundraiserStatus } | null;
    if (!row) throw new Error(`${TABLE}: insert returned no row.`);

    return await finish(
      actor,
      publishing ? "fundraiser.publish" : "fundraiser.create",
      row,
      publishing ? "Created and made live." : "Created as a draft.",
      { title: input.title, goal: input.goalAmount, raised: input.raisedAmount, status: row.status },
      publishing,
    );
  } catch (error) {
    return failure(error);
  }
}

export async function updateFundraiser(
  id: string,
  input: FundraiserInput,
  intent: "save" | "publish",
  actor: Actor,
): Promise<FundraiserWriteResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(id)) return NOT_FOUND;

  try {
    const before = await readRow(id);
    if (!before) return NOT_FOUND;

    const publishing = intent === "publish" && before.status !== "live";
    // Editing a live campaign keeps the go-live bar: it must not lose its link or dates.
    const prepared = prepare(input, publishing || before.status === "live");
    if (!prepared.ok) return { ok: false, reason: "invalid", message: prepared.message };

    if (publishing) await endOtherLive(id, actor);
    const now = new Date().toISOString();
    const status: FundraiserStatus = publishing ? "live" : before.status;
    const { data, error } = await db()
      .from(TABLE)
      .update({
        ...columnsFrom(input, prepared.doc),
        status,
        published_at: publishing ? (before.published_at ?? now) : before.published_at,
        updated_at: now,
        updated_by: actor.userId,
      })
      .eq("id", id)
      .is("deleted_at", null)
      .select("id,status");
    if (error) throw new Error(`${TABLE}: ${error.message}`);
    const row = (data ?? [])[0] as { id: string; status: FundraiserStatus } | undefined;
    if (!row) return NOT_FOUND;

    const metadata: Record<string, unknown> = { title: input.title, previousStatus: before.status, status };
    if (Number(before.raised_amount) !== input.raisedAmount) {
      metadata.raised = { from: Number(before.raised_amount), to: input.raisedAmount };
    }
    if (Number(before.goal_amount) !== input.goalAmount) {
      metadata.goal = { from: Number(before.goal_amount), to: input.goalAmount };
    }

    return await finish(
      actor,
      publishing ? "fundraiser.publish" : "fundraiser.update",
      row,
      publishing ? "Made live." : "Edited.",
      metadata,
      status === "live" || before.status === "live",
    );
  } catch (error) {
    return failure(error);
  }
}

export async function applyFundraiserAction(
  id: string,
  action: FundraiserAction,
  reason: string | undefined,
  actor: Actor,
): Promise<FundraiserWriteResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(id)) return NOT_FOUND;

  try {
    const before = await readRow(id);
    if (!before) return NOT_FOUND;

    const now = new Date().toISOString();
    let patch: Record<string, unknown>;
    let auditAction: AuditAction;
    let auditReason: string;

    if (action === "publish") {
      if (before.status === "live") return { ok: false, reason: "conflict", message: "This fundraiser is already live." };
      // Re-check what is stored: it was saved as a draft, under a lower bar.
      const prepared = prepare(inputFromRow(before), true);
      if (!prepared.ok) return { ok: false, reason: "invalid", message: prepared.message };
      await endOtherLive(id, actor);
      patch = { status: "live", published_at: before.published_at ?? now };
      auditAction = "fundraiser.publish";
      auditReason = reason || "Made live.";
    } else if (action === "end") {
      if (before.status !== "live") return { ok: false, reason: "conflict", message: "Only a live fundraiser can be ended." };
      patch = { status: "ended" };
      auditAction = "fundraiser.end";
      auditReason = reason || "Ended.";
    } else {
      patch = { deleted_at: now, deleted_by: actor.userId };
      auditAction = "fundraiser.delete";
      auditReason = reason ?? "Deleted.";
    }

    const { data, error } = await db()
      .from(TABLE)
      .update({ ...patch, updated_at: now, updated_by: actor.userId })
      .eq("id", id)
      .is("deleted_at", null)
      .select("id,status");
    if (error) throw new Error(`${TABLE}: ${error.message}`);
    const row = (data ?? [])[0] as { id: string; status: FundraiserStatus } | undefined;
    if (!row) return NOT_FOUND;

    return await finish(
      actor,
      auditAction,
      row,
      auditReason,
      { title: before.title, previousStatus: before.status },
      before.status === "live" || action === "publish",
    );
  } catch (error) {
    return failure(error);
  }
}

export async function refreshFundraiserPages(): Promise<Revalidation> {
  return revalidateMarketing(FUNDRAISER_PATHS);
}

/* Video uploads */

function videoPrefix(): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  return base ? `${base}/storage/v1/object/public/${VIDEO_UPLOAD.bucket}/` : null;
}

// A video the website can play: an upload in our own bucket, never a third-party link.
export function isAllowedVideoSrc(src: string): boolean {
  const prefix = videoPrefix();
  if (!prefix || !src.startsWith(prefix)) return false;
  const rest = src.slice(prefix.length);
  return /^[A-Za-z0-9/_.-]+$/.test(rest) && !rest.includes("..");
}

// Signs a one-time direct upload; type and size are also enforced by the bucket itself.
export async function createVideoUpload(
  contentType: (typeof VIDEO_UPLOAD.types)[number],
): Promise<{ ok: true; uploadUrl: string; publicUrl: string } | { ok: false; reason: "unconfigured" | "action_failed"; message: string }> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  const ext = contentType === "video/webm" ? "webm" : "mp4";
  const path = `videos/${crypto.randomUUID()}.${ext}`;
  try {
    const bucket = db().storage.from(VIDEO_UPLOAD.bucket);
    const { data, error } = await bucket.createSignedUploadUrl(path);
    if (error || !data) {
      const message = error?.message ?? "No upload link returned.";
      return {
        ok: false,
        reason: "action_failed",
        message: /bucket not found/i.test(message)
          ? "Video storage is not set up on this database yet. Run migration 20261208000000_fundraiser_media_and_copy.sql."
          : message,
      };
    }
    return { ok: true, uploadUrl: data.signedUrl, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
  } catch (error) {
    return { ok: false, reason: "action_failed", message: errorMessage(error, "Could not prepare the upload.") };
  }
}
