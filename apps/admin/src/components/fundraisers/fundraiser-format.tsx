import { Archive, CalendarClock, CalendarX, CheckCircle2, Clock, type LucideIcon } from "lucide-react";

import { copy } from "@/config/admin";
import type { FundraiserState } from "@/lib/fundraiser-contract";
import { cn } from "@/lib/utils";

const RUPEES = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatInr(amount: number): string {
  return RUPEES.format(amount);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : DATE_TIME.format(date);
}

// Can pass 100% when donations beat the goal; the bar itself stops at full.
export function percentRaised(raised: number, goal: number): number {
  return goal > 0 ? Math.round((raised / goal) * 100) : 0;
}

// Live is emerald, scheduled sky, draft amber, dates-over orange, ended slate: same badge shape as Blogs.
const STATE_STYLES: Record<FundraiserState, { icon: LucideIcon; className: string }> = {
  live: {
    icon: CheckCircle2,
    className:
      "border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  scheduled: {
    icon: CalendarClock,
    className: "border-sky-300/80 bg-sky-50 text-sky-800 dark:border-sky-700/60 dark:bg-sky-950/40 dark:text-sky-300",
  },
  draft: {
    icon: Clock,
    className:
      "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300",
  },
  finished: {
    icon: CalendarX,
    className:
      "border-orange-300/80 bg-orange-50 text-orange-800 dark:border-orange-700/60 dark:bg-orange-950/40 dark:text-orange-300",
  },
  ended: {
    icon: Archive,
    className:
      "border-slate-300/80 bg-slate-50 text-slate-800 dark:border-slate-700/60 dark:bg-slate-950/40 dark:text-slate-300",
  },
};

export function FundraiserStateBadge({ state }: { state: FundraiserState }) {
  const style = STATE_STYLES[state];
  const Icon = style.icon;
  return (
    <span
      title={copy.fundraisers.stateHints[state]}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shadow-xs ${style.className}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{copy.fundraisers.stateLabels[state]}</span>
    </span>
  );
}

export function RaisedBar({ raised, goal, className }: { raised: number; goal: number; className?: string }) {
  const pct = percentRaised(raised, goal);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(pct, 100)}
      aria-label={`${pct}% raised`}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  );
}
