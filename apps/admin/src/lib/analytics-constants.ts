/**
 * The dashboard's time-range vocabulary, shared by the adapter and the filter.
 *
 * Client-safe: `analytics.ts` is `server-only`, the range filter is a client
 * component, so the shared pieces live here — the same split as
 * `trust-constants.ts` and `report-constants.ts`.
 */

// Days start at the VIEWER's midnight (their browser's time zone), not UTC's; "UTC" is only the fallback.

export const RANGE_PRESETS = ["7d", "30d", "90d", "thisMonth", "month", "year", "all", "custom"] as const;

// "All time" starts here, before any MeetMyPets data; the timeseries adapter clamps it to the real first row.
export const ALL_TIME_FROM = "2020-01-01";
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const DEFAULT_RANGE_PRESET: RangePreset = "30d";

export const DEFAULT_TIME_ZONE = "UTC";

export const BUCKETS = ["day", "week", "month"] as const;
export type Bucket = (typeof BUCKETS)[number];

/**
 * `matching.pet_likes.interaction_type` — the direction of a swipe.
 *
 * Verified live 2026-08-17: 370 `like`, 1081 `pass`, 1451 total, both present
 * from the first row. Named here because the SQL function filters on these
 * literals and the summary adapter counts on them; two hand-written copies of
 * the same string is how one of them silently stops matching.
 *
 * Note `pass` rows carry `status = null` while `like` rows carry an outcome
 * (pending / accepted / rejected) — not surfaced today, since 69% of likes are
 * still pending.
 */
export const SWIPE_TYPES = ["like", "pass"] as const;
export type SwipeType = (typeof SWIPE_TYPES)[number];

/** True for an IANA zone name this runtime understands, e.g. "Asia/Kolkata". */
export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** A `tz` query value made safe: anything unknown becomes UTC. */
export function parseTimeZone(value: string | null | undefined): string {
  return value && isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE;
}

/** The browser's own zone; UTC when it cannot be read. */
export function viewerTimeZone(): string {
  try {
    return parseTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** `YYYY-MM-DD` of an instant, as the calendar reads in `timeZone`. */
export function toIsoDate(date: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  if (timeZone === DEFAULT_TIME_ZONE) return date.toISOString().slice(0, 10);
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Calendar-day arithmetic on `YYYY-MM-DD` strings (time-zone free). */
export function addDays(day: string, days: number): string {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Whole days between two `YYYY-MM-DD` strings, inclusive of both ends. */
export function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.floor(ms / 86_400_000) + 1;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Last day (28–31) of a 1-based month. */
function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** `calendar`: starts on the 1st within one month, compared month to month. `allTime`: everything, so there is nothing to compare with. */
export type ResolvedRange = { from: string; to: string; calendar?: boolean; allTime?: boolean };

/**
 * A preset (plus the custom endpoints) resolved to concrete dates.
 *
 * "This month" is the 1st until today; "Last month" is the whole previous
 * calendar month (e.g. 1–30 November); "Last 12 months" is the trailing 365
 * days. A `custom` range missing or inverting its endpoints falls back to the
 * default preset rather than throwing.
 */
export function resolveRange(
  preset: RangePreset,
  from?: string,
  to?: string,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIME_ZONE,
): ResolvedRange {
  const today = toIsoDate(now, timeZone);

  if (preset === "custom") {
    if (from && to && from <= to) return { from, to };
    return resolveRange(DEFAULT_RANGE_PRESET, undefined, undefined, now, timeZone);
  }

  if (preset === "all") return { from: ALL_TIME_FROM, to: today, allTime: true };

  if (preset === "thisMonth") {
    return { from: `${today.slice(0, 8)}01`, to: today, calendar: true };
  }

  if (preset === "month") {
    const [y, m] = today.split("-").map(Number);
    const year = m === 1 ? y - 1 : y;
    const month = m === 1 ? 12 : m - 1;
    return {
      from: `${year}-${pad(month)}-01`,
      to: `${year}-${pad(month)}-${pad(lastDayOfMonth(year, month))}`,
      calendar: true,
    };
  }

  // Inclusive of today, so "7d" is today plus the six days before it.
  const spanDays = { "7d": 7, "30d": 30, "90d": 90, year: 365 }[preset];
  return { from: addDays(today, -(spanDays - 1)), to: today };
}

/**
 * The bucket a range should be drawn at.
 *
 * ONE function, called by the adapter (to pick the SQL argument), the axis
 * formatter and the tooltip — so those three can never disagree about what a
 * single point on the chart means.
 *
 * The thresholds are about legibility, not correctness: ~45 daily marks is
 * about as many as the 224px chart card can carry before ticks collide, and a
 * year of daily points is 365 marks in that same space.
 */
export function bucketFor(from: string, to: string): Bucket {
  const days = daysBetween(from, to);
  if (days <= 45) return "day";
  if (days <= 180) return "week";
  return "month";
}

/** What a card's delta compares against: the same days of the previous month for month presets, else the equal-length window just before. */
export function previousWindow({ from, to, calendar }: ResolvedRange): ResolvedRange {
  if (calendar) {
    const [y, m] = from.split("-").map(Number);
    const year = m === 1 ? y - 1 : y;
    const month = m === 1 ? 12 : m - 1;
    const toDay = Number(to.slice(8, 10));
    // A whole month compares with the whole month before (all of October, not 1–30 Oct).
    const wholeMonth = toDay === lastDayOfMonth(y, m);
    const day = wholeMonth ? lastDayOfMonth(year, month) : Math.min(toDay, lastDayOfMonth(year, month));
    return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(day)}`, calendar: true };
  }
  const days = daysBetween(from, to);
  return { from: addDays(from, -days), to: addDays(from, -1) };
}

/** Offset of `timeZone` from UTC at an instant, in minutes (India = 330). */
function zoneOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - utcMs) / 60_000);
}

/** The UTC instant at which `day` begins in `timeZone`, as ISO (e.g. 2026-12-03 in India → 2026-12-02T18:30:00.000Z). */
export function zonedMidnightIso(day: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const guess = Date.parse(`${day}T00:00:00Z`);
  if (timeZone === DEFAULT_TIME_ZONE) return new Date(guess).toISOString();
  const first = guess - zoneOffsetMinutes(guess, timeZone) * 60_000;
  // A second pass settles days where daylight saving changes the offset.
  const settled = guess - zoneOffsetMinutes(first, timeZone) * 60_000;
  return new Date(settled).toISOString();
}

/** Instants for PostgREST `gte`/`lt` filters: the whole of `from` through the whole of `to`, in the viewer's zone. */
export function rangeBounds(
  { from, to }: ResolvedRange,
  timeZone: string = DEFAULT_TIME_ZONE,
): { start: string; endExclusive: string } {
  return { start: zonedMidnightIso(from, timeZone), endExclusive: zonedMidnightIso(addDays(to, 1), timeZone) };
}

const SHORT_MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const DAY_MONTH = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** Short label for a card's comparison: "vs prev. 7d", "vs Oct", "vs 1–3 Nov". */
export function comparisonLabel(range: ResolvedRange): string {
  // Nothing exists before "all time"; an empty label tells the cards to hide the % arrow.
  if (range.allTime) return "";
  if (range.calendar) {
    const prev = previousWindow(range);
    const [y, m] = prev.from.split("-").map(Number);
    const month = SHORT_MONTH.format(asDate(prev.from));
    if (Number(prev.to.slice(8, 10)) === lastDayOfMonth(y, m)) return `vs ${month}`;
    return `vs 1–${Number(prev.to.slice(8, 10))} ${month}`;
  }
  const days = daysBetween(range.from, range.to);
  // Short form: at five cards per row "vs previous 30 days" truncates.
  if (days === 1) return "vs prev. day";
  return `vs prev. ${days}d`;
}

/** The dates a range really covers, for the filter row: "27 Nov – 3 Dec 2026". */
export function formatRange({ from, to }: ResolvedRange): string {
  if (from === to) return DAY_MONTH_YEAR.format(asDate(from));
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${(sameYear ? DAY_MONTH : DAY_MONTH_YEAR).format(asDate(from))} – ${DAY_MONTH_YEAR.format(asDate(to))}`;
}

/** Short zone name for display, e.g. "IST" or "GMT+5:30". */
export function zoneLabel(timeZone: string, now: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat("en-IN", { timeZone, timeZoneName: "short" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}
