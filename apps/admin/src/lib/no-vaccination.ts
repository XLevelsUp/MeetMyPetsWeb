import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/reference";
import type { TeamResult } from "@/lib/team-messages";
import { TEAM_MAX_PETS } from "@/lib/team-messages-constants";
import type { NoVaccinationPet, NoVaccinationResponse } from "@/lib/team-messages-contract";

// Finds active pets with no vaccination certificate uploaded, for a Team message sent as the "pets" audience.

const PAGE = 1000;
const ID_CHUNK = 150;

export type VaccinePetRow = {
  id: string;
  name: string | null;
  status: string | null;
  deleted_at: string | null;
  owner_account_id: string | null;
  created_at: string | null;
};

// Any vaccination upload counts, whatever its review status: the owner has acted, so they are not reminded.
export function petsWithoutVaccination(pets: VaccinePetRow[], vaccinatedPetIds: Set<string>): VaccinePetRow[] {
  return pets
    .filter((p) => !p.deleted_at && p.status === "active" && !vaccinatedPetIds.has(p.id))
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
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

export async function listNoVaccinationPets(): Promise<TeamResult<NoVaccinationResponse>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", code: "unconfigured", message: "Supabase env vars are not set." };
  }
  try {
    const pets = createAdminClient().schema("pets");
    const [petRows, certificates] = await Promise.all([
      readAll<VaccinePetRow>((from, to) =>
        pets
          .from("pets")
          .select("id,name,status,deleted_at,owner_account_id,created_at")
          .order("id")
          .range(from, to) as unknown as PromiseLike<PageResult<VaccinePetRow>>,
      ),
      readAll<{ pet_id: string }>((from, to) =>
        pets
          .from("pet_certificates")
          .select("pet_id")
          .eq("certificate_type", "vaccination")
          .order("pet_id")
          .range(from, to) as unknown as PromiseLike<PageResult<{ pet_id: string }>>,
      ),
    ]);

    const missing = petsWithoutVaccination(petRows, new Set(certificates.map((c) => c.pet_id)));
    const capped = missing.slice(0, TEAM_MAX_PETS);
    const owners = await ownerNames([...new Set(capped.map((p) => p.owner_account_id).filter(Boolean))] as string[]);
    const list: NoVaccinationPet[] = capped.map((p) => ({
      id: p.id,
      name: p.name,
      owner: p.owner_account_id ? (owners.get(p.owner_account_id) ?? null) : null,
      addedAt: p.created_at,
    }));
    return { ok: true, data: { total: missing.length, truncated: missing.length > TEAM_MAX_PETS, pets: list } };
  } catch (error) {
    return { ok: false, reason: "failed", code: "failed", message: error instanceof Error ? error.message : "Unknown failure." };
  }
}
