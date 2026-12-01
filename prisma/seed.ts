import { PrismaClient } from "@prisma/client";
import {
  INITIAL_ACCOMMODATIONS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_APPROVALS,
  INITIAL_ATTRACTIONS,
  INITIAL_CULINARIES,
  INITIAL_DESTINATIONS,
  INITIAL_DOCUMENTATIONS,
  INITIAL_FASHION,
  INITIAL_GROCERIES,
  INITIAL_TOUR_GUIDES,
  INITIAL_USERS,
  INITIAL_VEHICLES,
} from "../lib/db/mock-data";
import { omit, seedWebsites } from "./seed-common";

// Development / testing data (demo accounts with password123). Production uses prisma/seed-production.ts.
const prisma = new PrismaClient();

// skipDuplicates keeps existing rows (same id / unique key), so the seed can be re-run safely.
async function main() {
  await seedWebsites(prisma, { withDomains: true });

  await prisma.user.createMany({
    data: INITIAL_USERS.map((u) => omit(u, ["tenantMemberships"])),
    skipDuplicates: true,
  });
  const roleIds = new Map((await prisma.role.findMany()).map((r) => [r.name, r.id]));
  await prisma.userTenant.createMany({
    data: INITIAL_USERS.flatMap((u) =>
      u.tenantMemberships.map((m) => ({ userId: u.id, tenantId: m.tenantId, roleId: roleIds.get(m.role)! }))
    ),
    skipDuplicates: true,
  });

  // Upserted, so a re-run also brings existing demo destinations and their DTW up to date.
  for (const destination of INITIAL_DESTINATIONS) {
    await prisma.destination.upsert({ where: { id: destination.id }, create: destination, update: destination });
  }
  for (const attraction of INITIAL_ATTRACTIONS) {
    await prisma.attraction.upsert({ where: { id: attraction.id }, create: attraction, update: attraction });
  }
  await prisma.accommodation.createMany({ data: INITIAL_ACCOMMODATIONS, skipDuplicates: true });
  await prisma.culinary.createMany({ data: INITIAL_CULINARIES, skipDuplicates: true });
  await prisma.vehicle.createMany({ data: INITIAL_VEHICLES.map((v) => omit(v, ["name"])), skipDuplicates: true });
  await prisma.fashion.createMany({ data: INITIAL_FASHION, skipDuplicates: true });
  await prisma.tourGuide.createMany({ data: INITIAL_TOUR_GUIDES, skipDuplicates: true });
  await prisma.grocery.createMany({ data: INITIAL_GROCERIES.map((g) => omit(g, ["name"])), skipDuplicates: true });
  await prisma.documentation.createMany({ data: INITIAL_DOCUMENTATIONS, skipDuplicates: true });

  // content_approvals has no title column; the referenced entity holds the name.
  await prisma.contentApproval.createMany({
    data: INITIAL_APPROVALS.map((a) => omit(a, ["title"])),
    skipDuplicates: true,
  });
  await prisma.activityLog.createMany({ data: INITIAL_ACTIVITY_LOGS, skipDuplicates: true });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
