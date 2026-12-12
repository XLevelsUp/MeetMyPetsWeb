"use client";

import { ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { QueryErrorCard } from "@/components/shared/query-error-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import { useResetStaffMfa, useStaffMfa } from "@/hooks/use-staff-mfa";
import { REASON_MIN_LENGTH } from "@/lib/contract-shared";
import type { StaffMember } from "@/lib/staff-mfa-contract";

const t = copy.settings.mfa;

function when(value: string | null): string {
  if (!value) return t.never;
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function roleLabel(role: string): string {
  return (copy.audit.roleLabels as Record<string, string>)[role] ?? role;
}

// Super admin only: lists staff two-step status and resets a lost phone with an audited reason.
export function StaffMfaTable() {
  const staff = useStaffMfa();
  const [target, setTarget] = useState<StaffMember | null>(null);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1">
        <CardTitle>{t.heading}</CardTitle>
        <p className="text-sm text-muted-foreground">{t.description}</p>
        {staff.data && !staff.data.required ? (
          <p className="mt-1 rounded-md border border-dashed p-2.5 text-xs text-muted-foreground">{t.switchOff}</p>
        ) : null}
      </CardHeader>
      <CardContent>
        {staff.isError ? (
          <QueryErrorCard message={staff.error.message} onRetry={() => staff.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.columns.staff}</TableHead>
                  <TableHead>{t.columns.role}</TableHead>
                  <TableHead>{t.columns.status}</TableHead>
                  <TableHead className="hidden md:table-cell">{t.columns.lastSignIn}</TableHead>
                  <TableHead className="text-right">{t.columns.action}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.isPending ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 5 }).map((__, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : staff.data.staff.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                      {t.empty}
                    </TableCell>
                  </TableRow>
                ) : (
                  staff.data.staff.map((member) => (
                    <TableRow key={member.userId}>
                      <TableCell className="font-medium">{member.email ?? member.userId}</TableCell>
                      <TableCell className="text-muted-foreground">{roleLabel(member.role)}</TableCell>
                      <TableCell>
                        {member.devices.length > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-approved/25 bg-approved-soft px-2.5 py-0.5 text-xs font-medium text-approved-fg">
                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                            {t.on} · {t.devices.replace("{count}", String(member.devices.length))}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                            <ShieldOff className="size-3.5" aria-hidden="true" />
                            {t.notSetUp}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{when(member.lastSignInAt)}</TableCell>
                      <TableCell className="text-right">
                        {member.devices.length > 0 ? (
                          <Button variant="outline" size="sm" onClick={() => setTarget(member)}>
                            {t.reset}
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
      {target ? <ResetDialog key={target.userId} member={target} onClose={() => setTarget(null)} /> : null}
    </Card>
  );
}

function ResetDialog({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const reset = useResetStaffMfa();
  const [reason, setReason] = useState("");
  const valid = reason.trim().length >= REASON_MIN_LENGTH;

  function confirm() {
    if (!valid || reset.isPending) return;
    reset.mutate(
      { userId: member.userId, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t.done);
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.resetTitle}</DialogTitle>
          <DialogDescription>{t.resetDescription.replace("{email}", member.email ?? member.userId)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="mfa-reset-reason">{t.reasonLabel}</Label>
          <Textarea
            id="mfa-reset-reason"
            value={reason}
            maxLength={500}
            placeholder={t.reasonPlaceholder}
            onChange={(event) => setReason(event.target.value)}
          />
          {reset.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {reset.error.message}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button variant="destructive" disabled={!valid || reset.isPending} onClick={confirm}>
            {reset.isPending ? t.resetting : t.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
