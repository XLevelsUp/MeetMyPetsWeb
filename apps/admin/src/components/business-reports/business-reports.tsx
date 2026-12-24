"use client";

import Link from "next/link";
import { useCallback } from "react";

import { PageReportDialog } from "@/components/business-reports/page-report-dialog";
import { PageReportFilters } from "@/components/business-reports/page-report-filters";
import { PAGE_REPORT_CSV_COLUMNS, PageReasonBadge, reportedName } from "@/components/business-reports/page-report-format";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { ReportStatusBadge } from "@/components/reports/report-badges";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { FetchingOverlay } from "@/components/shared/fetching-overlay";
import { Pagination } from "@/components/shared/pagination";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { SortableHead } from "@/components/shared/sortable-head";
import { WaitingBadge } from "@/components/shared/waiting-badge";
import { formatWhen } from "@/components/verifications/verification-format";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePageReports } from "@/hooks/use-business-reports";
import { useUrlSyncedQuery } from "@/hooks/use-url-query";
import { DEFAULT_PAGE_REPORTS_QUERY, pageReportsResponseSchema, type PageReportsQuery } from "@/lib/business-reports-contract";

const COLUMN_COUNT = 7;

// Same table, filters and review dialog as the user Content Reports screen.
export function BusinessReports({ initialQuery }: { initialQuery: PageReportsQuery }) {
  const [query, setQuery] = useUrlSyncedQuery(initialQuery, DEFAULT_PAGE_REPORTS_QUERY, { active: true });
  const reports = usePageReports(query);

  const handleFilterChange = useCallback((next: Partial<PageReportsQuery>) => setQuery((prev) => ({ ...prev, ...next, page: 1 })), [setQuery]);
  const handleSort = useCallback((sort: PageReportsQuery["sort"], dir: PageReportsQuery["dir"]) => setQuery((prev) => ({ ...prev, sort, dir, page: 1 })), [setQuery]);

  const isFiltered = Boolean(query.q) || query.status !== "pending" || query.reason !== "all";
  const sortProps = { activeColumn: query.sort, direction: query.dir, onSort: handleSort };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <PageReportFilters query={query} onChange={handleFilterChange} />
        <div className="shrink-0 pt-0.5">
          <ExportCsvButton
            endpoint="/api/v1/admin/business-reports"
            query={query}
            filenamePrefix="business-content-reports"
            parse={(json) => pageReportsResponseSchema.parse(json)}
            columns={PAGE_REPORT_CSV_COLUMNS}
          />
        </div>
      </div>

      {reports.isError ? (
        <QueryErrorCard message={reports.error.message} onRetry={() => reports.refetch()} />
      ) : (
        <>
          <FetchingOverlay isFetching={reports.isFetching && !reports.isPending}>
            <div className="overflow-clip rounded-lg border">
              <Table stackOnMobile>
                <TableHeader>
                  <TableRow>
                    <SortableHead column="created_at" label="Filed Date" {...sortProps} />
                    <TableHead>Reported business</TableHead>
                    <SortableHead column="reason" label="Reason" {...sortProps} />
                    <TableHead>Details</TableHead>
                    <TableHead>Business status</TableHead>
                    <SortableHead column="status" label="Status" {...sortProps} />
                    <TableHead className="w-0"><span className="sr-only">Review</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.isPending ? (
                    Array.from({ length: 8 }).map((_, index) => (
                      <TableRow key={index}>
                        {Array.from({ length: COLUMN_COUNT }).map((__, cell) => (
                          <TableCell key={cell}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : reports.data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center text-muted-foreground">
                        {isFiltered ? "No reports match these filters." : "No reports in the queue. Nothing needs attention."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    reports.data.items.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            {formatWhen(report.createdAt)}
                            {report.status === "pending" ? <WaitingBadge since={report.createdAt} /> : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Link href={`/businesses/${report.businessId}`} className="flex max-w-56 min-w-0 items-center gap-2.5 text-left underline-offset-4 hover:underline">
                            <BusinessLogo url={report.businessLogoUrl} name={report.businessName} className="size-8" />
                            <span className="truncate text-sm font-medium">{reportedName(report)}</span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <PageReasonBadge reason={report.reason} />
                          {report.sameBusinessPending > 0 ? <span className="mt-0.5 block text-xs text-muted-foreground">+{report.sameBusinessPending} more waiting</span> : null}
                        </TableCell>
                        <TableCell>
                          <span className="line-clamp-2 max-w-64 text-sm whitespace-normal text-muted-foreground [overflow-wrap:anywhere]">{report.details || "No details given."}</span>
                        </TableCell>
                        <TableCell>
                          <BusinessStatusBadge status={report.businessStatus} closed={report.businessClosed} />
                        </TableCell>
                        <TableCell>
                          <ReportStatusBadge status={report.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <PageReportDialog report={report} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </FetchingOverlay>

          {reports.data ? (
            <Pagination
              page={reports.data.page}
              pageSize={reports.data.pageSize}
              total={reports.data.total}
              onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
              onPageSizeChange={(pageSize) => setQuery((prev) => ({ ...prev, pageSize, page: 1 }))}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
