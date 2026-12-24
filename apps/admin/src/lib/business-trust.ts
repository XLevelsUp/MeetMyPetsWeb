import "server-only";

import { writeAuditLog } from "@/lib/audit";
import type { BusinessTrust, BusinessTrustAction, BusinessTrustDetail, BusinessTrustEvent, BusinessTrustFilter, BusinessTrustQuery, BusinessTrustResponse } from "@/lib/business-trust-contract";
import { publicSlug } from "@/lib/business-contract";
import { biz, db, failure, mediaUrl, num, QueryError, rows, sanitizeSearch, str, UUID_RE, type BusinessResult } from "@/lib/businesses";
import type { AdminRole } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import { TRUST_PERMANENT_BAN_SCORE, TRUST_RESTORE_SCORE, TRUST_REVIEW_SCORE_CEILING, TRUST_TEMP_BAN_BELOW, trustStatusFor } from "@/lib/trust-constants";

type Row = Record<string, unknown>;
const COLUMNS = "id, business_name, slug, logo_path, status, deleted_at, trust_score, trust_warning_acknowledged, temporary_banned_at, temporary_ban_until";
const HISTORY_LIMIT = 200;

// Score limits per status, same as the backend's get_trust_status: above `over`, up to `upTo`.
export function scoreRange(filter: BusinessTrustFilter): { over?: number; upTo?: number } {
  switch (filter) {
    case "review":
      return { upTo: TRUST_REVIEW_SCORE_CEILING };
    case "permanently_banned":
      return { upTo: TRUST_PERMANENT_BAN_SCORE };
    case "temporary_banned":
      return { over: TRUST_PERMANENT_BAN_SCORE, upTo: TRUST_TEMP_BAN_BELOW - 1 };
    case "warning":
      return { over: TRUST_TEMP_BAN_BELOW - 1, upTo: TRUST_REVIEW_SCORE_CEILING };
    case "normal":
      return { over: TRUST_REVIEW_SCORE_CEILING };
    case "all":
      return {};
  }
}

export function toTrust(b: Row, now = Date.now()): BusinessTrust {
  const score = num(b.trust_score) ?? 0;
  const status = trustStatusFor(score) ?? "normal";
  // The backend keeps old ban dates when a score climbs back by itself; they only mean something during a temporary ban.
  const banned = status === "temporary_banned";
  const due = banned ? str(b.temporary_ban_until) : null;
  return {
    id: String(b.id),
    name: str(b.business_name),
    slug: publicSlug(str(b.slug)),
    logoUrl: mediaUrl(b.logo_path),
    businessStatus: str(b.status),
    closed: Boolean(b.deleted_at),
    score,
    status,
    warningAcknowledged: Boolean(b.trust_warning_acknowledged),
    banStartedAt: banned || status === "permanently_banned" ? str(b.temporary_banned_at) : null,
    reviewDueAt: due,
    reviewOverdue: due !== null && new Date(due).getTime() < now,
  };
}

// Open businesses by trust status; unfinished registrations are left out because they have no page to judge.
export async function listBusinessTrust(query: BusinessTrustQuery): Promise<BusinessResult<BusinessTrustResponse>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  const { page, pageSize, q, status } = query;
  const offset = (page - 1) * pageSize;
  try {
    let request = biz().from("businesses").select(COLUMNS, { count: "exact" }).is("deleted_at", null).neq("status", "draft");
    const { over, upTo } = scoreRange(status);
    if (over !== undefined) request = request.gt("trust_score", over);
    if (upTo !== undefined) request = request.lte("trust_score", upTo);
    const term = q ? sanitizeSearch(q) : "";
    if (UUID_RE.test(term)) request = request.or(`id.eq.${term},owner_account_id.eq.${term}`);
    else if (term) request = request.or(`business_name.ilike.*${term}*,slug.ilike.*${term}*,email.ilike.*${term}*`);
    // Lowest score first, so the most serious cases are on top.
    const { data, error, count } = await request.order("trust_score", { ascending: true }).order("id", { ascending: true }).range(offset, offset + pageSize - 1);
    if (error) throw new QueryError(error);
    const list = (data ?? []) as unknown as Row[];
    return { ok: true, data: { items: list.map((b) => toTrust(b)), page, pageSize, total: count ?? list.length } };
  } catch (error) {
    return failure(error);
  }
}

// Every automatic change to one score, newest first; null while the backend hasn't granted access to it.
async function history(id: string): Promise<BusinessTrustEvent[] | null> {
  let list: Row[];
  try {
    list = await rows(biz().from("trust_events").select("id, reason, delta, actor_pet_id, created_at").eq("business_id", id).order("created_at", { ascending: false }).limit(HISTORY_LIMIT));
  } catch (error) {
    if (error instanceof QueryError && error.error.code === "42501") return null;
    throw error;
  }
  const petIds = [...new Set(list.map((e) => str(e.actor_pet_id)).filter((v): v is string => v !== null))];
  const pets = petIds.length ? await rows(db().schema("pets").from("pets").select("id, name").in("id", petIds)) : [];
  const names = new Map(pets.map((p) => [String(p.id), str(p.name)]));
  return list.map((e) => ({ id: String(e.id), reason: String(e.reason), delta: num(e.delta) ?? 0, petName: names.get(String(e.actor_pet_id)) ?? null, createdAt: String(e.created_at) }));
}

export async function getBusinessTrust(id: string): Promise<BusinessResult<Omit<BusinessTrustDetail, "canChange">>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "unconfigured", message: "Supabase env vars are not set." };
  if (!UUID_RE.test(id)) return { ok: false, reason: "not_found", message: "No business with that id." };
  try {
    const [found, events] = await Promise.all([rows(biz().from("businesses").select(COLUMNS).eq("id", id).limit(1)), history(id)]);
    if (!found[0]) return { ok: false, reason: "not_found", message: "That business no longer exists." };
    return { ok: true, data: { business: toTrust(found[0]), events } };
  } catch (error) {
    return failure(error);
  }
}

export type TrustChangeResult = { ok: true } | { ok: false; status: number; message: string };

// Restore (555) or permanently ban (0), the same direct score change as pets: the backend's trigger sets or clears the ban dates.
export async function changeBusinessTrust(id: string, input: BusinessTrustAction, actor: { userId: string; email: string; role: AdminRole }): Promise<TrustChangeResult> {
  if (!isSupabaseConfigured()) return { ok: false, status: 500, message: "Supabase env vars are not set." };
  if (!UUID_RE.test(id)) return { ok: false, status: 404, message: "No business with that id." };
  const restoring = input.action === "restore";
  const newScore = restoring ? TRUST_RESTORE_SCORE : TRUST_PERMANENT_BAN_SCORE;
  try {
    const [found] = await rows(biz().from("businesses").select(COLUMNS).eq("id", id).limit(1));
    if (!found) return { ok: false, status: 404, message: "That business no longer exists." };
    const before = toTrust(found);
    if (before.closed) return { ok: false, status: 409, message: "This business is closed, so its trust can't be changed." };
    if (restoring && before.status === "normal") return { ok: false, status: 409, message: "This business is already in good standing." };
    if (!restoring && before.status === "permanently_banned") return { ok: false, status: 409, message: "This business is already permanently banned." };

    // Only if the score is still the one just read, so a change made meanwhile is never overwritten unseen.
    const updated = await rows(biz().from("businesses").update({ trust_score: newScore }).eq("id", id).eq("trust_score", before.score).select("id"));
    if (updated.length === 0) return { ok: false, status: 409, message: "The score changed a moment ago. Check it and try again." };

    const logged = await writeAuditLog({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: restoring ? "business.trust_restore" : "business.trust_ban",
      targetType: "business",
      targetId: id,
      reason: input.reason,
      metadata: { businessName: before.name, previousScore: before.score, newScore, previousStatus: before.status },
    });
    if (!logged.ok) {
      console.error("Business trust audit write failed:", logged.message);
      return { ok: false, status: 500, message: `The business was ${restoring ? "restored" : "banned"}, but this could not be saved in Audit Logs. Please tell the technical team.` };
    }
    return { ok: true };
  } catch (error) {
    console.error("Business trust change failed:", error);
    if (error instanceof QueryError && error.error.code === "42501") return { ok: false, status: 403, message: "The backend didn't allow this change. Ask the backend team." };
    return { ok: false, status: 500, message: "Something went wrong and nothing was changed. Please try again." };
  }
}
