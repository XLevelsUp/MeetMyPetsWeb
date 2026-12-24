"use client";

import { BadgeCheck, ChevronRight, CircleDashed, CirclePause, Clock, FilePen, Store, XCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, type MouseEvent } from "react";

import { BusinessTrustCell } from "@/components/business-trust/business-trust-cell";
import { BusinessFilters } from "@/components/businesses/business-filters";
import { stoppedAt } from "@/components/businesses/business-format";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { FetchingOverlay } from "@/components/shared/fetching-overlay";
import { Pagination } from "@/components/shared/pagination";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { SortableHead } from "@/components/shared/sortable-head";
import { ListToolbar } from "@/components/users/list-toolbar";
import { QuickFilters } from "@/components/users/quick-filters";
import { formatDate } from "@/components/users/users-format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { copy } from "@/config/admin";
import { useBusinessCounts, useBusinesses } from "@/hooks/use-businesses";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import {
  BUSINESS_STATUS_FILTERS,
  DEFAULT_BUSINESSES_QUERY,
  businessesResponseSchema,
  type BusinessCounts,
  type BusinessesQuery,
  type BusinessStatusFilter,
  type BusinessSummary,
} from "@/lib/business-contract";
import type { CsvColumn } from "@/lib/csv";
import { cn } from "@/lib/utils";

// A row click must not hijack a link, a button, or a text selection.
const INTERACTIVE = "a,button,input,select,textarea,[role='menu'],[role='dialog']";

// Business, Owner, Category, City, Status, Trust score, Joined, View.
const COLUMN_COUNT = 8;
// Not finished: Email, Phone, Business, Stopped at, Started, View.
const DRAFT_COLUMN_COUNT = 6;

const text = copy.businesses;
const statusLabels = text.statusOptions as Record<string, string>;

const CSV_COLUMNS: readonly CsvColumn<BusinessSummary>[] = [
  { header: "Business ID", value: (b) => b.id },
  { header: "Name", value: (b) => b.name },
  { header: "Page", value: (b) => (b.slug && text.pageBase ? `${text.pageBase}/${b.slug}` : "") },
  { header: "Category", value: (b) => b.category },
  { header: "City", value: (b) => b.city },
  { header: "State", value: (b) => b.state },
  { header: "Status", value: (b) => (b.closed ? statusLabels.closed : (statusLabels[b.status ?? ""] ?? b.status)) },
  { header: "Trust score", value: (b) => b.trustScore },
  { header: "Business email", value: (b) => b.email },
  { header: "Phone", value: (b) => b.phone },
  { header: "Owner", value: (b) => b.owner?.displayName ?? "" },
  { header: "Owner email", value: (b) => b.owner?.email ?? "" },
  { header: "Owner account ID", value: (b) => b.owner?.id ?? "" },
  { header: "Joined", value: (b) => b.createdAt },
  { header: "Stopped at", value: (b) => (b.status === "draft" ? stoppedAt(b.onboardingStep) : "") },
];

const QUICK: { key: BusinessStatusFilter; icon?: typeof Clock; tone: "neutral" | "approved" | "waiting" | "rejected" | "paused" | "tempBan" | "muted" }[] = [
  { key: "all", tone: "neutral" },
  { key: "under_review", icon: Clock, tone: "waiting" },
  { key: "verified", icon: BadgeCheck, tone: "approved" },
  { key: "changes_needed", icon: FilePen, tone: "tempBan" },
  { key: "suspended", icon: CirclePause, tone: "paused" },
  { key: "draft", icon: CircleDashed, tone: "muted" },
  { key: "closed", icon: XCircle, tone: "rejected" },
];

// Each count box filters the list; tones match the quick filters and status badges.
const TILES: { key: keyof BusinessCounts; filter: BusinessStatusFilter; icon: LucideIcon; tone: string }[] = [
  { key: "total", filter: "all", icon: Store, tone: "border-border bg-muted/40 text-foreground" },
  { key: "verified", filter: "verified", icon: BadgeCheck, tone: "border-approved/30 bg-approved-soft/70 text-approved-fg" },
  { key: "underReview", filter: "under_review", icon: Clock, tone: "border-waiting/30 bg-waiting-soft/70 text-waiting-fg" },
  { key: "changesNeeded", filter: "changes_needed", icon: FilePen, tone: "border-orange-300/60 bg-orange-50 text-orange-800 dark:border-orange-700/50 dark:bg-orange-950/40 dark:text-orange-300" },
  { key: "suspended", filter: "suspended", icon: CirclePause, tone: "border-purple-300/60 bg-purple-50 text-purple-800 dark:border-purple-700/50 dark:bg-purple-950/40 dark:text-purple-300" },
  { key: "draft", filter: "draft", icon: CircleDashed, tone: "border-border bg-muted/40 text-muted-foreground" },
];

function ViewLink({ business }: { business: BusinessSummary }) {
  return (
    <Link
      href={`/businesses/${business.id}`}
      aria-label={text.view.aria.replace("{name}", business.name || business.email || text.view.unnamed)}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {text.view.label}
      <ChevronRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

// People who started registering and stopped: how to reach them first, then where they stopped.
function UnfinishedCells({ business }: { business: BusinessSummary }) {
  const email = business.email ?? business.owner?.email ?? null;
  return (
    <>
      <TableCell>
        {email ? (
          <a href={`mailto:${email}`} className="break-all underline-offset-4 hover:underline">
            {email}
          </a>
        ) : (
          copy.dashboard.noData
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {business.phone ? (
          <a href={`tel:${business.phone}`} className="tabular-nums underline-offset-4 hover:underline">
            {business.phone}
          </a>
        ) : (
          copy.dashboard.noData
        )}
      </TableCell>
      <TableCell className={business.name ? "font-medium" : "text-muted-foreground"}>{business.name || copy.dashboard.noData}</TableCell>
      <TableCell className="text-muted-foreground">{stoppedAt(business.onboardingStep)}</TableCell>
      <TableCell className="text-muted-foreground">{formatDate(business.createdAt)}</TableCell>
      <TableCell className="text-right">
        <ViewLink business={business} />
      </TableCell>
    </>
  );
}

export function BusinessesTable({ initialQuery }: { initialQuery: BusinessesQuery }) {
  const router = useRouter();
  const [query, setQuery] = useUrlSyncedQuery(initialQuery, DEFAULT_BUSINESSES_QUERY, { active: true });
  const businesses = useBusinesses(query);
  const counts = useBusinessCounts();

  const open = (event: MouseEvent<HTMLTableRowElement>, id: string) => {
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return;
    if (window.getSelection()?.toString()) return;
    router.push(`/businesses/${id}`);
  };

  const sortBy = (sort: BusinessesQuery["sort"], dir: BusinessesQuery["dir"]) => setQuery((prev) => ({ ...prev, sort, dir, page: 1 }));

  const applyFilters = useCallback(
    (next: Partial<BusinessesQuery>) => setQuery((prev) => ({ ...prev, ...next, page: 1 })),
    [setQuery],
  );

  const hasFilters =
    query.status !== DEFAULT_BUSINESSES_QUERY.status ||
    query.categoryId !== DEFAULT_BUSINESSES_QUERY.categoryId ||
    Boolean(query.q || query.state || query.joinedFrom || query.joinedTo);

  const unfinished = query.status === "draft";
  const columnCount = unfinished ? DRAFT_COLUMN_COUNT : COLUMN_COUNT;

  const clearFilters = () =>
    setQuery((prev) => ({ ...DEFAULT_BUSINESSES_QUERY, pageSize: prev.pageSize, sort: prev.sort, dir: prev.dir }));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {TILES.map(({ key, filter, icon: Icon, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => applyFilters({ status: filter })}
            aria-pressed={query.status === filter}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-shadow hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              tone,
              query.status === filter && "ring-2 ring-current/30",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <Icon className="size-3.5" aria-hidden="true" />
              {text.counts[key]}
            </span>
            <span className="font-heading text-2xl font-semibold tabular-nums">{counts.data ? counts.data[key] : "–"}</span>
          </button>
        ))}
      </div>

      <ListToolbar
        initialSearch={query.q ?? ""}
        onSearchChange={(q) => setQuery((prev) => ({ ...prev, q: q || undefined, page: 1 }))}
        status={query.status}
        onStatusChange={(status) => applyFilters({ status: status as BusinessStatusFilter })}
        statusOptions={BUSINESS_STATUS_FILTERS}
        statusLabels={statusLabels}
        hasFilters={hasFilters}
        onClear={clearFilters}
        searchPlaceholder={text.searchPlaceholder}
      >
        <BusinessFilters query={query} onChange={applyFilters} />
        <ExportCsvButton
          endpoint="/api/v1/admin/businesses"
          query={query}
          filenamePrefix="businesses"
          parse={(json) => businessesResponseSchema.parse(json)}
          columns={CSV_COLUMNS}
        />
      </ListToolbar>

      <QuickFilters
        label={text.quick.label}
        filters={QUICK.map(({ key, icon, tone }) => ({
          key,
          label: statusLabels[key],
          icon,
          tone,
          active: query.status === key,
          onSelect: () => applyFilters({ status: key }),
        }))}
      />

      {businesses.isError ? (
        <QueryErrorCard message={businesses.error.message} onRetry={() => businesses.refetch()} />
      ) : (
        <>
          <FetchingOverlay isFetching={businesses.isFetching && !businesses.isPending}>
            <div className="rounded-lg border bg-card">
              <Table stackOnMobile className="min-w-[60rem]">
                <TableHeader>
                  <TableRow>
                    {unfinished ? (
                      <>
                        <TableHead>{text.columns.email}</TableHead>
                        <TableHead>{text.columns.phone}</TableHead>
                      </>
                    ) : null}
                    <SortableHead column="business_name" label={text.columns.business} activeColumn={query.sort} direction={query.dir} onSort={sortBy} />
                    {unfinished ? (
                      <TableHead>{text.columns.stoppedAt}</TableHead>
                    ) : (
                      <>
                        <TableHead>{text.columns.owner}</TableHead>
                        <TableHead>{text.columns.category}</TableHead>
                        <SortableHead column="city" label={text.columns.city} activeColumn={query.sort} direction={query.dir} onSort={sortBy} />
                        <TableHead className="w-36 min-w-[8.5rem]">{text.columns.status}</TableHead>
                        <TableHead className="whitespace-nowrap">{text.columns.trust}</TableHead>
                      </>
                    )}
                    <SortableHead column="created_at" label={unfinished ? text.columns.started : text.columns.joined} activeColumn={query.sort} direction={query.dir} defaultDirection="desc" onSort={sortBy} />
                    <TableHead className="w-0 text-right">
                      <span className="sr-only">{text.columns.actions}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {businesses.isPending ? (
                    Array.from({ length: 8 }).map((_, index) => (
                      <TableRow key={index}>
                        {Array.from({ length: columnCount }).map((__, cell) => (
                          <TableCell key={cell}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : businesses.data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={columnCount} className="py-10 text-center">
                        {hasFilters ? (
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-muted-foreground">{text.emptyFiltered}</p>
                            <Button variant="outline" size="sm" onClick={clearFilters}>
                              {copy.users.clearFilters}
                            </Button>
                          </div>
                        ) : (
                          <p className="text-muted-foreground">{text.empty}</p>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    businesses.data.items.map((business) => (
                      <TableRow key={business.id} onClick={(event) => open(event, business.id)} className="cursor-pointer">
                        {unfinished ? (
                          <UnfinishedCells business={business} />
                        ) : (
                          <>
                            <TableCell>
                              <div className="flex min-w-0 items-center gap-3">
                                <BusinessLogo url={business.logoUrl} name={business.name} />
                                <div className="flex min-w-0 flex-col">
                                  <Link href={`/businesses/${business.id}`} className="truncate font-medium underline-offset-4 hover:underline">
                                    {business.name || copy.dashboard.noData}
                                  </Link>
                                  {business.slug ? <span className="truncate text-xs text-muted-foreground">/{business.slug}</span> : null}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {business.owner ? (
                                <>
                                  <Link href={`/users/${business.owner.id}`} className="block text-foreground underline-offset-4 hover:underline">
                                    {business.owner.displayName || business.owner.email || text.noOwner}
                                  </Link>
                                  {business.owner.displayName && business.owner.email ? <span className="block text-xs">{business.owner.email}</span> : null}
                                </>
                              ) : (
                                text.noOwner
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{business.category || copy.dashboard.noData}</TableCell>
                            <TableCell className="text-muted-foreground">
                              <span className="block">{business.city || copy.dashboard.noData}</span>
                              {business.state ? <span className="block text-xs">{business.state}</span> : null}
                            </TableCell>
                            <TableCell className="w-36 min-w-[8.5rem]">
                              <BusinessStatusBadge status={business.status} closed={business.closed} />
                            </TableCell>
                            <TableCell>
                              <BusinessTrustCell id={business.id} score={business.trustScore} />
                            </TableCell>
                            <TableCell className="text-muted-foreground">{formatDate(business.createdAt)}</TableCell>
                            <TableCell className="text-right">
                              <ViewLink business={business} />
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </FetchingOverlay>

          {businesses.data ? (
            <Pagination
              page={businesses.data.page}
              pageSize={businesses.data.pageSize}
              total={businesses.data.total}
              onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
              onPageSizeChange={(pageSize) => setQuery((prev) => ({ ...prev, pageSize, page: 1 }))}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
