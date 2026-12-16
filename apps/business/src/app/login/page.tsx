import { ArrowLeft, PawPrint } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { GoogleButton } from "@/components/register/google-button";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

// Existing MeetMyPets users log in here (Google only for now), then go back to their registration.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  const raw = (await searchParams).email;
  const email = typeof raw === "string" ? raw.slice(0, 254) : "";

  return (
    <>
      <header className="relative z-10 border-b bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <Link href="/" aria-label="PetSpots home" className="rounded-sm">
            <Logo />
          </Link>
          <Link
            href="/register"
            className="inline-flex h-11 items-center gap-1.5 rounded-control px-3 text-[15px] font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back to registration
          </Link>
        </div>
      </header>
      <main id="main" className="relative isolate flex flex-1 items-center justify-center overflow-x-clip px-4 py-12 md:px-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_60%_at_50%_0%,color-mix(in_srgb,var(--color-petspots)_14%,transparent),transparent)]" />
        <section aria-labelledby="login-title" className="flex w-full max-w-md flex-col gap-6 rounded-sheet border bg-surface p-6 shadow-sm md:p-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-selected text-petspots-text" aria-hidden="true">
              <PawPrint className="size-6" />
            </span>
            <h1 id="login-title" className="font-heading text-2xl font-semibold text-ink">
              Log in to continue
            </h1>
            <p className="text-[15px] text-ink-muted">
              {email ? (
                <>
                  <span className="font-semibold break-all text-ink">{email}</span> already has a MeetMyPets account. Log in with the Google account for this email.
                </>
              ) : (
                "Log in with the Google account you use for MeetMyPets."
              )}
            </p>
          </div>
          <GoogleButton returnPath="/register" />
          <p className="text-center text-sm text-ink-muted">Your registration answers are kept. You&apos;ll go straight back to them.</p>
        </section>
      </main>
    </>
  );
}
