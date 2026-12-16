import { copy } from "@/config/admin";
import { UNLOCK_REASON_MAX } from "@/lib/locked-data-constants";

// What a moderator was working on when they opened a user page; carried as `?ref=kind:id` and only ever used as reason text.
export const REASON_REF_KINDS = ["report", "ai", "trust"] as const;
export type ReasonRefKind = (typeof REASON_REF_KINDS)[number];
export type ReasonRef = { kind: ReasonRefKind; id: string };

const REF_PATTERN = /^(report|ai|trust):([A-Za-z0-9-]{1,64})$/;

export function parseReasonRef(value: unknown): ReasonRef | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const match = REF_PATTERN.exec(raw);
  return match ? { kind: match[1] as ReasonRefKind, id: match[2] } : null;
}

export function withReasonRef(href: string, kind: ReasonRefKind, id: string): string {
  return `${href}${href.includes("?") ? "&" : "?"}ref=${encodeURIComponent(`${kind}:${id}`)}`;
}

// e.g. "content report #1a2b3c4d": short enough to read, unique enough to find in the queue.
export function reasonRefLabel(ref: ReasonRef): string {
  return `${copy.users.unlockPhone.refKinds[ref.kind]} #${ref.id.slice(0, 8)}`;
}

export const PHONE_REASON_CHOICES = ["report", "verify", "userAsked", "other"] as const;
export type PhoneReasonChoice = (typeof PHONE_REASON_CHOICES)[number];

// The reason the backend audits: the picked option (or the typed text for Other), plus the report it is about.
export function buildPhoneReason(choice: PhoneReasonChoice, otherText: string, refLabel: string | null): string {
  const base = choice === "other" ? otherText.trim() : copy.users.unlockPhone.reasons[choice];
  if (!base) return "";
  return (refLabel ? `${base} (${refLabel})` : base).slice(0, UNLOCK_REASON_MAX);
}
