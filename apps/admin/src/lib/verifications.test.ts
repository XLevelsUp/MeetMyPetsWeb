import { afterEach, describe, expect, it, vi } from "vitest";

import { makeSupabaseMock, type SupabaseMock, type TableResult } from "@/test/supabase-mock";

const holder = vi.hoisted(() => ({
  admin: null as SupabaseMock | null,
  configured: true,
}));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => holder.admin }));
vi.mock("@/lib/supabase/reference", () => ({
  createReferenceClient: () => holder.admin,
  isSupabaseConfigured: () => holder.configured,
}));

import { DAY_THRESHOLDS } from "@/lib/day-thresholds";
import { decideCertificate, listCertificates } from "@/lib/verifications";
import {
  certificatesQuerySchema,
  type CertificatesQuery,
} from "@/lib/verifications-contract";

const CERT_ID = "11111111-1111-1111-1111-111111111111";
const PET_ID = "22222222-2222-2222-2222-222222222222";
const OWNER_ID = "33333333-3333-3333-3333-333333333333";
const ACTOR_ID = "99999999-9999-9999-9999-999999999999";

const ACTOR = { userId: ACTOR_ID, email: "mod@meetmypets.dev", role: "moderator" as const };

const baseQuery: CertificatesQuery = {
  page: 1,
  pageSize: 25,
  q: undefined,
  status: "pending",
  certificateType: "all",
  sort: "created_at",
  dir: "asc",
  expiredOnly: false,
  expiringSoon: false,
};

const CERT_ROW = {
  id: CERT_ID,
  pet_id: PET_ID,
  certificate_type: "vaccination",
  certificate_number: "VAC-9931",
  issued_by: null,
  issued_at: "2026-01-10",
  expires_at: "2027-01-10",
  next_due_at: null,
  title: "Rabies booster",
  veterinarian: "Dr Rao",
  clinic_name: "Paws Clinic",
  notes: null,
  status: "pending",
  reviewed_at: null,
  remarks: null,
  file_path: "owner/pet/vaccination_1.jpg",
  file_mime_type: "image/jpeg",
  created_at: "2026-08-11T10:00:00Z",
};

const PET_ROWS = [{ id: PET_ID, name: "Biscuit", owner_account_id: OWNER_ID }];

const LEVEL_ROWS = [
  {
    pet_id: PET_ID,
    level: 1,
    level_code: "ownership_verified",
    ownership_verified: true,
    vaccination_verified: false,
    health_verified: false,
    breeding_verified: false,
  },
];

function setup(tables: Record<string, TableResult>) {
  holder.admin = makeSupabaseMock(tables);
  return holder.admin;
}

afterEach(() => {
  holder.admin = null;
  holder.configured = true;
});

describe("listCertificates", () => {
  it("returns unconfigured when env vars are missing", async () => {
    holder.configured = false;
    const result = await listCertificates(baseQuery);
    expect(result).toEqual({
      ok: false,
      reason: "unconfigured",
      message: "Supabase env vars are not set.",
    });
  });

  it("hydrates a certificate with pet, owner and verification level", async () => {
    setup({
      "pets.pet_certificates": { rows: [CERT_ROW], count: 1 },
      "pets.pets": { rows: PET_ROWS },
      "pets.pet_verification_levels": { rows: LEVEL_ROWS },
      "identity.accounts": { rows: [{ id: OWNER_ID, email: "owner@example.com" }] },
    });

    const result = await listCertificates(baseQuery);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [item] = result.data.items;
    expect(item.id).toBe(CERT_ID);
    expect(item.petName).toBe("Biscuit");
    expect(item.ownerEmail).toBe("owner@example.com");
    expect(item.hasDocument).toBe(true);
    expect(item.mimeType).toBe("image/jpeg");
    expect(item.claims.certificateNumber).toBe("VAC-9931");
    // Sparse fields stay null rather than becoming "" — the UI distinguishes
    // "not provided" from "provided but blank".
    expect(item.claims.issuedBy).toBeNull();
    expect(item.level?.levelCode).toBe("ownership_verified");
  });

  it("never leaks file_path to the client payload", async () => {
    setup({
      "pets.pet_certificates": { rows: [CERT_ROW], count: 1 },
      "pets.pets": { rows: PET_ROWS },
      "pets.pet_verification_levels": { rows: [] },
      "identity.accounts": { rows: [] },
    });

    const result = await listCertificates(baseQuery);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // The storage path is an internal detail; the client asks for a signed URL
    // by certificate id instead.
    expect(JSON.stringify(result.data)).not.toContain("owner/pet/vaccination_1.jpg");
  });

  it("flags a certificate with no document attached", async () => {
    setup({
      "pets.pet_certificates": { rows: [{ ...CERT_ROW, file_path: null }], count: 1 },
      "pets.pets": { rows: PET_ROWS },
      "pets.pet_verification_levels": { rows: [] },
      "identity.accounts": { rows: [] },
    });

    const result = await listCertificates(baseQuery);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.items[0].hasDocument).toBe(false);
  });

  it("degrades gracefully when the pet or owner row is gone", async () => {
    setup({
      "pets.pet_certificates": { rows: [CERT_ROW], count: 1 },
      "pets.pets": { rows: [] },
      "pets.pet_verification_levels": { rows: [] },
      "identity.accounts": { rows: [] },
    });

    const result = await listCertificates(baseQuery);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [item] = result.data.items;
    expect(item.petName).toBeNull();
    expect(item.ownerAccountId).toBeNull();
    expect(item.level).toBeNull();
  });

  it("skips the hydration fan-out when the page is empty", async () => {
    const mock = setup({ "pets.pet_certificates": { rows: [], count: 0 } });

    const result = await listCertificates(baseQuery);
    expect(result).toEqual({ ok: true, data: { items: [], page: 1, pageSize: 25, total: 0, detailsLocked: false } });
    expect(mock.calls.filter((c) => c.op === "select")).toHaveLength(1);
  });

  it("surfaces a query failure as query_failed rather than throwing", async () => {
    setup({ "pets.pet_certificates": { error: { message: "permission denied" } } });

    const result = await listCertificates(baseQuery);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("query_failed");
    expect(result.message).toContain("permission denied");
  });

  /**
   * Sorting asserts the RECORDED `.order()` call, never the returned rows: the
   * mock replays its fixture whatever was chained, so a row-based assertion
   * would pass just as happily against an adapter that ignored `sort` entirely.
   */
  describe("sorting", () => {
    function orderCall(mock: ReturnType<typeof setup>) {
      return mock.calls
        .find((c) => c.key === "pets.pet_certificates")
        ?.filters?.find((f) => f.method === "order");
    }

    it.each([
      ["created_at", "asc", true],
      ["created_at", "desc", false],
      ["certificate_type", "asc", true],
      ["status", "desc", false],
      ["expires_at", "asc", true],
    ] as const)("orders by %s %s", async (sort, dir, ascending) => {
      const mock = setup({ "pets.pet_certificates": { rows: [CERT_ROW], count: 1 } });
      await listCertificates({ ...baseQuery, sort, dir });

      // nullsFirst:false keeps the 5-of-17 certificates with no stated expiry
      // at the END of an ascending list, rather than crowding out the ones
      // actually about to lapse.
      expect(orderCall(mock)).toEqual({
        method: "order",
        args: [sort, { ascending, nullsFirst: false }],
      });
    });

    /**
     * REGRESSION. This queue is the ONE list in the app that opens ascending —
     * a review queue surfaces what has waited longest. Copying the `desc`
     * default from users-contract would silently invert the screen's purpose,
     * and nothing else would fail.
     */
    it("still defaults to oldest-waiting first", async () => {
      const mock = setup({ "pets.pet_certificates": { rows: [CERT_ROW], count: 1 } });
      await listCertificates(certificatesQuerySchema.parse({}));

      expect(orderCall(mock)).toEqual({
        method: "order",
        args: ["created_at", { ascending: true, nullsFirst: false }],
      });
    });

    it("degrades a hand-edited sort instead of rejecting it", () => {
      const parsed = certificatesQuerySchema.parse({ sort: "pet_name", dir: "sideways" });
      // `pet_name` is not orderable — it is merged in from another schema.
      expect(parsed).toMatchObject({ sort: "created_at", dir: "asc" });
    });
  });

  describe("filtering and search", () => {
    it("applies expiredOnly filter to query certificates with past expiry", async () => {
      const mock = setup({ "pets.pet_certificates": { rows: [CERT_ROW], count: 1 } });
      await listCertificates({ ...baseQuery, expiredOnly: true });

      const certCalls = mock.calls.find((c) => c.key === "pets.pet_certificates");
      const ltFilter = certCalls?.filters?.find((f) => f.method === "lt");
      const notNullFilter = certCalls?.filters?.find((f) => f.method === "not");

      expect(ltFilter?.args[0]).toBe("expires_at");
      expect(notNullFilter).toEqual({ method: "not", args: ["expires_at", "is", null] });
    });

    it("applies expiringSoon as now through now + DAY_THRESHOLDS.countdown.amber", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-21T00:00:00Z"));
      try {
        const mock = setup({ "pets.pet_certificates": { rows: [CERT_ROW], count: 1 } });
        await listCertificates({ ...baseQuery, expiringSoon: true });

        const filters = mock.calls.find((c) => c.key === "pets.pet_certificates")?.filters ?? [];
        const end = new Date(Date.parse("2026-11-21T00:00:00Z") + DAY_THRESHOLDS.countdown.amber * 86_400_000);
        expect(filters).toContainEqual({ method: "gte", args: ["expires_at", "2026-11-21T00:00:00.000Z"] });
        expect(filters).toContainEqual({ method: "lte", args: ["expires_at", end.toISOString()] });
        expect(filters).toContainEqual({ method: "not", args: ["expires_at", "is", null] });
        // Never overlaps "expired": no upper-bound-in-the-past filter is added.
        expect(filters.some((f) => f.method === "lt")).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it("parses expiringSoon from the query string and defaults it off", () => {
      expect(certificatesQuerySchema.parse({ expiringSoon: "true" }).expiringSoon).toBe(true);
      expect(certificatesQuerySchema.parse({}).expiringSoon).toBe(false);
    });

    it("pre-resolves pet name and owner email on free text search", async () => {
      const mock = setup({
        "pets.pets": { rows: [{ id: PET_ID, name: "Biscuit", owner_account_id: OWNER_ID }] },
        "identity.accounts": { rows: [{ id: OWNER_ID, email: "biscuit-owner@example.com" }] },
        "pets.pet_certificates": { rows: [CERT_ROW], count: 1 },
        "pets.pet_verification_levels": { rows: LEVEL_ROWS },
      });

      await listCertificates({ ...baseQuery, q: "biscuit" });

      const certCalls = mock.calls.find((c) => c.key === "pets.pet_certificates");
      const orFilter = certCalls?.filters?.find((f) => f.method === "or");
      expect(orFilter?.args[0]).toContain(`pet_id.in.(${PET_ID})`);
    });

    it("encrypted data on: searches title only and marks the details locked", async () => {
      vi.stubEnv("ADMIN_ENCRYPTED_DATA", "true");
      const mock = setup({
        "pets.pets": { rows: PET_ROWS },
        "identity.accounts": { rows: [] },
        "pets.pet_certificates": {
          rows: [{ ...CERT_ROW, certificate_number: undefined, veterinarian: undefined, clinic_name: undefined, details_enc: "v1:x" }],
          count: 1,
        },
        "pets.pet_verification_levels": { rows: [] },
      });

      const result = await listCertificates({ ...baseQuery, q: "rao" });
      vi.unstubAllEnvs();

      const orFilter = mock.calls.find((c) => c.key === "pets.pet_certificates")?.filters?.find((f) => f.method === "or");
      expect(orFilter?.args[0]).toMatch(/^title\.ilike\.\*rao\*(,pet_id\.in\.\(.*\))?$/);
      expect(orFilter?.args[0]).not.toMatch(/certificate_number|veterinarian|clinic_name/);
      expect(result.ok && result.data.detailsLocked).toBe(true);
      expect(result.ok && result.data.items[0].detailsLocked).toBe(true);
      expect(result.ok && result.data.items[0].claims.veterinarian).toBeNull();
    });

    it("matches UUID directly against certificate id and pet_id", async () => {
      const mock = setup({
        "pets.pet_certificates": { rows: [CERT_ROW], count: 1 },
        "pets.pets": { rows: PET_ROWS },
        "pets.pet_verification_levels": { rows: [] },
        "identity.accounts": { rows: [] },
      });

      await listCertificates({ ...baseQuery, q: CERT_ID });

      const certCalls = mock.calls.find((c) => c.key === "pets.pet_certificates");
      const orFilter = certCalls?.filters?.find((f) => f.method === "or");
      expect(orFilter?.args[0]).toBe(`id.eq.${CERT_ID},pet_id.eq.${CERT_ID}`);
    });
  });
});

describe("decideCertificate", () => {
  function setupDecide(overrides: Record<string, TableResult> = {}) {
    return setup({
      "pets.pet_certificates#select": { single: { ...CERT_ROW } },
      "pets.pet_certificates#update": { rows: [{ id: CERT_ID }] },
      "public.admin_audit_logs": {},
      ...overrides,
    });
  }

  it("rejects a non-uuid id without touching the database", async () => {
    const mock = setupDecide();
    const result = await decideCertificate("nope", "approve", "Looks legitimate to me", ACTOR);
    expect(result).toEqual({
      ok: false,
      reason: "not_found",
      message: "No certificate with that id.",
    });
    expect(mock.calls).toHaveLength(0);
  });

  it("writes only the four granted columns on approval", async () => {
    const mock = setupDecide();

    const result = await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    expect(result).toEqual({ ok: true });

    const update = mock.calls.find((c) => c.op === "update")?.values as Record<string, unknown>;
    // The grant is column-scoped; anything wider would be rejected by Postgres.
    expect(Object.keys(update).sort()).toEqual(
      ["remarks", "reviewed_at", "reviewed_by", "status"].sort(),
    );
    expect(update.status).toBe("approved");
    expect(update.reviewed_by).toBe(ACTOR_ID);
  });

  it("uses 'approved', the value their trust trigger tests for", async () => {
    const mock = setupDecide();
    await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    const update = mock.calls.find((c) => c.op === "update")?.values as Record<string, unknown>;
    // Writing 'verified' here would silently fail to award trust — the trigger
    // tests `NEW.status = 'approved'`. This assertion is the guard.
    expect(update.status).toBe("approved");
    expect(update.status).not.toBe("verified");
  });

  it("records the trust award in the audit metadata on approval only", async () => {
    const approveMock = setupDecide();
    await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    const approveAudit = approveMock.calls.find((c) => c.op === "insert")?.values as Record<
      string,
      unknown
    >;
    expect(approveAudit.action).toBe("certificate.approve");
    expect(approveAudit.target_type).toBe("certificate");
    expect(approveAudit.metadata).toMatchObject({
      newStatus: "approved",
      petId: PET_ID,
      trustAwarded: true,
      trustDelta: 500,
    });

    const rejectMock = setupDecide();
    await decideCertificate(CERT_ID, "reject", "Scan is unreadable", ACTOR, "illegible");
    const rejectAudit = rejectMock.calls.find((c) => c.op === "insert")?.values as Record<
      string,
      unknown
    >;
    expect(rejectAudit.action).toBe("certificate.reject");
    expect(rejectAudit.metadata).toMatchObject({ newStatus: "rejected", rejectionReason: "illegible" });
    expect(rejectAudit.metadata).not.toHaveProperty("trustAwarded");
  });

  it("stores the structured rejection reason alongside the free text", async () => {
    const mock = setupDecide();
    await decideCertificate(CERT_ID, "reject", "Expiry was last year", ACTOR, "expired");
    const update = mock.calls.find((c) => c.op === "update")?.values as Record<string, unknown>;
    expect(update.status).toBe("rejected");
    expect(update.remarks).toBe("expired: Expiry was last year");
  });

  it("refuses to re-decide an already reviewed certificate", async () => {
    const mock = setupDecide({
      "pets.pet_certificates#select": { single: { ...CERT_ROW, status: "rejected" } },
    });

    const result = await decideCertificate(CERT_ID, "approve", "Changed my mind about this", ACTOR);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    // Approving a previously rejected certificate would award another +500.
    expect(result.reason).toBe("conflict");
    expect(mock.calls.some((c) => c.op === "update")).toBe(false);
  });

  it("reports a conflict when another moderator decided it first", async () => {
    setupDecide({ "pets.pet_certificates#update": { rows: [] } });

    const result = await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("conflict");
  });

  it("reports `unaudited` when the decision landed but the audit write failed", async () => {
    setupDecide({ "public.admin_audit_logs": { error: { message: "audit table down" } } });

    const result = await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    // The certificate WAS approved and the +500 already fired — reporting a
    // plain failure would be a lie.
    expect(result.reason).toBe("unaudited");
    expect(result.message).toContain("audit table down");
  });

  it("surfaces an update failure as action_failed", async () => {
    setupDecide({
      "pets.pet_certificates#update": { error: { message: "permission denied for column file_path" } },
    });

    const result = await decideCertificate(CERT_ID, "approve", "Vet and dates check out", ACTOR);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("action_failed");
  });
});
