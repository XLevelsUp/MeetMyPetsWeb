import "server-only";

import { isEncryptedDataOn } from "@/lib/locked-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import type { TeamResult } from "@/lib/team-messages";
import { TEAM_MAX_PEOPLE } from "@/lib/team-messages-constants";
import type { InactivePeopleResponse, InactivePerson } from "@/lib/team-messages-contract";

// Finds people who have not been active for N days, for a one-off Team message sent as the "people" audience.

export type InactiveAccountRow = {
  id: string;
  display_name: string | null;
  email: string | null;
  phone_number?: string | null;
  status: string | null;
  created_at: string | null;
  last_login_at: string | null;
  deleted_at: string | null;
};

export type DeviceActivityRow = { account_id: string | null; last_active_at: string | null };

const PAGE = 1000;
const DAY_MS = 86_400_000;

const latest = (values: (string | null | undefined)[]): string | null =>
  values.reduce<string | null>((best, v) => (v && (!best || Date.parse(v) > Date.parse(best)) ? v : best), null);

// Last sign-in, last app use on any device, or sign-up — whichever is most recent.
export function findInactive(
  accounts: InactiveAccountRow[],
  devices: DeviceActivityRow[],
  days: number,
  now: Date = new Date(),
): InactivePerson[] {
  const deviceLatest = new Map<string, string>();
  for (const d of devices) {
    if (!d.account_id || !d.last_active_at) continue;
    const best = latest([deviceLatest.get(d.account_id), d.last_active_at]);
    if (best) deviceLatest.set(d.account_id, best);
  }

  const cutoff = now.getTime() - days * DAY_MS;
  const people: InactivePerson[] = [];
  for (const a of accounts) {
    // Deleted and archived accounts cannot receive messages; the backend would skip them anyway.
    if (a.deleted_at || (a.status !== null && a.status !== "active")) continue;
    const lastActiveAt = latest([a.last_login_at, deviceLatest.get(a.id), a.created_at]);
    if (!lastActiveAt || Date.parse(lastActiveAt) > cutoff) continue;
    people.push({ id: a.id, name: a.display_name, email: a.email, phone: a.phone_number ?? null, lastActiveAt });
  }
  // Longest inactive first, so a capped list keeps the people who most need the nudge.
  return people.sort((x, y) => Date.parse(x.lastActiveAt) - Date.parse(y.lastActiveAt) || x.id.localeCompare(y.id));
}

type PageResult<T> = { data: T[] | null; error: { code?: string; message: string } | null };

// PostgREST caps a response at max-rows (1000 by default), so read in pages.
async function readAll<T>(page: (from: number, to: number) => PromiseLike<PageResult<T>>): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return { data: rows, error: null };
  }
}

export async function listInactivePeople(days: number, now: Date = new Date()): Promise<TeamResult<InactivePeopleResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", code: "unconfigured", message: "Supabase env vars are not set." };
  }
  try {
    const identity = createAdminClient().schema("identity");
    // Encrypted data on: phones are locked, so this list shows name and email only.
    const accountCols = isEncryptedDataOn()
      ? "id,display_name,email,status,created_at,last_login_at,deleted_at"
      : "id,display_name,email,phone_number,status,created_at,last_login_at,deleted_at";
    const [accounts, devices] = await Promise.all([
      readAll<InactiveAccountRow>((from, to) =>
        identity
          .from("accounts")
          .select(accountCols)
          .order("id")
          .range(from, to) as unknown as PromiseLike<PageResult<InactiveAccountRow>>,
      ),
      readAll<DeviceActivityRow>((from, to) =>
        identity
          .from("account_devices")
          .select("account_id,last_active_at")
          .order("account_id")
          .range(from, to) as unknown as PromiseLike<PageResult<DeviceActivityRow>>,
      ),
    ]);
    if (accounts.error) throw new Error(`identity.accounts: ${accounts.error.message}`);

    // Device activity is a bonus signal: if it can't be read, fall back to sign-ins and say so.
    const usedDeviceActivity = devices.error === null;
    const everyone = findInactive(accounts.data ?? [], devices.data ?? [], days, now);
    return {
      ok: true,
      data: {
        days,
        cutoff: new Date(now.getTime() - days * DAY_MS).toISOString(),
        total: everyone.length,
        truncated: everyone.length > TEAM_MAX_PEOPLE,
        usedDeviceActivity,
        people: everyone.slice(0, TEAM_MAX_PEOPLE),
      },
    };
  } catch (error) {
    return { ok: false, reason: "failed", code: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}
