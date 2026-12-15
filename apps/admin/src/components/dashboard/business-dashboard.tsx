"use client";

import { AlarmClock, BadgeCheck, ChevronRight, CircleDashed, CirclePause, Clock, FileDiff, FilePen, Filter, Send, Store, Timer, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { BusinessLogo } from "@/components/businesses/business-logo";
import { CategoryChart } from "@/components/dashboard/category-chart";
import { ChartSkeleton, MetricGridSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { LocationCard } from "@/components/dashboard/location-section";
import { TimeseriesChart } from "@/components/dashboard/timeseries-chart";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { copy } from "@/config/admin";
import { useBusinessDashboard } from "@/hooks/use-business-dashboard";
import { DAY_THRESHOLDS } from "@/lib/day-thresholds";
import type { BusinessDashboardData } from "@/lib/business-dashboard-contract";
import { cn } from "@/lib/utils";

const text = copy.dashboard.business;
const fmt = (n: number) => n.toLocaleString("en-IN");
const pct = (n: number, of: number) => (of === 0 ? 0 : Math.round((n / of) * 100));

type CountKey = keyof BusinessDashboardData["counts"];
type Tile = { key: Exclude<CountKey, "overdue">; href: string; icon: LucideIcon; tone: string; card: string; number: string };

// Each count opens the list behind it; tones match the status badges used across the Business pages.
const TILES: Tile[] = [
  {
    key: "total",
    href: "/businesses",
    icon: Store,
    tone: "text-primary bg-primary/15",
    card: "border-t-primary bg-primary/5",
    number: "text-foreground",
  },
  {
    key: "verified",
    href: "/businesses?status=verified",
    icon: BadgeCheck,
    tone: "text-approved-fg bg-approved-soft",
    card: "border-t-approved bg-approved-soft/30",
    number: "text-approved-fg",
  },
  {
    key: "underReview",
    href: "/business-verifications",
    icon: Clock,
    tone: "text-waiting-fg bg-waiting-soft",
    card: "border-t-waiting bg-waiting-soft/30",
    number: "text-waiting-fg",
  },
  {
    key: "changeRequests",
    href: "/business-verifications?status=change_requests",
    icon: FileDiff,
    tone: "text-sky-700 bg-sky-100 dark:text-sky-300 dark:bg-sky-950/60",
    card: "border-t-sky-500 bg-sky-50/60 dark:bg-sky-950/20",
    number: "text-sky-700 dark:text-sky-300",
  },
  {
    key: "changesNeeded",
    href: "/business-verifications?status=changes_needed",
    icon: FilePen,
    tone: "text-orange-700 bg-orange-100 dark:text-orange-300 dark:bg-orange-950/60",
    card: "border-t-orange-500 bg-orange-50/60 dark:bg-orange-950/20",
    number: "text-orange-700 dark:text-orange-300",
  },
  {
    key: "suspended",
    href: "/businesses?status=suspended",
    icon: CirclePause,
    tone: "text-purple-700 bg-purple-100 dark:text-purple-300 dark:bg-purple-950/60",
    card: "border-t-purple-500 bg-purple-50/60 dark:bg-purple-950/20",
    number: "text-purple-700 dark:text-purple-300",
  },
];

// Matches the waiting badges: green under 3 days, amber under 7, red after.
function speedTone(days: number): { text: string; bar: string; label: string } {
  if (days < DAY_THRESHOLDS.waiting.amber) return { text: "text-approved-fg", bar: "bg-approved", label: text.reviewTime.fast };
  if (days < DAY_THRESHOLDS.waiting.red) return { text: "text-waiting-fg", bar: "bg-waiting", label: text.reviewTime.ok };
  return { text: "text-rejected-fg", bar: "bg-rejected", label: text.reviewTime.slow };
}

function CardIcon({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", tone)}>
      <Icon aria-hidden className="size-4" />
    </span>
  );
}

function CountTiles({ counts }: { counts: BusinessDashboardData["counts"] }) {
  return (
    <div className="grid auto-rows-fr grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {TILES.map(({ key, href, icon: Icon, tone, card, number }) => {
        const hint =
          key === "underReview"
            ? counts.overdue > 0
              ? text.countHints.underReview.replace("{n}", fmt(counts.overdue))
              : text.countHints.underReviewNone
            : text.countHints[key];
        return (
          <Link
            key={key}
            href={href}
            className="group rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card className={cn("h-full border-t-4 py-3 transition-shadow group-hover:shadow-md", card)}>
              <CardContent className="flex flex-1 flex-col gap-1 px-3.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm leading-snug text-muted-foreground">{text.counts[key]}</span>
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", tone)}>
                    <Icon aria-hidden className="size-4" />
                  </span>
                </div>
                <span className={cn("font-heading text-2xl font-semibold tabular-nums", number)}>{fmt(counts[key])}</span>
                <span
                  className={cn(
                    "flex items-center gap-1 text-[11px] leading-none",
                    key === "underReview" && counts.overdue > 0 ? "font-medium text-rejected-fg" : "text-muted-foreground",
                  )}
                >
                  {key === "underReview" && counts.overdue > 0 ? <AlarmClock aria-hidden className="size-3" /> : null}
                  {hint}
                </span>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function Attention({ items }: { items: BusinessDashboardData["attention"] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CardIcon icon={AlarmClock} tone="bg-rejected-soft text-rejected-fg" />
          {text.attention.title}
        </CardTitle>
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
    { label: f.started, value: funnel.started, bar: "bg-sky-500", icon: CircleDashed, tone: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" },
    { label: f.submitted, value: funnel.submitted, bar: "bg-waiting", icon: Send, tone: "bg-waiting-soft text-waiting-fg" },
    { label: f.verified, value: funnel.verified, bar: "bg-approved", icon: BadgeCheck, tone: "bg-approved-soft text-approved-fg" },
  ];
  const dropped = Math.max(0, funnel.started - funnel.submitted);
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CardIcon icon={Filter} tone="bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300" />
          {f.title}
        </CardTitle>
        <CardDescription>{f.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <div key={s.label} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className={cn("flex size-5 items-center justify-center rounded-md", s.tone)}>
                  <s.icon aria-hidden className="size-3" />
                </span>
                {s.label}
              </span>
              <span className="font-semibold tabular-nums">
                {fmt(s.value)}
                {i > 0 ? <span className="ml-1.5 text-xs text-muted-foreground">{f.ofStarted.replace("{pct}", String(pct(s.value, funnel.started)))}</span> : null}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="presentation">
              <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${funnel.started ? Math.max(2, pct(s.value, funnel.started)) : 0}%` }} />
            </div>
          </div>
        ))}
        {dropped > 0 ? <p className="text-xs font-medium text-rejected-fg">{f.dropped.replace("{n}", fmt(dropped))}</p> : null}
      </CardContent>
    </Card>
  );
}

function ReviewTime({ time }: { time: BusinessDashboardData["reviewTime"] }) {
  const r = text.reviewTime;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CardIcon icon={Timer} tone="bg-primary/15 text-primary" />
          {r.title}
        </CardTitle>
        <CardDescription>{r.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {time.days === null ? (
          <p className="text-sm text-muted-foreground">{r.none}</p>
        ) : (
          (() => {
            const speed = speedTone(time.days);
            // The bar fills toward the red line, so "how close to slow" is visible at a glance.
            const fill = Math.min(100, Math.max(4, (time.days / DAY_THRESHOLDS.waiting.red) * 100));
            return (
              <>
                <div className="flex items-baseline gap-2">
                  <span className={cn("font-heading text-4xl font-semibold tabular-nums", speed.text)}>{time.days.toLocaleString("en-IN")}</span>
                  <span className="text-base text-muted-foreground">{r.days}</span>
                  <span className={cn("ml-auto rounded-full px-2 py-0.5 text-xs font-medium", speed.text, "bg-current/10")}>{speed.label}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                  <div className={cn("h-full rounded-full", speed.bar)} style={{ width: `${fill}%` }} />
                </div>
                <span className="text-xs text-muted-foreground">{r.sample.replace("{n}", fmt(time.sample))}</span>
                <span className="text-xs text-muted-foreground">{r.scale}</span>
              </>
            );
          })()
        )}
      </CardContent>
    </Card>
  );
}

export function BusinessDashboard() {
  const dashboard = useBusinessDashboard();

  if (dashboard.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <MetricGridSkeleton />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      </div>
    );
  }
  if (dashboard.isError) return <QueryErrorCard message={dashboard.error.message} onRetry={() => dashboard.refetch()} />;
  if (!dashboard.data.available) {
    return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{dashboard.data.message}</p>;
  }

  const d = dashboard.data;
  return (
    <div className={cn("flex flex-col gap-3 transition-opacity", dashboard.isFetching && "opacity-80")} aria-busy={dashboard.isFetching}>
      <CountTiles counts={d.counts} />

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
          bucket="week"
          series={[
            { key: "registered", label: text.weekly.registered, data: d.weekly.registered, color: "var(--chart-1)" },
            { key: "verified", label: text.weekly.verified, data: d.weekly.verified, color: "var(--chart-2)" },
          ]}
          defaultType="bar"
          isFetching={dashboard.isFetching}
        />
        <CategoryChart chartId="business-category" title={text.byCategory.title} description={text.byCategory.description} items={d.byCategory} unit={text.unit} defaultType="horizontal" />
      </div>

      <LocationCard data={d.location} text={text.location} showSources={false} />
    </div>
  );
}
