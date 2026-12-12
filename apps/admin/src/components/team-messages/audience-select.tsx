"use client";

import { ToneIcon, audienceTone } from "@/components/team-messages/team-format";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { copy } from "@/config/admin";
import { COMPOSER_AUDIENCES, TEAM_AUDIENCES, type ComposerAudience } from "@/lib/team-messages-constants";

const text = copy.teamMessages;

// Lists the panel works out itself (inactive, birthdays, …), kept apart from the backend's own audiences.
const SMART = COMPOSER_AUDIENCES.filter((a) => !(TEAM_AUDIENCES as readonly string[]).includes(a));

// One dropdown instead of a card per audience; the chosen one's description sits underneath.
export function AudienceSelect({
  value,
  onChange,
  hidden = [],
}: {
  value: ComposerAudience;
  onChange: (next: ComposerAudience) => void;
  hidden?: readonly ComposerAudience[];
}) {
  const tone = audienceTone(value);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Select value={value} onValueChange={(next) => next && onChange(next as ComposerAudience)}>
        <SelectTrigger id="team-audience" className="h-10 w-full sm:max-w-md">
          <SelectValue>
            {(v: string) => (
              <span className="flex min-w-0 items-center gap-2">
                <ToneIcon tone={audienceTone(v as ComposerAudience)} size="sm" />
                <span className="truncate">{text.audiences[v as ComposerAudience]}</span>
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        {/* No fixed cap: a short cap hid the last smart lists below the fold, with nothing showing more were there. */}
        <SelectContent>
          <SelectGroup>
            <SelectLabel>{text.composer.audienceGroups.standard}</SelectLabel>
            {TEAM_AUDIENCES.map((a) => (
              <SelectItem key={a} value={a}>
                <ToneIcon tone={audienceTone(a)} size="sm" />
                {text.audiences[a]}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>{text.composer.audienceGroups.smart}</SelectLabel>
            {SMART.filter((a) => !hidden.includes(a)).map((a) => (
              <SelectItem key={a} value={a}>
                <ToneIcon tone={audienceTone(a)} size="sm" />
                {text.audiences[a]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <p className={`flex items-start gap-2 rounded-md px-2.5 py-2 text-xs ${tone.active}`}>
        <ToneIcon tone={tone} size="sm" />
        <span className="pt-1 text-muted-foreground">{text.composer.audienceHints[value]}</span>
      </p>
    </div>
  );
}
