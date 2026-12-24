import { LIMITS } from "@/lib/register/options";
import { browserClient } from "@/lib/supabase/browser";

// The backend's names for its limits, and the form's matching ones.
const FROM_BACKEND = {
  business_name: "nameMax",
  tagline: "taglineMax",
  description: "descriptionMax",
  item_name: "serviceNameMax",
  service_note: "serviceNoteMax",
  services: "servicesMax",
  products: "productsMax",
  gallery_photos: "galleryMax",
} as const;

// Reads business.limits() so the form always matches the server (plans will change these there); keeps the built-in numbers on any failure.
export async function loadLimits(): Promise<boolean> {
  try {
    const { data, error } = await browserClient().schema("business").rpc("limits");
    if (error || !data || typeof data !== "object") return false;
    const values = ((data as { limits?: unknown }).limits ?? data) as Record<string, unknown>;
    let changed = false;
    for (const [name, key] of Object.entries(FROM_BACKEND)) {
      const value = Number(values[name]);
      if (Number.isInteger(value) && value > 0 && LIMITS[key] !== value) {
        LIMITS[key] = value;
        changed = true;
      }
    }
    return changed;
  } catch {
    return false;
  }
}
