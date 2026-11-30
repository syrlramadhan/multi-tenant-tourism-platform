import { headers, cookies } from "next/headers";
import { db } from "../db";
import type { TenantData } from "../db/mock-data";

export interface ResolvedTenantContext {
  tenant: TenantData;
  host: string;
  isCustomDomain: boolean;
}

/** URL segments of the websites; web-x maps to tenant id tenant-x. */
export const WEB_SLUGS = ["web-a", "web-b", "web-c", "web-d", "web-e"] as const;
export type WebSlug = (typeof WEB_SLUGS)[number];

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

/**
 * Resolves current tenant from explicit slug/id, domain, cookie, or default.
 */
export async function resolveCurrentTenant(explicitSlugOrId?: string): Promise<TenantData | null> {
  if (explicitSlugOrId) {
    const tenantId = resolveTenantFromWebParam(explicitSlugOrId);
    const byResolvedId = await db.getTenantById(tenantId);
    if (byResolvedId) return byResolvedId;

    const byId = await db.getTenantById(explicitSlugOrId);
    if (byId) return byId;

    const bySlug = await db.getTenantBySlug(explicitSlugOrId);
    if (bySlug) return bySlug;
  }

  const reqHeaders = await headers();
  const host = reqHeaders.get("x-forwarded-host") || reqHeaders.get("host") || "localhost:3000";
  const hostname = host.split(":")[0].toLowerCase();

  // 1. Check direct database match for domain
  const matched = (await db.getTenantByDomain(hostname)) || (await db.getTenantByDomain(host));
  if (matched) return matched;

  // 2. Check subdomain prefix (e.g., wisata-a from wisata-a.localhost)
  const parts = hostname.split(".");
  if (parts.length > 1) {
    const subdomain = parts[0];
    const mapped = resolveTenantFromWebParam(subdomain);
    if (mapped) {
      const byMapped = await db.getTenantById(mapped);
      if (byMapped) return byMapped;
    }
  }

  // 3. Check developer preview cookie or active tenant selection
  const cookieStore = await cookies();
  const devTenantCookie = cookieStore.get("active_tenant_id");
  if (devTenantCookie?.value) {
    const cookieTenant = await db.getTenantById(devTenantCookie.value);
    if (cookieTenant) return cookieTenant;
  }

  // 4. Default to tenant-a for primary entry point
  return db.getTenantById("tenant-a");
}

/**
 * Helper to retrieve all active tenants
 */
export async function getAvailableTenants(): Promise<TenantData[]> {
  const all = await db.getTenants();
  return all.filter((t) => t.status === "ACTIVE");
}
