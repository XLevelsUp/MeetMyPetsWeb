// Reads a latitude/longitude out of a pasted Google Maps link (or plain "lat, lng"); no Google service is called here.

export type LatLng = { lat: number; lng: number };

// Rough box around India, so a swapped or foreign point is caught before it's saved.
const INDIA = { minLat: 6, maxLat: 37.6, minLng: 68, maxLng: 97.6 };

// Short share links hide the point until opened; only these hosts are ever opened by our server.
const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);
export const GOOGLE_HOSTS = /^(?:www\.|maps\.)?google\.(?:com|co\.in)$|^(?:maps\.app\.)?goo\.gl$|^consent\.google\.com$/i;

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

export function inIndia(p: LatLng): boolean {
  return p.lat >= INDIA.minLat && p.lat <= INDIA.maxLat && p.lng >= INDIA.minLng && p.lng <= INDIA.maxLng;
}

// Order matters: a place's own pin beats a search query, which beats the map's centre (@…), which is only the view.
// `lngFirst`: Google writes longitude before latitude there. `last`: directions list stops in order, so the destination wins.
const PATTERNS: { re: RegExp; lngFirst?: boolean; last?: boolean }[] = [
  { re: new RegExp(String.raw`!3d${NUM}!4d${NUM}`, "g"), last: true },
  { re: new RegExp(String.raw`!2m2!1d${NUM}!2d${NUM}`, "g"), lngFirst: true, last: true },
  { re: new RegExp(String.raw`!2d${NUM}!3d${NUM}`, "g"), lngFirst: true, last: true },
  { re: new RegExp(String.raw`[?&](?:q|query|ll|destination|daddr|center)=(?:loc:)?${NUM}(?:,|%2C)\s*(?:\+)?${NUM}`, "gi") },
  { re: new RegExp(String.raw`/(?:place|search|dir)/${NUM}(?:,|%2C)\+?${NUM}`, "gi") },
  { re: new RegExp(String.raw`@${NUM},${NUM}`, "g") },
];

export function coordsFromText(text: string): LatLng | null {
  const raw = text.trim();
  const plain = new RegExp(String.raw`^${NUM}\s*,\s*${NUM}$`).exec(raw);
  if (plain) return valid(Number(plain[1]), Number(plain[2]));
  for (const { re, lngFirst, last } of PATTERNS) {
    const all = [...raw.matchAll(re)];
    const m = last ? all.at(-1) : all[0];
    if (!m) continue;
    const point = lngFirst ? valid(Number(m[2]), Number(m[1])) : valid(Number(m[1]), Number(m[2]));
    if (point) return point;
  }
  // Google's consent page carries the real link in `continue=`.
  try {
    const next = new URL(raw).searchParams.get("continue");
    if (next) return coordsFromText(next);
  } catch {
    /* not a URL */
  }
  return null;
}

export function isGoogleMapsLink(text: string): boolean {
  try {
    return GOOGLE_HOSTS.test(new URL(text.trim()).hostname);
  } catch {
    return false;
  }
}

export function isShortMapLink(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" && SHORT_HOSTS.has(url.hostname.toLowerCase()) && (url.hostname !== "goo.gl" || url.pathname.startsWith("/maps"));
  } catch {
    return false;
  }
}
