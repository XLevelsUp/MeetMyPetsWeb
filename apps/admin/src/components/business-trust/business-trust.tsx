"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { BusinessTrustDialog } from "@/components/business-trust/business-trust-dialog";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { FetchingOverlay } from "@/components/shared/fetching-overlay";
import { Pagination } from "@/components/shared/pagination";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { TrustOverdueBadge, TrustScoreBadge, TrustStatusBadge } from "@/components/trust/trust-badges";
import { formatDate, statusLabel } from "@/components/trust/trust-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBusinessTrustList } from "@/hooks/use-business-trust";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import { BUSINESS_TRUST_FILTERS, businessTrustResponseSchema, DEFAULT_BUSINESS_TRUST_QUERY, type BusinessTrust as Entry, type BusinessTrustFilter, type BusinessTrustQuery } from "@/lib/business-trust-contract";
import type { CsvColumn } from "@/lib/csv";

const COLUMN_COUNT = 6;
const PLACEHOLDER = "Search business name, page link or email…";
const filterLabel = (f: BusinessTrustFilter) => (f === "review" ? "Needs review" : f === "all" ? "All" : statusLabel(f));

const CSV_COLUMNS: readonly CsvColumn<Entry>[] = [
  { header: "Business ID", value: (b) => b.id },
  { header: "Business", value: (b) => b.name },
  { header: "Page link", value: (b) => b.slug },
  { header: "Trust score", value: (b) => b.score },
  { header: "Trust status", value: (b) => statusLabel(b.status) },
  { header: "Banned on", value: (b) => b.banStartedAt },
  { header: "Review due", value: (b) => b.reviewDueAt },
];

export function BusinessTrust({ initialQuery }: { initialQuery: BusinessTrustQuery }) {
  const [query, setQuery] = useUrlSyncedQuery(initialQuery, DEFAULT_BUSINESS_TRUST_QUERY, { active: true });
  const list = useBusinessTrustList(query);
  const change = useCallback((next: Partial<BusinessTrustQuery>) => setQuery((prev) => ({ ...prev, ...next, page: 1 })), [setQuery]);

  const [draft, setDraft] = useState(query.q ?? "");
  const committed = useRef(query.q ?? "");
  useEffect(() => {
    if (draft === committed.current) return;
    const timer = setTimeout(() => {
      committed.current = draft;
      change({ q: draft.trim() || undefined });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, change]);

  const filtered = Boolean(query.q) || query.status !== DEFAULT_BUSINESS_TRUST_QUERY.status;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex w-full flex-col gap-3 md:w-auto">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={PLACEHOLDER} aria-label={PLACEHOLDER} className="pl-9 md:min-w-96" />
          </div>
          <div className="filter-row flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="business-trust-status">Trust status</Label>
              <Select value={query.status} onValueChange={(value) => change({ status: (value ?? "review") as BusinessTrustFilter })}>
                <SelectTrigger id="business-trust-status" className="w-52">
                  <SelectValue>{filterLabel(query.status)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS_TRUST_FILTERS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {filterLabel(f)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {filtered ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft("");
                  committed.current = "";
                  change({ q: undefined, status: DEFAULT_BUSINESS_TRUST_QUERY.status });
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
        <ExportCsvButton endpoint="/api/v1/admin/business-trust" query={query} filenamePrefix="business-trust" parse={(json) => businessTrustResponseSchema.parse(json)} columns={CSV_COLUMNS} />
      </div>

      {list.isError ? (
        <QueryErrorCard message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <>
          <FetchingOverlay isFetching={list.isFetching && !list.isPending}>
            <div className="overflow-clip rounded-lg border">
              <Table stackOnMobile>
                <TableHeader>
                  <TableRow>
                    <TableHead>Business</TableHead>
                    <TableHead>Business status</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Trust status</TableHead>
                    <TableHead>Review due</TableHead>
                    <TableHead className="w-0"><span className="sr-only">Review</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.isPending ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: COLUMN_COUNT }).map((__, cell) => (
                          <TableCell key={cell}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : list.data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center text-muted-foreground">
                        {filtered ? (
                          "No businesses match these filters."
                        ) : (
                          <span className="flex flex-col items-center gap-3">
                            No business has a warning or a ban.
                            <Button variant="outline" size="sm" onClick={() => change({ status: "all" })}>
                              Show all scores
                            </Button>
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    list.data.items.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell>
                          <Link href={`/businesses/${b.id}`} className="flex max-w-64 min-w-0 items-center gap-2.5 text-left underline-offset-4 hover:underline">
                            <BusinessLogo url={b.logoUrl} name={b.name} className="size-8" />
                            <span className="truncate text-sm font-medium">{b.name || b.slug || "No name"}</span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <BusinessStatusBadge status={b.businessStatus} closed={b.closed} />
                        </TableCell>
                        <TableCell>
                          <TrustScoreBadge score={b.score} />
                        </TableCell>
                        <TableCell>
                          <TrustStatusBadge status={b.status} />
                        </TableCell>
                        <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                          {formatDate(b.reviewDueAt)}
                          {b.reviewOverdue ? <TrustOverdueBadge dueAt={b.reviewDueAt} className="ml-2" /> : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <BusinessTrustDialog id={b.id} name={b.name} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </FetchingOverlay>
          {list.data ? (
            <Pagination
              page={list.data.page}
              pageSize={list.data.pageSize}
              total={list.data.total}
              onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
              onPageSizeChange={(pageSize) => setQuery((prev) => ({ ...prev, pageSize, page: 1 }))}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
