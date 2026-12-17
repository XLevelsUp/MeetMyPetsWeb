import { copy } from "@/config/admin";
import type { BusinessDetail } from "@/lib/business-contract";

const t = copy.businesses.detail;

export function humanize(value: string | null): string | null {
  return value ? value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null;
}

// Where an unfinished registration stopped; the database counts to 5, which covers the last two steps.
export function stoppedAt(step: number | null): string {
  const steps = copy.businesses.steps;
  return steps[Math.min(Math.max(step ?? 1, 1), steps.length) - 1];
}

// Owner-typed links: only http(s) may become a clickable href, so a javascript: or data: value stays plain text.
export function safeLink(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function hoursByDay(hours: BusinessDetail["hours"]) {
  return t.days.map((day, i) => {
    const shifts = hours.filter((h) => h.day === i + 1);
    let value: string = t.closedDay;
    if (shifts.some((h) => h.open && h.allDay)) value = t.allDay;
    else {
      const open = shifts.filter((h) => h.open && h.opensAt && h.closesAt);
      if (open.length > 0) value = open.map((h) => `${h.opensAt}–${h.closesAt}`).join(", ");
    }
    // day_of_week 1 = Monday; getDay() counts Sunday as 0.
    return { day, value, closed: value === t.closedDay, today: (new Date().getDay() + 6) % 7 === i };
  });
}

export function price(s: BusinessDetail["services"][number]): string {
  if (s.priceType === "on_request" || s.price === null) return t.priceOnRequest;
  const amount = `₹${s.price.toLocaleString("en-IN")}`;
  return s.priceType === "starting_from" ? `From ${amount}` : amount;
}
