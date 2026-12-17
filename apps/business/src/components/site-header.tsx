import Link from "next/link";

import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
import { copy } from "@/config/business";

const sections = [
  { href: "#features", label: copy.nav.features },
  { href: "#how-it-works", label: copy.nav.howItWorks },
  { href: "#faq", label: copy.nav.faq },
] as const;

// Sticky top bar with the one action; the in-page links join from 1024px, where there is room.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" aria-label="PetSpots home" className="rounded-sm">
          <Logo />
        </Link>

        <nav aria-label="Page sections" className="hidden items-center gap-1 lg:flex">
          {sections.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="rounded-sm px-3 py-2 text-[15px] font-semibold text-ink-muted transition-colors hover:text-ink"
            >
              {s.label}
            </a>
          ))}
        </nav>

        <ButtonLink href="/register" className="h-11 px-4">
          {copy.nav.register}
        </ButtonLink>
      </div>
    </header>
  );
}
