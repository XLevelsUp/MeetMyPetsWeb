import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { copy } from "@/config/admin";
import { cn } from "@/lib/utils";
import type { MetricValue } from "@/lib/api-contract";

/**
 * One headline number, a line saying what it counts, and a period-over-period delta.
 *
 * The comparison label is passed in rather than hardcoded — it used to read
 * "vs last week" regardless of what the reader had selected.
 *
 * `changePct: null` renders an em dash (pre-launch database, empty prior window).
 */
export function MetricCard({
  label,
  metric,
  icon: Icon,
  comparison,
  /** What the big number counts: everything ever, the queue right now, added in this period, or only this period. */
  scope = "period",
  /** `percent` for rates — `toLocaleString` on 25.5 would read as a count. */
  format = "number",
}: {
  label: string;
  metric: MetricValue;
  icon: LucideIcon;
  comparison: string;
  scope?: "allTime" | "now" | "period" | "new";
  format?: "number" | "percent";
}) {
  const { current, changePct, added, total } = metric;
  // An empty comparison means "All time": there is no earlier period, so no arrow and no extra lines.
  const showDelta = comparison !== "";
  // Queue cards say how many arrived in the period, which is what their % arrow compares.
  const addedText =
    showDelta && scope === "now" && added !== undefined
      ? copy.dashboard.addedInPeriod.replace("{count}", added.toLocaleString("en-IN"))
      : null;
  // "New in period" cards keep the all-time total in view underneath.
  const totalText =
    showDelta && scope === "new" && total !== undefined
      ? copy.dashboard.ofTotal.replace("{total}", total.toLocaleString("en-IN"))
      : null;
  const value =
    format === "percent" ? `${current}%` : current.toLocaleString("en-IN");
  const direction = changePct === null ? "flat" : changePct > 0 ? "up" : changePct < 0 ? "down" : "flat";
  const DeltaIcon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus;

  return (
    <Card className="h-full py-3">
      <CardContent className="flex flex-1 flex-col gap-1 px-3.5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm leading-snug text-muted-foreground">{label}</span>
          <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        </div>
        <span className="font-heading text-2xl font-semibold tabular-nums">{value}</span>
        <span className="text-[11px] leading-none text-muted-foreground">
          {copy.dashboard.metricScope[scope]}
          {totalText ? ` · ${totalText}` : ""}
        </span>
        {/* mt-auto pins this to the base so two-line labels keep deltas aligned; wraps rather than truncating. */}
        {showDelta ? (
          <span
            className={cn(
              "mt-auto flex flex-wrap items-center gap-x-1 pt-1 text-xs tabular-nums",
              direction === "up" && "text-verified",
              direction === "down" && "text-destructive",
              direction === "flat" && "text-muted-foreground",
            )}
          >
            {addedText ? <span className="text-foreground">{addedText}</span> : null}
            <DeltaIcon aria-hidden className="size-3.5 shrink-0" />
            {changePct === null ? copy.dashboard.noData : `${changePct > 0 ? "+" : ""}${changePct}%`}
            <span className="text-muted-foreground">{comparison}</span>
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}
