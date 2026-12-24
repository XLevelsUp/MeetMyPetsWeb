import { z } from "zod";

import { reasonSchema } from "@/lib/contract-shared";

// Business Copywriting: staff edit what a business page says, through the backend's staff_update_business.
// Email, GST number and the legal owner name are refused by the backend; the page link is not offered at all.

export const PRICE_TYPES = ["fixed", "starting_from", "on_request"] as const;
export type PriceType = (typeof PRICE_TYPES)[number];

// The backend's limits() numbers; the editor checks them before sending.
export const COPY_LIMITS = { name: 80, tagline: 60, description: 750, itemName: 80, serviceNote: 200, services: 5, products: 5, ownerName: 100, social: 300, address: 200, holidayNote: 80 } as const;

const time = z.string().regex(/^\d{2}:\d{2}$/).nullable();

export const copyServiceSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
  note: z.string(),
  priceType: z.enum(PRICE_TYPES),
  price: z.number().nullable(),
});
export type CopyService = z.infer<typeof copyServiceSchema>;

export const copyProductSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
  price: z.number().nullable(),
  inStock: z.boolean(),
});
export type CopyProduct = z.infer<typeof copyProductSchema>;

// One row per day and shift (1 = Monday), as the backend stores opening_hours.
export const copyHoursSchema = z.object({ day: z.number().int().min(1).max(7), shift: z.number().int().min(1).max(2), open: z.boolean(), opensAt: time, closesAt: time });
export type CopyHours = z.infer<typeof copyHoursSchema>;

export const copyHolidaySchema = z.object({ date: z.string(), closed: z.boolean(), opensAt: time, closesAt: time, note: z.string() });
export type CopyHoliday = z.infer<typeof copyHolidaySchema>;

export const copyBusinessSchema = z.object({
  id: z.string(),
  slug: z.string().nullable(),
  status: z.string().nullable(),
  closed: z.boolean(),
  sellsProducts: z.boolean(),
  offersServices: z.boolean(),
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  establishedYear: z.string(),
  socialUrl: z.string(),
  addressLine1: z.string(),
  area: z.string(),
  city: z.string(),
  state: z.string(),
  pinCode: z.string(),
  latitude: z.string(),
  longitude: z.string(),
  hideExactAddress: z.boolean(),
  phone: z.string(),
  whatsapp: z.string(),
  whatsappSameAsPhone: z.boolean(),
  ownerPublicName: z.string(),
  services: z.array(copyServiceSchema),
  products: z.array(copyProductSchema),
  hours: z.array(copyHoursSchema),
  holidays: z.array(copyHolidaySchema),
});
export type CopyBusiness = z.infer<typeof copyBusinessSchema>;

// Only these keys may reach the backend; anything else is a bug in the editor.
export const COPY_FIELDS = [
  "business_name",
  "tagline",
  "description",
  "established_year",
  "social_media_url",
  "opening_schedule",
  "address_line1",
  "area",
  "city",
  "state",
  "pin_code",
  "latitude",
  "longitude",
  "hide_exact_address",
  "primary_phone",
  "whatsapp_number",
  "whatsapp_same_as_primary",
  "owner_public_name",
  "services",
  "products",
  "opening_hours",
  "holiday_hours",
] as const;

export const copySaveSchema = z.object({
  reason: reasonSchema,
  changes: z
    .record(z.string(), z.unknown())
    .refine((c) => Object.keys(c).length > 0, "Nothing has changed yet.")
    .refine((c) => Object.keys(c).every((k) => (COPY_FIELDS as readonly string[]).includes(k)), "One of the fields can't be changed here."),
});
export type CopySaveRequest = z.infer<typeof copySaveSchema>;

export const copySaveResultSchema = z.object({ changed: z.array(z.string()) });

const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());
const numberOrNull = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// "98765 43210" or "+91 98765 43210" -> "+919876543210", the form the backend stores; anything else is sent as typed.
export function toStoredPhone(v: string): string | null {
  const digits = v.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return v.trim();
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// The changes in the backend's p_changes shape: only what differs, lists as change / delete / add items.
export function buildChanges(before: CopyBusiness, after: CopyBusiness): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  const text = (key: string, a: string, b: string, required = false) => {
    if (a.trim() === b.trim()) return;
    c[key] = required ? b.trim() : blankToNull(b);
  };
  text("business_name", before.name, after.name, true);
  text("tagline", before.tagline, after.tagline);
  text("description", before.description, after.description);
  text("social_media_url", before.socialUrl, after.socialUrl);
  text("address_line1", before.addressLine1, after.addressLine1);
  text("area", before.area, after.area);
  text("city", before.city, after.city);
  text("state", before.state, after.state);
  text("pin_code", before.pinCode, after.pinCode);
  text("owner_public_name", before.ownerPublicName, after.ownerPublicName);
  if (before.establishedYear.trim() !== after.establishedYear.trim()) c.established_year = numberOrNull(after.establishedYear);
  if (before.latitude.trim() !== after.latitude.trim()) c.latitude = numberOrNull(after.latitude);
  if (before.longitude.trim() !== after.longitude.trim()) c.longitude = numberOrNull(after.longitude);
  if (before.hideExactAddress !== after.hideExactAddress) c.hide_exact_address = after.hideExactAddress;
  if (toStoredPhone(before.phone) !== toStoredPhone(after.phone)) c.primary_phone = toStoredPhone(after.phone);
  if (before.whatsappSameAsPhone !== after.whatsappSameAsPhone) c.whatsapp_same_as_primary = after.whatsappSameAsPhone;
  if (!after.whatsappSameAsPhone && toStoredPhone(before.whatsapp) !== toStoredPhone(after.whatsapp)) c.whatsapp_number = toStoredPhone(after.whatsapp);

  const services: Record<string, unknown>[] = [];
  const keptServices = new Set(after.services.map((s) => s.id).filter(Boolean));
  for (const s of before.services) if (s.id && !keptServices.has(s.id)) services.push({ id: s.id, delete: true });
  after.services.forEach((s, i) => {
    const price = s.priceType === "on_request" ? null : s.price;
    const row = { name: s.name.trim(), short_description: blankToNull(s.note), price_type: s.priceType, price, sort_order: i };
    const old = before.services.find((o) => o.id && o.id === s.id);
    if (!old) return services.push(row);
    const oldIndex = before.services.indexOf(old);
    const oldRow = { name: old.name.trim(), short_description: blankToNull(old.note), price_type: old.priceType, price: old.priceType === "on_request" ? null : old.price, sort_order: oldIndex };
    const diff = Object.fromEntries(Object.entries(row).filter(([k, v]) => !same(v, oldRow[k as keyof typeof oldRow])));
    if (Object.keys(diff).length > 0) services.push({ id: s.id, ...diff });
  });
  if (services.length > 0) c.services = services;

  const products: Record<string, unknown>[] = [];
  const keptProducts = new Set(after.products.map((p) => p.id).filter(Boolean));
  for (const p of before.products) if (p.id && !keptProducts.has(p.id)) products.push({ id: p.id, delete: true });
  after.products.forEach((p, i) => {
    const row = { name: p.name.trim(), price: p.price, in_stock: p.inStock, sort_order: i };
    const old = before.products.find((o) => o.id && o.id === p.id);
    if (!old) return products.push(row);
    const oldRow = { name: old.name.trim(), price: old.price, in_stock: old.inStock, sort_order: before.products.indexOf(old) };
    const diff = Object.fromEntries(Object.entries(row).filter(([k, v]) => !same(v, oldRow[k as keyof typeof oldRow])));
    if (Object.keys(diff).length > 0) products.push({ id: p.id, ...diff });
  });
  if (products.length > 0) c.products = products;

  // The backend replaces the whole week, so the full set goes as "custom": days only, with the same stand-in times the app and website save.
  if (!same(before.hours, after.hours)) {
    c.opening_hours = after.hours.map((h) => ({ day_of_week: h.day, shift_no: h.shift, is_open: h.open, opens_at: h.open ? "09:00" : null, closes_at: h.open ? "20:00" : null }));
    c.opening_schedule = "custom";
  }
  if (!same(before.holidays, after.holidays)) {
    c.holiday_hours = after.holidays
      .filter((h) => h.date)
      .map((h) => ({ date: h.date, is_closed: h.closed, opens_at: h.closed ? null : h.opensAt, closes_at: h.closed ? null : h.closesAt, note: blankToNull(h.note) }));
  }
  return c;
}

// Problems the editor shows before anything is sent; keys match the field names on screen.
export function copyProblems(b: CopyBusiness, before: CopyBusiness = b): Record<string, string> {
  const e: Record<string, string> = {};
  const L = COPY_LIMITS;
  if (!b.name.trim()) e.name = "Enter the business name.";
  else if (b.name.trim().length > L.name) e.name = `Keep it under ${L.name} characters.`;
  if (b.tagline.trim().length > L.tagline) e.tagline = `Keep it under ${L.tagline} characters.`;
  if (b.description.trim().length > L.description) e.description = `Keep it under ${L.description} characters.`;
  if (b.establishedYear.trim() && !/^(19|20)\d{2}$/.test(b.establishedYear.trim())) e.establishedYear = "Enter a year like 2018.";
  if (b.pinCode.trim() && !/^\d{6}$/.test(b.pinCode.trim())) e.pinCode = "A PIN code has 6 digits.";
  if (b.latitude.trim() && !(Math.abs(Number(b.latitude)) <= 90)) e.latitude = "Latitude is between -90 and 90.";
  if (b.longitude.trim() && !(Math.abs(Number(b.longitude)) <= 180)) e.longitude = "Longitude is between -180 and 180.";
  if (b.phone.trim() && b.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a 10-digit phone number.";
  if (!b.whatsappSameAsPhone && b.whatsapp.trim() && b.whatsapp.replace(/\D/g, "").length < 10) e.whatsapp = "Enter a 10-digit WhatsApp number.";
  if (b.ownerPublicName.trim().length > L.ownerName) e.ownerPublicName = `Keep it under ${L.ownerName} characters.`;
  if (b.services.length > L.services) e.services = `At most ${L.services} services.`;
  if (b.products.length > L.products) e.products = `At most ${L.products} products.`;
  b.services.forEach((s, i) => {
    if (!s.name.trim()) e[`services.${i}.name`] = "Enter the service name.";
    else if (s.name.trim().length > L.itemName) e[`services.${i}.name`] = `Keep it under ${L.itemName} characters.`;
    if (s.note.trim().length > L.serviceNote) e[`services.${i}.note`] = `Keep it under ${L.serviceNote} characters.`;
    if (s.priceType !== "on_request" && (s.price === null || s.price < 0)) e[`services.${i}.price`] = "Enter a price, or choose On request.";
  });
  b.products.forEach((p, i) => {
    if (!p.name.trim()) e[`products.${i}.name`] = "Enter the product name.";
    else if (p.name.trim().length > L.itemName) e[`products.${i}.name`] = `Keep it under ${L.itemName} characters.`;
    if (p.price !== null && p.price < 0) e[`products.${i}.price`] = "The price can't be negative.";
  });
  if (!same(before.hours, b.hours) && !b.hours.some((h) => h.open)) e.hours = "Choose at least one open day.";
  b.holidays.forEach((h, i) => {
    if (!h.date) e[`holidays.${i}`] = "Pick a date.";
    else if (!h.closed && (!h.opensAt || !h.closesAt)) e[`holidays.${i}`] = "Set both times, or mark it closed.";
  });
  return e;
}
