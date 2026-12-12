"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { signInErrorFromUrl, signInWithGoogle } from "@/lib/register/connection";
import { cn } from "@/lib/utils";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// Leaves for Google and comes back to `returnPath`; the form's answers are kept in this tab meanwhile.
export function GoogleButton({
  returnPath,
  label = "Continue with Google",
  className,
  prominent = false,
}: {
  returnPath: string;
  label?: string;
  className?: string;
  prominent?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Back from Google with an error in the address: show it, then tidy the address.
  useEffect(() => {
    const message = signInErrorFromUrl();
    if (!message) return;
    window.history.replaceState(null, "", window.location.pathname);
    console.warn("Google sign-in failed:", message);
    const cancelled = /access_denied|denied|cancel/i.test(message);
    void Promise.resolve().then(() =>
      setProblem(cancelled ? "Google sign-in was cancelled. Try again, or use your email instead." : "We couldn't sign you in with Google right now. Please try again in a few minutes, or use your email instead."),
    );
  }, []);

  async function go() {
    setBusy(true);
    setProblem(null);
    const result = await signInWithGoogle(returnPath);
    if (result === "redirecting") return;
    setBusy(false);
    setProblem(result === "not_ready" ? "Google sign-in isn't switched on yet. Use your email for now." : "We couldn't reach Google. Try again.");
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <button
        type="button"
        onClick={() => void go()}
        disabled={busy}
        className={cn(
          "inline-flex w-full items-center justify-center gap-3 rounded-control border bg-surface px-5 font-semibold text-ink transition-all hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60",
          prominent ? "h-14 border-2 border-primary/40 text-base shadow-sm hover:border-primary hover:shadow-md" : "h-12 text-[15px]",
        )}
      >
        {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <GoogleMark />}
        {busy ? "Opening Google…" : label}
      </button>
      {problem ? (
        <p role="alert" className="text-center text-sm text-error">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
