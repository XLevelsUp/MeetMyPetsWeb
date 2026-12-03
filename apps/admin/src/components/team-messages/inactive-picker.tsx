"use client";

import { Info, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Spinner } from "@/components/shared/spinner";
import { EntityAvatar } from "@/components/team-messages/entity-avatar";
import { InlineError } from "@/components/team-messages/inline-error";
import { fill } from "@/components/team-messages/team-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/config/admin";
import type { useInactivePeople } from "@/hooks/use-team-messages";
import { TEAM_MAX_PEOPLE } from "@/lib/team-messages-constants";
import { INACTIVE_DAY_CHOICES, INACTIVE_MAX_DAYS } from "@/lib/team-messages-contract";

const t = copy.teamMessages.composer.inactive;
const DAY_MS = 86_400_000;

function ago(iso: string, now: number): string {
  const days = Math.floor((now - Date.parse(iso)) / DAY_MS);
  return days < 1 ? t.today : fill(t.daysAgo, { days });
}

// Day choice plus the exact list the message will go to; no ticking, everyone listed receives it.
export function InactivePicker({
  days,
  onDaysChange,
  query,
}: {
  days: number;
  onDaysChange: (days: number) => void;
  query: ReturnType<typeof useInactivePeople>;
}) {
  const data = query.data;
  // "N days ago" is measured from when the server built the list (its cutoff + the chosen days).
  const now = data ? Date.parse(data.cutoff) + data.days * DAY_MS : 0;
  // The box holds what is typed (even empty) until it is a valid number of days; buttons overwrite it.
  const [draft, setDraft] = useState(String(days));
  const [shownDays, setShownDays] = useState(days);
  if (shownDays !== days) {
    setShownDays(days);
    setDraft(String(days));
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium" id="team-inactive-days-label">
            {t.daysLabel}
          </span>
          <div role="group" aria-labelledby="team-inactive-days-label" className="flex flex-wrap gap-1.5">
            {INACTIVE_DAY_CHOICES.map((choice) => (
              <Button
                key={choice}
                type="button"
                size="sm"
                variant={days === choice ? "default" : "outline"}
                aria-pressed={days === choice}
                onClick={() => onDaysChange(choice)}
              >
                {fill(t.dayChoice, { days: choice })}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="team-inactive-custom" className="text-xs text-muted-foreground">
            {t.customLabel}
          </Label>
          <Input
            id="team-inactive-custom"
            type="number"
            inputMode="numeric"
            min={1}
            max={INACTIVE_MAX_DAYS}
            className="h-8 w-24"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              const next = Math.round(Number(event.target.value));
              if (event.target.value !== "" && next >= 1 && next <= INACTIVE_MAX_DAYS) onDaysChange(next);
            }}
            onBlur={() => setDraft(String(days))}
          />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">{t.title}</p>
        <p className="text-xs text-muted-foreground">{t.hint}</p>
      </div>

      {data && !data.usedDeviceActivity ? (
        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t.noDeviceData}
        </p>
      ) : null}
      {data?.truncated ? (
        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {fill(t.truncated, { max: TEAM_MAX_PEOPLE })}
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
        ) : !data || data.people.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">{t.empty}</p>
        ) : (
          <>
            <p className="border-b px-3 py-2 text-xs font-medium">{fill(t.found, { count: data.total, days: data.days })}</p>
            <ul className="divide-y">
              {data.people.map((person) => {
                const label = person.name ?? person.email ?? copy.teamMessages.composer.unnamed;
                return (
                  <li key={person.id} className="flex min-w-0 items-center gap-3 px-3 py-2 text-sm">
                    <EntityAvatar item={{ id: person.id, label, meta: null, kind: "person" }} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {fill(t.lastActive, { ago: ago(person.lastActiveAt, now) })}
                        {person.name && person.email ? ` · ${person.email}` : ""}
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
        {t.notePush}
      </p>
    </div>
  );
}
