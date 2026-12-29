"use client";

import { AlertCircle, ExternalLink, PenLine, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PageReasonBadge, reportedName } from "@/components/business-reports/page-report-format";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { ReportStatusBadge } from "@/components/reports/report-badges";
import { formatWhen } from "@/components/verifications/verification-format";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDecidePageReport } from "@/hooks/use-business-reports";
import { reportDecisionSchema, type PageReport, type ReportDecision } from "@/lib/business-reports-contract";

// Unset hides the link, so one environment never opens another environment's pages.
const SPOTS_URL = process.env.NEXT_PUBLIC_PETSPOTS_URL?.replace(/\/+$/, "") || null;

const DECISIONS: { status: ReportDecision; label: string; variant: "reject" | "approve" | "outline"; done: string }[] = [
  { status: "reviewed", label: "Nothing to change", variant: "outline", done: "Report marked as reviewed" },
  { status: "dismissed", label: "Dismiss", variant: "approve", done: "Report dismissed" },
  { status: "actioned", label: "Action taken", variant: "reject", done: "Report closed: action taken" },
];

const QUICK_NOTES = [
  "Corrected the wrong details in Copywriting.",
  "Asked the owner to fix the page.",
  "Suspended the business while we check.",
  "Closed the business: it has shut down.",
  "The details on the page are correct.",
  "The report is spam or a test.",
];

const HEADING = "mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase";

export function PageReportDialog({ report }: { report: PageReport }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const decide = useDecidePageReport();
  const viewOnly = useViewOnly();
  const pending = report.status === "pending";
  const canDecide = pending && !viewOnly;
  const name = reportedName(report);

  async function close(status: ReportDecision, done: string) {
    const input = reportDecisionSchema.safeParse({ status, note: note.trim() || undefined });
    if (!input.success) return;
    setError(null);
    try {
      await decide.mutateAsync({ id: report.id, input: input.data });
      toast.success(done);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setNote("");
          setError(null);
        }
      }}
    >
      <Button variant="ghost" size="sm" aria-label={`${canDecide ? "Review" : "Open"} the report about ${name}`} onClick={() => setOpen(true)}>
        {canDecide ? "Review" : "Details"}
      </Button>

      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden border p-0 shadow-2xl sm:max-w-xl md:max-w-2xl">
        <DialogHeader className="border-b bg-muted/20 p-5 pr-12 pb-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <DialogTitle className="text-lg font-semibold tracking-tight">Report details</DialogTitle>
              <span className="text-xs text-muted-foreground">{formatWhen(report.createdAt)}</span>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">{viewOnly ? "What was reported about this business page." : "Check the page, fix it or act on the business, then close the report."}</DialogDescription>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <ReportStatusBadge status={report.status} />
              <PageReasonBadge reason={report.reason} />
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 md:p-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <section className="min-w-0">
              <h3 className={HEADING}>Reported business</h3>
              <div className="flex flex-col gap-3 rounded-xl border bg-card/60 p-3.5 shadow-2xs">
                <div className="flex min-w-0 items-center gap-3">
                  <BusinessLogo url={report.businessLogoUrl} name={report.businessName} className="size-10" />
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    <Link href={`/businesses/${report.businessId}`} className="max-w-full truncate text-sm font-semibold underline-offset-4 hover:underline">
                      {name}
                    </Link>
                    <BusinessStatusBadge status={report.businessStatus} closed={report.businessClosed} />
                  </span>
                </div>
                {report.sameBusinessPending > 0 ? <p className="text-xs font-medium text-waiting-fg">+{report.sameBusinessPending} more waiting about this page</p> : null}
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {report.businessSlug && SPOTS_URL && !report.businessClosed ? (
                    <Button variant="outline" size="sm" className="gap-1.5" render={<a href={`${SPOTS_URL}/${report.businessSlug}`} target="_blank" rel="noopener noreferrer" />}>
                      View page
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                  {!report.businessClosed && !viewOnly ? (
                    <Button variant="outline" size="sm" className="gap-1.5" render={<Link href={`/business-copy?id=${report.businessId}`} />}>
                      <PenLine className="size-3.5" aria-hidden="true" />
                      Edit page
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" className="gap-1.5" render={<Link href={`/businesses/${report.businessId}`} />}>
                    <Store className="size-3.5" aria-hidden="true" />
                    {report.businessClosed || viewOnly ? "Open business" : "Suspend or close"}
                  </Button>
                </div>
              </div>
            </section>

            <section className="min-w-0">
              <h3 className={`${HEADING} flex items-center gap-1.5`}>
                <AlertCircle className="size-3.5 text-amber-600" aria-hidden="true" />
                What they reported
              </h3>
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 text-sm dark:border-amber-900/50 dark:bg-amber-950/20">
                {report.details ? <p className="leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{report.details}</p> : <p className="text-muted-foreground italic">No details given.</p>}
                <p className="mt-2.5 border-t border-amber-200/50 pt-2 text-xs text-muted-foreground dark:border-amber-900/40">
                  Filed by:{" "}
                  {report.reporterAccountId ? (
                    <Link href={`/users/${report.reporterAccountId}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                      a signed-in user
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">a visitor (not signed in)</span>
                  )}
                </p>
              </div>
            </section>
          </div>

          {canDecide ? (
            <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
              <Label htmlFor={`page-report-note-${report.id}`} className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                What did you do?
              </Label>
              <Textarea
                id={`page-report-note-${report.id}`}
                rows={2}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Write a note, or pick one below"
                aria-describedby={`page-report-rule-${report.id}`}
                className="resize-none bg-background text-sm"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_NOTES.map((text) => (
                  <button
                    key={text}
                    type="button"
                    aria-pressed={note === text}
                    onClick={() => setNote(text)}
                    className="rounded-full border bg-background px-2.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:border-foreground/40 aria-pressed:text-foreground"
                  >
                    {text}
                  </button>
                ))}
              </div>
              <p id={`page-report-rule-${report.id}`} className="text-xs text-muted-foreground">
                Dismiss and Action taken need a note of at least 10 characters. Closing a report does not change the business.
              </p>
            </div>
          ) : pending ? null : (
            <section>
              <h3 className={HEADING}>Outcome</h3>
              <div className="rounded-xl border bg-muted/30 p-3.5 text-sm">
                {report.staffNote ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{report.staffNote}</p> : <p className="text-muted-foreground italic">No note was left.</p>}
                {report.reviewedAt ? <p className="mt-2 text-xs text-muted-foreground">Closed {formatWhen(report.reviewedAt)}</p> : null}
              </div>
            </section>
          )}

          {error ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="mx-0 mb-0 flex w-full flex-row flex-wrap items-center justify-between gap-2 rounded-none border-t bg-muted/40 px-5 py-4 sm:justify-between md:px-6">
          <DialogClose render={<Button variant="outline" size="sm">{canDecide ? "Cancel" : "Close"}</Button>} />
          {canDecide ? (
            <div className="flex flex-wrap items-center gap-2">
              {DECISIONS.map(({ status, label, variant, done }) => (
                <Button
                  key={status}
                  size="sm"
                  variant={variant}
                  disabled={decide.isPending || !reportDecisionSchema.safeParse({ status, note: note.trim() || undefined }).success}
                  onClick={() => close(status, done)}
                >
                  {label}
                </Button>
              ))}
            </div>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
