// Opening hours as the PetSpots page shows them. Keep the choices and wording in step with apps/business/src/lib/register/options.ts.

export type ScheduleDay = { day: number; open: boolean; allDay: boolean; opensAt: string | null; closesAt: string | null };

const ALL = [1, 1, 1, 1, 1, 1, 1];
const SCHEDULES: { code: string; text: string; days: number[]; allDay?: boolean }[] = [
  { code: "every_day", text: "Monday to Sunday", days: ALL },
  { code: "open_24_7", text: "All day, every day", days: ALL, allDay: true },
  { code: "weekdays", text: "Monday to Friday", days: [1, 1, 1, 1, 1, 0, 0] },
  { code: "weekends", text: "Saturday and Sunday", days: [0, 0, 0, 0, 0, 1, 1] },
  { code: "mon_sat", text: "Monday to Saturday", days: [1, 1, 1, 1, 1, 1, 0] },
  { code: "tue_sun", text: "Tuesday to Sunday", days: [0, 1, 1, 1, 1, 1, 1] },
  { code: "mondays", text: "Every Monday", days: [1, 0, 0, 0, 0, 0, 0] },
  { code: "tuesdays", text: "Every Tuesday", days: [0, 1, 0, 0, 0, 0, 0] },
  { code: "wednesdays", text: "Every Wednesday", days: [0, 0, 1, 0, 0, 0, 0] },
  { code: "thursdays", text: "Every Thursday", days: [0, 0, 0, 1, 0, 0, 0] },
  { code: "fridays", text: "Every Friday", days: [0, 0, 0, 0, 1, 0, 0] },
  { code: "saturdays", text: "Every Saturday", days: [0, 0, 0, 0, 0, 1, 0] },
  { code: "sundays", text: "Every Sunday", days: [0, 0, 0, 0, 0, 0, 1] },
  { code: "alternate_days", text: "Monday, Wednesday, Friday and Sunday", days: [1, 0, 1, 0, 1, 0, 1] },
  { code: "mon_wed_fri", text: "Monday, Wednesday and Friday", days: [1, 0, 1, 0, 1, 0, 0] },
  { code: "tue_thu_sat", text: "Tuesday, Thursday and Saturday", days: [0, 1, 0, 1, 0, 1, 0] },
  { code: "mornings", text: "Every day, 6 AM to 12 PM", days: ALL },
  { code: "evenings", text: "Every day, 4 PM to 10 PM", days: ALL },
  { code: "by_appointment", text: "Advance booking required", days: ALL },
];

// Sunday first, as the app lists the week; positions in a Monday-first list.
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Only these choices have real times; every other saved time is a stand-in and must not be shown.
export const hasRealTimes = (code: string | null) => code === "mornings" || code === "evenings";

// Older businesses have no choice saved: the fixed one whose days match, otherwise custom.
function guess(hours: ScheduleDay[]): string {
  const open = hours.filter((h) => h.open);
  const same = open.every((h) => h.allDay === open[0].allDay && h.opensAt === open[0].opensAt && h.closesAt === open[0].closesAt);
  if (open.length === 0 || !same) return "custom";
  return SCHEDULES.find((s) => Boolean(s.allDay) === open[0].allDay && s.days.every((d, i) => (d === 1) === open.some((h) => h.day === i + 1)))?.code ?? "custom";
}

export function openingText(schedule: string | null, hours: ScheduleDay[]): string {
  const code = schedule || guess(hours);
  if (code !== "custom") return SCHEDULES.find((s) => s.code === code)?.text ?? "";
  const open = WEEK_ORDER.filter((i) => hours.some((h) => h.day === i + 1 && h.open));
  return open.length === 7 ? "Every day" : open.map((i) => SHORT[i]).join(", ");
}
