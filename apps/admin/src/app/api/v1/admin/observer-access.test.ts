import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it, vi } from "vitest";

import type { AdminRole } from "@/lib/roles";

// Signs every request in as an observer; reaching the database would mean the role check let it through.
const reachedDatabase = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dal", () => {
  const session = { ok: true, userId: "00000000-0000-4000-8000-000000000001", email: "observer@example.dev", role: "observer" };
  return {
    verifySession: async () => session,
    requireRole: async (...allowed: AdminRole[]) =>
      allowed.includes("observer") ? session : { ok: false, reason: "forbidden", message: "Not allowed." },
  };
});
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    reachedDatabase();
    throw new Error("reached the database");
  },
}));

const ROOT = fileURLToPath(new URL(".", import.meta.url));

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return entry === "route.ts" ? [full] : [];
  });
}

const routes = routeFiles(ROOT).flatMap((file) =>
  [...readFileSync(file, "utf8").matchAll(/export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((match) => ({
    file,
    method: match[1],
    path: relative(ROOT, file).replace(/\\/g, "/").replace(/\/route\.ts$/, ""),
  })),
);

// The certificate file is a GET, but it opens private evidence.
const HIDDEN_READS = [/^audit$/, /^staff-mfa$/, /^taxonomy\//, /^team-messages/, /^verifications\/\[id\]\/document$/];
const refused = routes.filter((r) => r.method !== "GET" || HIDDEN_READS.some((hidden) => hidden.test(r.path)));
const readable = routes.filter((r) => !refused.includes(r));

// Valid for the two routes that read the action before checking who may do it.
const body = (path: string) => ({ action: path.startsWith("pets") ? "flag" : "suspend", reason: "Testing the observer role here.", durationHours: 24 });

async function call(route: (typeof routes)[number]) {
  const { NextRequest } = await import("next/server");
  const handlers = await import(/* @vite-ignore */ route.file);
  const request = new NextRequest("https://admin.example.dev/api", {
    method: route.method,
    ...(route.method === "GET" ? {} : { body: JSON.stringify(body(route.path)), headers: { "content-type": "application/json" } }),
  });
  const id = "00000000-0000-4000-8000-000000000002";
  return handlers[route.method](request, { params: Promise.resolve({ id, docId: id, requestId: id, userId: id }) }) as Promise<Response>;
}

describe("observer", () => {
  it.each(refused)("is refused: $method $path", async (route) => {
    reachedDatabase.mockClear();
    expect((await call(route)).status).toBe(403);
    expect(reachedDatabase).not.toHaveBeenCalled();
  });

  it.each(readable)("may read: $path", async (route) => {
    const response = await call(route).catch(() => null);
    expect(response?.status).not.toBe(403);
  });

  it("covers every admin route", () => {
    expect(refused.length).toBeGreaterThan(35);
    expect(readable.length).toBeGreaterThan(25);
  });
});
