"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useBusinessCounts, useBusinesses } from "@/hooks/use-businesses";
import { copy } from "@/config/admin";
import { DEFAULT_BUSINESSES_QUERY, type BusinessCounts, type BusinessesQuery } from "@/lib/business-contract";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const labels = copy.businesses.statusOptions as Record<string, string>;

// Closed businesses are left out: their page can't be edited.
const STATUSES: { value: BusinessesQuery["status"]; count: keyof BusinessCounts }[] = [
  { value: "all", count: "total" },
  { value: "verified", count: "verified" },
  { value: "under_review", count: "underReview" },
  { value: "changes_needed", count: "changesNeeded" },
  { value: "suspended", count: "suspended" },
  { value: "draft", count: "draft" },
];

// Every open business, A to Z; the status filter and search narrow the list.
export function BusinessPicker({ selectedId, onPick }: { selectedId: string | null; onPick: (id: string) => void }) {
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<BusinessesQuery["status"]>("all");
  const [page, setPage] = useState(1);
  const counts = useBusinessCounts();
  const list = useBusinesses({ ...DEFAULT_BUSINESSES_QUERY, q: q || undefined, status, sort: "business_name", dir: "asc", page, pageSize: PAGE_SIZE });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draft.trim() === q) return;
      setQ(draft.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, q]);

  const changeStatus = (next: BusinessesQuery["status"]) => {
    setStatus(next);
    setPage(1);
  };

  const statusText = (value: BusinessesQuery["status"]) => {
    const key = STATUSES.find((s) => s.value === value)?.count;
    const label = value === "all" ? "All statuses" : (labels[value] ?? value);
    return counts.data && key ? `${label} (${counts.data[key]})` : label;
  };

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const first = (page - 1) * PAGE_SIZE + 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1fr)_14rem] lg:grid-cols-1">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search name, link, city or email…" aria-label="Search businesses by name, page link, city or email" className="h-10 pl-9" />
        </div>
        <Select value={status} onValueChange={(value) => changeStatus((value ?? "all") as BusinessesQuery["status"])}>
          <SelectTrigger aria-label="Filter by status" className="w-full data-[size=default]:h-10">
            <SelectValue>{statusText(status)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map(({ value }) => (
              <SelectItem key={value} value={value}>
                {statusText(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {list.isError ? (
        <QueryErrorCard message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          <p>No businesses match.</p>
          {status !== "all" ? (
            <Button variant="outline" size="sm" onClick={() => changeStatus("all")}>
              Look in all statuses
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <ul className={cn("grid grid-cols-1 gap-1.5 md:grid-cols-2 lg:grid-cols-1", list.isPlaceholderData && "opacity-60")}>
            {items.map((b) => (
              <li key={b.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onPick(b.id)}
                  aria-pressed={b.id === selectedId}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    b.id === selectedId && "border-foreground/30 bg-muted",
                  )}
                >
                  <BusinessLogo url={b.logoUrl} name={b.name} className="size-9" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{b.name || b.slug || b.id}</span>
                    <span className="truncate text-xs text-muted-foreground">{[b.category, b.city].filter(Boolean).join(" · ")}</span>
                  </span>
                  {status === "all" ? <BusinessStatusBadge status={b.status} closed={b.closed} /> : null}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground tabular-nums">
              {first}–{first + items.length - 1} of {total}
            </p>
            {total > PAGE_SIZE ? (
              <div className="flex gap-1">
                <Button variant="outline" size="icon-sm" aria-label="Previous businesses" disabled={page === 1 || list.isPlaceholderData} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <Button variant="outline" size="icon-sm" aria-label="More businesses" disabled={page * PAGE_SIZE >= total || list.isPlaceholderData} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
