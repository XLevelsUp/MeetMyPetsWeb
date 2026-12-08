import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { incompletePets, type CompletionRow } from "@/lib/incomplete-profiles";
import { incompleteQuerySchema } from "@/lib/team-messages-contract";

function pet(id: string, percent: number | null, over: Partial<CompletionRow> = {}): CompletionRow {
  return { id, name: id, status: "active", deleted_at: null, owner_account_id: "o1", profile_completion_percentage: percent, ...over };
}

describe("incompletePets", () => {
  it("keeps active pets strictly below the cut-off, least complete first", () => {
    const rows = [pet("a", 80), pet("b", 20), pet("c", 100), pet("d", 50)];
    expect(incompletePets(rows, 100).matching.map((p) => p.id)).toEqual(["b", "d", "a"]);
    expect(incompletePets(rows, 50).matching.map((p) => p.id)).toEqual(["b"]);
  });

  it("skips archived and deleted pets, and counts unscored active pets separately", () => {
    const rows = [pet("x", 10, { status: "archived" }), pet("y", 10, { deleted_at: "2026-11-01" }), pet("z", null), pet("w", null)];
    expect(incompletePets(rows, 100)).toEqual({ matching: [], unknown: 2 });
  });
});

describe("incompleteQuerySchema", () => {
  it("accepts only the offered cut-offs, falling back to 100", () => {
    expect(incompleteQuerySchema.parse({ below: "75" }).below).toBe(75);
    expect(incompleteQuerySchema.parse({ below: "33" }).below).toBe(100);
    expect(incompleteQuerySchema.parse({}).below).toBe(100);
  });
});
