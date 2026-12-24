"use client";

import { AlarmClock, ArrowUp, Clock, FileDiff, FilePen, RotateCcw, SlidersHorizontal, UserPen, type LucideIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { NameChangeList } from "@/components/business-verification/name-change-list";
import { ReviewPane } from "@/components/business-verification/review-pane";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { Button } from "@/components/ui/button";
import { FetchingOverlay } from "@/components/shared/fetching-overlay";
import { Pagination } from "@/components/shared/pagination";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { SortableHead } from "@/components/shared/sortable-head";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { FilterSelect } from "@/components/users/filter-select";
import { ListToolbar } from "@/components/users/list-toolbar";
import { formatWhen } from "@/components/verifications/verification-format";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { copy } from "@/config/admin";
import { useNameChanges, useReviewQueue } from "@/hooks/use-business-review";
import { useBusinessFilterOptions } from "@/hooks/use-businesses";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import {
  DEFAULT_REVIEW_QUEUE_QUERY,
  REVIEW_STATUS_FILTERS,
  type ReviewCounts,
  type ReviewQueueItem,
  type ReviewQueueQuery,
  type ReviewStatusFilter,
} from "@/lib/business-review-contract";
import { cn } from "@/lib/utils";

const text = copy.businessReview;
const COLUMN_COUNT = 6;

type Tile = { key: Exclude<keyof ReviewCounts, "overdue" | "verified" | "suspended"> | "nameChanges"; filter: ReviewStatusFilter; icon: LucideIcon };

// Only the review work; verified and suspended live in Business Directory. Each count filters the queue.
const TILES: Tile[] = [
  { key: "underReview", filter: "under_review", icon: Clock },
  { key: "changeRequests", filter: "change_requests", icon: FileDiff },
  { key: "nameChanges", filter: "name_changes", icon: UserPen },
  { key: "changesNeeded", filter: "changes_needed", icon: FilePen },
];

function DocSummary({ docs }: { docs: ReviewQueueItem["documents"] }) {
  const s = text.docSummary;
  if (docs.pending + docs.accepted + docs.rejected === 0) return <span className="text-xs text-muted-foreground">{s.none}</span>;
  return (
    <span className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
      {docs.pending ? <span className="font-medium text-foreground">{s.pending.replace("{n}", String(docs.pending))}</span> : null}
      {docs.accepted ? <span>{s.accepted.replace("{n}", String(docs.accepted))}</span> : null}
      {docs.rejected ? <span className="text-rejected-fg">{s.rejected.replace("{n}", String(docs.rejected))}</span> : null}
    </span>
  );
}

const ANY_STATE = "__any";

// Category, state and licence are rarely needed, so they stay behind a button unless one is in use.
function QueueFilters({ query, onChange }: { query: ReviewQueueQuery; onChange: (next: Partial<ReviewQueueQuery>) => void }) {
  const f = text.filters;
  const inUse = query.categoryId !== "all" || query.licence !== "all" || Boolean(query.state);
  const [open, setOpen] = useState(inUse);
  const options = useBusinessFilterOptions();
  const categories = [{ value: "all", label: f.allCategories }, ...(options.data?.categories ?? []).map((c) => ({ value: c.id, label: c.name }))];
  const states = [{ value: ANY_STATE, label: f.anyState }, ...(options.data?.states ?? []).map((s) => ({ value: s, label: s }))];
  if (!open && !inUse) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        {f.more}
      </Button>
    );
  }
  return (
    <>
      <FilterSelect
        id="review-category"
        label={f.category}
        value={query.categoryId}
        options={categories}
        onChange={(categoryId) => onChange({ categoryId: categoryId as ReviewQueueQuery["categoryId"] })}
        disabled={!options.data}
        className="w-48"
      />
      <FilterSelect
        id="review-state"
        label={f.state}
        value={query.state ?? ANY_STATE}
        options={states}
        onChange={(state) => onChange({ state: state === ANY_STATE ? undefined : state })}
        disabled={!options.data}
        className="w-44"
      />
      <FilterSelect
        id="review-licence"
        label={f.licence}
        value={query.licence}
        options={[
          { value: "all", label: f.licenceAll },
          { value: "needed", label: f.licenceNeeded },
        ]}
        onChange={(licence) => onChange({ licence: licence as ReviewQueueQuery["licence"] })}
        className="w-44"
      />
    </>
  );
}

export function ReviewQueue({ initialQuery, from = null }: { initialQuery: ReviewQueueQuery; from?: string | null }) {
  // `from` stays in the URL while filtering, so the page's Back button survives a reload.
  const [query, setQuery] = useUrlSyncedQuery(initialQuery, DEFAULT_REVIEW_QUEUE_QUERY, { active: true, extraParams: from ? { from } : undefined });
  const [pickedId, setPickedId] = useState<string | null>(null);
  const showNames = query.status === "name_changes";
  // The name list has its own data; the queue still loads (as the waiting queue) for the tile counts.
  const queue = useReviewQueue(showNames ? { ...query, status: "under_review", page: 1 } : query);
  const names = useNameChanges();
  const items = queue.data?.items ?? [];
  // Derived: the picked business if it is still listed, else the head of the queue (so a decided one advances).
  const selected = items.find((item) => item.id === pickedId) ?? items[0] ?? null;

  const list = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const motion = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  // The details open below the table, out of sight, so picking a business takes the reviewer there.
  const pick = (id: string) => {
    setPickedId(id);
    details.current?.focus({ preventScroll: true });
    details.current?.scrollIntoView({ block: "start", behavior: motion() });
  };
  const backToList = () => {
    const row = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    row?.focus({ preventScroll: true });
    (row ?? list.current)?.scrollIntoView({ block: "center", behavior: motion() });
  };

  const apply = useCallback((next: Partial<ReviewQueueQuery>) => setQuery((prev) => ({ ...prev, ...next, page: 1 })), [setQuery]);
  const hasFilters =
    query.status !== DEFAULT_REVIEW_QUEUE_QUERY.status ||
    query.categoryId !== "all" ||
    query.licence !== "all" ||
    Boolean(query.q || query.state);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TILES.map(({ key, filter, icon: Icon }) => {
          const active = query.status === filter;
          const overdue = key === "underReview" ? (queue.data?.counts.overdue ?? 0) : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => apply({ status: filter })}
              aria-pressed={active}
              className={cn(
                "flex flex-col items-start gap-1 rounded-xl border bg-card p-3 text-left transition-shadow hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                active && "ring-2 ring-foreground/20",
              )}
            >
              <span className="flex w-full items-start justify-between gap-2 text-sm text-muted-foreground">
                {text.counts[key]}
                <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              </span>
              <span className="font-heading text-2xl font-semibold tabular-nums">
                {key === "nameChanges" ? (names.data ? names.data.items.length : "–") : queue.data ? queue.data.counts[key] : "–"}
              </span>
              {overdue > 0 ? (
                <span className="flex items-center gap-1 text-[11px] font-medium leading-none text-rejected-fg">
                  <AlarmClock className="size-3" aria-hidden="true" />
                  {text.counts.overdueHint.replace("{n}", String(overdue))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {showNames ? (
        <NameChangeList />
      ) : (
        <>
        <ListToolbar
          initialSearch={query.q ?? ""}
          onSearchChange={(q) => setQuery((prev) => ({ ...prev, q: q || undefined, page: 1 }))}
          status={query.status}
          onStatusChange={(status) => apply({ status: status as ReviewStatusFilter })}
          statusOptions={REVIEW_STATUS_FILTERS}
          statusLabels={text.statusOptions}
          hasFilters={hasFilters}
          onClear={() => setQuery((prev) => ({ ...DEFAULT_REVIEW_QUEUE_QUERY, pageSize: prev.pageSize }))}
          searchPlaceholder={text.searchPlaceholder}
        >
          <QueueFilters query={query} onChange={apply} />
        </ListToolbar>

        {queue.isError ? (
          <QueryErrorCard message={queue.error.message} onRetry={() => queue.refetch()} />
        ) : (
          <>
            <FetchingOverlay isFetching={queue.isFetching && !queue.isPending}>
              <div ref={list} className="overflow-clip rounded-lg border bg-card">
                <Table stackOnMobile>
                  <TableHeader>
                    <TableRow>
                      <SortableHead
                        column="submitted_at"
                        label={text.columns.submitted}
                        activeColumn="submitted_at"
                        direction={query.dir}
                        defaultDirection="asc"
                        onSort={(_c, dir) => setQuery((prev) => ({ ...prev, dir, page: 1 }))}
                      />
                      <TableHead>{text.columns.business}</TableHead>
                      <TableHead>{text.columns.category}</TableHead>
                      <TableHead>{text.columns.city}</TableHead>
                      <TableHead>{text.columns.documents}</TableHead>
                      <TableHead>{text.columns.status}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {queue.isPending ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: COLUMN_COUNT }).map((__, c) => (
                            <TableCell key={c}>
                              <Skeleton className="h-5 w-full" />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center text-muted-foreground">
                          {hasFilters ? text.emptyFiltered : text.empty}
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((item) => (
                        <TableRow
                          key={item.id}
                          tabIndex={0}
                          aria-selected={item.id === selected?.id}
                          onClick={() => pick(item.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              pick(item.id);
                            }
                          }}
                          className={cn("cursor-pointer", item.id === selected?.id ? "bg-muted" : "hover:bg-muted/50")}
                        >
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            <span className="flex items-center gap-2">
                              {formatWhen(item.submittedAt)}
                              {item.status === "under_review" ? <WaitingBadge since={item.submittedAt} /> : null}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <BusinessLogo url={item.logoUrl} name={item.name} className="size-8" />
                              <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate font-medium">{item.name || copy.dashboard.noData}</span>
                                  {item.resubmitted ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                      <RotateCcw className="size-3" aria-hidden="true" />
                                      {text.badges.resubmitted}
                                    </span>
                                  ) : null}
                                  {item.hasChangeRequest ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                      <FileDiff className="size-3" aria-hidden="true" />
                                      {text.badges.changeRequest}
                                    </span>
                                  ) : null}
                                </span>
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{item.category || copy.dashboard.noData}</TableCell>
                          <TableCell className="text-muted-foreground">{item.city || copy.dashboard.noData}</TableCell>
                          <TableCell>
                            <DocSummary docs={item.documents} />
                          </TableCell>
                          <TableCell>
                            <BusinessStatusBadge status={item.status} closed={false} />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </FetchingOverlay>

            {queue.data ? (
              <Pagination
                page={queue.data.page}
                pageSize={queue.data.pageSize}
                total={queue.data.total}
                onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
                onPageSizeChange={(pageSize) => setQuery((prev) => ({ ...prev, pageSize, page: 1 }))}
              />
            ) : null}

            {/* At least a screen tall, so it can reach the top of the window even while the details are loading */}
            <div ref={details} tabIndex={-1} role="region" aria-label={text.detailsLabel} className={cn("flex scroll-mt-18 flex-col gap-3 outline-none", selected && "min-h-[calc(100svh-4.5rem)]")}>
              {selected ? (
                <Button variant="outline" size="sm" className="w-fit gap-1.5" onClick={backToList}>
                  <ArrowUp className="size-4" aria-hidden="true" />
                  {text.backToList}
                </Button>
              ) : null}
              <ReviewPane key={selected?.id ?? "none"} businessId={selected?.id ?? null} />
            </div>
          </>
        )}
        </>
      )}
    </div>
  );
}
