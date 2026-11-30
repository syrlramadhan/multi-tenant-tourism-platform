// Dependency-free (no Prisma / next/headers) so proxy.ts can import it.

/** URL segments of the websites; web-x maps to tenant id tenant-x. */
export const WEB_SLUGS = ["web-a", "web-b", "web-c", "web-d", "web-e"] as const;
export type WebSlug = (typeof WEB_SLUGS)[number];

/** Sent by nginx when a website is served on its own (sub)domain, e.g. nusavista.upw26.com -> web-a. */
export const WEB_SLUG_HEADER = "x-web-slug";

export function isWebSlug(value: string): value is WebSlug {
  return (WEB_SLUGS as readonly string[]).includes(value);
}

/** Accepts web-x, wisata-x (tenant slug) or tenant-x; anything else falls back to tenant-a. */
export function resolveTenantFromWebParam(webParam?: string): string {
  const letter = webParam?.toLowerCase().match(/^(?:web|wisata|tenant)-([a-z])$/)?.[1];
  return letter && isWebSlug(`web-${letter}`) ? `tenant-${letter}` : "tenant-a";
}

export function getWebSlugFromTenantId(tenantId: string): WebSlug {
  const slug = `web-${tenantId.replace(/^tenant-/, "")}`;
  return isWebSlug(slug) ? slug : "web-a";
}
