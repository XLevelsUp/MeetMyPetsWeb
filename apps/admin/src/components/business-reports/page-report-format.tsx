import { CircleDollarSign, EyeOff, FilePen, HelpCircle, Shield, Store, type LucideIcon } from "lucide-react";

import type { CsvColumn } from "@/lib/csv";
import type { PageReport } from "@/lib/business-reports-contract";
import { cn } from "@/lib/utils";

const REASONS: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  wrong_information: { label: "Wrong information", icon: FilePen, className: "border-orange-300/80 bg-orange-50 text-orange-800 dark:border-orange-700/60 dark:bg-orange-950/40 dark:text-orange-300" },
  fake_or_scam: { label: "Fake or scam", icon: CircleDollarSign, className: "border-fuchsia-300/80 bg-fuchsia-50 text-fuchsia-800 dark:border-fuchsia-700/60 dark:bg-fuchsia-950/40 dark:text-fuchsia-300" },
  offensive_content: { label: "Offensive content", icon: EyeOff, className: "border-rose-300/80 bg-rose-50 text-rose-800 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-300" },
  animal_welfare: { label: "Animal welfare", icon: Shield, className: "border-teal-300/80 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/40 dark:text-teal-300" },
  closed_or_moved: { label: "Closed or moved", icon: Store, className: "border-indigo-300/80 bg-indigo-50 text-indigo-800 dark:border-indigo-700/60 dark:bg-indigo-950/40 dark:text-indigo-300" },
  other: { label: "Other", icon: HelpCircle, className: "border-slate-300/80 bg-slate-50 text-slate-800 dark:border-slate-700/60 dark:bg-slate-950/40 dark:text-slate-300" },
};

export const pageReasonLabel = (reason: string) => (REASONS[reason] ?? REASONS.other).label;

export function PageReasonBadge({ reason }: { reason: string }) {
  const { label, icon: Icon, className } = REASONS[reason] ?? REASONS.other;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shadow-xs", className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export const reportedName = (r: PageReport) => r.businessName || r.businessSlug || "Unknown business";

export const PAGE_REPORT_CSV_COLUMNS: readonly CsvColumn<PageReport>[] = [
  { header: "Report ID", value: (r) => r.id },
  { header: "Business ID", value: (r) => r.businessId },
  { header: "Business", value: (r) => r.businessName ?? "" },
  { header: "Page link", value: (r) => r.businessSlug ?? "" },
  { header: "Business status", value: (r) => (r.businessClosed ? "closed" : (r.businessStatus ?? "")) },
  { header: "Reason", value: (r) => r.reason },
  { header: "Details", value: (r) => r.details ?? "" },
  { header: "Reporter account ID", value: (r) => r.reporterAccountId ?? "" },
  { header: "Status", value: (r) => r.status },
  { header: "Staff note", value: (r) => r.staffNote ?? "" },
  { header: "Filed", value: (r) => r.createdAt ?? "" },
  { header: "Closed on", value: (r) => r.reviewedAt ?? "" },
];
