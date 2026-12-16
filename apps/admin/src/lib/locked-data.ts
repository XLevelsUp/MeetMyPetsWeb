import "server-only";

import { createClient } from "@/lib/supabase/server";

export { isValidUnlockReason } from "@/lib/locked-data-constants";

// Unlocking encrypted user data through the backend's Edge Functions (admin-decrypt, certificate-file).

const FUNCTION_TIMEOUT_MS = 20_000;

// "true" only where the backend has encrypted the data (Staging today); off keeps the old readable path.
export function isEncryptedDataOn(): boolean {
  return process.env.ADMIN_ENCRYPTED_DATA === "true";
}

// Profile columns for state/district placement; with encryption on, the ~1 km helpers are renamed to latitude/longitude.
export function profileLocationColumns(): string {
  return isEncryptedDataOn()
    ? "account_id,country,state,city,latitude:latitude_approx,longitude:longitude_approx"
    : "account_id,country,state,city,latitude,longitude";
}

export type UnlockFailure = {
  ok: false;
  reason: "unauthenticated" | "forbidden" | "not_found" | "bad_request" | "failed";
  status: number;
  detail: string;
};

export type UnlockedFile = { ok: true; body: ArrayBuffer; contentType: string };

function failureFor(status: number, detail: string): UnlockFailure {
  if (status === 401) return { ok: false, reason: "unauthenticated", status: 401, detail };
  if (status === 403) return { ok: false, reason: "forbidden", status: 403, detail };
  if (status === 404) return { ok: false, reason: "not_found", status: 404, detail };
  if (status === 400) return { ok: false, reason: "bad_request", status: 400, detail };
  return { ok: false, reason: "failed", status: 502, detail };
}

async function errorDetail(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: unknown; message?: unknown } | null;
  const parts = [body?.error, body?.message].filter((part) => typeof part === "string");
  return parts.length > 0 ? parts.join(": ") : `HTTP ${res.status}`;
}

// The staff member's own token, so the backend checks their role and logs them as the actor.
async function staffAccessToken(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

// POSTs to one of the backend's Edge Functions as the signed-in staff member.
async function callFunction(name: "certificate-file" | "admin-decrypt" | "business-document", body: unknown): Promise<Response | UnlockFailure> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !apikey) return failureFor(500, "Supabase env vars are not set.");

  const token = await staffAccessToken();
  if (!token) return failureFor(401, "No session token.");

  try {
    return await fetch(`${base}/functions/v1/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, apikey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(FUNCTION_TIMEOUT_MS),
    });
  } catch (error) {
    return failureFor(502, error instanceof Error ? error.message : `${name} request failed.`);
  }
}

export type LockedValue = { name: string; aad: string; value: string };
export type UnlockedValues = { ok: true; results: Record<string, string | null> };

// One admin-decrypt call: every value must belong to `targetId`; a value the backend cannot unlock comes back null.
export async function unlockValues(
  target: { type: "account" | "conversation"; id: string },
  reason: string,
  values: LockedValue[],
): Promise<UnlockedValues | UnlockFailure> {
  const res = await callFunction("admin-decrypt", {
    target_type: target.type,
    target_id: target.id.toLowerCase(),
    reason: reason.trim(),
    values,
  });
  if (!(res instanceof Response)) return res;
  if (!res.ok) return failureFor(res.status, await errorDetail(res));

  try {
    const body = (await res.json()) as { results?: Record<string, { text?: unknown; error?: unknown }> };
    const results: Record<string, string | null> = {};
    for (const { name } of values) {
      const text = body.results?.[name]?.text;
      results[name] = typeof text === "string" ? text : null;
    }
    return { ok: true, results };
  } catch (error) {
    return failureFor(502, error instanceof Error ? error.message : "admin-decrypt returned an unreadable reply.");
  }
}

// The AAD that binds a certificate's details_enc to its owner, pet and type (ids lower-case, per the handover).
export function certificateDetailsAad(ownerAccountId: string, petId: string, certificateType: string): string {
  return `account:${ownerAccountId.toLowerCase()}:certificate:${petId.toLowerCase()}:${certificateType}`;
}

export type CertificateDetails = {
  certificateNumber: string | null;
  issuedBy: string | null;
  veterinarian: string | null;
  clinicName: string | null;
  notes: string | null;
};

// details_enc unlocks to a JSON string of the old column names; blanks and odd values become null.
export function parseCertificateDetails(text: string): CertificateDetails | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
      if (typeof value === "number") return String(value);
    }
    return null;
  };
  return {
    certificateNumber: pick("certificate_number", "certificateNumber"),
    issuedBy: pick("issued_by", "issuedBy"),
    veterinarian: pick("veterinarian"),
    clinicName: pick("clinic_name", "clinicName"),
    notes: pick("notes"),
  };
}

// The AAD that binds a business's owner_name_enc to its owner and business (business-backend.md §9.2).
export function businessOwnerNameAad(ownerAccountId: string, businessId: string): string {
  return `account:${ownerAccountId.toLowerCase()}:business:${businessId.toLowerCase()}:owner_name`;
}

export async function openCertificateFile(certificateId: string, reason: string): Promise<UnlockedFile | UnlockFailure> {
  return readFile(await callFunction("certificate-file", { certificate_id: certificateId, reason: reason.trim() }));
}

// One business document through business-document, which logs open_business_document before answering.
export async function openBusinessDocument(documentId: string, reason: string): Promise<UnlockedFile | UnlockFailure> {
  return readFile(await callFunction("business-document", { document_id: documentId, reason: reason.trim() }));
}

async function readFile(res: Response | UnlockFailure): Promise<UnlockedFile | UnlockFailure> {
  if (!(res instanceof Response)) return res;

  try {
    if (!res.ok) return failureFor(res.status, await errorDetail(res));
    return {
      ok: true,
      body: await res.arrayBuffer(),
      contentType: res.headers.get("Content-Type") ?? "application/octet-stream",
    };
  } catch (error) {
    return failureFor(502, error instanceof Error ? error.message : "File request failed.");
  }
}
