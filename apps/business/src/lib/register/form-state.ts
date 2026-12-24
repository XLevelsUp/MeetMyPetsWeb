import {
  CATEGORIES,
  DEFAULT_PRIMARY_COLOUR,
  DEFAULT_SECONDARY_COLOUR,
  LIMITS,
  OPENING_SCHEDULES,
  RESERVED_SLUGS,
  SLUG_MAX,
  SLUG_MIN,
  type BusinessModel,
  type CategoryCode,
  type PriceType,
} from "./options";
import type { RowPhoto } from "./row-photos";

// Form 1 (4 steps) + optional details, and the checks behind Next and Submit (mirrors business.submit_for_review, §4).

export type DayHours = { open: boolean; allDay: boolean; opensAt: string; closesAt: string; secondShift: boolean; opens2: string; closes2: string };
export type ServiceRow = { name: string; note: string; priceType: PriceType; price: string } & RowPhoto;
export type ProductRow = { name: string; price: string; inStock: boolean } & RowPhoto;
export type HolidayRow = { date: string; closed: boolean; opensAt: string; closesAt: string; note: string };

export type FormOne = {
  businessModel: BusinessModel | "";
  categories: CategoryCode[];
  otherCategory: string;
  primaryCategory: CategoryCode | "";
  businessName: string;
  slug: string;
  slugEdited: boolean;
  description: string;
  petTypes: string[];
  allPets: boolean;
  primaryColour: string;
  secondaryColour: string;
  fulfilmentModes: string[];
  deliveryRadiusKm: string;
  productCategories: string[];
  otherProductCategory: string;
  serviceModes: string[];
  serviceAreaKm: string;
  services: ServiceRow[];
  locationTypes: string[];
  addressLine1: string;
  area: string;
  city: string;
  state: string;
  pinCode: string;
  latitude: number | null;
  longitude: number | null;
  hours: DayHours[];
  // business.businesses.opening_schedule; "custom" means the days below are set one by one.
  openingSchedule: string;
  phone: string;
  whatsappSameAsPhone: boolean;
  whatsapp: string;
  businessEmail: string;
  emailVerified: boolean;
  ownerName: string;
  // The name other app users see (identity.accounts.display_name), set at sign-up; follows the first name until edited.
  displayName: string;
  displayNameEdited: boolean;
  gstNumber: string;
  noGst: boolean;
  // Set once the draft is saved: the database row, and where the uploaded logo, cover and main photo live in business-media.
  businessId: string | null;
  logoPath: string | null;
  coverPath: string | null;
  heroPath: string | null;
};

// Files can't be kept across a page reload, so they live apart from the text fields.
export type FormFiles = {
  logo: File | null;
  cover: File | null;
  hero: File | null;
  storefrontPhoto: File | null;
  idProof: File | null;
  licence: File | null;
  businessProof: File | null;
};

// A gallery photo: `id` once saved; `status` is the backend's check (only "approved" ones reach visitors).
export type GalleryPhoto = { id?: string | null; status?: string | null; photoPath?: string | null; photoKey?: string };

export type Optional = {
  tagline: string;
  establishedYear: string;
  socialUrl: string;
  bookingModes: string[];
  topBrands: string;
  products: ProductRow[];
  holidays: HolidayRow[];
  gallery: GalleryPhoto[];
  hideExactAddress: boolean;
  emergency: boolean;
};

const day = (open: boolean): DayHours => ({ open, allDay: false, opensAt: "09:00", closesAt: "20:00", secondShift: false, opens2: "16:00", closes2: "20:00" });

export function emptyFormOne(): FormOne {
  return {
    businessModel: "",
    categories: [],
    otherCategory: "",
    primaryCategory: "",
    businessName: "",
    slug: "",
    slugEdited: false,
    description: "",
    petTypes: [],
    allPets: false,
    primaryColour: DEFAULT_PRIMARY_COLOUR,
    secondaryColour: DEFAULT_SECONDARY_COLOUR,
    fulfilmentModes: [],
    deliveryRadiusKm: "",
    productCategories: [],
    otherProductCategory: "",
    serviceModes: [],
    serviceAreaKm: "",
    services: [{ name: "", note: "", priceType: "fixed", price: "" }],
    // Smart default: most pet businesses have a place customers visit; one tap changes it.
    locationTypes: ["physical_store"],
    addressLine1: "",
    area: "",
    city: "",
    state: "",
    pinCode: "",
    latitude: null,
    longitude: null,
    hours: [day(true), day(true), day(true), day(true), day(true), day(true), day(false)],
    openingSchedule: "mon_sat",
    phone: "",
    whatsappSameAsPhone: true,
    whatsapp: "",
    businessEmail: "",
    emailVerified: false,
    ownerName: "",
    displayName: "",
    displayNameEdited: false,
    gstNumber: "",
    noGst: false,
    businessId: null,
    logoPath: null,
    coverPath: null,
    heroPath: null,
  };
}

export const emptyFiles = (): FormFiles => ({ logo: null, cover: null, hero: null, storefrontPhoto: null, idProof: null, licence: null, businessProof: null });

export function emptyOptional(): Optional {
  return {
    tagline: "",
    establishedYear: "",
    socialUrl: "",
    bookingModes: [],
    topBrands: "",
    products: [],
    holidays: [],
    gallery: [],
    hideExactAddress: false,
    emergency: false,
  };
}

const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function to12h(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Fills the seven days the way the app does. Nobody types times: Mornings and Evenings have their own, the rest get a stand-in 9 AM – 8 PM.
export function applySchedule(code: string, hours: DayHours[]): DayHours[] {
  const s = OPENING_SCHEDULES.find((x) => x.code === code);
  return hours.map((h, i) => {
    const base = day(s?.days ? s.days[i] === 1 : h.open);
    return { ...base, allDay: Boolean(s?.allDay), opensAt: s?.times?.[0] ?? base.opensAt, closesAt: s?.times?.[1] ?? base.closesAt };
  });
}

// Older saves have no option: the closest fixed one if the days and times match it, otherwise custom.
export function scheduleFromHours(hours: DayHours[]): string {
  const open = hours.filter((h) => h.open);
  const same = open.every((h) => h.allDay === open[0]?.allDay && h.opensAt === open[0]?.opensAt && h.closesAt === open[0]?.closesAt && !h.secondShift);
  if (!open.length || !same) return "custom";
  const match = OPENING_SCHEDULES.find((s) => s.days && Boolean(s.allDay) === open[0].allDay && s.days.every((d, i) => (d === 1) === hours[i].open));
  return match?.code ?? "custom";
}

// The page's opening-hours text: the open days only for Custom ("Sun, Mon, Wed"), the choice's own words otherwise.
export function openingText(code: string, hours: DayHours[]): string {
  if (code !== "custom") return OPENING_SCHEDULES.find((s) => s.code === code)?.hint ?? "";
  if (hours.every((h) => h.open)) return "Every day";
  return [6, 0, 1, 2, 3, 4, 5].filter((i) => hours[i]?.open).map((i) => DAY_SHORT[i]).join(", ");
}

// The product list's checks; the Products step requires at least one, the extra details do not.
export function validateProducts(products: Optional["products"], required = false): Errors {
  const e: Errors = {};
  // Businesses that sell products list at least one, as with services.
  if (required && !products.some((p) => p.name.trim())) e.products = "Add at least one product.";
  const o = { products };
  if (o.products.length > LIMITS.productsMax) e.products = `Add up to ${LIMITS.productsMax} products.`;
  o.products.forEach((p, i) => {
    if (!p.name.trim()) e[`products.${i}.name`] = "Enter a product name.";
    if (p.price.trim() && !validPrice(p.price)) e[`products.${i}.price`] = "Enter a valid price.";
  });
  return e;
}

export const sellsProducts =(m: FormOne["businessModel"]) => m === "products" || m === "both";
export const offersServices = (m: FormOne["businessModel"]) => m === "services" || m === "both";
export const isOnlineOnly = (f: FormOne) => f.locationTypes.includes("online_only");
export const hasShop = (f: FormOne) => f.locationTypes.includes("physical_store");
export const licencesNeeded = (f: FormOne) => CATEGORIES.filter((c) => c.licence && f.categories.includes(c.code));
export const isVet = (f: FormOne) => f.categories.includes("veterinary");

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_RE = /^[1-9][0-9]{5}$/;
// An Indian mobile or landline: 10 digits, optionally after +91, 91 or 0; spaces and hyphens are ignored.
export function phoneDigits(v: string): string | null {
  const d = v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
  return /^[1-9]\d{9}$/.test(d) ? d : null;
}
const GST_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const positive = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= LIMITS.kmMax;
const validPrice = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= LIMITS.priceMax;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SLUG_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

// "Happy Paws Grooming!" -> "happy-paws-grooming": the suggestion the owner can edit.
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+/, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}

export function slugIssue(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters for your website address.`;
  if (slug.length > SLUG_MAX) return `Keep your website address to ${SLUG_MAX} characters.`;
  if (!SLUG_RE.test(slug)) return "Use lowercase letters, numbers and single hyphens, starting with a letter.";
  if (RESERVED_SLUGS.has(slug)) return "This name is kept for MeetMyPets. Try adding your area, like happy-paws-chennai.";
  return null;
}

export type Errors = Record<string, string>;
// Before the form: the owner's name, the business phone and a verified email (the start pop-up).
export function validateStart(f: FormOne): Errors {
  const e: Errors = {};
  if (!f.ownerName.trim()) e.ownerName = "Enter the owner's full name.";
  if (!phoneDigits(f.phone)) e.phone = "Enter a phone number with 10 digits.";
  if (!EMAIL_RE.test(f.businessEmail.trim())) e.businessEmail = "Enter your email, like hello@yourbusiness.in.";
  else if (!f.emailVerified) e.businessEmail = "Verify your email to continue.";
  return e;
}

// Form 1 in 6 short steps: 1 business, 2 brand, 3 offer, 4 location & contact, 5 hours, 6 verification.
export type StepId = 1 | 2 | 3 | 4 | 5 | 6;
export const STEP_IDS: StepId[] = [1, 2, 3, 4, 5, 6];

// One step's checks: field path -> how to fix it (guidelines §11: explain, never blame).
export function validateStep(step: StepId, f: FormOne): Errors {
  const e: Errors = {};

  if (step === 1) {
    if (!f.businessModel) e.businessModel = "Choose what your business offers.";
    if (f.categories.length === 0) e.categories = "Choose at least one category.";
    if (f.categories.includes("other") && !f.otherCategory.trim()) e.otherCategory = "Tell us your other category.";
    if (!f.primaryCategory) e.primaryCategory = "Choose your main category.";
    else if (!f.categories.includes(f.primaryCategory)) e.primaryCategory = "Your main category must be one of the categories you chose.";
    if (!f.businessName.trim()) e.businessName = "Enter your business name.";
    const slugProblem = slugIssue(f.slug);
    if (slugProblem) e.slug = slugProblem;
    const n = f.description.trim().length;
    if (n === 0) e.description = "Write a few words about your business.";
    else if (n > LIMITS.descriptionMax) e.description = `Keep it to ${LIMITS.descriptionMax} characters. You have ${n}.`;
  }

  if (step === 2) {
    if (!HEX_RE.test(f.primaryColour)) e.primaryColour = "Choose a primary colour.";
    if (!HEX_RE.test(f.secondaryColour)) e.secondaryColour = "Choose a secondary colour.";
  }

  if (step === 3) {
    if (sellsProducts(f.businessModel)) {
      if (f.fulfilmentModes.length === 0) e.fulfilmentModes = "Choose how customers get your products.";
      if (f.fulfilmentModes.includes("local_delivery") && !positive(f.deliveryRadiusKm)) e.deliveryRadiusKm = `Enter how far you deliver, up to ${LIMITS.kmMax} km.`;
      if (f.productCategories.length === 0) e.productCategories = "Choose at least one product category.";
      if (f.productCategories.includes("other") && !f.otherProductCategory.trim()) e.otherProductCategory = "Tell us your other product category.";
    }
    if (offersServices(f.businessModel)) {
      if (f.serviceModes.length === 0) e.serviceModes = "Choose where your services happen.";
      if (f.serviceModes.includes("home_visit") && !positive(f.serviceAreaKm)) e.serviceAreaKm = `Enter how far you'll travel to a customer's home, up to ${LIMITS.kmMax} km.`;
      if (!f.services.some((s) => s.name.trim())) e.services = "Add at least one service.";
      else if (f.services.filter((s) => s.name.trim()).length > LIMITS.servicesMax) e.services = `Add up to ${LIMITS.servicesMax} services.`;
      f.services.forEach((s, i) => {
        if (!s.name.trim()) return;
        if (s.priceType !== "on_request" && !validPrice(s.price)) e[`services.${i}.price`] = "Enter a valid price, or choose On request.";
      });
    }
  }

  if (step === 4) {
    if (f.locationTypes.length === 0) e.locationTypes = "Choose your type of location.";
    else if (isOnlineOnly(f) && f.locationTypes.length > 1) e.locationTypes = "Online only can't be combined with other location types.";
    if (isOnlineOnly(f)) {
      if (!f.city.trim() && !f.pinCode.trim()) e.city = "Enter your city or PIN code.";
      if (f.pinCode.trim() && !PIN_RE.test(f.pinCode.trim())) e.pinCode = "Enter a 6-digit PIN code.";
    } else if (f.locationTypes.length > 0) {
      if (!f.addressLine1.trim()) e.addressLine1 = "Enter your street address.";
      if (!f.city.trim()) e.city = "Enter your city.";
      if (!f.state) e.state = "Choose your state.";
      if (!PIN_RE.test(f.pinCode.trim())) e.pinCode = "Enter a 6-digit PIN code.";
      if (f.latitude === null || f.longitude === null) e.mapPin = "Place your business on the map: search the address, paste a Google Maps link, or tap the map.";
    }
    if (!f.whatsappSameAsPhone && f.whatsapp.trim() && !phoneDigits(f.whatsapp)) e.whatsapp = "Enter a WhatsApp number with 10 digits.";
  }

  if (step === 5) {
    if (!f.hours.some((h) => h.open)) e.hours = "Choose at least one day.";
  }

  if (step === 6) {
    if (!f.noGst && !GST_RE.test(f.gstNumber.trim().toUpperCase())) e.gstNumber = "Enter a valid 15-character GST number, or tick I don't have GST.";
  }

  return e;
}

export function validateOptional(o: Optional): Errors {
  const e: Errors = {};
  if (o.tagline.length > LIMITS.taglineMax) e.tagline = `Keep your tagline to ${LIMITS.taglineMax} characters.`;
  const year = Number(o.establishedYear);
  if (o.establishedYear && (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear())) {
    e.establishedYear = `Enter a year between 1900 and ${new Date().getFullYear()}.`;
  }
  if (o.socialUrl.trim() && !/^https?:\/\/\S+\.\S+/.test(o.socialUrl.trim())) e.socialUrl = "Enter a full link starting with https://";
  Object.assign(e, validateProducts(o.products));
  o.holidays.forEach((h, i) => {
    if (!h.date) e[`holidays.${i}`] = "Choose a date.";
    else if (!h.closed && (!h.opensAt || !h.closesAt || h.closesAt <= h.opensAt)) e[`holidays.${i}`] = "Closing time must be after opening time.";
  });
  return e;
}

// Page images: JPEG/PNG/WebP up to 10 MB (business-media refuses HEIC).
export function imageProblem(file: File): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Choose a JPEG, PNG or WebP image. iPhone HEIC photos need converting first.";
  if (file.size > LIMITS.fileMaxBytes) return "Choose an image under 10 MB.";
  return null;
}

// Gallery items: a photo as above (10 MB), or a video the app can also show (50 MB, the storage limit).
export const GALLERY_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export function galleryProblem(file: File): string | null {
  if (!file.type.startsWith("video/")) return imageProblem(file);
  if (!GALLERY_VIDEO_TYPES.includes(file.type)) return "Choose an MP4, MOV or WebM video.";
  if (file.size > LIMITS.videoMaxBytes) return "Choose a video under 50 MB.";
  return null;
}

// Verification documents: JPEG or PDF up to 10 MB (the server refuses other types).
export function documentProblem(file: File): string | null {
  if (!["image/jpeg", "application/pdf"].includes(file.type)) return "Upload a JPEG photo or a PDF.";
  if (file.size > LIMITS.fileMaxBytes) return "Choose a file under 10 MB.";
  return null;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Text on the owner's colour: white or Spots ink, whichever reads better.
export const textOn = (hex: string): "#ffffff" | "#212738" => (contrast(hex, "#ffffff") >= contrast(hex, "#212738") ? "#ffffff" : "#212738");

// The owner's colour as link/text on the dark canvas: lightened step by step until it reaches 4.5:1 on #293247 cards.
export function readableOnDark(hex: string): string {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let out = hex;
  for (let i = 0; i < 20 && contrast(out, "#293247") < 4.5; i++) {
    [r, g, b] = [r, g, b].map((c) => Math.round(c + (255 - c) * 0.15));
    out = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  }
  return out;
}

// The owner's colour used as link/text on a light page: darkened step by step until it reaches 4.5:1 on #FFFAFA.
export function readableOnLight(hex: string): string {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let out = hex;
  for (let i = 0; i < 20 && contrast(out, "#fffafa") < 4.5; i++) {
    [r, g, b] = [r, g, b].map((c) => Math.round(c * 0.88));
    out = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  }
  return out;
}
