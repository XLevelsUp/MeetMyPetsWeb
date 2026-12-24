// Choice lists for the register forms. Codes match the backend lookups (business-backend.md §3.1); ids are resolved when saving is wired.

export const CATEGORIES = [
  { code: "veterinary", name: "Veterinary clinic", licence: "Vet council registration" },
  { code: "grooming", name: "Grooming", licence: null },
  { code: "training", name: "Training", licence: null },
  { code: "boarding_daycare", name: "Boarding and daycare", licence: null },
  { code: "pet_store", name: "Pet store", licence: null },
  { code: "pet_food", name: "Pet food", licence: null },
  { code: "pet_pharmacy", name: "Pet pharmacy", licence: null },
  { code: "breeder", name: "Breeder", licence: "Breeder licence" },
  { code: "adoption_rescue", name: "Adoption and rescue", licence: "NGO certificate" },
  { code: "accessories_toys", name: "Accessories and toys", licence: null },
  { code: "pet_photography", name: "Pet photography", licence: null },
  { code: "pet_transport", name: "Pet transport", licence: null },
  { code: "aquarium_fish", name: "Aquarium and fish", licence: null },
  { code: "cremation_memorial", name: "Cremation and memorial", licence: null },
  { code: "other", name: "Other", licence: null },
] as const;
export type CategoryCode = (typeof CATEGORIES)[number]["code"];

export const PET_TYPES = [
  { code: "dogs", name: "Dogs", icon: "🐶" },
  { code: "cats", name: "Cats", icon: "🐱" },
  { code: "birds", name: "Birds", icon: "🐦" },
  { code: "fish", name: "Fish", icon: "🐟" },
  { code: "small_animals", name: "Small animals", icon: "🐹" },
  { code: "exotic", name: "Exotic pets", icon: "🦎" },
] as const;

export const PRODUCT_CATEGORIES = [
  { code: "food", name: "Food" },
  { code: "treats", name: "Treats" },
  { code: "toys", name: "Toys" },
  { code: "accessories", name: "Accessories" },
  { code: "medicines", name: "Medicines" },
  { code: "grooming_supplies", name: "Grooming supplies" },
  { code: "aquarium", name: "Aquarium supplies" },
  { code: "other", name: "Other" },
] as const;

export const BUSINESS_MODELS = [
  { code: "products", name: "Products", hint: "You sell pet products" },
  { code: "services", name: "Services", hint: "You offer pet services" },
  { code: "both", name: "Both", hint: "You sell products and offer services" },
] as const;
export type BusinessModel = (typeof BUSINESS_MODELS)[number]["code"];

export const FULFILMENT_MODES = [
  { code: "in_store_pickup", name: "Pickup from my store" },
  { code: "local_delivery", name: "Local delivery" },
  { code: "ship_india", name: "Shipping across India" },
] as const;

export const SERVICE_MODES = [
  { code: "at_location", name: "At my shop or clinic", hint: "Customers come to you" },
  { code: "home_visit", name: "At the customer's home", hint: "You go to them" },
  { code: "online", name: "Online", hint: "Video or phone call" },
] as const;

export const BOOKING_MODES = [
  { code: "walk_in", name: "Walk-in" },
  { code: "appointment", name: "Appointment" },
  { code: "call_whatsapp", name: "Call or WhatsApp" },
] as const;

export const LOCATION_TYPES = [
  { code: "physical_store", name: "Shop or clinic", hint: "Customers visit you" },
  { code: "home_based", name: "Home-based", hint: "You work from home" },
  { code: "mobile_service", name: "Mobile service", hint: "You travel to customers" },
  { code: "online_only", name: "Online only", hint: "No physical address" },
] as const;

export const PRICE_TYPES = [
  { code: "fixed", name: "Fixed price" },
  { code: "starting_from", name: "Starting from" },
  { code: "on_request", name: "On request" },
] as const;
export type PriceType = (typeof PRICE_TYPES)[number]["code"];

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

// The owner's page colours until they pick their own (businesses.brand_primary_color / brand_secondary_color).
export const DEFAULT_PRIMARY_COLOUR = "#4056F4";
export const DEFAULT_SECONDARY_COLOUR = "#EEF0FF";

// Website address rules, same as the database (business._slug_problem): 3–60 lowercase letters, digits, single hyphens.
export const SLUG_MIN = 3;
export const SLUG_MAX = 60;

// Names the database refuses as a website address (copy of the list in business._slug_problem).
export const RESERVED_SLUGS = new Set([
  "register", "signup", "sign-up", "login", "log-in", "signin", "sign-in", "logout", "auth", "callback", "oauth", "verify",
  "reset-password", "forgot-password", "account", "accounts", "admin", "staff", "dashboard", "settings", "api", "app", "www",
  "mail", "help", "support", "contact", "about", "terms", "privacy", "legal", "blog", "search", "explore", "nearby", "business",
  "businesses", "petspot", "petspots", "meetmypets", "meet-my-pets", "static", "assets", "public", "images", "media",
  "favicon-ico", "robots-txt", "sitemap", "sitemap-xml", "new", "edit", "null", "undefined",
]);

// One-tap service ideas for the chosen categories; owners still set their own prices.
export const SERVICE_SUGGESTIONS: Partial<Record<CategoryCode, string[]>> = {
  grooming: ["Full groom", "Bath and dry", "Haircut", "Nail trim"],
  veterinary: ["Consultation", "Vaccination", "Deworming", "Health check-up"],
  training: ["Basic obedience", "Puppy training", "Behaviour training"],
  boarding_daycare: ["Day care", "Overnight boarding"],
  pet_photography: ["Pet photo shoot"],
  pet_transport: ["Pet taxi"],
  breeder: ["Puppy booking"],
  adoption_rescue: ["Adoption"],
  cremation_memorial: ["Cremation"],
};

// The Opening Hours dropdown (business.businesses.opening_schedule), matching what the app saves for each choice (backend reply
// 2026-12-22). `days` (Mon..Sun) fixes the open days and `times` what is saved for them; only Custom lets the owner pick the days.
export type OpeningSchedule = { code: string; name: string; hint: string; days?: readonly number[]; allDay?: boolean; times?: readonly [string, string] };
const ALL = [1, 1, 1, 1, 1, 1, 1] as const;
export const OPENING_SCHEDULES: readonly OpeningSchedule[] = [
  { code: "every_day", name: "Every Day", hint: "Monday to Sunday", days: ALL },
  { code: "open_24_7", name: "Open 24/7", hint: "All day, every day", days: ALL, allDay: true },
  { code: "weekdays", name: "Weekdays", hint: "Monday to Friday", days: [1, 1, 1, 1, 1, 0, 0] },
  { code: "weekends", name: "Weekends", hint: "Saturday and Sunday", days: [0, 0, 0, 0, 0, 1, 1] },
  { code: "mon_sat", name: "Mon–Sat", hint: "Monday to Saturday", days: [1, 1, 1, 1, 1, 1, 0] },
  { code: "tue_sun", name: "Tue–Sun", hint: "Tuesday to Sunday", days: [0, 1, 1, 1, 1, 1, 1] },
  { code: "mondays", name: "Mondays", hint: "Every Monday", days: [1, 0, 0, 0, 0, 0, 0] },
  { code: "tuesdays", name: "Tuesdays", hint: "Every Tuesday", days: [0, 1, 0, 0, 0, 0, 0] },
  { code: "wednesdays", name: "Wednesdays", hint: "Every Wednesday", days: [0, 0, 1, 0, 0, 0, 0] },
  { code: "thursdays", name: "Thursdays", hint: "Every Thursday", days: [0, 0, 0, 1, 0, 0, 0] },
  { code: "fridays", name: "Fridays", hint: "Every Friday", days: [0, 0, 0, 0, 1, 0, 0] },
  { code: "saturdays", name: "Saturdays", hint: "Every Saturday", days: [0, 0, 0, 0, 0, 1, 0] },
  { code: "sundays", name: "Sundays", hint: "Every Sunday", days: [0, 0, 0, 0, 0, 0, 1] },
  { code: "alternate_days", name: "Alternate Days", hint: "Monday, Wednesday, Friday and Sunday", days: [1, 0, 1, 0, 1, 0, 1], times: ["09:00", "20:00"] },
  { code: "mon_wed_fri", name: "Mon, Wed, Fri", hint: "Monday, Wednesday and Friday", days: [1, 0, 1, 0, 1, 0, 0] },
  { code: "tue_thu_sat", name: "Tue, Thu, Sat", hint: "Tuesday, Thursday and Saturday", days: [0, 1, 0, 1, 0, 1, 0] },
  { code: "mornings", name: "Mornings", hint: "Every day, 6 AM to 12 PM", days: ALL, times: ["06:00", "12:00"] },
  { code: "evenings", name: "Evenings", hint: "Every day, 4 PM to 10 PM", days: ALL, times: ["16:00", "22:00"] },
  { code: "by_appointment", name: "By Appointment", hint: "Advance booking required", days: ALL, times: ["09:00", "20:00"] },
  { code: "custom", name: "Custom Schedule", hint: "Choose the days you're open" },
];

// Backend limits (business-backend.md §3.2, §4, §7). These are the built-in values; loadLimits() replaces the plan ones with the server's.
export const LIMITS = {
  nameMax: 80,
  // Matches business.submit_for_review: required, at most 750 characters, no minimum.
  descriptionMax: 750,
  taglineMax: 60,
  serviceNameMax: 80,
  serviceNoteMax: 200,
  // Free plan: 5 services and 5 products (a business offering both gets 10 in all); paid plans will raise these.
  servicesMax: 5,
  productsMax: 5,
  galleryMax: 5,
  shortTextMax: 60,
  addressMax: 200,
  urlMax: 300,
  kmMax: 500,
  priceMax: 1_000_000,
  fileMaxBytes: 10 * 1024 * 1024,
  // Gallery videos: the business-media bucket's own limit (50 MB), the same the app uses.
  videoMaxBytes: 50 * 1024 * 1024,
  passwordMin: 8,
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const DOCUMENT_TYPES = ["image/jpeg", "application/pdf"] as const;
