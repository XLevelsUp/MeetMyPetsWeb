import {
  CATEGORIES,
  DEFAULT_PRIMARY_COLOUR,
  DEFAULT_SECONDARY_COLOUR,
  LIMITS,
  RESERVED_SLUGS,
  SLUG_MAX,
  SLUG_MIN,
  type BusinessModel,
  type CategoryCode,
  type PriceType,
} from "./options";

// Form 1 (4 steps) + optional details, and the checks behind Next and Submit (mirrors business.submit_for_review, §4).

export type DayHours = { open: boolean; allDay: boolean; opensAt: string; closesAt: string; secondShift: boolean; opens2: string; closes2: string };
export type ServiceRow = { name: string; note: string; priceType: PriceType; price: string };
export type ProductRow = { name: string; price: string; inStock: boolean };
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
  // Set once the draft is saved: the database row, and where the uploaded logo and cover live in business-media.
  businessId: string | null;
  logoPath: string | null;
  coverPath: string | null;
};

// Files can't be kept across a page reload, so they live apart from the text fields.
export type FormFiles = {
  logo: File | null;
  cover: File | null;
  storefrontPhoto: File | null;
  idProof: File | null;
  licence: File | null;
  businessProof: File | null;
};

export type Optional = {
  tagline: string;
  establishedYear: string;
  socialUrl: string;
  bookingModes: string[];
  topBrands: string;
  products: ProductRow[];
  holidays: HolidayRow[];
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
  };
}

export const emptyFiles = (): FormFiles => ({ logo: null, cover: null, storefrontPhoto: null, idProof: null, licence: null, businessProof: null });

export function emptyOptional(): Optional {
  return {
    tagline: "",
    establishedYear: "",
    socialUrl: "",
    bookingModes: [],
    topBrands: "",
    products: [],
    holidays: [],
    hideExactAddress: false,
    emergency: false,
  };
}

const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function to12h(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function dayText(h: DayHours): string {
  if (!h.open) return "Closed";
  if (h.allDay) return "Open 24 hours";
  const first = `${to12h(h.opensAt)} – ${to12h(h.closesAt)}`;
  return h.secondShift ? `${first}, ${to12h(h.opens2)} – ${to12h(h.closes2)}` : first;
}

// Consecutive days with the same hours share a line: "Mon–Sat 9:00 AM – 8:00 PM", "Sun Closed".
export function hoursSummary(hours: DayHours[]): string[] {
  const lines: string[] = [];
  let start = 0;
  for (let i = 1; i <= hours.length; i++) {
    if (i === hours.length || dayText(hours[i]) !== dayText(hours[start])) {
      const days = i - 1 === start ? DAY_SHORT[start] : `${DAY_SHORT[start]}–${DAY_SHORT[i - 1]}`;
      lines.push(`${days}: ${dayText(hours[start])}`);
      start = i;
    }
  }
  return lines;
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
const TIME_RE = /^\d{2}:\d{2}$/;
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
    f.hours.forEach((h, i) => {
      if (!h.open || h.allDay) return;
      const bad = (a: string, b: string) => !TIME_RE.test(a) || !TIME_RE.test(b) || b <= a;
      if (bad(h.opensAt, h.closesAt) || (h.secondShift && (bad(h.opens2, h.closes2) || h.opens2 < h.closesAt))) {
        e[`hours.${i}`] = "Check the times: each closing time must be after its opening time.";
      }
    });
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
  o.products.forEach((p, i) => {
    if (!p.name.trim()) e[`products.${i}.name`] = "Enter a product name.";
    if (p.price.trim() && !validPrice(p.price)) e[`products.${i}.price`] = "Enter a valid price.";
  });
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
