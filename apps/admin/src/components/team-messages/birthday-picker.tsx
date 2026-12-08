"use client";

import { Info, TriangleAlert } from "lucide-react";

import { Spinner } from "@/components/shared/spinner";
import { EntityAvatar } from "@/components/team-messages/entity-avatar";
import { InlineError } from "@/components/team-messages/inline-error";
import { fill } from "@/components/team-messages/team-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/config/admin";
import type { useBirthdays } from "@/hooks/use-team-messages";
import { TEAM_MAX_PEOPLE, TEAM_MAX_PETS } from "@/lib/team-messages-constants";
import type { BirthdayKind } from "@/lib/team-messages-contract";

const t = copy.teamMessages.composer.birthday;
const DAY_LABEL = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

// "2026-12-09" → "9 December"; the date is a calendar day, so it is formatted without shifting time zones.
export function birthdayDayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? date : DAY_LABEL.format(parsed);
}

// Day choice plus the exact list the message will go to; no ticking, everyone listed receives it.
export function BirthdayPicker({
  kind,
  on,
  onChange,
  query,
}: {
  kind: BirthdayKind;
  on: string;
  onChange: (on: string) => void;
  query: ReturnType<typeof useBirthdays>;
}) {
  const data = query.data;
  const isDate = on !== "today" && on !== "tomorrow";
  const max = kind === "people" ? TEAM_MAX_PEOPLE : TEAM_MAX_PETS;

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-rose-200 bg-rose-50/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/20">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium" id={`team-birthday-${kind}-label`}>
            {t.dayLabel}
          </span>
          <div role="group" aria-labelledby={`team-birthday-${kind}-label`} className="flex flex-wrap gap-1.5">
            {(["today", "tomorrow"] as const).map((choice) => (
              <Button
                key={choice}
                type="button"
                size="sm"
                variant={on === choice ? "default" : "outline"}
                aria-pressed={on === choice}
                onClick={() => onChange(choice)}
              >
                {t[choice]}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`team-birthday-${kind}-date`} className="text-xs text-muted-foreground">
            {t.pickDate}
          </Label>
          <Input
            id={`team-birthday-${kind}-date`}
            type="date"
            className={`h-8 w-40 ${isDate ? "border-primary" : ""}`}
            value={isDate ? on : ""}
            onChange={(event) => onChange(event.target.value || "today")}
          />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">{data ? fill(t.on, { date: birthdayDayLabel(data.date) }) : t.title}</p>
        <p className="text-xs text-muted-foreground">{t.hint}</p>
      </div>

      {data?.truncated ? (
        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {fill(t.truncated, { max })}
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
        ) : !data || data.entries.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">{kind === "people" ? t.emptyPeople : t.emptyPets}</p>
        ) : (
          <>
            <p className="border-b px-3 py-2 text-xs font-medium">
              {fill(kind === "people" ? t.foundPeople : t.foundPets, { count: data.total, date: birthdayDayLabel(data.date) })}
            </p>
            <ul className="divide-y">
              {data.entries.map((entry) => {
                const label = entry.name ?? copy.teamMessages.composer.unnamed;
                const detail = kind === "pets" && entry.detail ? fill(t.owner, { owner: entry.detail }) : entry.detail;
                return (
                  <li key={entry.id} className="flex min-w-0 items-center gap-3 px-3 py-2 text-sm">
                    <EntityAvatar
                      item={{ id: entry.id, label, meta: null, kind: kind === "people" ? "person" : "pet" }}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {entry.turning !== null ? fill(t.turning, { age: entry.turning }) : null}
                        {entry.turning !== null && detail ? " · " : ""}
                        {detail}
                      </span>
                    </span>
                    {entry.estimated ? (
                      <span
                        title={t.estimatedHint}
                        className="shrink-0 rounded-full border border-amber-300/80 bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        {t.estimated}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {t.noDob}
      </p>
    </div>
  );
}
