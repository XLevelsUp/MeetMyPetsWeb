import { ArrowLeft, PawPrint } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { RegisterFlow } from "@/components/register/register-flow";

export const metadata: Metadata = { title: "Register your business" };

export default function RegisterPage() {
  return (
    <>
      <header className="relative z-10 border-b bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <Link href="/" aria-label="PetSpots home" className="rounded-sm">
            <Logo />
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-1.5 rounded-control px-3 text-[15px] font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            <span className="hidden sm:inline">Back to PetSpots</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>
      </header>
      <main id="main" className="relative isolate flex-1 overflow-x-clip px-4 py-6 md:px-6 md:py-8">
        {/* Decoration only: a soft Spots glow, a fading dot grid and a few faint paws. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px]">
          <div className="absolute inset-0 bg-[radial-gradient(55%_60%_at_10%_0%,color-mix(in_srgb,var(--color-petspots)_16%,transparent),transparent),radial-gradient(45%_55%_at_95%_5%,color-mix(in_srgb,#8b5cf6_12%,transparent),transparent)]" />
          <div className="absolute inset-0 bg-[radial-gradient(var(--color-line)_1.2px,transparent_1.2px)] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] [background-size:22px_22px]" />
          <PawPrint className="absolute top-10 -left-10 size-56 -rotate-12 text-petspots opacity-[0.035]" />
          <PawPrint className="absolute top-72 -right-12 size-72 rotate-12 text-petspots opacity-[0.035]" />
        </div>
        <RegisterFlow />
      </main>
    </>
  );
}
