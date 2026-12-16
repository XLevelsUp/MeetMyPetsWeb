// Only a business detail path is accepted as a return target, so `?from=` can never point off-site.
const BUSINESS_PATH = /^\/businesses\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function businessBackPath(from: unknown): string | null {
  const value = Array.isArray(from) ? from[0] : from;
  return typeof value === "string" && BUSINESS_PATH.test(value) ? value : null;
}

export function withBusinessBack(href: string, businessId: string): string {
  return `${href}${href.includes("?") ? "&" : "?"}from=${encodeURIComponent(`/businesses/${businessId}`)}`;
}
