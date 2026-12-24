"use client";

import { CircleCheck, Flag, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { SAVING_CONNECTED } from "@/lib/register/connection";
import { browserClient } from "@/lib/supabase/browser";

const DETAILS_MAX = 500;
// "Other" says nothing on its own, so it needs a few words.
const OTHER_MIN = 5;

// The backend's six reasons (business.report_page), in the words a visitor would use.
const REASONS = [
  { value: "wrong_information", label: "Wrong information" },
  { value: "fake_or_scam", label: "Fake or scam" },
  { value: "offensive_content", label: "Offensive content" },
  { value: "animal_welfare", label: "Animal welfare concern" },
  { value: "closed_or_moved", label: "Closed or moved" },
  { value: "other", label: "Other" },
] as const;

type Reason = (typeof REASONS)[number]["value"];

// Backend refusals as sentences a visitor can act on.
function problemText(error: { code?: string; message?: string }): string {
  const m = error.message ?? "";
  if (/too_many_reports/.test(m)) return "You've sent a lot of reports today. Please try again tomorrow.";
  if (/cannot_report_own_business/.test(m)) return "You can't report your own page.";
  if (/details_too_long/.test(m)) return `Keep the details under ${DETAILS_MAX} characters.`;
  if (/business_not_found/.test(m) || error.code === "P0002") return "This page isn't available any more.";
  return "We couldn't send your report. Please check your connection and try again.";
}

function ReportDialog({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ids = { title: useId(), details: useId(), count: useId(), problem: useId() };
  const needsDetails = reason === "other";
  const ready = Boolean(reason) && (!needsDetails || details.trim().length >= OTHER_MIN);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function send() {
    if (!ready || !reason || sending) return;
    setSending(true);
    setProblem(null);
    try {
      // true = saved; false = this person already reported this page today. Both get the same thanks.
      const { error } = await browserClient()
        .schema("business")
        .rpc("report_page", { p_slug: slug, p_reason: reason, p_details: details.trim() || null });
      if (error) setProblem(problemText(error));
      else setSent(true);
    } catch {
      setProblem(problemText({}));
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={ids.title}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(100%-1.5rem,520px)] overflow-y-auto rounded-sheet bg-surface p-0 text-ink shadow-2xl backdrop:bg-[#212738]/70 backdrop:backdrop-blur-sm open:motion-safe:animate-[step-in_250ms_ease-out]"
    >
      <div className="flex items-start justify-between gap-3 border-b px-5 py-4 md:px-6">
        <h2 id={ids.title} className="font-heading text-xl font-bold">
          {sent ? "Thanks for telling us" : `Report ${name}`}
        </h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      {sent ? (
        <div className="flex flex-col items-center gap-3 px-5 py-8 text-center md:px-6">
          <CircleCheck className="size-12 text-success" aria-hidden="true" />
          <p className="text-base text-ink-muted" role="status">
            Our team will look into it.
          </p>
          <button type="button" onClick={() => dialog.current?.close()} className="mt-2 inline-flex h-12 items-center justify-center rounded-full bg-[#212738] px-6 text-base font-bold text-white transition hover:bg-[#2f3650]">
            Done
          </button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-5 px-5 py-5 md:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[15px] font-semibold">What&apos;s wrong?</legend>
            {REASONS.map((r) => (
              <label key={r.value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 text-[15px] transition-colors hover:bg-surface-subtle has-[:checked]:border-[#212738] has-[:checked]:bg-surface-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#212738]">
                <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-[#212738]" />
                {r.label}
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2">
            <label htmlFor={ids.details} className="text-[15px] font-semibold">
              {needsDetails ? (
                <>
                  Tell us what&apos;s wrong <span className="text-error" aria-hidden="true">*</span>
                </>
              ) : (
                <>
                  Details <span className="font-normal text-ink-muted">(optional)</span>
                </>
              )}
            </label>
            <textarea
              id={ids.details}
              rows={3}
              maxLength={DETAILS_MAX}
              value={details}
              required={needsDetails}
              onChange={(e) => setDetails(e.target.value)}
              aria-describedby={ids.count}
              className="w-full resize-y rounded-2xl border bg-surface px-4 py-3 text-base text-ink outline-none focus-visible:border-[#212738] focus-visible:ring-2 focus-visible:ring-[#212738]/20"
            />
            <span id={ids.count} className="self-end text-xs text-ink-muted tabular-nums">
              {details.length}/{DETAILS_MAX}
            </span>
          </div>

          {problem ? (
            <p id={ids.problem} role="alert" className="text-sm font-semibold text-error">
              {problem}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => dialog.current?.close()} className="inline-flex h-12 items-center justify-center rounded-full border px-6 text-base font-semibold transition hover:bg-surface-subtle">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!ready || sending}
              aria-describedby={problem ? ids.problem : undefined}
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#212738] px-6 text-base font-bold text-white transition hover:bg-[#2f3650] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending…" : "Send report"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

// The footer's Report link: a short form when the site is connected; in preview there's nowhere to send it, so the email stays.
export function ReportButton({ slug, name, emailHref, className }: { slug: string; name: string; emailHref: string; className: string }) {
  const [open, setOpen] = useState(false);
  if (!SAVING_CONNECTED) {
    return (
      <a href={emailHref} className={className}>
        <Flag className="size-4" aria-hidden="true" />
        Report
      </a>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-haspopup="dialog">
        <Flag className="size-4" aria-hidden="true" />
        Report
      </button>
      {open ? <ReportDialog slug={slug} name={name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
