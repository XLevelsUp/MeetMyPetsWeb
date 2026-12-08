"use client";

import { Info, TriangleAlert } from "lucide-react";

import { Spinner } from "@/components/shared/spinner";
import { EntityAvatar } from "@/components/team-messages/entity-avatar";
import { InlineError } from "@/components/team-messages/inline-error";
import { fill } from "@/components/team-messages/team-format";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import type { useIncompletePets } from "@/hooks/use-team-messages";
import { TEAM_MAX_PETS } from "@/lib/team-messages-constants";
import { INCOMPLETE_THRESHOLDS } from "@/lib/team-messages-contract";

const t = copy.teamMessages.composer.incompleteProfile;

// Cut-off choice plus the exact list the reminder will go to; no ticking, every pet listed receives it.
export function IncompleteProfileList({
  below,
  onBelowChange,
  query,
}: {
  below: number;
  onBelowChange: (below: number) => void;
  query: ReturnType<typeof useIncompletePets>;
}) {
  const data = query.data;
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-teal-200 bg-teal-50/40 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium" id="team-incomplete-label">
          {t.belowLabel}
        </span>
        <div role="group" aria-labelledby="team-incomplete-label" className="flex flex-wrap gap-1.5">
          {INCOMPLETE_THRESHOLDS.map((percent) => (
            <Button
              key={percent}
              type="button"
              size="sm"
              variant={below === percent ? "default" : "outline"}
              aria-pressed={below === percent}
              onClick={() => onBelowChange(percent)}
            >
              {fill(t.choice, { percent })}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">{t.title}</p>
        <p className="text-xs text-muted-foreground">{t.hint}</p>
      </div>

      {data?.truncated ? (
        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {fill(t.truncated, { max: TEAM_MAX_PETS })}
        </p>
      ) : null}
      {data && data.unknown > 0 ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {fill(t.unknown, { count: data.unknown })}
        </p>
      ) : null}

      <div className="max-h-80 overflow-y-auto rounded-md border bg-background" aria-live="polite">
        {query.isPending ? (
          <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
            <Spinner size="sm" />
            {copy.teamMessages.composer.searching}
          </p>
        ) : query.isError ? (
          <InlineError message={query.error.message} onRetry={() => void query.refetch()} className="p-3" />
        ) : !data || data.pets.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">{t.empty}</p>
        ) : (
          <>
            <p className="border-b px-3 py-2 text-xs font-medium">{fill(t.found, { count: data.total, percent: data.below })}</p>
            <ul className="divide-y">
              {data.pets.map((pet) => {
                const label = pet.name ?? copy.teamMessages.composer.unnamed;
                return (
                  <li key={pet.id} className="flex min-w-0 items-center gap-3 px-3 py-2 text-sm">
                    <EntityAvatar item={{ id: pet.id, label, meta: null, kind: "pet" }} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {pet.owner ? fill(t.owner, { owner: pet.owner }) : ""}
                      </span>
                    </span>
                    {/* Small bar so the least complete stand out at a glance. */}
                    <span className="flex w-24 shrink-0 flex-col items-end gap-1">
                      <span className="text-xs tabular-nums text-muted-foreground">{fill(t.percent, { percent: pet.percent })}</span>
                      <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-teal-500"
                          style={{ width: `${Math.max(0, Math.min(100, pet.percent))}%` }}
                        />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {t.tip}
      </p>
    </div>
  );
}
