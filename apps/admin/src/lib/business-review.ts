import "server-only";

import type {
  BusinessReview,
  ChangeRequest,
  ChangeEmailRequest,
  CloseBusinessRequest,
  PublicOwnerNameRequest,
  ChangeRequestDecision,
  DocumentDecisionRequest,
  NameChangesResponse,
  Duplicate,
  ReviewCounts,
  ReviewDecisionRequest,
  ReviewQueueQuery,
  ReviewQueueResponse,
} from "@/lib/business-review-contract";
import { biz, db, failure, lookup, mediaUrl, QueryError, rows, sanitizeSearch, str, UUID_RE, type BusinessResult } from "@/lib/businesses";
import { DAY_THRESHOLDS } from "@/lib/day-thresholds";
import { businessOwnerNameAad, unlockValues, type UnlockFailure } from "@/lib/locked-data";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import { activeRestrictionsFor } from "@/lib/users";

// Business Verification adapter. Reads with the secret key; every decision goes through the backend's staff RPCs,
// which check the transition, send the owner's push and write admin_audit_logs themselves (never insert those here).

type Row = Record<string, unknown>;

const UNCONFIGURED = { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." } as const;
const REVIEWABLE = ["under_review", "changes_needed", "verified", "suspended"];
const DAY_MS = 86_400_000;
// Matches no row: used when no category needs a licence, so the licence filter shows nothing.
const NO_ID = "00000000-0000-0000-0000-000000000000";

export type ReviewActionResult =
  | { ok: true }
  | { ok: false; reason: "unconfigured" | "not_found" | "invalid" | "forbidden" | "conflict" | "failed"; message: string };

const countDocs = (docs: Row[]) => ({
  pending: docs.filter((d) => d.status === "pending").length,
  accepted: docs.filter((d) => d.status === "accepted").length,
  rejected: docs.filter((d) => d.status === "rejected").length,
});

// Optional reads (review log, change requests) must never block the review itself.
function optional(request: PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>, label: string): Promise<Row[]> {
  return rows(request).catch((error) => {
    console.error(`Business review ${label} read failed:`, error);
    return [] as Row[];
  });
}

async function countStatus(status: string, submittedBefore?: string): Promise<number> {
  let request = biz().from("businesses").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("status", status);
  if (submittedBefore) request = request.lt("submitted_at", submittedBefore);
  const { count, error } = await request;
  if (error) throw new QueryError(error);
  return count ?? 0;
}

async function countChangeRequests(): Promise<number> {
  const { count, error } = await biz().from("change_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) {
    console.error("Business change_requests count failed:", error);
    return 0;
  }
  return count ?? 0;
}

async function reviewCounts(): Promise<ReviewCounts> {
  // Overdue = waiting past the panel's amber threshold, the same line the waiting badge turns amber at.
  const overdueBefore = new Date(Date.now() - DAY_THRESHOLDS.waiting.amber * DAY_MS).toISOString();
  const [underReview, changeRequests, overdue, changesNeeded, verified, suspended] = await Promise.all([
    countStatus("under_review"),
    countChangeRequests(),
    countStatus("under_review", overdueBefore),
    countStatus("changes_needed"),
    countStatus("verified"),
    countStatus("suspended"),
  ]);
  return { underReview, changeRequests, overdue, changesNeeded, verified, suspended };
}

export async function listReviewQueue(query: ReviewQueueQuery): Promise<BusinessResult<ReviewQueueResponse>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  const { page, pageSize, q, status, dir, categoryId, state } = query;
  const offset = (page - 1) * pageSize;
  const withRequests = status === "change_requests";
  // Name changes are a separate list; a stray queue request for them falls back to the waiting queue.
  const listStatus = status === "name_changes" ? "under_review" : status;
  const needsLicence = query.licence === "needed";

  try {
    // Inner joins filter inside the database, so the request stays short however many businesses match.
    const licensedIds = needsLicence
      ? (await rows(biz().from("categories").select("id").not("licence_hint", "is", null))).map((c) => String(c.id))
      : [];
    const columns = [
      "*",
      withRequests ? "change_requests!inner(status)" : null,
      needsLicence ? "business_categories!inner(category_id)" : null,
    ].filter(Boolean).join(",");

    let request = biz().from("businesses").select(columns, { count: "exact" }).is("deleted_at", null);
    request = listStatus === "all" || withRequests ? request.in("status", REVIEWABLE) : request.eq("status", listStatus);
    if (withRequests) request = request.eq("change_requests.status", "pending");
    if (needsLicence) {
      request = licensedIds.length ? request.in("business_categories.category_id", licensedIds) : request.eq("id", NO_ID);
    }
    if (categoryId !== "all") request = request.eq("primary_category_id", categoryId);
    if (state) request = request.eq("state", state);
    if (q) {
      const term = sanitizeSearch(q);
      if (term) {
        request = UUID_RE.test(term)
          ? request.or(`id.eq.${term},owner_account_id.eq.${term}`)
          : request.or(`business_name.ilike.*${term}*,slug.ilike.*${term}*,city.ilike.*${term}*,email.ilike.*${term}*`);
      }
    }

    const { data, error, count } = await request
      .order("submitted_at", { ascending: dir === "asc", nullsFirst: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new QueryError(error);
    const list = (data ?? []) as unknown as Row[];
    const listIds = list.map((b) => String(b.id));
    const none = Promise.resolve([] as Row[]);

    const [categories, docs, sentBack, pending, counts] = await Promise.all([
      lookup("categories"),
      listIds.length ? rows(biz().from("documents").select("business_id, status").in("business_id", listIds)) : none,
      listIds.length ? optional(biz().from("review_log").select("business_id").in("business_id", listIds).eq("to_status", "changes_needed"), "review_log") : none,
      listIds.length ? optional(biz().from("change_requests").select("business_id").in("business_id", listIds).eq("status", "pending"), "change_requests") : none,
      reviewCounts(),
    ]);
    const resubmitted = new Set(sentBack.map((r) => String(r.business_id)));
    const withRequest = new Set(pending.map((r) => String(r.business_id)));

    return {
      ok: true,
      data: {
        items: list.map((b) => ({
          id: String(b.id),
          name: str(b.business_name),
          slug: str(b.slug),
          logoUrl: mediaUrl(b.logo_path),
          category: categories.get(String(b.primary_category_id)) ?? null,
          city: str(b.city),
          status: str(b.status),
          submittedAt: str(b.submitted_at),
          documents: countDocs(docs.filter((d) => String(d.business_id) === String(b.id))),
          resubmitted: b.status === "under_review" && resubmitted.has(String(b.id)),
          hasChangeRequest: withRequest.has(String(b.id)),
        })),
        page,
        pageSize,
        total: count ?? list.length,
        counts,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

const humanize = (v: string) => v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function show(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map((v) => (typeof v === "string" ? humanize(v) : String(v))).join(", ") || null;
  return String(value);
}

// Turns the owner's requested changes into before → after rows, using names instead of ids.
function toChangeRequest(request: Row, business: Row, verification: Row, chosenNames: string[], categoryName: (id: unknown) => string | null): ChangeRequest {
  const changes = (request.changes && typeof request.changes === "object" ? request.changes : {}) as Row;
  const rowsOut: ChangeRequest["changes"] = [];
  for (const [field, after] of Object.entries(changes)) {
    if (field === "owner_name_enc") continue;
    if (field === "categories") {
      const list = Array.isArray(after) ? (after as Row[]) : [];
      rowsOut.push({ field, before: chosenNames.join(", ") || null, after: list.map((c) => categoryName(c.category_id) ?? str(c.other_text) ?? "").filter(Boolean).join(", ") || null });
    } else if (field === "primary_category_id") {
      rowsOut.push({ field, before: categoryName(business.primary_category_id), after: categoryName(after) });
    } else if (field === "gst_number" || field === "no_gst") {
      rowsOut.push({ field, before: show(verification[field]), after: show(after) });
    } else {
      rowsOut.push({ field, before: show(business[field]), after: show(after) });
    }
  }
  return {
    id: String(request.id),
    createdAt: str(request.created_at),
    changes: rowsOut,
    ownerNameChanged: Boolean(str(changes.owner_name_enc)),
    documentIds: Array.isArray(request.document_ids) ? (request.document_ids as unknown[]).map(String) : [],
  };
}

// Other businesses sharing this one's GST number, phone or email: a sign of a duplicate or copied listing.
async function findDuplicates(id: string, business: Row, gstNumber: string | null): Promise<Duplicate[]> {
  const phone = str(business.primary_phone);
  const email = str(business.email)?.toLowerCase() ?? null;
  const none = Promise.resolve([] as Row[]);
  const [byGst, byPhone, byEmail] = await Promise.all([
    gstNumber ? optional(biz().from("verification").select("business_id").eq("gst_number", gstNumber).neq("business_id", id), "duplicate gst") : none,
    phone ? optional(biz().from("businesses").select("id").eq("primary_phone", phone).neq("id", id), "duplicate phone") : none,
    email ? optional(biz().from("businesses").select("id").ilike("email", email).neq("id", id), "duplicate email") : none,
  ]);

  const matches = new Map<string, Set<Duplicate["matches"][number]>>();
  const add = (bid: unknown, match: Duplicate["matches"][number]) => {
    const key = String(bid);
    if (!matches.has(key)) matches.set(key, new Set());
    matches.get(key)!.add(match);
  };
  byGst.forEach((r) => add(r.business_id, "gst"));
  byPhone.forEach((r) => add(r.id, "phone"));
  byEmail.forEach((r) => add(r.id, "email"));
  if (matches.size === 0) return [];

  const others = await optional(biz().from("businesses").select("id, business_name, status, deleted_at").in("id", [...matches.keys()].slice(0, 20)), "duplicate names");
  return others.map((o) => ({
    id: String(o.id),
    name: str(o.business_name),
    status: str(o.status),
    closed: Boolean(o.deleted_at),
    matches: [...(matches.get(String(o.id)) ?? [])],
  }));
}

async function ownerAccount(ownerId: string | null): Promise<{ email: string | null; account: BusinessReview["ownerAccount"] }> {
  if (!ownerId) return { email: null, account: null };
  try {
    const [found] = await rows(db().schema("identity").from("accounts").select("email, status, deleted_at").eq("id", ownerId));
    const restriction = (await activeRestrictionsFor("account", [ownerId])).get(ownerId) ?? null;
    if (!found) return { email: null, account: null };
    return {
      email: str(found.email),
      account: {
        status: str(found.status),
        deleted: Boolean(found.deleted_at),
        restriction: restriction ? { kind: restriction.kind, reason: restriction.reason || null } : null,
      },
    };
  } catch (error) {
    console.error("Business owner account read failed:", error);
    return { email: null, account: null };
  }
}

export async function getBusinessReview(id: string): Promise<BusinessResult<BusinessReview>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(id)) return { ok: false, reason: "not_found", message: "No business with that id." };

  try {
    const { data, error } = await biz().from("businesses").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
    if (error) throw new QueryError(error);
    if (!data) return { ok: false, reason: "not_found", message: "That business no longer exists." };
    const b = data as Row;
    const ownerId = str(b.owner_account_id);

    const [categoryRows, chosen, docs, verification, owner, history, requests, publicNames] = await Promise.all([
      rows(biz().from("categories").select("*")),
      rows(biz().from("business_categories").select("category_id").eq("business_id", id)),
      rows(biz().from("documents").select("*").eq("business_id", id).order("created_at", { ascending: false })),
      rows(biz().from("verification").select("*").eq("business_id", id)),
      ownerAccount(ownerId),
      optional(biz().from("review_log").select("*").eq("business_id", id).order("created_at", { ascending: false }).limit(50), "review_log"),
      optional(biz().from("change_requests").select("*").eq("business_id", id).eq("status", "pending").order("created_at", { ascending: false }).limit(1), "change_requests"),
      optional(biz().from("owner_public_names").select("owner_name, set_at").eq("business_id", id).limit(1), "owner_public_names"),
    ]);

    const categoryById = new Map(categoryRows.map((c) => [String(c.id), c]));
    const categoryName = (cid: unknown) => str(categoryById.get(String(cid))?.name) ?? str(categoryById.get(String(cid))?.code);
    const chosenIds = [...new Set(chosen.map((c) => String(c.category_id)))];
    const licenceFor = chosenIds.map((cid) => categoryById.get(cid)).filter((c) => c && str(c.licence_hint)).map((c) => String(c!.name ?? c!.code));
    const v = verification[0] ?? {};
    const gstNumber = str(v.gst_number);
    const locationTypes = Array.isArray(b.location_types) ? (b.location_types as string[]) : [];

    // Mirrors the backend's submit rules (business-backend.md §4) so the reviewer sees what should be there.
    const required = [
      ...(locationTypes.includes("physical_store") ? ["storefront_photo"] : []),
      ...(v.no_gst === true ? ["pan_or_id_proof"] : []),
      ...(licenceFor.length > 0 ? ["category_licence"] : []),
    ];

    const duplicates = await findDuplicates(id, b, gstNumber);

    return {
      ok: true,
      data: {
        id: String(b.id),
        name: str(b.business_name),
        slug: str(b.slug),
        logoUrl: mediaUrl(b.logo_path),
        category: categoryName(b.primary_category_id),
        city: str(b.city),
        status: str(b.status),
        submittedAt: str(b.submitted_at),
        documents: docs.map((d) => ({
          id: String(d.id),
          type: String(d.document_type ?? ""),
          fileName: str(d.file_name),
          mimeType: str(d.mime_type),
          status: String(d.status ?? "pending"),
          rejectionReason: str(d.rejection_reason),
          reviewedAt: str(d.reviewed_at),
          createdAt: str(d.created_at),
        })),
        resubmitted: b.status === "under_review" && history.some((h) => h.to_status === "changes_needed"),
        hasChangeRequest: requests.length > 0,
        statusReason: str(b.status_reason),
        verifiedAt: str(b.verified_at),
        ownerAccountId: ownerId,
        ownerEmail: owner.email,
        ownerNameLocked: Boolean(str(v.owner_name_enc)),
        publicOwnerName: str(publicNames[0]?.owner_name),
        publicOwnerNameSetAt: str(publicNames[0]?.set_at),
        gstNumber,
        noGst: v.no_gst === true,
        gstCheckStatus: str(v.gst_check_status),
        termsAccepted: Boolean(v.terms_consent_id),
        requiredDocuments: required,
        licenceFor,
        history: history.map((h) => ({
          id: String(h.id),
          action: str(h.action),
          fromStatus: str(h.from_status),
          toStatus: str(h.to_status),
          actorRole: str(h.actor_role),
          reason: str(h.reason),
          createdAt: str(h.created_at),
        })),
        changeRequest: requests[0] ? toChangeRequest(requests[0], b, v, chosenIds.map(categoryName).filter((n): n is string => Boolean(n)), categoryName) : null,
        duplicates,
        ownerAccount: owner.account,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

// Backend errors as sentences a reviewer can act on.
function rpcFailure(error: { code?: string; message?: string }): ReviewActionResult {
  const message = error.message ?? "";
  if (error.code === "42501") return { ok: false, reason: "forbidden", message: "You aren't allowed to do this. Only super admins and moderators can review businesses." };
  if (error.code === "P0002") return { ok: false, reason: "not_found", message: "That business, document or change request no longer exists." };
  if (/is not allowed|not pending|already/i.test(message)) return { ok: false, reason: "conflict", message: "This has changed since you opened it. Reload and try again." };
  if (/nothing_to_change/i.test(message)) return { ok: false, reason: "invalid", message: "That's already the name shown. Nothing was changed." };
  if (/already closed/i.test(message)) return { ok: false, reason: "conflict", message: "This business is already closed." };
  if (/invalid_email/i.test(message)) return { ok: false, reason: "invalid", message: "That email address isn't valid. Check it and try again." };
  if (error.code === "23505") return { ok: false, reason: "conflict", message: "Another business already uses this email." };
  if (/reason is required|reason_required/i.test(message)) return { ok: false, reason: "invalid", message: "Please write a reason first." };
  if (error.code === "22023") return { ok: false, reason: "failed", message: "Your sign-in couldn't be confirmed. Sign out and in again." };
  console.error("Business review RPC failed:", error);
  return { ok: false, reason: "failed", message: "Something went wrong and nothing was changed. Please try again." };
}

const NEW_STATUS = { verify: "verified", request_changes: "changes_needed", suspend: "suspended", unsuspend: "verified" } as const;

// actorId comes only from the verified staff session (requireRole), never from the request body.
export async function decideBusiness(actorId: string, businessId: string, input: ReviewDecisionRequest): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(businessId)) return { ok: false, reason: "not_found", message: "No business with that id." };
  const { error } = await biz().rpc("set_status", {
    p_business_id: businessId,
    p_new_status: NEW_STATUS[input.action],
    p_reason: input.reason?.trim() || null,
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

export async function decideDocument(actorId: string, documentId: string, input: DocumentDecisionRequest): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(documentId)) return { ok: false, reason: "not_found", message: "No document with that id." };
  const { error } = await biz().rpc("review_document", {
    p_document_id: documentId,
    p_status: input.status,
    p_reason: input.status === "rejected" ? input.reason.trim() : null,
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

// Accepting copies the requested values into the live business; attached documents follow the decision.
export async function decideChangeRequest(actorId: string, requestId: string, input: ChangeRequestDecision): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(requestId)) return { ok: false, reason: "not_found", message: "No change request with that id." };
  const { error } = await biz().rpc("review_change_request", {
    p_request_id: requestId,
    p_accept: input.accept,
    p_reason: input.accept ? null : input.reason.trim(),
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

// Staff change a business email; the backend marks it verified, cancels old codes and writes the review log and audit.
export async function changeBusinessEmail(actorId: string, businessId: string, input: ChangeEmailRequest): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(businessId)) return { ok: false, reason: "not_found", message: "No business with that id." };
  const { error } = await biz().rpc("set_business_email", {
    p_business_id: businessId,
    p_email: input.email,
    p_reason: input.reason.trim(),
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

// Closing hides the business for good (the backend sets deleted_at); there is no reopen. The owner is told.
export async function closeBusiness(actorId: string, businessId: string, input: CloseBusinessRequest): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(businessId)) return { ok: false, reason: "not_found", message: "No business with that id." };
  const { error } = await biz().rpc("close_business", { p_business_id: businessId, p_reason: input.reason.trim(), p_actor_id: actorId });
  return error ? rpcFailure(error) : { ok: true };
}

// The public owner name on the verified card, set through the staff edit RPC (audited, reason required).
export async function setPublicOwnerName(actorId: string, businessId: string, input: PublicOwnerNameRequest): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(businessId)) return { ok: false, reason: "not_found", message: "No business with that id." };
  const { error } = await biz().rpc("staff_update_business", {
    p_business_id: businessId,
    p_changes: { owner_public_name: input.name.trim().replace(/\s+/g, " ") },
    p_reason: input.reason.trim(),
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

// Owners' new display names waiting for staff, oldest first, with the businesses each owner runs.
export async function listNameChanges(): Promise<BusinessResult<NameChangesResponse>> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  try {
    const requests = await rows(
      biz().from("display_name_requests").select("id, account_id, old_name, new_name, created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(200),
    );
    const accountIds = [...new Set(requests.map((r) => String(r.account_id)))];
    const owned = accountIds.length
      ? await rows(biz().from("businesses").select("id, business_name, owner_account_id").in("owner_account_id", accountIds).is("deleted_at", null))
      : [];
    return {
      ok: true,
      data: {
        items: requests.map((r) => ({
          id: String(r.id),
          accountId: String(r.account_id),
          oldName: str(r.old_name),
          newName: String(r.new_name ?? ""),
          createdAt: str(r.created_at),
          businesses: owned.filter((b) => String(b.owner_account_id) === String(r.account_id)).map((b) => ({ id: String(b.id), name: str(b.business_name) })),
        })),
      },
    };
  } catch (error) {
    return failure(error);
  }
}

// Approving shows the new name in the app; rejecting keeps the old one. The backend audits it and tells the owner.
export async function decideNameChange(actorId: string, requestId: string, input: ChangeRequestDecision): Promise<ReviewActionResult> {
  if (!isSupabaseConfigured()) return UNCONFIGURED;
  if (!UUID_RE.test(requestId)) return { ok: false, reason: "not_found", message: "No name change with that id." };
  const { error } = await biz().rpc("review_display_name", {
    p_request_id: requestId,
    p_accept: input.accept,
    p_reason: input.accept ? null : input.reason.trim(),
    p_actor_id: actorId,
  });
  return error ? rpcFailure(error) : { ok: true };
}

// The owner's legal name (and a requested new one), unlocked through admin-decrypt, which records the reason first.
export async function unlockOwnerName(
  businessId: string,
  reason: string,
): Promise<{ ok: true; ownerName: string | null; requestedOwnerName: string | null } | UnlockFailure> {
  if (!UUID_RE.test(businessId)) return { ok: false, reason: "not_found", status: 404, detail: "bad id" };
  try {
    const [[business], [verification], requests] = await Promise.all([
      rows(biz().from("businesses").select("owner_account_id").eq("id", businessId)),
      rows(biz().from("verification").select("owner_name_enc").eq("business_id", businessId)),
      optional(biz().from("change_requests").select("changes").eq("business_id", businessId).eq("status", "pending").limit(1), "change_requests"),
    ]);
    const ownerId = str(business?.owner_account_id);
    const current = str(verification?.owner_name_enc);
    const requested = str((requests[0]?.changes as Row | undefined)?.owner_name_enc);
    if (!ownerId || (!current && !requested)) return { ok: false, reason: "not_found", status: 404, detail: "no owner name" };

    const aad = businessOwnerNameAad(ownerId, businessId);
    const values = [
      ...(current ? [{ name: "owner_name", aad, value: current }] : []),
      ...(requested ? [{ name: "requested_owner_name", aad, value: requested }] : []),
    ];
    const result = await unlockValues({ type: "account", id: ownerId }, reason, values);
    return result.ok
      ? { ok: true, ownerName: result.results.owner_name ?? null, requestedOwnerName: result.results.requested_owner_name ?? null }
      : result;
  } catch (error) {
    return { ok: false, reason: "failed", status: 502, detail: error instanceof Error ? error.message : "read failed" };
  }
}
