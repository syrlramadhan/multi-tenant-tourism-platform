// Shared by prisma/seed.ts (development data) and prisma/seed-production.ts.
import type { PrismaClient } from "@prisma/client";
import { INITIAL_TENANTS } from "../lib/db/mock-data";

export const ROLES = ["SUPERADMIN", "WEBSITE_ADMIN", "CONTENT_MANAGER"];

export const FEATURES = [
  { key: "destinations", name: "Destinasi Wisata", description: "Objek wisata alam, bahari, cagar budaya" },
  { key: "accommodations", name: "Akomodasi", description: "Hotel, resor pantai, homestay, vila, glamping" },
  { key: "fashion", name: "Fashion & Souvenir", description: "Kain batik, tenun, kemeja pantai, suvenir khas" },
  { key: "vehicles", name: "Kendaraan", description: "Speedboat, mobil car rental, motor, jeep 4x4" },
  { key: "culinary", name: "Kuliner", description: "Resto seafood, kedai kopi lereng, kuliner tradisional" },
  { key: "tour_guides", name: "Tour Guide", description: "Pemandu diving, pemandu sejarah cagar budaya" },
  { key: "groceries", name: "Sembako", description: "Toko kebutuhan pokok pesisir & hasil bumi" },
  { key: "documentations", name: "Dokumentasi", description: "Liputan festival tahunan, galeri acara, video" },
];

export function omit<T extends object, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(obj).filter(([key]) => !keys.includes(key as K))) as Omit<T, K>;
}

/** Roles, features and the websites with their settings and modules; existing rows are left untouched. */
export async function seedWebsites(prisma: PrismaClient, { withDomains }: { withDomains: boolean }) {
  await prisma.role.createMany({ data: ROLES.map((name) => ({ name })), skipDuplicates: true });
  await prisma.feature.createMany({ data: FEATURES, skipDuplicates: true });

  await prisma.tenant.createMany({
    data: INITIAL_TENANTS.map((t) => omit(t, ["domains", "brandColor", "settings", "features"])),
    skipDuplicates: true,
  });
  if (withDomains) {
    await prisma.tenantDomain.createMany({
      data: INITIAL_TENANTS.flatMap((t) => t.domains.map((d) => ({ ...d, tenantId: t.id }))),
      skipDuplicates: true,
    });
  }
  await prisma.websiteSetting.createMany({
    data: INITIAL_TENANTS.map((t) => ({ ...t.settings, tenantId: t.id, brandColor: t.brandColor })),
    skipDuplicates: true,
  });
  await prisma.tenantFeature.createMany({
    data: INITIAL_TENANTS.flatMap((t) =>
      Object.entries(t.features).map(([featureKey, isEnabled]) => ({ tenantId: t.id, featureKey, isEnabled }))
    ),
    skipDuplicates: true,
  });
}
