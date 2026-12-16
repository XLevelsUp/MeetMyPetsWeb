import { BadgeCheck, CircleDashed, CirclePause, Clock, FilePen, XCircle, type LucideIcon } from "lucide-react";

import { copy } from "@/config/admin";
import { cn } from "@/lib/utils";

const labels = copy.businesses.statusOptions as Record<string, string>;

const STYLES: Record<string, { icon: LucideIcon; className: string }> = {
  verified: { icon: BadgeCheck, className: "border-approved/30 bg-approved-soft text-approved-fg" },
  under_review: { icon: Clock, className: "border-waiting/30 bg-waiting-soft text-waiting-fg" },
  changes_needed: { icon: FilePen, className: "border-orange-300/70 bg-orange-50 text-orange-800 dark:border-orange-700/60 dark:bg-orange-950/40 dark:text-orange-300" },
  suspended: { icon: CirclePause, className: "border-purple-300/70 bg-purple-50 text-purple-800 dark:border-purple-700/60 dark:bg-purple-950/40 dark:text-purple-300" },
  closed: { icon: XCircle, className: "border-rejected/30 bg-rejected-soft text-rejected-fg" },
  draft: { icon: CircleDashed, className: "border-border bg-muted text-muted-foreground" },
};

// A business's state; closed (deleted_at set) wins over whatever status it had.
export function BusinessStatusBadge({ status, closed }: { status: string | null; closed: boolean }) {
  const key = closed ? "closed" : (status ?? "draft");
  const style = STYLES[key] ?? STYLES.draft;
  const Icon = style.icon;
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap select-none", style.className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{labels[key] ?? key.replace(/_/g, " ")}</span>
    </span>
  );
}
