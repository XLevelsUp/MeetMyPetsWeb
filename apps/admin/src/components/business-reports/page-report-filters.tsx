"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { pageReasonLabel } from "@/components/business-reports/page-report-format";
import { statusLabel } from "@/components/reports/report-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAGE_REPORT_REASONS, REPORT_FILTERS, type PageReportsQuery } from "@/lib/business-reports-contract";

const PLACEHOLDER = "Search business name, page link or report text…";
const statusText = (status: PageReportsQuery["status"]) => (status === "all" ? "All" : statusLabel(status));

// Same layout and debounce as the user Content Reports filters.
export function PageReportFilters({ query, onChange }: { query: PageReportsQuery; onChange: (next: Partial<PageReportsQuery>) => void }) {
  const [draft, setDraft] = useState(query.q ?? "");
  const committed = useRef(query.q ?? "");

  useEffect(() => {
    if (draft === committed.current) return;
    const timer = setTimeout(() => {
      committed.current = draft;
      onChange({ q: draft.trim() || undefined });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, onChange]);

  const hasFilters = Boolean(query.q) || query.status !== "pending" || query.reason !== "all";

  return (
    <div className="flex w-full flex-col gap-3 md:w-auto">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={PLACEHOLDER} aria-label={PLACEHOLDER} className="pl-9 md:min-w-96" />
      </div>
      <div className="filter-row flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="page-report-status">Status</Label>
          <Select value={query.status} onValueChange={(value) => onChange({ status: (value ?? "pending") as PageReportsQuery["status"] })}>
            <SelectTrigger id="page-report-status" className="w-40">
              <SelectValue>{statusText(query.status)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {REPORT_FILTERS.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusText(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="page-report-reason">Reason</Label>
          <Select value={query.reason} onValueChange={(value) => onChange({ reason: (value ?? "all") as PageReportsQuery["reason"] })}>
            <SelectTrigger id="page-report-reason" className="w-52">
              <SelectValue>{query.reason === "all" ? "All" : pageReasonLabel(query.reason)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {PAGE_REPORT_REASONS.map((reason) => (
                <SelectItem key={reason} value={reason}>
                  {pageReasonLabel(reason)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDraft("");
              committed.current = "";
              onChange({ q: undefined, status: "pending", reason: "all" });
            }}
          >
            Clear filters
          </Button>
        ) : null}
      </div>
    </div>
  );
}
