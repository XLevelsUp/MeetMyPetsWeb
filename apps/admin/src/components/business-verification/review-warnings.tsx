"use client";

import { AlertTriangle, Copy, RotateCcw, UserX } from "lucide-react";
import Link from "next/link";

import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { copy } from "@/config/admin";
import type { BusinessReview } from "@/lib/business-review-contract";

const text = copy.businessReview.warnings;

// The reason we gave the last time this business was sent back, if it has since been resubmitted.
function lastSentBackReason(business: BusinessReview): string | null {
  if (!business.resubmitted) return null;
  return business.history.find((h) => h.toStatus === "changes_needed")?.reason ?? business.statusReason;
}

function ownerProblem(account: BusinessReview["ownerAccount"]): string | null {
  if (!account) return null;
  if (account.deleted) return text.ownerDeleted;
  if (account.restriction) {
    const line = text.ownerRestricted.replace("{kind}", account.restriction.kind);
    return account.restriction.reason ? `${line} ${account.restriction.reason}` : line;
  }
  if (account.status && account.status !== "active") return text.ownerStatus.replace("{status}", account.status);
  return null;
}

// Things a reviewer should know before deciding: a risky owner, a duplicate listing, or a resubmission.
export function ReviewWarnings({ business }: { business: BusinessReview }) {
  const owner = ownerProblem(business.ownerAccount);
  const sentBack = lastSentBackReason(business);
  if (!owner && business.duplicates.length === 0 && !business.resubmitted) return null;

  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl border border-waiting/40 bg-waiting-soft/50 p-4 text-sm">
      <p className="flex items-center gap-2 font-medium text-waiting-fg">
        <AlertTriangle className="size-4" aria-hidden="true" />
        {text.title}
      </p>

      {owner ? (
        <p className="flex items-start gap-2 text-rejected-fg">
          <UserX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {owner}
        </p>
      ) : null}

      {business.duplicates.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-2 text-rejected-fg">
          <Copy className="size-4 shrink-0" aria-hidden="true" />
          <span>{text.duplicate.replace("{matches}", d.matches.map((m) => text.matches[m] ?? m).join(", "))}</span>
          <Link href={`/businesses/${d.id}`} className="font-medium text-foreground underline underline-offset-4">
            {d.name ?? d.id}
          </Link>
          <BusinessStatusBadge status={d.status} closed={d.closed} />
        </div>
      ))}

      {business.resubmitted ? (
        <div className="flex items-start gap-2 text-waiting-fg">
          <RotateCcw className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span>{text.resubmitted}</span>
            {sentBack ? <p className="rounded-md bg-card/70 p-2 whitespace-pre-line text-foreground">{sentBack}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
