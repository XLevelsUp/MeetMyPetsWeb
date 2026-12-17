import { INDIAN_STATES } from "@/lib/register/options";

// OpenStreetMap's free Nominatim search: India only, a few results, run only when the owner presses Search (its policy forbids type-as-you-go).
const SEARCH_URL = "https://nominatim.openstreetmap.org/search";

export type AddressMatch = {
  id: string;
  label: string;
  lat: number;
  lng: number;
  area: string;
  city: string;
  state: string;
  pinCode: string;
};

type NominatimPlace = {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: Record<string, string | undefined>;
};

const first = (address: Record<string, string | undefined>, keys: string[]) => keys.map((k) => address[k]?.trim()).find(Boolean) ?? "";

// Only a state from our own list is used, so the State dropdown always gets a valid choice.
export function matchState(raw: string): string {
  const name = raw.trim().toLowerCase();
  return INDIAN_STATES.find((s) => s.toLowerCase() === name) ?? "";
}

export function toMatch(place: NominatimPlace): AddressMatch | null {
  const lat = Number(place.lat);
  const lng = Number(place.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !place.display_name) return null;
  const a = place.address ?? {};
  const pin = first(a, ["postcode"]).replace(/\D/g, "");
  return {
    id: String(place.place_id ?? `${lat},${lng}`),
    label: place.display_name,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    area: first(a, ["suburb", "neighbourhood", "quarter", "residential", "village"]),
    // Indian cities often come back as the district (e.g. Coimbatore) with `town` holding a taluk, so the district wins over town.
    city: first(a, ["city", "state_district", "town", "municipality", "county"]).replace(/\s+district$/i, ""),
    state: matchState(first(a, ["state"])),
    pinCode: pin.length === 6 ? pin : "",
  };
}

export async function searchAddress(query: string, signal?: AbortSignal): Promise<AddressMatch[]> {
  const params = new URLSearchParams({ q: query, format: "jsonv2", addressdetails: "1", countrycodes: "in", limit: "5" });
  const res = await fetch(`${SEARCH_URL}?${params}`, { headers: { "Accept-Language": "en" }, signal });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const places = (await res.json()) as NominatimPlace[];
  return places.map(toMatch).filter((m): m is AddressMatch => m !== null);
}
