import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { petsWithoutVaccination, type VaccinePetRow } from "@/lib/no-vaccination";

function pet(id: string, over: Partial<VaccinePetRow> = {}): VaccinePetRow {
  return { id, name: id, status: "active", deleted_at: null, owner_account_id: "o1", created_at: "2026-11-01T00:00:00Z", ...over };
}

describe("petsWithoutVaccination", () => {
  it("keeps only active, non-deleted pets with no vaccination upload of any status", () => {
    const pets = [
      pet("never"),
      pet("uploaded"),
      pet("archived", { status: "archived" }),
      pet("deleted", { deleted_at: "2026-11-05T00:00:00Z" }),
    ];
    // "uploaded" has a row (pending, rejected or approved — all count as uploaded).
    expect(petsWithoutVaccination(pets, new Set(["uploaded"])).map((p) => p.id)).toEqual(["never"]);
  });

  it("lists the oldest profiles first", () => {
    const pets = [
      pet("new", { created_at: "2026-12-01T00:00:00Z" }),
      pet("old", { created_at: "2026-10-01T00:00:00Z" }),
    ];
    expect(petsWithoutVaccination(pets, new Set()).map((p) => p.id)).toEqual(["old", "new"]);
  });
});
