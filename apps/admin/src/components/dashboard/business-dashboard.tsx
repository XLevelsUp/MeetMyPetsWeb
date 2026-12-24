"use client";

import { AlarmClock, BadgeCheck, ChevronRight, CirclePause, Clock, FileDiff, FilePen, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { BusinessLogo } from "@/components/businesses/business-logo";
import { CategoryChart } from "@/components/dashboard/category-chart";
import { ChartSkeleton, MetricGridSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { LocationCard } from "@/components/dashboard/location-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { RangeFilter } from "@/components/dashboard/range-filter";
import { TimeseriesChart } from "@/components/dashboard/timeseries-chart";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { copy } from "@/config/admin";
import { useBusinessDashboard } from "@/hooks/use-business-dashboard";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import { useViewerTimeZone } from "@/hooks/use-viewer-time-zone";
import { comparisonLabel, resolveRange } from "@/lib/analytics-constants";
import { DEFAULT_ANALYTICS_RANGE_QUERY, type AnalyticsRangeQuery } from "@/lib/api-contract";
import type { BusinessDashboardData, BusinessMetricKey } from "@/lib/business-dashboard-contract";
import { cn } from "@/lib/utils";

const text = copy.dashboard.business;
const fmt = (n: number) => n.toLocaleString("en-IN");
const pct = (n: number, of: number) => (of === 0 ? 0 : Math.round((n / of) * 100));

type Card = { key: BusinessMetricKey; href: string; icon: LucideIcon; scope: "new" | "now" };

// Same cards as the Pet app's: "new" ones count the period with the all-time total under it, "now" ones the live queue. Each opens the list behind it.
const CARDS: Card[] = [
  { key: "total", href: "/businesses", icon: Store, scope: "new" },
  { key: "verified", href: "/businesses?status=verified", icon: BadgeCheck, scope: "new" },
  { key: "underReview", href: "/business-verifications", icon: Clock, scope: "now" },
  { key: "overdue", href: "/business-verifications?status=under_review", icon: AlarmClock, scope: "now" },
  { key: "changeRequests", href: "/business-verifications?status=change_requests", icon: FileDiff, scope: "now" },
  { key: "changesNeeded", href: "/business-verifications?status=changes_needed", icon: FilePen, scope: "now" },
  { key: "suspended", href: "/businesses?status=suspended", icon: CirclePause, scope: "now" },
];

function Cards({ metrics, comparison, allTime }: { metrics: BusinessDashboardData["metrics"]; comparison: string; allTime: boolean }) {
  return (
    <div className="grid auto-rows-fr grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
      {CARDS.map(({ key, href, icon, scope }) => (
        <Link key={key} href={href} className="h-full rounded-xl transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring">
          <MetricCard label={text.counts[key]} metric={metrics[key]} icon={icon} comparison={comparison} scope={allTime ? "allTime" : scope} />
        </Link>
      ))}
    </div>
  );
}

function Attention({ items }: { items: BusinessDashboardData["attention"] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">{text.attention.title}</CardTitle>
        <CardDescription>{text.attention.description}</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" render={<Link href="/business-verifications" />}>
            {text.attention.viewAll}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{text.attention.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {items.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/business-verifications?status=under_review&q=${b.id}`}
                  className="flex items-center gap-3 rounded-md py-2.5 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <BusinessLogo url={b.logoUrl} name={b.name} className="size-9" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{b.name ?? copy.dashboard.noData}</span>
                    <span className="truncate text-xs text-muted-foreground">{[b.category, b.city].filter(Boolean).join(" · ") || copy.dashboard.noData}</span>
                  </span>
                  {b.submittedAt ? <WaitingBadge since={b.submittedAt} /> : null}
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Funnel({ funnel }: { funnel: BusinessDashboardData["funnel"] }) {
  const f = text.funnel;
  const steps = [
    { label: f.started, value: funnel.started },
    { label: f.submitted, value: funnel.submitted },
    { label: f.verified, value: funnel.verified },
  ];
  const dropped = Math.max(0, funnel.started - funnel.submitted);
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">{f.title}</CardTitle>
        <CardDescription>{f.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <div key={s.label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{s.label}</span>
              <span className="tabular-nums text-muted-foreground">
                {fmt(s.value)}
                {i > 0 ? <span className="ml-1.5 text-xs">{f.ofStarted.replace("{pct}", String(pct(s.value, funnel.started)))}</span> : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
              <div className="h-full rounded-full bg-brand" style={{ width: `${funnel.started ? Math.max(2, pct(s.value, funnel.started)) : 0}%` }} />
            </div>
          </div>
        ))}
        {dropped > 0 ? <p className="text-xs text-muted-foreground">{f.dropped.replace("{n}", fmt(dropped))}</p> : null}
      </CardContent>
    </Card>
  );
}

function ReviewTime({ time }: { time: BusinessDashboardData["reviewTime"] }) {
  const r = text.reviewTime;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">{r.title}</CardTitle>
        <CardDescription>{r.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        {time.days === null ? (
          <p className="text-sm text-muted-foreground">{r.none}</p>
        ) : (
          <>
            <span className="font-heading text-4xl font-semibold tabular-nums">
              {time.days.toLocaleString("en-IN")} <span className="text-base font-normal text-muted-foreground">{r.days}</span>
            </span>
            <span className="text-xs text-muted-foreground">{r.sample.replace("{n}", fmt(time.sample))}</span>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function BusinessDashboard({ initialRange }: { initialRange: AnalyticsRangeQuery }) {
  // The same period as the Pet app's tab, kept in the URL with ?view=business so a reload or a shared link keeps both.
  const [range, setRange] = useUrlSyncedQuery(initialRange, DEFAULT_ANALYTICS_RANGE_QUERY, { active: true, extraParams: { view: "business" } });
  const tz = useViewerTimeZone();
  const dashboard = useBusinessDashboard(range, tz);
  const resolved = resolveRange(range.preset, range.from, range.to, new Date(), tz ?? undefined);
  const comparison = comparisonLabel(resolved);
  const filter = <RangeFilter range={range} onChange={(next) => setRange(() => next)} dataStartsAt={dashboard.data?.available ? dashboard.data.trend.dataStartsAt : null} timeZone={tz} />;

  if (dashboard.isPending) {
    return (
      <div className="flex flex-col gap-3">
        {filter}
        <MetricGridSkeleton />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      </div>
    );
  }
  if (dashboard.isError) {
    return (
      <div className="flex flex-col gap-3">
        {filter}
        <QueryErrorCard message={dashboard.error.message} onRetry={() => dashboard.refetch()} />
      </div>
    );
  }
  if (!dashboard.data.available) {
    return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{dashboard.data.message}</p>;
  }

  const d = dashboard.data;
  return (
    <div className="flex flex-col gap-3">
      {filter}
      <div className={cn("flex flex-col gap-3 transition-opacity", dashboard.isFetching && "opacity-80")} aria-busy={dashboard.isFetching}>
      <Cards metrics={d.metrics} comparison={comparison} allTime={Boolean(resolved.allTime)} />

      {/* Never a lone card on a row: the queue spans the full width until three fit side by side. */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="md:col-span-2 xl:col-span-1">
          <Attention items={d.attention} />
        </div>
        <Funnel funnel={d.funnel} />
        <ReviewTime time={d.reviewTime} />
      </div>

      {/* Trend gets the wide column, categories the narrow one; stacked below xl. */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <TimeseriesChart
          chartId="business-weekly"
          title={text.weekly.title}
          description={text.weekly.description}
          bucket={d.trend.bucket}
          series={[
            { key: "registered", label: text.weekly.registered, data: d.trend.registered, color: "var(--chart-1)" },
            { key: "verified", label: text.weekly.verified, data: d.trend.verified, color: "var(--chart-2)" },
          ]}
          defaultType="bar"
          isFetching={dashboard.isFetching}
        />
        <CategoryChart chartId="business-category" title={text.byCategory.title} description={text.byCategory.description} items={d.byCategory} unit={text.unit} defaultType="horizontal" />
      </div>

      <LocationCard data={d.location} text={text.location} showSources={false} />
      </div>
    </div>
  );
}
