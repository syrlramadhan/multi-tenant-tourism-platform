// Production data for the VPS PostgreSQL: the five websites, the first superadmin, a developer account (same
// superadmin access) and the user accounts in prisma/data/upw26-users.json (personal data, kept out of git).
// The docker compose `migrate` service runs it on every start; it only inserts what is missing, so accounts
// that already exist (and passwords their owners changed) are never touched.
//
// Env: SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PASSWORD, SEED_SUPERADMIN_NAME (optional) - first superadmin
//      SEED_DEVELOPER_EMAIL, SEED_DEVELOPER_PASSWORD, SEED_DEVELOPER_NAME (optional) - developer account
//      SEED_USER_PASSWORD - initial password of every imported account (they log in with their NIM)
//      SEED_USERS_FILE    - optional, defaults to prisma/data/upw26-users.json
import fs from "node:fs";
import path from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { INITIAL_TENANTS } from "../lib/db/mock-data";
import { seedWebsites } from "./seed-common";

const prisma = new PrismaClient();

const USERS_FILE = path.resolve(process.env.SEED_USERS_FILE || "prisma/data/upw26-users.json");
const USER_QUOTA = 30;
const DEVELOPER_ID = "user-developer";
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
