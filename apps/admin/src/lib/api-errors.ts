import "server-only";

import { NextResponse } from "next/server";

import type { ApiError } from "@/lib/api-contract";

// Error replies for every API route: same signature as NextResponse.json, but server errors never leak internals.
// A 5xx whose message looks technical (table names, database wording) is replaced by a generic line; the detail goes to the server log.

export const GENERIC_SERVER_ERROR = "Something went wrong on our side. Please try again.";

// `identity.accounts: …`, `admin_audit_logs: …`, PostgREST codes, Postgres phrasing, network failures.
const INTERNAL = [
  /^[a-z_]+(\.[a-z_]+)?: /,
  /\bPGRST\d+/,
  /\b(permission denied|does not exist|violates|duplicate key|syntax error|column|relation|schema cache|JWT|fetch failed|ECONNREFUSED|ETIMEDOUT)\b/i,
];

export function looksInternal(message: string): boolean {
  return INTERNAL.some((pattern) => pattern.test(message));
}

export function apiError(body: ApiError, init?: ResponseInit): NextResponse<ApiError> {
  // Same default as NextResponse.json, so swapping the call never changes a status code.
  const status = init?.status ?? 200;
  if (status >= 500 && looksInternal(body.message)) {
    console.error(`[api ${status}] ${body.error}: ${body.message}`);
    return NextResponse.json<ApiError>({ error: body.error, message: GENERIC_SERVER_ERROR }, init);
  }
  return NextResponse.json<ApiError>(body, init);
}
