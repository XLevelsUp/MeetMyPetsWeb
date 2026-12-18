import Link from "next/link";

import { Logo } from "@/components/logo";
import { copy } from "@/config/business";

const sections = [
  { href: "#features", label: copy.nav.features },
  { href: "#how-it-works", label: copy.nav.howItWorks },
  { href: "#faq", label: copy.nav.faq },
] as const;

// Sticky blue bar that runs into the blue hero; the in-page links join from 1024px, where there is room.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-petspots text-white [&_:focus-visible]:outline-white">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
        <Link href="/" aria-label="PetSpots home" className="rounded-sm">
          <Logo onBlue />
        </Link>

        <nav aria-label="Page sections" className="hidden items-center gap-1 lg:flex">
          {sections.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="rounded-sm px-3 py-2.5 text-[15px] font-semibold text-white underline-offset-8 hover:underline"
            >
              {s.label}
            </a>
          ))}
        </nav>

        <Link
          href="/register"
          className="inline-flex h-11 shrink-0 items-center rounded-control bg-white px-4 text-[15px] font-semibold text-[#2a3bc4] transition-colors hover:bg-[#e8ebff]"
        >
          {copy.nav.register}
        </Link>
      </div>
    </header>
  );
}
