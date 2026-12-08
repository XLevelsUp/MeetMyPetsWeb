"use client";

import { Info, TriangleAlert } from "lucide-react";

import { Spinner } from "@/components/shared/spinner";
import { EntityAvatar } from "@/components/team-messages/entity-avatar";
import { InlineError } from "@/components/team-messages/inline-error";
import { fill } from "@/components/team-messages/team-format";
import { copy } from "@/config/admin";
import type { useNoVaccinationPets } from "@/hooks/use-team-messages";
import { TEAM_MAX_PETS } from "@/lib/team-messages-constants";

const t = copy.teamMessages.composer.noVaccination;
const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

// The exact list the reminder will go to; no ticking, every pet listed receives it.
export function NoVaccinationList({ query }: { query: ReturnType<typeof useNoVaccinationPets> }) {
  const data = query.data;
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50/40 p-3 dark:border-sky-900/60 dark:bg-sky-950/20">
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
            <p className="border-b px-3 py-2 text-xs font-medium">{fill(t.found, { count: data.total })}</p>
            <ul className="divide-y">
              {data.pets.map((pet) => {
                const label = pet.name ?? copy.teamMessages.composer.unnamed;
                const parts = [
                  pet.owner ? fill(t.owner, { owner: pet.owner }) : null,
                  pet.addedAt ? fill(t.added, { date: DATE.format(new Date(pet.addedAt)) }) : null,
                ].filter(Boolean);
                return (
                  <li key={pet.id} className="flex min-w-0 items-center gap-3 px-3 py-2 text-sm">
                    <EntityAvatar item={{ id: pet.id, label, meta: null, kind: "pet" }} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{parts.join(" · ")}</span>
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
