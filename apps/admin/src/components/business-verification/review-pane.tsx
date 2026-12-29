"use client";

import { AlertTriangle, BadgeCheck, CheckCircle2, ClipboardList, Clock, ExternalLink, FileText, History, Lock, MinusCircle, ShieldCheck, UserRound, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { ChangeRequestCard } from "@/components/business-verification/change-request-card";
import { DocumentDialog } from "@/components/business-verification/document-dialog";
import { ProfileSummary } from "@/components/business-verification/profile-summary";
import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { PublicOwnerName } from "@/components/business-verification/public-owner-name";
import { ReviewWarnings } from "@/components/business-verification/review-warnings";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { UnlockReasonForm } from "@/components/verifications/unlock-reason-form";
import { formatWhen } from "@/components/verifications/verification-format";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/businesses/section-title";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/config/admin";
import { useBusinessReview, useDecideBusiness, useDecideDocument, useUnlockOwnerName } from "@/hooks/use-business-review";
import type { BusinessReview, ReviewDecision, ReviewDocument } from "@/lib/business-review-contract";
import { cn } from "@/lib/utils";

const text = copy.businessReview.pane;
const dialogs = copy.businessReview.dialogs;
const toasts = copy.businessReview.toast;
const docTypes = copy.businesses.detail.documentTypes;
const docStatuses = copy.businesses.detail.documentStatuses;
const statusLabels = copy.businesses.statusOptions as Record<string, string>;

const humanize = (v: string | null) => (v ? v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : copy.dashboard.noData);

const DOC_TONES: Record<string, string> = {
  pending: "border-waiting/30 bg-waiting-soft text-waiting-fg",
  accepted: "border-approved/30 bg-approved-soft text-approved-fg",
  rejected: "border-rejected/30 bg-rejected-soft text-rejected-fg",
};

const PILL_TONES = {
  approved: "border-approved/30 bg-approved-soft text-approved-fg",
  waiting: "border-waiting/30 bg-waiting-soft text-waiting-fg",
  rejected: "border-rejected/30 bg-rejected-soft text-rejected-fg",
} as const;

function Pill({ tone, children }: { tone: keyof typeof PILL_TONES; children: React.ReactNode }) {
  return <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs font-medium", PILL_TONES[tone])}>{children}</span>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function ReviewHistory({ history }: { history: BusinessReview["history"] }) {
  if (history.length === 0) return <p className="text-sm text-muted-foreground">{text.noHistory}</p>;
  return (
    <ul className="flex flex-col divide-y">
      {history.map((h) => (
        <li key={h.id} className="flex flex-col gap-0.5 py-2.5">
          <span className="text-sm font-medium">
            {h.fromStatus || h.toStatus
              ? `${statusLabels[h.fromStatus ?? ""] ?? humanize(h.fromStatus)} → ${statusLabels[h.toStatus ?? ""] ?? humanize(h.toStatus)}`
              : humanize(h.action)}
          </span>
          <span className="text-xs text-muted-foreground">
            {formatWhen(h.createdAt)}
            {h.actorRole ? ` · ${humanize(h.actorRole)}` : ""}
          </span>
          {h.reason ? <p className="text-xs whitespace-pre-line text-muted-foreground">{h.reason}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export function OwnerName({ business }: { business: BusinessReview }) {
  const unlock = useUnlockOwnerName(business.id);
  const viewOnly = useViewOnly();
  const [open, setOpen] = useState(false);

  if (!business.ownerNameLocked && !business.changeRequest?.ownerNameChanged) return <>{text.ownerNameMissing}</>;
  if (unlock.data) {
    return (
      <span className="flex flex-col gap-0.5">
        <span className="font-medium">{unlock.data.ownerName ?? text.ownerNameMissing}</span>
        {unlock.data.requestedOwnerName ? (
          <span className="text-xs text-muted-foreground">{copy.businessReview.change.requestedName.replace("{name}", unlock.data.requestedOwnerName)}</span>
        ) : null}
      </span>
    );
  }
  if (viewOnly) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Lock className="size-3.5" aria-hidden="true" />
        {copy.verifications.review.locked}
      </span>
    );
  }
  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-muted-foreground">
        <Lock className="size-3.5" aria-hidden="true" />
        <Button variant="outline" size="sm" className="h-7" onClick={() => setOpen(true)}>
          {text.unlockName}
        </Button>
      </span>
    );
  }
  return (
    <UnlockReasonForm
      id={`owner-${business.id}`}
      title={text.unlockTitle}
      hint={text.unlockHint}
      submitLabel={text.unlockName}
      pendingLabel={copy.verifications.review.unlock.opening}
      quickReason={text.unlockQuick}
      isPending={unlock.isPending}
      error={unlock.isError ? unlock.error.message : null}
      onSubmit={(reason) => unlock.mutate(reason)}
      compact
      className="mt-1 rounded-lg border p-3"
    />
  );
}

function DocumentRow({ doc, canReview, inChangeRequest }: { doc: ReviewDocument; canReview: boolean; inChangeRequest: boolean }) {
  const decide = useDecideDocument();
  const [viewing, setViewing] = useState(false);
  const viewOnly = useViewOnly();
  const [rejecting, setRejecting] = useState(false);
  const label = docTypes[doc.type] ?? humanize(doc.type);

  const accept = () =>
    decide.mutate(
      { documentId: doc.id, input: { status: "accepted" } },
      { onSuccess: () => toast.success(toasts.accepted), onError: (e) => toast.error(e.message) },
    );

  // Documents sent with a change request are decided together with it, not one by one.
  const actions =
    canReview && !inChangeRequest && doc.status === "pending" ? (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="approve" disabled={decide.isPending} onClick={accept}>
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {text.accept}
        </Button>
        <Button size="sm" variant="reject" disabled={decide.isPending} onClick={() => setRejecting(true)}>
          <XCircle className="size-4" aria-hidden="true" />
          {text.reject}
        </Button>
      </div>
    ) : null;

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {label}
          <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", DOC_TONES[doc.status] ?? "border-border bg-muted")}>
            {docStatuses[doc.status] ?? humanize(doc.status)}
          </span>
          {inChangeRequest ? (
            <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              {copy.businessReview.change.withRequest}
            </span>
          ) : null}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {viewOnly ? null : (
            <Button size="sm" variant="outline" onClick={() => setViewing(true)}>
              {text.open}
            </Button>
          )}
          {actions}
        </div>
      </div>
      {doc.status === "rejected" && doc.rejectionReason ? (
        <p className="text-xs text-rejected-fg">{text.rejectedBecause.replace("{reason}", doc.rejectionReason)}</p>
      ) : null}
      <span className="text-xs text-muted-foreground">
        {doc.fileName ? `${doc.fileName} · ` : ""}
        {formatWhen(doc.createdAt)}
      </span>

      {viewing ? (
        <DocumentDialog documentId={doc.id} title={label} mimeType={doc.mimeType} open={viewing} onOpenChange={setViewing}>
          {actions ? <div className="flex justify-end border-t pt-3">{actions}</div> : null}
        </DocumentDialog>
      ) : null}
      {rejecting ? (
        <ReasonDialog
          open={rejecting}
          onOpenChange={setRejecting}
          title={dialogs.rejectDocument.title}
          description={dialogs.rejectDocument.description}
          confirmLabel={dialogs.rejectDocument.confirm}
          variant="reject"
          presets={dialogs.presets.rejectDocument}
          isPending={decide.isPending}
          onConfirm={async (reason) => {
            await decide.mutateAsync({ documentId: doc.id, input: { status: "rejected", reason } });
            toast.success(toasts.rejected);
            setViewing(false);
          }}
        />
      ) : null}
    </li>
  );
}

function Decisions({ business }: { business: BusinessReview }) {
  const decide = useDecideBusiness(business.id);
  const viewOnly = useViewOnly();
  const [action, setAction] = useState<ReviewDecision | null>(null);

  // Documents are optional since 2026-12-16 (backend set_status doesn't check them); only uploaded ones must be looked at first.
  const requestDocs = business.changeRequest?.documentIds ?? [];
  const unresolved = business.documents.some((d) => d.status === "pending" && !requestDocs.includes(d.id));
  const canVerify = !unresolved;
  // Rejected documents' reasons become the starting text when asking for changes.
  const rejectedReasons = business.documents
    .filter((d) => d.status === "rejected" && d.rejectionReason)
    .map((d) => `${docTypes[d.type] ?? humanize(d.type)}: ${d.rejectionReason}`)
    .join("\n");

  let buttons: React.ReactNode = null;
  if (viewOnly) {
    buttons = null;
  } else if (business.status === "under_review") {
    buttons = (
      <>
        <Button variant="approve" disabled={!canVerify} onClick={() => setAction("verify")}>
          <BadgeCheck className="size-4" aria-hidden="true" />
          {text.verify}
        </Button>
        <Button variant="outline" onClick={() => setAction("request_changes")}>
          {text.requestChanges}
        </Button>
      </>
    );
  } else if (business.status === "verified") {
    buttons = (
      <Button variant="reject" onClick={() => setAction("suspend")}>
        {text.suspend}
      </Button>
    );
  } else if (business.status === "suspended") {
    buttons = (
      <Button variant="approve" onClick={() => setAction("unsuspend")}>
        {text.unsuspend}
      </Button>
    );
  }

  const d = action ? dialogs[action] : null;

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <SectionTitle icon={ShieldCheck}>
          {text.decision}
        </SectionTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {business.statusReason && business.status !== "verified" ? (
          <div className="rounded-lg border border-waiting/30 bg-waiting-soft/60 p-3 text-sm">
            <p className="text-xs font-medium text-waiting-fg">{text.reasonGiven}</p>
            <p className="whitespace-pre-line">{business.statusReason}</p>
          </div>
        ) : null}
        {business.status === "changes_needed" ? <p className="text-sm text-muted-foreground">{text.waitingOwner}</p> : null}
        {buttons ? <div className="flex flex-wrap gap-2">{buttons}</div> : null}
        {viewOnly && business.status === "under_review" ? <p className="text-sm text-muted-foreground">{copy.common.waitingReview}</p> : null}
        {business.status === "under_review" && !canVerify && !viewOnly ? (
          <p className="flex items-center gap-1.5 text-xs text-waiting-fg">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {text.verifyBlocked}
          </p>
        ) : null}
      </CardContent>

      {action && d ? (
        <ReasonDialog
          key={action}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title={d.title}
          description={d.description}
          confirmLabel={d.confirm}
          variant={action === "verify" || action === "unsuspend" ? "approve" : action === "suspend" ? "reject" : "default"}
          reasonOptional={action === "verify" || action === "unsuspend"}
          defaultReason={action === "request_changes" ? rejectedReasons : ""}
          presets={dialogs.presets[action] ?? []}
          isPending={decide.isPending}
          onConfirm={async (reason) => {
            await decide.mutateAsync({ action, reason } as Parameters<typeof decide.mutateAsync>[0]);
            toast.success(toasts[action]);
          }}
        />
      ) : null}
    </Card>
  );
}

export function ReviewPane({ businessId }: { businessId: string | null }) {
  const review = useBusinessReview(businessId);
  const viewOnly = useViewOnly();

  if (!businessId) {
    return <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{copy.businessReview.pickOne}</p>;
  }
  if (review.isPending) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (review.isError) return <QueryErrorCard message={review.error.message} onRetry={() => review.refetch()} />;

  const b = review.data;
  const canReview = b.status === "under_review" && !viewOnly;
  const missing = b.requiredDocuments.filter((type) => !b.documents.some((d) => d.type === type && d.status !== "rejected"));

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <BusinessLogo url={b.logoUrl} name={b.name} className="size-12 rounded-xl" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-lg font-semibold [overflow-wrap:anywhere]">{b.name || b.id}</h2>
                <BusinessStatusBadge status={b.status} closed={false} />
              </div>
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {[b.category, b.city].filter(Boolean).join(" · ")}
                {b.submittedAt ? (
                  <>
                    <span>
                      · {text.submitted} {formatWhen(b.submittedAt)}
                    </span>
                    {b.status === "under_review" ? <WaitingBadge since={b.submittedAt} /> : null}
                  </>
                ) : null}
              </span>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href={`/businesses/${b.id}`} />}>
            {text.openDirectory}
            <ExternalLink className="size-4" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>

      <ReviewWarnings business={b} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <SectionTitle icon={UserRound}>
                {text.owner}
              </SectionTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <Row label={text.ownerName}>
                  <OwnerName key={b.id} business={b} />
                </Row>
                <Row label={text.publicName.label}>
                  <PublicOwnerName businessId={b.id} name={b.publicOwnerName} status={b.status} />
                </Row>
                <Row label={text.ownerEmail}>
                  {b.ownerAccountId ? (
                    <Link href={`/users/${b.ownerAccountId}`} className="underline-offset-4 hover:underline">
                      {b.ownerEmail ?? b.ownerAccountId}
                    </Link>
                  ) : (
                    copy.dashboard.noData
                  )}
                </Row>
                <Row label={text.gst}>
                  {b.noGst ? (
                    <Pill tone="waiting">{text.noGst}</Pill>
                  ) : (
                    <span className="font-mono">{b.gstNumber ?? copy.dashboard.noData}</span>
                  )}
                </Row>
                {!b.noGst && b.gstCheckStatus ? (
                  <Row label={text.gstCheck}>
                    <Pill tone={b.gstCheckStatus === "accepted" ? "approved" : b.gstCheckStatus === "rejected" ? "rejected" : "waiting"}>{humanize(b.gstCheckStatus)}</Pill>
                  </Row>
                ) : null}
                <Row label={text.terms}>
                  <Pill tone={b.termsAccepted ? "approved" : "rejected"}>{b.termsAccepted ? text.yes : text.no}</Pill>
                </Row>
              </dl>
            </CardContent>
          </Card>

          <Decisions business={b} />
          <ProfileSummary businessId={b.id} />
        </div>

        <div className="flex flex-col gap-4">
          {b.changeRequest ? <ChangeRequestCard request={b.changeRequest} documents={b.documents} /> : null}
          <Card>
            <CardHeader>
              <SectionTitle icon={ClipboardList}>
                {text.required}
              </SectionTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {b.requiredDocuments.length === 0 ? (
                <p className="text-sm text-muted-foreground">{text.requiredNone}</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {b.requiredDocuments.map((type) => {
                    const doc = b.documents.find((d) => d.type === type && d.status !== "rejected") ?? b.documents.find((d) => d.type === type);
                    const state = !doc || missing.includes(type) ? "missing" : doc.status;
                    return (
                      <li
                        key={type}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                          state === "missing" ? "border-border bg-muted text-muted-foreground" : (DOC_TONES[state] ?? ""),
                        )}
                      >
                        {state === "accepted" ? (
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        ) : state === "rejected" ? (
                          <XCircle className="size-3.5" aria-hidden="true" />
                        ) : state === "missing" ? (
                          <MinusCircle className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Clock className="size-3.5" aria-hidden="true" />
                        )}
                        {docTypes[type] ?? humanize(type)}
                        {state === "missing" ? ` · ${text.missing}` : ""}
                      </li>
                    );
                  })}
                </ul>
              )}
              {b.licenceFor.length > 0 ? <p className="text-xs text-muted-foreground">{text.licenceFor.replace("{list}", b.licenceFor.join(", "))}</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionTitle icon={FileText}>
                {text.documents} ({b.documents.length})
              </SectionTitle>
            </CardHeader>
            <CardContent>
              {b.documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">{text.noDocuments}</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {b.documents.map((doc) => (
                    <DocumentRow key={doc.id} doc={doc} canReview={canReview} inChangeRequest={b.changeRequest?.documentIds.includes(doc.id) ?? false} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <SectionTitle icon={History}>
                {text.history}
              </SectionTitle>
              {viewOnly ? null : (
                <Button variant="ghost" size="sm" render={<Link href={`/audit?targetId=${b.id}`} />}>
                  {text.viewAudit}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <ReviewHistory history={b.history} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
