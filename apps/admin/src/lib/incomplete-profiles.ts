import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import type { TeamResult } from "@/lib/team-messages";
import { TEAM_MAX_PETS } from "@/lib/team-messages-constants";
import type { IncompletePet, IncompleteResponse } from "@/lib/team-messages-contract";

// Finds active pets whose profile is less complete than a cut-off, for a Team message sent as the "pets" audience.

const PAGE = 1000;
const ID_CHUNK = 150;

export type CompletionRow = {
  id: string;
  name: string | null;
  status: string | null;
  deleted_at: string | null;
  owner_account_id: string | null;
  profile_completion_percentage: number | null;
};

// Least complete first; a pet the app has never scored (null) is counted separately, not guessed at.
export function incompletePets(rows: CompletionRow[], below: number): { matching: CompletionRow[]; unknown: number } {
  const active = rows.filter((p) => !p.deleted_at && p.status === "active");
  const matching = active
    .filter((p) => p.profile_completion_percentage !== null && p.profile_completion_percentage < below)
    .sort(
      (a, b) =>
        (a.profile_completion_percentage ?? 0) - (b.profile_completion_percentage ?? 0) || a.id.localeCompare(b.id),
    );
  return { matching, unknown: active.filter((p) => p.profile_completion_percentage === null).length };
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

async function ownerNames(ids: string[]): Promise<Map<string, string>> {
  const identity = createAdminClient().schema("identity");
  const names = new Map<string, string>();
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await identity.from("accounts").select("id,display_name,email").in("id", ids.slice(i, i + ID_CHUNK));
    if (error) throw new Error(`identity.accounts: ${error.message}`);
    for (const row of (data ?? []) as { id: string; display_name: string | null; email: string | null }[]) {
      const name = row.display_name ?? row.email;
      if (name) names.set(row.id, name);
    }
  }
  return names;
}

export async function listIncompletePets(below: number): Promise<TeamResult<IncompleteResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", code: "unconfigured", message: "Supabase env vars are not set." };
  }
  try {
    const rows = await readAll<CompletionRow>((from, to) =>
      createAdminClient()
        .schema("pets")
        .from("pets")
        .select("id,name,status,deleted_at,owner_account_id,profile_completion_percentage")
        .order("id")
        .range(from, to) as unknown as PromiseLike<PageResult<CompletionRow>>,
    );
    const { matching, unknown } = incompletePets(rows, below);
    const capped = matching.slice(0, TEAM_MAX_PETS);
    const owners = await ownerNames([...new Set(capped.map((p) => p.owner_account_id).filter(Boolean))] as string[]);
    const pets: IncompletePet[] = capped.map((p) => ({
      id: p.id,
      name: p.name,
      owner: p.owner_account_id ? (owners.get(p.owner_account_id) ?? null) : null,
      percent: p.profile_completion_percentage ?? 0,
    }));
    return { ok: true, data: { below, total: matching.length, truncated: matching.length > TEAM_MAX_PETS, unknown, pets } };
  } catch (error) {
    return { ok: false, reason: "failed", code: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}
