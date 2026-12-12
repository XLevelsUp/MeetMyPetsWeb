import "server-only";

import { isEncryptedDataOn } from "@/lib/locked-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import type { TeamResult } from "@/lib/team-messages";
import { TEAM_MAX_PEOPLE, TEAM_MAX_PETS } from "@/lib/team-messages-constants";
import type { BirthdayEntry, BirthdayKind, BirthdayResponse } from "@/lib/team-messages-contract";

// Finds people or pets whose birthday falls on one India-time day, for a Team message sent as "people" or "pets".

const PAGE = 1000;
// Ids per `.in()` lookup: keeps the request URL well under PostgREST's limit.
const ID_CHUNK = 150;

const IST_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

// "today" / "tomorrow" in India time, or an explicit YYYY-MM-DD passed through.
export function resolveBirthdayDay(on: string, now: Date = new Date()): string {
  if (on !== "today" && on !== "tomorrow") return on;
  const today = IST_DATE.format(now);
  if (on === "today") return today;
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// Same month and day; a 29 February birthday is celebrated on 28 February in other years.
export function isBirthdayOn(dob: string, day: string): boolean {
  const birth = dob.slice(5, 10);
  const target = day.slice(5, 10);
  if (birth === target) return true;
  return birth === "02-29" && target === "02-28" && !isLeap(Number(day.slice(0, 4)));
}

// Age reached on that day; null for a date of birth after the day (bad data).
export function turningAge(dob: string, day: string): number | null {
  const age = Number(day.slice(0, 4)) - Number(dob.slice(0, 4));
  return age >= 0 ? age : null;
}

type PageResult<T> = { data: T[] | null; error: { message: string } | null };

// PostgREST caps a response at max-rows (1000 by default), so read in pages.
async function readAll<T>(page: (from: number, to: number) => PromiseLike<PageResult<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

type AccountRow = { id: string; display_name: string | null; email: string | null; status: string | null; deleted_at: string | null };

async function accountsById(ids: string[]): Promise<Map<string, AccountRow>> {
  const identity = createAdminClient().schema("identity");
  const found = new Map<string, AccountRow>();
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await identity
      .from("accounts")
      .select("id,display_name,email,status,deleted_at")
      .in("id", ids.slice(i, i + ID_CHUNK));
    if (error) throw new Error(`identity.accounts: ${error.message}`);
    for (const row of (data ?? []) as AccountRow[]) found.set(row.id, row);
  }
  return found;
}

// Deleted and archived accounts cannot receive messages; the backend would skip them anyway.
const canReceive = (a: { status: string | null; deleted_at: string | null } | undefined) =>
  Boolean(a) && !a!.deleted_at && (a!.status === null || a!.status === "active");

async function peopleWithBirthday(day: string): Promise<BirthdayEntry[]> {
  const identity = createAdminClient().schema("identity");
  const profiles = await readAll<{ account_id: string; date_of_birth: string }>((from, to) =>
    identity
      .from("account_profiles")
      .select("account_id,date_of_birth")
      .not("date_of_birth", "is", null)
      .order("account_id")
      .range(from, to) as unknown as PromiseLike<PageResult<{ account_id: string; date_of_birth: string }>>,
  );
  const matching = profiles.filter((p) => isBirthdayOn(p.date_of_birth, day));
  const accounts = await accountsById(matching.map((p) => p.account_id));
  return matching
    .filter((p) => canReceive(accounts.get(p.account_id)))
    .map((p) => {
      const account = accounts.get(p.account_id)!;
      return {
        id: p.account_id,
        name: account.display_name,
        detail: account.email,
        born: p.date_of_birth,
        turning: turningAge(p.date_of_birth, day),
        estimated: false,
      };
    });
}

type PetRow = {
  id: string;
  name: string | null;
  date_of_birth: string;
  is_birth_date_estimated: boolean | null;
  status: string | null;
  deleted_at: string | null;
  owner_account_id: string | null;
};

async function petsWithBirthday(day: string): Promise<BirthdayEntry[]> {
  const pets = createAdminClient().schema("pets");
  const rows = await readAll<PetRow>((from, to) =>
    pets
      .from("pets")
      .select("id,name,date_of_birth,is_birth_date_estimated,status,deleted_at,owner_account_id")
      .not("date_of_birth", "is", null)
      .order("id")
      .range(from, to) as unknown as PromiseLike<PageResult<PetRow>>,
  );
  // Only active pets receive Team messages, the same rule the backend applies.
  const matching = rows.filter((p) => !p.deleted_at && p.status === "active" && isBirthdayOn(p.date_of_birth, day));
  const owners = await accountsById([...new Set(matching.map((p) => p.owner_account_id).filter(Boolean))] as string[]);
  return matching.map((p) => {
    const owner = p.owner_account_id ? owners.get(p.owner_account_id) : undefined;
    return {
      id: p.id,
      name: p.name,
      detail: owner ? (owner.display_name ?? owner.email) : null,
      born: p.date_of_birth,
      turning: turningAge(p.date_of_birth, day),
      estimated: Boolean(p.is_birth_date_estimated),
    };
  });
}

export async function listBirthdays(kind: BirthdayKind, on: string, now: Date = new Date()): Promise<TeamResult<BirthdayResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", code: "unconfigured", message: "Supabase env vars are not set." };
  }
  // People's birth dates are encrypted with no readable day/month helper, so this list cannot be built.
  if (kind === "people" && isEncryptedDataOn()) {
    return { ok: false, reason: "unavailable", code: "birthdays_locked", message: "People's birthdays are not available while birth dates are encrypted." };
  }
  try {
    const date = resolveBirthdayDay(on, now);
    const everyone = await (kind === "people" ? peopleWithBirthday(date) : petsWithBirthday(date));
    everyone.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "") || a.id.localeCompare(b.id));
    const max = kind === "people" ? TEAM_MAX_PEOPLE : TEAM_MAX_PETS;
    return {
      ok: true,
      data: { kind, date, total: everyone.length, truncated: everyone.length > max, entries: everyone.slice(0, max) },
    };
  } catch (error) {
    return { ok: false, reason: "failed", code: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}
