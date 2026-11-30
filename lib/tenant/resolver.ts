import { headers, cookies } from "next/headers";
import { db } from "../db";
import type { TenantData } from "../db/mock-data";
import { WEB_SLUG_HEADER, isWebSlug, resolveTenantFromWebParam } from "./web-slugs";

export { WEB_SLUGS, isWebSlug, resolveTenantFromWebParam, getWebSlugFromTenantId } from "./web-slugs";
export type { WebSlug } from "./web-slugs";

export interface ResolvedTenantContext {
  tenant: TenantData;
  host: string;
  isCustomDomain: boolean;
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
  const webFromProxy = reqHeaders.get(WEB_SLUG_HEADER) ?? "";
  if (isWebSlug(webFromProxy)) {
    const byProxy = await db.getTenantById(resolveTenantFromWebParam(webFromProxy));
    if (byProxy) return byProxy;
  }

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
