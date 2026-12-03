// Production data for the VPS PostgreSQL: the five websites, the first superadmin, a developer account (same
// superadmin access) and the user accounts in prisma/data/upw26-users.json (personal data, kept out of git).
// The docker compose `migrate` service runs it on every start; it only inserts what is missing, so accounts
// that already exist (and passwords their owners changed) are never touched. The first time it sees a website,
// every menu of it that is still empty gets one published example ("Contoh ..."), and so does the lecturer list.
//
// Env: SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PASSWORD, SEED_SUPERADMIN_NAME (optional) - first superadmin
//      SEED_DEVELOPER_EMAIL, SEED_DEVELOPER_PASSWORD, SEED_DEVELOPER_NAME (optional) - developer account
//      SEED_USER_PASSWORD - initial password of every imported account (they log in with their NIM)
//      SEED_USERS_FILE    - optional, defaults to prisma/data/upw26-users.json
import fs from "node:fs";
import path from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEVELOPER_USER_ID as DEVELOPER_ID, INITIAL_TENANTS } from "../lib/db/mock-data";
import { seedWebsites } from "./seed-common";

const prisma = new PrismaClient();

const USERS_FILE = path.resolve(process.env.SEED_USERS_FILE || "prisma/data/upw26-users.json");
const USER_QUOTA = 30;
// Students have no e-mail address; the reserved .invalid TLD can never receive mail.
const PLACEHOLDER_EMAIL_DOMAIN = "mahasiswa.invalid";

type ImportRow = { tenantId: string; nim: string; name: string };
type AdminAccount = { name: string; email: string; password: string };

class SeedError extends Error {}

function readUsersFile(): ImportRow[] {
  if (!fs.existsSync(USERS_FILE)) {
    console.warn(`Import akun dilewati: ${USERS_FILE} tidak ditemukan.`);
    return [];
  }
  const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8")) as {
    websites?: { tenantId: string; website?: string; users: { nim: unknown; name: unknown }[] }[];
  };
  const tenantIds = new Set(INITIAL_TENANTS.map((t) => t.id));
  const seen = new Set<string>();
  const rows: ImportRow[] = [];

  for (const site of data.websites ?? []) {
    const label = site.website ?? site.tenantId;
    if (!tenantIds.has(site.tenantId)) throw new SeedError(`tenantId tidak dikenal: ${site.tenantId}`);
    if (site.users.length > USER_QUOTA) {
      throw new SeedError(`${label}: ${site.users.length} akun melebihi kuota ${USER_QUOTA} user per website.`);
    }
    for (const user of site.users) {
      const nim = String(user.nim ?? "").trim();
      const name = String(user.name ?? "").trim();
      if (!/^\d{5,20}$/.test(nim) || !name) throw new SeedError(`${label}: data tidak valid ${JSON.stringify(user)}`);
      if (seen.has(nim)) throw new SeedError(`NIM ganda: ${nim}`);
      seen.add(nim);
      rows.push({ tenantId: site.tenantId, nim, name });
    }
  }
  return rows;
}

/** Superadmin and developer accounts both get full (superadmin) access. */
function adminFromEnv(prefix: "SEED_SUPERADMIN" | "SEED_DEVELOPER", defaultName: string): AdminAccount {
  const email = process.env[`${prefix}_EMAIL`]?.trim() ?? "";
  const password = process.env[`${prefix}_PASSWORD`] ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new SeedError(`${prefix}_EMAIL belum diisi atau tidak valid (dibutuhkan untuk membuat akun ${defaultName}).`);
  }
  if (password.length < 12) throw new SeedError(`${prefix}_PASSWORD minimal 12 karakter.`);
  return { name: process.env[`${prefix}_NAME`]?.trim() || defaultName, email, password };
}

function userPasswordFromEnv(newAccounts: number) {
  const password = process.env.SEED_USER_PASSWORD ?? "";
  if (password.length < 8) {
    throw new SeedError(`SEED_USER_PASSWORD wajib diisi (min. 8 karakter) untuk membuat ${newAccounts} akun baru.`);
  }
  return password;
}

async function importUsers(missing: ImportRow[], password: string, superadminId: string) {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "CONTENT_MANAGER" }, select: { id: true } });

  const users: Prisma.UserCreateManyInput[] = [];
  for (const row of missing) {
    users.push({
      id: `user-${row.nim}`,
      name: row.name,
      email: `${row.nim}@${PLACEHOLDER_EMAIL_DOMAIN}`,
      username: row.nim,
      passwordHash: await bcrypt.hash(password, 10), // per-account salt
    });
  }
  const perTenant = Map.groupBy(missing, (r) => r.tenantId);

  // Accounts and memberships are created together, so a failed run leaves nothing half-imported.
  await prisma.$transaction([
    prisma.user.createMany({ data: users }),
    prisma.userTenant.createMany({
      data: missing.map((r) => ({ userId: `user-${r.nim}`, tenantId: r.tenantId, roleId: role.id })),
    }),
    prisma.activityLog.createMany({
      data: [...perTenant].map(([tenantId, list]) => ({
        tenantId,
        actorUserId: superadminId,
        action: "IMPORT_USERS",
        entityType: "User",
        description: `Mengimpor ${list.length} akun Content Manager dari ${path.basename(USERS_FILE)}`,
      })),
    }),
  ]);
}

const EXAMPLE_LECTURER = {
  id: "prod-demo-lecturer",
  name: "Dosen Contoh",
  position: "Data Contoh",
  expertise: "Profil contoh untuk menu Dosen",
};

/** One published "Contoh ..." item per dynamic menu of a website; contacts are left empty on purpose. */
function exampleContent(tenant: (typeof INITIAL_TENANTS)[number], superadminId: string, now: Date) {
  const { id: tenantId, name: place } = tenant;
  const photo = "/images/seed/pulau-1.webp";
  const common = (key: string) => ({
    id: `prod-demo-${tenantId}-${key}`,
    tenantId,
    status: "PUBLISHED" as const,
    createdById: superadminId,
    updatedById: superadminId,
    publishedById: superadminId,
    publishedAt: now,
  });

  return {
    destination: {
      ...common("destination"),
      name: `Contoh Destinasi - ${place}`,
      slug: `contoh-destinasi-${tenantId}`,
      category: "Wisata Alam",
      shortDescription: `Contoh data destinasi untuk website ${place}.`,
      description: `Ini adalah data contoh untuk menampilkan modul destinasi di website ${place}. Silakan ganti dengan informasi destinasi yang sebenarnya.`,
      address: `Kawasan Wisata ${place}`,
      city: place,
      province: "Indonesia",
      ticketPrice: 0,
      openingHours: "08:00 - 17:00 WIB",
      facilities: ["Area Parkir", "Toilet"],
      mainImage: photo,
      gallery: [],
      whatsappNumber: "",
      isFeatured: false,
    },
    attraction: {
      id: `prod-demo-${tenantId}-attraction`,
      destinationId: `prod-demo-${tenantId}-destination`,
      name: `Daya Tarik Contoh - ${place}`,
      category: "Wisata Alam",
      description: `Data contoh daya tarik wisata untuk website ${place}.`,
      image: photo,
      ticketPrice: 0,
      openingHours: "08:00 - 17:00 WIB",
      sortOrder: 0,
    },
    accommodation: {
      ...common("accommodation"),
      name: `Contoh Akomodasi - ${place}`,
      slug: `contoh-akomodasi-${tenantId}`,
      accommodationType: "Homestay",
      description: `Data contoh akomodasi untuk website ${place}. Ganti detail ini sebelum dipakai sebagai informasi reservasi.`,
      address: `Kawasan Wisata ${place}`,
      location: place,
      priceRange: "Harga belum ditentukan",
      facilities: ["Wi-Fi", "Parkir"],
      images: ["/images/seed/homestay-1.webp"],
      whatsappNumber: "",
      isFeatured: false,
    },
    fashion: {
      ...common("fashion"),
      name: `Contoh Produk Fashion - ${place}`,
      slug: `contoh-fashion-${tenantId}`,
      description: `Data contoh produk fashion untuk website ${place}. Perbarui informasi penjual dan harga sebelum dipublikasikan sebagai penawaran nyata.`,
      category: "Kerajinan Lokal",
      price: 0,
      images: ["/images/seed/tenun-1.webp"],
      sellerName: "Penjual Contoh",
      location: place,
      whatsappNumber: "",
    },
    vehicle: {
      ...common("vehicle"),
      serviceName: `Contoh Transportasi - ${place}`,
      vehicleType: "Kendaraan Wisata",
      description: `Data contoh layanan transportasi untuk website ${place}. Ganti tarif, kapasitas, dan detail layanan sebelum digunakan.`,
      rentalPrice: 0,
      capacity: 4,
      images: ["/images/seed/mpv-1.webp"],
      location: place,
      whatsappNumber: "",
    },
    culinary: {
      ...common("culinary"),
      name: `Contoh Kuliner - ${place}`,
      slug: `contoh-kuliner-${tenantId}`,
      culinaryType: "Kuliner Lokal",
      description: `Data contoh tempat kuliner untuk website ${place}. Ganti informasi menu, jam buka, dan harga sebelum dipakai pengunjung.`,
      address: `Kawasan Wisata ${place}`,
      location: place,
      menu: "Menu contoh",
      priceRange: "Harga belum ditentukan",
      openingHours: "Jam buka belum ditentukan",
      images: ["/images/seed/ikan-bakar-1.webp"],
      whatsappNumber: "",
      isFeatured: false,
    },
    tourGuide: {
      ...common("tour-guide"),
      name: `Pemandu Contoh - ${place}`,
      profileImage: null,
      description: `Profil contoh pemandu wisata untuk website ${place}. Ganti dengan profil dan kontak pemandu sebenarnya.`,
      experienceYears: 1,
      languages: ["Bahasa Indonesia"],
      expertise: "Wisata lokal",
      portfolio: "Portofolio contoh",
      location: place,
      whatsappNumber: "",
    },
    grocery: {
      ...common("umkm"),
      storeName: `Contoh UMKM - ${place}`,
      description: `Data contoh UMKM untuk website ${place}. Perbarui alamat dan ketersediaan produk sebelum dipakai pengunjung.`,
      products: "Produk contoh",
      address: `Kawasan Wisata ${place}`,
      images: ["/images/seed/kelapa-muda-1.webp"],
      whatsappNumber: "",
    },
    documentation: {
      ...common("documentation"),
      title: `Contoh Dokumentasi - ${place}`,
      description: `Data contoh dokumentasi untuk website ${place}. Ganti dengan liputan dan media kegiatan yang sebenarnya.`,
      documentationType: "Foto Kegiatan",
      mediaUrl: photo,
      gallery: [photo],
      eventDate: now,
      location: place,
      socialMediaLink: null,
    },
  };
}

// Logged once per website (and once with tenantId null for the global lecturer list); later deploys skip those,
// so an example that an admin deleted is never created again.
const EXAMPLES_ADDED = "SEED_EXAMPLE_CONTENT";

/** Puts one example into every menu that is still empty, the first time the seed sees a website. */
async function seedExampleContent(superadminId: string): Promise<number> {
  const done = new Set(
    (await prisma.activityLog.findMany({ where: { action: EXAMPLES_ADDED }, select: { tenantId: true } })).map(
      (log) => log.tenantId
    )
  );
  const logAdded = (tenantId: string | null, description: string) =>
    prisma.activityLog.create({
      data: { tenantId, actorUserId: superadminId, action: EXAMPLES_ADDED, entityType: "ExampleContent", description },
    });
  const skip = { skipDuplicates: true };
  const now = new Date();
  let added = 0;

  for (const tenant of INITIAL_TENANTS) {
    if (done.has(tenant.id)) continue;
    const c = exampleContent(tenant, superadminId, now);
    const where = { tenantId: tenant.id, deletedAt: null };
    // Per menu: its current item count and the inserts for its example (Prisma queries only run once used).
    const menus: [Prisma.PrismaPromise<number>, Prisma.PrismaPromise<Prisma.BatchPayload>[]][] = [
      [
        prisma.destination.count({ where }),
        [
          prisma.destination.createMany({ data: [c.destination], ...skip }),
          prisma.attraction.createMany({ data: [c.attraction], ...skip }),
        ],
      ],
      [prisma.accommodation.count({ where }), [prisma.accommodation.createMany({ data: [c.accommodation], ...skip })]],
      [prisma.fashion.count({ where }), [prisma.fashion.createMany({ data: [c.fashion], ...skip })]],
      [prisma.vehicle.count({ where }), [prisma.vehicle.createMany({ data: [c.vehicle], ...skip })]],
      [prisma.culinary.count({ where }), [prisma.culinary.createMany({ data: [c.culinary], ...skip })]],
      [prisma.tourGuide.count({ where }), [prisma.tourGuide.createMany({ data: [c.tourGuide], ...skip })]],
      [prisma.grocery.count({ where }), [prisma.grocery.createMany({ data: [c.grocery], ...skip })]],
      [prisma.documentation.count({ where }), [prisma.documentation.createMany({ data: [c.documentation], ...skip })]],
    ];
    const counts = await Promise.all(menus.map(([count]) => count));
    const empty = menus.filter((_, i) => counts[i] === 0);
    await prisma.$transaction([
      ...empty.flatMap(([, inserts]) => inserts),
      logAdded(
        tenant.id,
        empty.length
          ? `Menambahkan contoh konten pada ${empty.length} menu yang masih kosong`
          : "Contoh konten tidak ditambahkan: semua menu sudah berisi"
      ),
    ]);
    added += empty.length;
  }

  if (!done.has(null)) {
    const hasLecturers = (await prisma.lecturer.count()) > 0;
    await prisma.$transaction([
      ...(hasLecturers ? [] : [prisma.lecturer.createMany({ data: [EXAMPLE_LECTURER], ...skip })]),
      logAdded(null, hasLecturers ? "Contoh data dosen tidak ditambahkan: data dosen sudah ada" : "Menambahkan contoh data dosen"),
    ]);
    if (!hasLecturers) added++;
  }
  return added;
}

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (/supabase\.(co|com)/.test(url) && !process.argv.includes("--allow-supabase")) {
    throw new SeedError("DATABASE_URL mengarah ke Supabase; seed ini untuk PostgreSQL produksi di VPS.");
  }

  // Check every precondition first, so an incomplete configuration writes nothing.
  const rows = readUsersFile();
  const existingSuperadmin = await prisma.user.findFirst({
    where: { isSuperadmin: true, id: { not: DEVELOPER_ID } },
    select: { id: true },
  });
  const newSuperadmin = existingSuperadmin ? null : adminFromEnv("SEED_SUPERADMIN", "Superadmin");
  const developerExists = (await prisma.user.count({ where: { id: DEVELOPER_ID } })) > 0;
  const newDeveloper = developerExists ? null : adminFromEnv("SEED_DEVELOPER", "Developer");
  if (newSuperadmin && newDeveloper && newSuperadmin.email.toLowerCase() === newDeveloper.email.toLowerCase()) {
    throw new SeedError("SEED_SUPERADMIN_EMAIL dan SEED_DEVELOPER_EMAIL harus berbeda.");
  }
  for (const account of [newSuperadmin, newDeveloper]) {
    const escaped = account?.email.replace(/[\\%_]/g, "\\$&");
    if (escaped && (await prisma.user.count({ where: { email: { equals: escaped, mode: "insensitive" } } }))) {
      throw new SeedError(`Email ${account!.email} sudah dipakai akun lain.`);
    }
  }
  const known = new Set(
    (await prisma.user.findMany({ where: { username: { in: rows.map((r) => r.nim) } }, select: { username: true } })).map(
      (u) => u.username
    )
  );
  const created = rows.filter((r) => !known.has(r.nim));
  const userPassword = created.length ? userPasswordFromEnv(created.length) : "";

  await seedWebsites(prisma, { withDomains: false });
  const createAdmin = async (account: AdminAccount, id?: string) =>
    (
      await prisma.user.create({
        data: {
          id,
          name: account.name,
          email: account.email,
          passwordHash: await bcrypt.hash(account.password, 10),
          isSuperadmin: true,
        },
        select: { id: true },
      })
    ).id;
  const superadminId = existingSuperadmin?.id ?? (await createAdmin(newSuperadmin!));
  if (newDeveloper) await createAdmin(newDeveloper, DEVELOPER_ID);
  if (created.length) await importUsers(created, userPassword, superadminId);
  try {
    const examples = await seedExampleContent(superadminId);
    console.log(`Contoh konten: ${examples} data ditambahkan (hanya ke menu yang masih kosong, sekali per website).`);
  } catch (error) {
    // Sample content is optional: a failure here must not keep the app container from starting.
    console.warn("Contoh konten dilewati:", error);
  }

  console.log(`Superadmin: ${newSuperadmin ? `dibuat (${newSuperadmin.email})` : "sudah ada, dilewati"}.`);
  console.log(`Developer: ${newDeveloper ? `dibuat (${newDeveloper.email})` : "sudah ada, dilewati"}.`);
  console.log(`Akun baru: ${created.length} dari ${rows.length} di ${path.basename(USERS_FILE)} (sisanya sudah ada).`);
  const members = await prisma.userTenant.groupBy({ by: ["tenantId"], where: { status: "ACTIVE" }, _count: true });
  const memberCount = new Map(members.map((m) => [m.tenantId, m._count]));
  console.table(
    INITIAL_TENANTS.map((t) => ({
      website: t.name,
      url: `/${t.id.replace("tenant-", "web-")}`,
      "akun baru": created.filter((r) => r.tenantId === t.id).length,
      "total anggota": memberCount.get(t.id) ?? 0,
    }))
  );
  for (const t of INITIAL_TENANTS) {
    if ((memberCount.get(t.id) ?? 0) > USER_QUOTA) console.warn(`Peringatan: ${t.name} melebihi kuota ${USER_QUOTA} user.`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof SeedError ? `Seed produksi gagal: ${error.message}` : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
