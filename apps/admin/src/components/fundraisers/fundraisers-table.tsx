"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { FundraiserActionDialog } from "@/components/fundraisers/fundraiser-action-dialog";
import {
  FundraiserStateBadge,
  RaisedBar,
  formatDateTime,
  formatInr,
  percentRaised,
} from "@/components/fundraisers/fundraiser-format";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { copy } from "@/config/admin";
import { reportFundraiserRevalidation, useFundraiserAction, useFundraisers } from "@/hooks/use-fundraisers";
import { PUBLIC_FUNDRAISER_URL } from "@/lib/fundraiser-links";
import { fundraiserState, type FundraiserAction, type FundraiserSummary } from "@/lib/fundraiser-contract";

const COLUMN_COUNT = 6;
const text = copy.fundraisers;

const ACTION_TOAST: Record<FundraiserAction, string> = {
  publish: text.toast.published,
  end: text.toast.ended,
  delete: text.toast.deleted,
};

export function FundraisersTable() {
  const list = useFundraisers();
  const act = useFundraiserAction();
  const viewOnly = useViewOnly();
  const [pending, setPending] = useState<{ row: FundraiserSummary; action: FundraiserAction } | null>(null);

  async function confirmAction(reason: string | undefined) {
    if (!pending) return;
    const result = await act.mutateAsync({ id: pending.row.id, action: pending.action, reason });
    reportFundraiserRevalidation(result, ACTION_TOAST[pending.action]);
  }

  return (
    <div className="flex flex-col gap-4">
      {viewOnly ? null : (
        <div className="flex justify-end">
          <Button render={<Link href="/fundraisers/new" />}>
            <Plus className="mr-1 size-4" aria-hidden="true" />
            {text.create}
          </Button>
        </div>
      )}

      {list.isError ? (
        <QueryErrorCard message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <div className="overflow-clip rounded-lg border">
          <Table stackOnMobile>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">{text.columns.title}</TableHead>
                <TableHead>{text.columns.status}</TableHead>
                <TableHead className="min-w-56">{text.columns.progress}</TableHead>
                <TableHead>{text.columns.dates}</TableHead>
                <TableHead>{text.columns.updated}</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">{text.columns.actions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isPending ? (
                Array.from({ length: 4 }).map((_, index) => (
                  <TableRow key={index}>
                    {Array.from({ length: COLUMN_COUNT }).map((__, cell) => (
                      <TableCell key={cell}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : list.data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center text-muted-foreground">
                    {text.empty}
                  </TableCell>
                </TableRow>
              ) : (
                list.data.map((row) => {
                  const state = fundraiserState(row);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="max-w-md">
                        <Link href={`/fundraisers/${row.id}`} className="block truncate text-sm font-medium hover:underline">
                          {row.title}
                        </Link>
                        {row.cause ? (
                          <span className="block truncate text-xs text-muted-foreground">{row.cause}</span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <FundraiserStateBadge state={state} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <span className="text-sm tabular-nums">
                            <span className="font-medium">{formatInr(row.raisedAmount)}</span>{" "}
                            <span className="text-muted-foreground">
                              {text.ofGoal.replace("{goal}", formatInr(row.goalAmount))} ·{" "}
                              {percentRaised(row.raisedAmount, row.goalAmount)}%
                            </span>
                          </span>
                          <RaisedBar raised={row.raisedAmount} goal={row.goalAmount} />
                        </div>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                        {row.startsAt || row.endsAt ? (
                          <>
                            <span className="block">{formatDateTime(row.startsAt)}</span>
                            <span className="block">→ {formatDateTime(row.endsAt)}</span>
                          </>
                        ) : (
                          text.noDates
                        )}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                        <span className="block">{formatDateTime(row.updatedAt)}</span>
                        {row.lastEditedBy ? (
                          <span className="block max-w-40 truncate text-xs" title={row.lastEditedBy}>
                            {row.lastEditedBy}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <RowMenu row={row} live={state === "live"} onAction={(action) => setPending({ row, action })} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {pending ? (
        <FundraiserActionDialog
          key={`${pending.row.id}-${pending.action}`}
          action={pending.action}
          title={pending.row.title}
          isPending={act.isPending}
          onConfirm={confirmAction}
          onOpenChange={(open) => (open ? null : setPending(null))}
        />
      ) : null}
    </div>
  );
}

function RowMenu({
  row,
  live,
  onAction,
}: {
  row: FundraiserSummary;
  live: boolean;
  onAction: (action: FundraiserAction) => void;
}) {
  const actions = text.rowActions;
  const viewOnly = useViewOnly();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={actions.menu.replace("{title}", row.title)}>
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href={`/fundraisers/${row.id}`} />}>{viewOnly ? copy.common.openPage : actions.edit}</DropdownMenuItem>
          {live ? (
            <DropdownMenuItem render={<a href={PUBLIC_FUNDRAISER_URL} target="_blank" rel="noopener noreferrer" />}>
              {actions.view}
            </DropdownMenuItem>
          ) : null}
          {viewOnly ? null : (
            <>
              <DropdownMenuSeparator />
              {row.status === "live" ? (
                <DropdownMenuItem onClick={() => onAction("end")}>{actions.end}</DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onAction("publish")}>{actions.publish}</DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onClick={() => onAction("delete")}>
                {actions.delete}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
