"use client";

import {
  BadgeCheck,
  Flag,
  Heart,
  MessagesSquare,
  PawPrint,
  ThumbsUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { AcquisitionChart } from "@/components/dashboard/acquisition-chart";
import { ChartSkeleton, MetricGridSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { LocationSection } from "@/components/dashboard/location-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { OperationsCards } from "@/components/dashboard/operations-cards";
import { RangeFilter } from "@/components/dashboard/range-filter";
import {
  DeviceChart,
  PetOwnershipChart,
  SpeciesBreakdown,
} from "@/components/dashboard/species-breakdown";
import { PeopleAgeChart } from "@/components/dashboard/age-charts";
import { SwipeVolumeChart } from "@/components/dashboard/swipe-volume-chart";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { copy } from "@/config/admin";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import { useAnalyticsSummary, useAnalyticsTimeseries } from "@/hooks/use-analytics";
import { useViewerTimeZone } from "@/hooks/use-viewer-time-zone";
import { bucketFor, comparisonLabel, resolveRange } from "@/lib/analytics-constants";
import {
  DEFAULT_ANALYTICS_RANGE_QUERY,
  type AnalyticsRangeQuery,
  type MetricKey,
} from "@/lib/api-contract";

// What each card's big number counts, said under it so "Users" not moving with the period reads as intended.
const metricScope: Record<MetricKey, "allTime" | "now" | "period" | "new"> = {
  totalUsers: "new",
  activePets: "new",
  totalMatches: "new",
  activeChats: "period",
  pendingVerifications: "now",
  openReports: "now",
  likeRate: "period",
};

const metricIcons: Record<MetricKey, LucideIcon> = {
  totalUsers: Users,
  activePets: PawPrint,
  totalMatches: Heart,
  activeChats: MessagesSquare,
  pendingVerifications: BadgeCheck,
  openReports: Flag,
  likeRate: ThumbsUp,
};

// Queue cards open the queue they count; the dashboard's roles can open both pages.
const metricLinks: Partial<Record<MetricKey, string>> = {
  pendingVerifications: "/verifications",
  openReports: "/reports",
};

/** The one metric that is a rate, not a count. */
const PERCENT_METRICS = new Set<MetricKey>(["likeRate"]);

export function MetricGrid({ initialRange }: { initialRange: AnalyticsRangeQuery }) {
  // Shared with /users — the range is part of the URL, so a view can be linked
  // and survives a reload. `active` is always true: unlike the users tabs there
  // is only one writer on this page.
  const [range, setRange] = useUrlSyncedQuery(initialRange, DEFAULT_ANALYTICS_RANGE_QUERY, {
    active: true,
  });

  const tz = useViewerTimeZone();
  const summary = useAnalyticsSummary(range, tz);
  const timeseries = useAnalyticsTimeseries(range, tz);

  const resolved = resolveRange(range.preset, range.from, range.to, new Date(), tz ?? undefined);
  const comparison = comparisonLabel(resolved);
  // The server may clamp `from` back to the first real row; trust its answer
  // over the requested range so the label matches what is actually drawn.
  const drawn = timeseries.data
    ? { from: timeseries.data.from, to: timeseries.data.to }
    : resolved;
  const bucket = timeseries.data?.bucket ?? bucketFor(drawn.from, drawn.to);
  const dataStartsAt = timeseries.data?.dataStartsAt ?? null;
  // "All time" is always clamped to the first row; the filter row already says which day that is.
  const isClamped = !resolved.allTime && Boolean(dataStartsAt && timeseries.data && dataStartsAt >= drawn.from);

  return (
    <div className="flex flex-col gap-3">
      {/* One filter row, above everything it scopes. */}
      <RangeFilter range={range} onChange={(next) => setRange(() => next)} dataStartsAt={dataStartsAt} timeZone={tz} />

      {summary.isPending ? (
        <MetricGridSkeleton />
      ) : summary.isError ? (
        <QueryErrorCard message={summary.error.message} onRetry={() => summary.refetch()} />
      ) : (
        <>
          {/* 80%, not 60%: a deep dim read as a glitch; the top bar carries the signal. */}
          <div
            className={summary.isFetching ? "opacity-80 transition-opacity" : "transition-opacity"}
            aria-busy={summary.isFetching}
          >
            {/* 4 columns at xl turns 3 rows of cards into 2 without shrinking anything. */}
            <div className="grid auto-rows-fr grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {/* Standing facts first: a moderator's workload is what they came for. */}
              <OperationsCards ops={summary.data.operations} />
              {(Object.keys(metricIcons) as MetricKey[]).map((key) => {
                const card = (
                  <MetricCard
                    label={copy.dashboard.metrics[key]}
                    metric={summary.data.metrics[key]}
                    icon={metricIcons[key]}
                    comparison={comparison}
                    scope={resolved.allTime ? "allTime" : metricScope[key]}
                    format={PERCENT_METRICS.has(key) ? "percent" : "number"}
                  />
                );
                const href = metricLinks[key];
                return href ? (
                  <Link
                    key={key}
                    href={href}
                    className="h-full rounded-xl transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {card}
                  </Link>
                ) : (
                  <Fragment key={key}>{card}</Fragment>
                );
              })}
            </div>
          </div>
          {/* Breakdowns that were once single cards, now charts each viewer can switch type on. */}
          {/* Four cards: 2×2 up to very wide screens, then one row — never a lone card on a row of its own. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
            <SpeciesBreakdown data={summary.data.activePetsBySpecies} />
            <PetOwnershipChart ops={summary.data.operations} />
            <DeviceChart ops={summary.data.operations} />
            <PeopleAgeChart data={summary.data.accountsByAge} groups={summary.data.accountsByAgeGroup} />
          </div>
        </>
      )}

      {timeseries.isPending ? (
        <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : timeseries.isError ? (
        <QueryErrorCard message={timeseries.error.message} onRetry={() => timeseries.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
            <AcquisitionChart
              data={timeseries.data.userAcquisition}
              bucket={bucket}
              isFetching={timeseries.isFetching}
            />
            <SwipeVolumeChart
              likes={timeseries.data.swipeLikes}
              passes={timeseries.data.swipePasses}
              bucket={bucket}
              isFetching={timeseries.isFetching}
            />
          </div>
          {/* Said out loud rather than silently drawing a shorter axis: a
              range that reaches past the first row is clamped, not empty. */}
          {isClamped && dataStartsAt ? (
            <p className="text-xs text-muted-foreground">
              {copy.dashboard.range.clamped.replace("{date}", dataStartsAt)}
            </p>
          ) : null}
        </>
      )}

      {/* Own query and own error card: a location failure must not blank the metrics above. */}
      <LocationSection />
    </div>
  );
}
