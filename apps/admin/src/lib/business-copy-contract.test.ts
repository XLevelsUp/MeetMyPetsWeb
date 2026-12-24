import { describe, expect, it } from "vitest";

import { buildChanges, copyProblems, copySaveSchema, toStoredPhone, type CopyBusiness } from "@/lib/business-copy-contract";

const base: CopyBusiness = {
  id: "b1",
  slug: "happy-paws",
  status: "verified",
  closed: false,
  sellsProducts: true,
  offersServices: true,
  name: "Happy Paws",
  tagline: "Gentle grooming",
  description: "We groom dogs.",
  establishedYear: "2018",
  socialUrl: "",
  addressLine1: "12 Main Road",
  area: "Anna Nagar",
  city: "Chennai",
  state: "Tamil Nadu",
  pinCode: "600040",
  latitude: "13.08",
  longitude: "80.21",
  hideExactAddress: false,
  phone: "+919876543210",
  whatsapp: "",
  whatsappSameAsPhone: true,
  ownerPublicName: "",
  services: [
    { id: "s1", name: "Full groom", note: "", priceType: "fixed", price: 800 },
    { id: "s2", name: "Nail trim", note: "", priceType: "fixed", price: 200 },
  ],
  products: [{ id: "p1", name: "Shampoo", price: 300, inStock: true }],
  hours: [{ day: 1, shift: 1, open: true, opensAt: "09:00", closesAt: "20:00" }],
  holidays: [],
};

const edit = (patch: Partial<CopyBusiness>) => ({ ...structuredClone(base), ...patch });

describe("buildChanges", () => {
  it("sends nothing when nothing changed", () => {
    expect(buildChanges(base, structuredClone(base))).toEqual({});
  });

  it("sends only the text that changed, trimmed, and blanks as null", () => {
    expect(buildChanges(base, edit({ tagline: "  Grooming with love ", description: "" }))).toEqual({ tagline: "Grooming with love", description: null });
  });

  it("stores phone numbers in +91 form and ignores spacing-only edits", () => {
    expect(buildChanges(base, edit({ phone: "98765 43210" }))).toEqual({});
    expect(buildChanges(base, edit({ phone: "91234 56789" }))).toEqual({ primary_phone: "+919123456789" });
    expect(toStoredPhone("+91 91234-56789")).toBe("+919123456789");
  });

  it("lists service changes, deletions and additions the way the backend expects", () => {
    const after = edit({
      services: [
        { id: "s1", name: "Full groom", note: "", priceType: "fixed", price: 900 },
        { id: null, name: "Bath", note: "", priceType: "on_request", price: 150 },
      ],
    });
    expect(buildChanges(base, after).services).toEqual([
      { id: "s2", delete: true },
      { id: "s1", price: 900 },
      { name: "Bath", short_description: null, price_type: "on_request", price: null, sort_order: 1 },
    ]);
  });

  it("sends the whole week and marks the schedule custom when hours change", () => {
    const after = edit({ hours: [{ day: 1, shift: 1, open: false, opensAt: "09:00", closesAt: "20:00" }] });
    expect(buildChanges(base, after)).toEqual({
      opening_hours: [{ day_of_week: 1, shift_no: 1, is_open: false, opens_at: null, closes_at: null }],
      opening_schedule: "custom",
    });
  });

  it("saves open days with the stand-in times, never what was stored before", () => {
    const after = edit({ hours: [{ day: 1, shift: 1, open: true, opensAt: null, closesAt: null }] });
    expect(buildChanges(base, after).opening_hours).toEqual([{ day_of_week: 1, shift_no: 1, is_open: true, opens_at: "09:00", closes_at: "20:00" }]);
  });

  it("only sends WhatsApp when it is a separate number", () => {
    expect(buildChanges(base, edit({ whatsapp: "9000000000" }))).toEqual({});
    expect(buildChanges(base, edit({ whatsappSameAsPhone: false, whatsapp: "9000000000" }))).toEqual({ whatsapp_same_as_primary: false, whatsapp_number: "+919000000000" });
  });
});

describe("copyProblems", () => {
  it("passes a valid business", () => {
    expect(copyProblems(base)).toEqual({});
  });

  it("needs an open day, but only when the hours were edited", () => {
    const closed = edit({ hours: [{ day: 1, shift: 1, open: false, opensAt: null, closesAt: null }] });
    expect(copyProblems(closed, base)).toEqual({ hours: "Choose at least one open day." });
    expect(copyProblems(closed, closed)).toEqual({});
  });

  it("catches an empty name, a long tagline, a bad PIN and a missing price", () => {
    const problems = copyProblems(edit({ name: " ", tagline: "x".repeat(61), pinCode: "6000", services: [{ id: null, name: "Bath", note: "", priceType: "fixed", price: null }] }));
    expect(Object.keys(problems).sort()).toEqual(["name", "pinCode", "services.0.price", "tagline"]);
  });
});

describe("copySaveSchema", () => {
  it("refuses keys staff may not change and empty change sets", () => {
    expect(copySaveSchema.safeParse({ reason: "Fixed a typo in the price", changes: { email: "a@b.co" } }).success).toBe(false);
    expect(copySaveSchema.safeParse({ reason: "Fixed a typo in the price", changes: {} }).success).toBe(false);
    expect(copySaveSchema.safeParse({ reason: "Fixed a typo in the price", changes: { tagline: "New" } }).success).toBe(true);
  });
});
