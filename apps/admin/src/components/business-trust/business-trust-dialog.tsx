"use client";

import { Ban, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { TrustScoreBadge, TrustStatusBadge } from "@/components/trust/trust-badges";
import { formatDate, formatDelta, formatWhen } from "@/components/trust/trust-format";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusinessTrustDetail, useChangeBusinessTrust } from "@/hooks/use-business-trust";
import type { TrustStatus } from "@/lib/trust-constants";
import { cn } from "@/lib/utils";

// The backend's reasons (business.trust_score_delta); an unknown one shows as it is.
const REASONS: Record<string, string> = {
  pet_follow: "New follower",
  mutual_follow: "Business and pet follow each other",
  document_accepted: "Document accepted",
  buy_request: "Buy request",
  service_booking: "Service booking",
  pet_block: "Blocked by a pet",
  pet_report: "Business reported in the app",
  photo_report: "Photo reported in the app",
};

const MEANING: Record<TrustStatus, string> = {
  normal: "In good standing. The page is open to everyone as usual.",
  warning: "The app has warned the owner. The page is still public.",
  temporary_banned: "The page is hidden from the public. This does not end on its own.",
  permanently_banned: "The page is hidden from the public, with no review date.",
};

const ACTIONS = {
  restore: {
    button: "Restore",
    title: "Restore this business?",
    description: "The trust score goes back to 555 and any warning or ban ends. If the page was hidden by a ban, it becomes public again.",
    confirm: "Restore business",
    done: "Business restored.",
    presets: ["The reports were false.", "The owner fixed the problem.", "The ban was a mistake."],
  },
  ban: {
    button: "Ban permanently",
    title: "Permanently ban this business?",
    description: "The trust score becomes 0 and the page is hidden from the public. Nothing is deleted, and you can undo it with Restore. The owner is not sent a message.",
    confirm: "Ban permanently",
    done: "Business banned.",
    presets: ["Fake business or scam.", "Harm to animals.", "Kept breaking the rules after a warning."],
  },
} as const;

export function BusinessTrustDialog({ id, name, label = "Review" }: { id: string; name: string | null; label?: string }) {
  const [open, setOpen] = useState(false);
  const detail = useBusinessTrustDetail(id, open);
  const change = useChangeBusinessTrust(id);
  const [action, setAction] = useState<keyof typeof ACTIONS | null>(null);
  const b = detail.data?.business;
  const canChange = Boolean(detail.data?.canChange && b && !b.closed);
  const events = detail.data?.events;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" aria-label={`${label}: ${name ?? "business"}`} />}>{label}</DialogTrigger>
      <DialogContent className="flex max-h-[90svh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-6 [overflow-wrap:anywhere]">{name || "Business"}</DialogTitle>
          <DialogDescription>Trust score and what changed it.</DialogDescription>
        </DialogHeader>

        {detail.isError ? (
          <QueryErrorCard message={detail.error.message} onRetry={() => detail.refetch()} />
        ) : !b ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <TrustScoreBadge score={b.score} />
                <TrustStatusBadge status={b.status} />
              </div>
              <p className="text-sm">{MEANING[b.status]}</p>
              {b.status === "warning" && b.warningAcknowledged ? <p className="text-sm text-muted-foreground">The owner has already closed the warning in the app.</p> : null}
              {b.banStartedAt ? (
                <p className="text-sm text-muted-foreground">
                  Banned on {formatDate(b.banStartedAt)}
                  {b.reviewDueAt ? `, review due ${formatDate(b.reviewDueAt)}` : ""}
                </p>
              ) : null}
            </div>

            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">History</h3>
              {!events ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">The history can&apos;t be shown yet. The backend team has to allow the admin panel to read it.</p>
              ) : events.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nothing has changed this score yet.</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                  {events.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
                      <span className={cn("w-12 shrink-0 text-sm font-semibold tabular-nums", e.delta < 0 ? "text-rejected-fg" : "text-approved-fg")}>{formatDelta(e.delta)}</span>
                      <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                        {REASONS[e.reason] ?? e.reason}
                        {e.petName ? <span className="block text-xs text-muted-foreground">by {e.petName}</span> : null}
                      </span>
                      <span className="shrink-0 text-right text-xs text-muted-foreground">{formatWhen(e.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {canChange ? (
              <DialogFooter>
                {b.status !== "permanently_banned" ? (
                  <Button size="sm" variant="reject" className="gap-2" onClick={() => setAction("ban")}>
                    <Ban className="size-4" aria-hidden="true" />
                    {ACTIONS.ban.button}
                  </Button>
                ) : null}
                {b.status !== "normal" ? (
                  <Button size="sm" variant="approve" className="gap-2" onClick={() => setAction("restore")}>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {ACTIONS.restore.button}
                  </Button>
                ) : null}
              </DialogFooter>
            ) : null}
          </>
        )}
        {action ? (
          <ReasonDialog
            open
            onOpenChange={(next) => (next ? null : setAction(null))}
            title={ACTIONS[action].title}
            description={ACTIONS[action].description}
            confirmLabel={ACTIONS[action].confirm}
            variant={action === "ban" ? "reject" : "approve"}
            reasonLabel="Reason (saved in Audit Logs, the owner doesn't see it)"
            presets={ACTIONS[action].presets}
            isPending={change.isPending}
            onConfirm={async (reason) => {
              await change.mutateAsync({ action, reason });
              toast.success(ACTIONS[action].done);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
