"use client";

import { BadgeCheck, LoaderCircle, LogIn, UserRound } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useRef, useState } from "react";

import { FieldError, RequiredMark, TouchContext } from "@/components/register/fields";
import { Turnstile, type TurnstileHandle } from "@/components/register/turnstile";
import { Button } from "@/components/ui";
import { CAPTCHA_ON, checkEmail, sendEmailCode, signOut, verifyEmailCode } from "@/lib/register/connection";
import { EMAIL_RE } from "@/lib/register/form-state";
import { cn } from "@/lib/utils";

type Stage = "idle" | "code" | "existing";

// New email: a 6-digit code creates the account. Existing email: the owner logs in (Google) instead.
export function EmailVerify({
  email,
  displayName = "",
  verified,
  onEmailChange,
  onVerified,
  error,
}: {
  email: string;
  displayName?: string;
  verified: boolean;
  onEmailChange: (email: string) => void;
  onVerified: () => void;
  error?: string;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [token, setToken] = useState<string | null>(null);
  const captcha = useRef<TurnstileHandle>(null);
  const form = useContext(TouchContext);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const trimmed = email.trim();

  async function sendCode() {
    const sent = await sendEmailCode(trimmed, displayName);
    if (sent !== "sent") {
      setProblem(sent === "rate_limited" ? "Too many codes asked for. Wait a minute and try again." : "We couldn't send the code. Try again.");
      return;
    }
    setCode("");
    setStage("code");
    setResendIn(60);
  }

  // Waiting for a captcha token: before the first check (not ready yet) or for one retry after 403 captcha_failed.
  const waiting = useRef<"first" | "retry" | null>(null);
  const giveUp = useRef<ReturnType<typeof setTimeout> | null>(null);

  function waitForToken(attempt: "first" | "retry") {
    waiting.current = attempt;
    if (giveUp.current) clearTimeout(giveUp.current);
    giveUp.current = setTimeout(() => {
      if (!waiting.current) return;
      waiting.current = null;
      setBusy(false);
      setProblem("We couldn't check you're not a robot. Refresh the page and try again.");
    }, 30_000);
  }

  function handleToken(next: string | null) {
    setToken(next);
    if (!next || !waiting.current) return;
    const attempt = waiting.current;
    waiting.current = null;
    if (giveUp.current) clearTimeout(giveUp.current);
    void check(attempt, next);
  }

  async function start() {
    if (!EMAIL_RE.test(trimmed)) {
      setProblem("Enter your email, like hello@yourbusiness.in.");
      return;
    }
    setBusy(true);
    setProblem(null);
    if (CAPTCHA_ON && !token) {
      waitForToken("first");
      return;
    }
    await check("first", token ?? "");
  }

  // Each token works once: it's cleared and the widget reset after every check; one automatic retry on captcha_failed.
  async function check(attempt: "first" | "retry", useToken: string) {
    setToken(null);
    const result = await checkEmail(trimmed, useToken);
    captcha.current?.reset();
    if (result.status === "captcha" && CAPTCHA_ON && attempt === "first") {
      waitForToken("retry");
      return;
    }
    if (result.status === "existing") setStage("existing");
    else if (result.status === "new") await sendCode();
    else if (result.status === "invalid") setProblem("That email doesn't look right. Check it and try again.");
    else if (result.status === "captcha") setProblem("We couldn't confirm you're not a robot. Refresh the page and try again.");
    else if (result.status === "rate_limited") setProblem(`Too many tries. Try again in ${Math.ceil(result.retryAfter / 60)} min.`);
    else setProblem("Something went wrong on our side. Try again in a moment.");
    setBusy(false);
  }

  async function confirm() {
    if (!/^\d{6}$/.test(code)) {
      setProblem("Enter the 6 digits from the email.");
      return;
    }
    setBusy(true);
    setProblem(null);
    const ok = await verifyEmailCode(trimmed, code);
    setBusy(false);
    if (!ok) {
      setProblem("That code didn't match or has expired. Check the latest email and try again.");
      return;
    }
    setStage("idle");
    onVerified();
  }

  function change(next: string) {
    if (verified) void signOut();
    onEmailChange(next);
    setStage("idle");
    setProblem(null);
  }

  // The form's "verify your email" reminder waits until the check is over; the check's own messages always show.
  const shownProblem = problem ?? (busy ? null : error);

  return (
    <div
      className="flex flex-col gap-3"
      // Only leaving the whole email block counts as done; moving from the box to its own Verify button doesn't.
      onBlur={form ? (event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) form.touch("businessEmail"); } : undefined}
    >
      <label htmlFor="business-email" className="text-[15px] font-semibold text-ink">
        Business email
        <RequiredMark />
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="business-email"
          type="email"
          autoComplete="email"
          placeholder="hello@yourbusiness.in"
          value={email}
          readOnly={stage === "code" || verified}
          onChange={(e) => change(e.target.value)}
          aria-invalid={Boolean(shownProblem) && !verified}
          aria-describedby={shownProblem ? "business-email-error" : undefined}
          className={cn(
            "h-12 w-full rounded-control border bg-surface px-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary-text aria-invalid:border-error",
            verified && "border-success bg-surface-subtle",
            stage === "code" && "bg-surface-subtle",
          )}
        />
        {!verified && stage === "idle" ? (
          <Button type="button" variant="secondary" onClick={() => void start()} disabled={busy} className="shrink-0">
            {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
            {busy ? "Checking…" : "Verify email"}
          </Button>
        ) : null}
      </div>

      {!verified && stage === "idle" ? <Turnstile ref={captcha} onToken={handleToken} /> : null}

      {verified ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-success">
            <BadgeCheck className="size-4" aria-hidden="true" />
            Email verified.
          </p>
          <button type="button" onClick={() => change("")} className="inline-flex h-11 items-center rounded-control px-2 text-sm font-semibold text-primary-text hover:bg-selected">
            Use a different email
          </button>
        </div>
      ) : null}

      {!verified && stage === "existing" ? (
        <div role="status" className="flex flex-col gap-3 rounded-control border border-primary/30 bg-selected p-4">
          <p className="flex items-start gap-2 text-[15px] text-ink">
            <UserRound className="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden="true" />
            <span>
              <span className="font-semibold">{trimmed}</span> already has a MeetMyPets account. Log in to continue.
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/login?email=${encodeURIComponent(trimmed)}`}
              className="inline-flex h-11 items-center gap-2 rounded-control bg-primary px-4 text-[15px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <LogIn className="size-5" aria-hidden="true" />
              Log in
            </Link>
            <button type="button" onClick={() => change(email)} className="inline-flex h-11 items-center rounded-control px-3 text-[15px] font-semibold text-primary-text hover:bg-surface">
              Use a different email
            </button>
          </div>
        </div>
      ) : null}

      {!verified && stage === "code" ? (
        <div className="flex flex-col gap-3 rounded-control border bg-surface-subtle p-3">
          <p className="text-sm text-ink">
            We sent a 6-digit code to <span className="font-semibold">{trimmed}</span>. Check your inbox and spam folder.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="business-email-code" className="sr-only">
              6-digit code
            </label>
            <input
              id="business-email-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void confirm();
                }
              }}
              className="h-12 w-full rounded-control border bg-surface px-3.5 text-center font-mono text-xl tracking-[0.4em] text-ink outline-none placeholder:text-base placeholder:tracking-normal placeholder:text-ink-faint focus-visible:border-primary-text sm:max-w-52"
            />
            <Button type="button" onClick={() => void confirm()} disabled={busy} className="shrink-0">
              {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              {busy ? "Checking…" : "Confirm code"}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <button type="button" onClick={() => change(email)} className="inline-flex h-11 items-center rounded-control px-2 font-semibold text-primary-text hover:bg-selected">
              Change email
            </button>
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              onClick={() => void sendCode()}
              className={cn("inline-flex h-11 items-center rounded-control px-2 font-semibold", resendIn > 0 ? "text-ink-faint" : "text-primary-text hover:bg-selected")}
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
            </button>
          </div>
        </div>
      ) : null}

      {!verified ? <FieldError id="business-email-error" message={shownProblem ?? undefined} /> : null}
    </div>
  );
}
