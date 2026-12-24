import type { LocationBreakdown } from "@/lib/api-contract";
import { classifyCountry, districtAt, normalizeCity, normalizeState, stateAt } from "@/lib/geo/india";
import { PLACE_OUTSIDE, PLACE_UNKNOWN, type PlaceOptions } from "@/lib/users-contract";

export type LocationAccountRow = { id: string; deleted_at: string | null };

export type LocationProfileRow = {
  account_id: string;
  country: string | null;
  state: string | null;
  city: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
};

export const TOP_CITY_LIMIT = 10;
export const DISTRICT_CITY_LIMIT = 3;

type Placement =
  | { kind: "state"; state: string; via: "coordinates"; longitude: number; latitude: number }
  | { kind: "state"; state: string; via: "text" }
  | { kind: "outside" }
  | { kind: "unknown" };

function toCoordinate(value: number | string | null): number | null {
  if (value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function place(profile: LocationProfileRow | undefined): Placement {
  if (!profile) return { kind: "unknown" };

  // The rounded helper columns may arrive as numeric strings; anything unreadable counts as no point.
  const latitude = toCoordinate(profile.latitude);
  const longitude = toCoordinate(profile.longitude);
  // 0,0 is the classic "location permission denied" default, not a real place.
  const hasCoords =
    latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0);
  if (hasCoords) {
    const fromGps = stateAt(longitude, latitude);
    if (fromGps) return { kind: "state", state: fromGps, via: "coordinates", longitude, latitude };
  }

  const country = classifyCountry(profile.country);
  if (country === "other") return { kind: "outside" };

  const fromText = normalizeState(profile.state);
  if (fromText) return { kind: "state", state: fromText, via: "text" };

  // GPS that missed every Indian state with no Indian text to override it is abroad.
  return hasCoords && country === null ? { kind: "outside" } : { kind: "unknown" };
}

/** Buckets every live account into one place; no database access, so it is testable with fixtures. */
export async function buildLocationBreakdown(
  accounts: LocationAccountRow[],
  profiles: LocationProfileRow[],
  now: Date = new Date(),
): Promise<LocationBreakdown> {
  const profileByAccount = new Map(profiles.map((p) => [p.account_id, p]));
  const live = accounts.filter((a) => a.deleted_at === null);

  const states = new Map<string, number>();
  const districts = new Map<string, { state: string; district: string; count: number; towns: Map<string, number> }>();
  const cities = new Map<string, { city: string; state: string | null; count: number }>();
  let located = 0;
  let outsideIndia = 0;
  let unknown = 0;
  let fromCoordinates = 0;
  let fromText = 0;

  for (const account of live) {
    const profile = profileByAccount.get(account.id);
    const where = place(profile);
    const city = where.kind === "outside" ? null : normalizeCity(profile?.city);

    if (where.kind === "state") {
      located++;
      if (where.via === "coordinates") {
        fromCoordinates++;
        const district = await districtAt(where.state, where.longitude, where.latitude);
        if (district) {
          const key = `${where.state}|${district}`;
          const entry = districts.get(key) ?? { state: where.state, district, count: 0, towns: new Map() };
          entry.count++;
          if (city) entry.towns.set(city, (entry.towns.get(city) ?? 0) + 1);
          districts.set(key, entry);
        }
      } else {
        fromText++;
      }
      states.set(where.state, (states.get(where.state) ?? 0) + 1);
    } else if (where.kind === "outside") {
      outsideIndia++;
    } else {
      unknown++;
    }

    // Cities are only grouped inside India, keyed by state so two same-named towns stay apart.
    if (city) {
      const state = where.kind === "state" ? where.state : null;
      const key = `${city}|${state ?? ""}`;
      const entry = cities.get(key) ?? { city, state, count: 0 };
      entry.count++;
      cities.set(key, entry);
    }
  }

  const byCount = <T extends { count: number }>(a: T, b: T) => b.count - a.count;

  return {
    generatedAt: now.toISOString(),
    totalAccounts: live.length,
    located,
    outsideIndia,
    unknown,
    fromCoordinates,
    fromText,
    byState: [...states.entries()]
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => byCount(a, b) || a.state.localeCompare(b.state)),
    byDistrict: [...districts.values()]
      .sort((a, b) => byCount(a, b) || a.district.localeCompare(b.district))
      .map(({ towns, ...row }) => ({
        ...row,
        cities: [...towns.entries()]
          .map(([name, count]) => ({ city: name, count }))
          .sort((a, b) => byCount(a, b) || a.city.localeCompare(b.city))
          .slice(0, DISTRICT_CITY_LIMIT),
      })),
    byCity: [...cities.values()]
      .sort((a, b) => byCount(a, b) || a.city.localeCompare(b.city))
      .slice(0, TOP_CITY_LIMIT),
  };
}

/** Where one account is, for the Users & Pets geography filter. District is null without GPS. */
export type AccountPlace =
  | { kind: "state"; state: string; district: string | null }
  | { kind: "outside" }
  | { kind: "unknown" };

export { PLACE_OUTSIDE, PLACE_UNKNOWN };

/** Same rules as the dashboard map: GPS first, then typed state, else abroad or unknown. */
export async function placeAccount(profile: LocationProfileRow | undefined): Promise<AccountPlace> {
  const where = place(profile);
  if (where.kind !== "state") return where;
  const district = where.via === "coordinates" ? await districtAt(where.state, where.longitude, where.latitude) : null;
  return { kind: "state", state: where.state, district };
}

/** One place per account id; accounts with no profile row are "unknown". */
export async function placeAccounts(
  accountIds: string[],
  profiles: LocationProfileRow[],
): Promise<Map<string, AccountPlace>> {
  const profileByAccount = new Map(profiles.map((p) => [p.account_id, p]));
  const places = new Map<string, AccountPlace>();
  for (const id of accountIds) places.set(id, await placeAccount(profileByAccount.get(id)));
  return places;
}

/** `state` is a state name, PLACE_OUTSIDE or PLACE_UNKNOWN; `district` a name or PLACE_UNKNOWN (state known, no GPS). */
export function matchesPlace(where: AccountPlace, state: string, district?: string): boolean {
  if (state === PLACE_OUTSIDE) return where.kind === "outside";
  if (state === PLACE_UNKNOWN) return where.kind === "unknown";
  if (where.kind !== "state" || where.state !== state) return false;
  if (!district) return true;
  return district === PLACE_UNKNOWN ? where.district === null : where.district === district;
}

type PlaceCount = { accounts: number; pets: number };

/** Dropdown options with how many accounts and pets each holds; a pet is counted where its owner is. */
export function buildPlaceOptions(
  places: Map<string, AccountPlace>,
  petsByOwner: Map<string, number>,
): PlaceOptions {
  const states = new Map<string, PlaceCount>();
  const districts = new Map<string, PlaceCount & { state: string; district: string }>();
  const noDistrict = new Map<string, PlaceCount>();
  const outside: PlaceCount = { accounts: 0, pets: 0 };
  const unknown: PlaceCount = { accounts: 0, pets: 0 };
  const add = (count: PlaceCount, pets: number) => {
    count.accounts += 1;
    count.pets += pets;
  };
  const tally = (map: Map<string, PlaceCount>, key: string, pets: number) => {
    const entry = map.get(key) ?? { accounts: 0, pets: 0 };
    add(entry, pets);
    map.set(key, entry);
  };

  for (const [id, where] of places) {
    const pets = petsByOwner.get(id) ?? 0;
    if (where.kind === "outside") add(outside, pets);
    else if (where.kind === "unknown") add(unknown, pets);
    else {
      tally(states, where.state, pets);
      if (where.district) {
        const key = `${where.state}|${where.district}`;
        const entry = districts.get(key) ?? { state: where.state, district: where.district, accounts: 0, pets: 0 };
        add(entry, pets);
        districts.set(key, entry);
      } else {
        tally(noDistrict, where.state, pets);
      }
    }
  }

  const byState = (a: { state: string }, b: { state: string }) => a.state.localeCompare(b.state);
  return {
    states: [...states.entries()].map(([state, c]) => ({ state, ...c })).sort(byState),
    districts: [...districts.values()].sort((a, b) => byState(a, b) || a.district.localeCompare(b.district)),
    noDistrict: [...noDistrict.entries()].map(([state, c]) => ({ state, ...c })).sort(byState),
    outside,
    unknown,
  };
}
