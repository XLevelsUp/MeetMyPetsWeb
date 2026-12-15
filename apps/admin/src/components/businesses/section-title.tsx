import type { LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";

import { CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// One hue per kind of section, shared by Business Directory and Business Verification; soft chip, strong icon, dark-mode pair.
export const SECTION_TONES = {
  contact: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  owner: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  hours: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  required: "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
  offer: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  documents: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  decision: "bg-primary/15 text-primary",
  change: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300",
  history: "bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300",
} as const;

export type SectionTone = keyof typeof SECTION_TONES;

// A `brand` colour (already validated hex) overrides the tone, so a business's own identity can carry into the panel.
export function SectionTitle({ icon: Icon, tone, brand, children }: { icon: LucideIcon; tone?: SectionTone; brand?: string | null; children: React.ReactNode }) {
  const style: CSSProperties | undefined = brand
    ? { backgroundColor: `color-mix(in srgb, ${brand} 16%, transparent)`, color: `color-mix(in srgb, ${brand} 80%, var(--foreground))` }
    : undefined;
  return (
    <CardTitle className="flex items-center gap-2.5">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", brand ? null : SECTION_TONES[tone ?? "history"])} style={style}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      {children}
    </CardTitle>
  );
}
