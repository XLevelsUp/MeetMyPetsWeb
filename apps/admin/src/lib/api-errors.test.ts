import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, GENERIC_SERVER_ERROR, looksInternal } from "@/lib/api-errors";

describe("looksInternal", () => {
  it("flags database and network details", () => {
    expect(looksInternal("identity.accounts: permission denied for table accounts")).toBe(true);
    expect(looksInternal("admin_audit_logs: insert failed")).toBe(true);
    expect(looksInternal("Could not find the table in the schema cache (PGRST205)")).toBe(true);
    expect(looksInternal("Saved, but the audit write failed: new row violates row-level security policy")).toBe(true);
    expect(looksInternal("TypeError: fetch failed")).toBe(true);
  });

  it("keeps messages written for people", () => {
    expect(looksInternal("The fundraisers table is not set up on this database yet. Run migration 20261207000000_fundraisers.sql.")).toBe(false);
    expect(looksInternal("That URL slug is already used by another article.")).toBe(false);
    expect(looksInternal("No article with that id.")).toBe(false);
  });
});

describe("apiError", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => log.mockClear());

  it("hides internal detail on server errors and logs it instead", async () => {
    const res = apiError({ error: "query_failed", message: "pets.pets: permission denied" }, { status: 500 });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "query_failed", message: GENERIC_SERVER_ERROR });
    expect(log).toHaveBeenCalledWith("[api 500] query_failed: pets.pets: permission denied");
  });

  it("passes friendly server messages and every 4xx through unchanged", async () => {
    const setup = apiError({ error: "query_failed", message: "Video storage is not set up on this database yet." }, { status: 500 });
    expect((await setup.json()).message).toBe("Video storage is not set up on this database yet.");
    const bad = apiError({ error: "invalid", message: "column x: wrong" }, { status: 400 });
    expect((await bad.json()).message).toBe("column x: wrong");
    expect(log).not.toHaveBeenCalled();
  });

  it("keeps extra response headers such as CORS", () => {
    const res = apiError({ error: "x", message: "y" }, { status: 500, headers: { "Access-Control-Allow-Origin": "https://www.meetmypets.app" } });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://www.meetmypets.app");
  });
});
