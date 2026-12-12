import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { readSessionToken } from "../lib/auth";
import { createDraftStore } from "../lib/form-draft";
import { PUBLIC_MODULES, getSpreadsheetGuideUsers } from "../lib/public-modules";
import { INITIAL_USERS } from "../lib/db/mock-data";
import { existsSync } from "node:fs";
import { INDONESIAN_PROVINCES, normalizeIndonesianProvince } from "../lib/indonesia-provinces";

const secret = "test-session-secret-only-not-for-production";
process.env.SESSION_SECRET = secret;
const now = 1_800_000_000_000;
const payload = { userId: "test-user", email: "test@example.invalid", name: "Test", isSuperadmin: false, tenantMemberships: [{ tenantId: "tenant-a", role: "CONTENT_MANAGER" }] };
function token(exp: unknown, content = payload) {
  const data = Buffer.from(JSON.stringify({ ...content, exp })).toString("base64url");
  return `${data}.${createHmac("sha256", secret).update(data).digest("base64url")}`;
}

test("valid session keeps its user and memberships", () => {
  assert.deepEqual(readSessionToken(token(now / 1000 + 60), now), payload);
});
test("expired, malformed, tampered and foreign signatures are rejected", () => {
  assert.equal(readSessionToken(token(now / 1000), now), null);
  assert.equal(readSessionToken(token(now / 1000 - 1), now), null);
  assert.equal(readSessionToken(token("forever"), now), null);
  assert.equal(readSessionToken(undefined, now), null);
  assert.equal(readSessionToken("malformed.token", now), null);
  const valid = token(now / 1000 + 60);
  assert.equal(readSessionToken(`${valid}.extra`, now), null);
  assert.equal(readSessionToken(`changed${valid}`, now), null);
  assert.equal(readSessionToken(`${valid.slice(0, -1)}!`, now), null);
});
test("all public modules have distinct URLs, hero descriptions and real images", () => {
  assert.equal(PUBLIC_MODULES.length, 9);
  assert.equal(new Set(PUBLIC_MODULES.map((item) => item.slug)).size, 9);
  assert.equal(new Set(PUBLIC_MODULES.map((item) => item.heroDescription)).size, 9);
  for (const item of PUBLIC_MODULES) {
    assert.ok(item.heroDescription.trim().length > 30, item.label);
    const images = "heroImage" in item ? [item.image, item.heroImage] : [item.image];
    for (const image of images) {
      if (image.startsWith("/")) assert.ok(existsSync(`public${image}`), image);
      else assert.equal(new URL(image).protocol, "https:");
    }
  }
});

test("province options cover all 38 provinces and normalize legacy names", () => {
  assert.equal(INDONESIAN_PROVINCES.length, 38);
  assert.equal(new Set(INDONESIAN_PROVINCES).size, 38);
  assert.equal(normalizeIndonesianProvince("Indonesia"), undefined);
  assert.equal(normalizeIndonesianProvince("constructor"), undefined);
  assert.equal(normalizeIndonesianProvince("Prov. Nusa Tenggara Timur"), "Nusa Tenggara Timur");
  assert.equal(normalizeIndonesianProvince(" sumatera selatan "), "Sumatera Selatan");
  assert.equal(normalizeIndonesianProvince("Daerah Istimewa Yogyakarta"), "DI Yogyakarta");
  assert.equal(normalizeIndonesianProvince("Papua Barat Daya"), "Papua Barat Daya");
  assert.notEqual(normalizeIndonesianProvince("Papua Barat"), normalizeIndonesianProvince("Papua Barat Daya"));
});

test("homepage tourism search filters destinations and DTW without exposing private content", {
  skip: !process.env.TEST_BASE_URL || !process.env.DATABASE_URL,
}, async () => {
  const base = new URL(process.env.TEST_BASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname));
  const { PrismaClient } = await import("@prisma/client");
  const { db } = await import("../lib/db");
  const client = new PrismaClient();
  const run = String(Date.now());
  const prefix = `QATourism${run}`;
  const ids = Array.from({ length: 11 }, (_, index) => `qa-tourism-${run}-${index}`);
  const attractionId = `qa-tourism-dtw-${run}-0`;
  const originalTenant = await db.getTenantById("tenant-b");
  try {
    await client.destination.createMany({ data: ids.map((id, index) => ({
      id, tenantId: index === 10 ? "tenant-a" : "tenant-b", slug: id, name: `${prefix} Coast ${index}`,
      shortDescription: "Public tourism information", description: "Complete tourism description",
      category: index >= 8 ? `QA Private Category ${run}` : index === 7 ? "QA History" : "QA Nature",
      city: index === 6 ? "QA Second City" : "QA City",
      province: index >= 8 ? "Indonesia" : index === 7 ? "Bali" : index === 0 ? "Prov. Nusa Tenggara Timur" : index === 6 ? "nusa tenggara timur" : "Nusa Tenggara Timur",
      address: "QA Address", mainImage: "/images/seed/pulau-1.webp",
      gallery: [], facilities: [], openingHours: "08:00 - 17:00", ticketPrice: 15000,
      status: index === 8 ? "DRAFT" : "PUBLISHED", deletedAt: index === 9 ? new Date() : null,
      createdById: "user-superadmin", updatedById: "user-superadmin", createdAt: new Date(Date.now() + index),
    })) });
    await client.attraction.createMany({ data: [0, 1, 2, 8, 9, 10].map((index) => ({
      id: `qa-tourism-dtw-${run}-${index}`, destinationId: ids[index >= 8 ? index : 0],
      name: index === 0 ? `QACave${run}` : index === 1 ? `QA_100%_${run}` : `QA Attraction ${run} ${index}`,
      description: "A natural attraction", category: index >= 8 ? `QA Private DTW ${run}` : "QA Cave",
      image: null, ticketPrice: 0, sortOrder: index,
    })) });
    const options = { tenantId: "tenant-b", search: prefix, type: "all" as const, page: 1, pageSize: 6 };
    const first = await db.getPublicTourismPage(options);
    const second = await db.getPublicTourismPage({ ...options, page: 2 });
    assert.equal(first.total, 11);
    assert.equal(new Set([...first.items, ...second.items].map((item) => item.id)).size, 11);
    assert.equal((await db.getPublicTourismPage({ ...options, type: "destinations" })).total, 8);
    assert.equal((await db.getPublicTourismPage({ ...options, type: "attractions" })).total, 3);
    const cave = await db.getPublicTourismPage({ ...options, search: `qacave${run}` });
    assert.deepEqual(cave.items.map((item) => item.id), [attractionId]);
    assert.equal(cave.items[0].image, "/images/seed/pulau-1.webp", "DTW without photos uses the destination photo");
    assert.equal((await db.getPublicTourismPage({ ...options, category: "QA History" })).total, 1);
    assert.equal((await db.getPublicTourismPage({ ...options, province: "Bali" })).total, 1);
    assert.equal((await db.getPublicTourismPage({ ...options, province: "nusa tenggara timur" })).total, 10, "Province includes legacy names, different cities and their DTW");
    assert.equal((await db.getPublicTourismPage({ ...options, province: "Nusa Tenggara Timur", type: "attractions" })).total, 3);
    assert.equal((await db.getPublicTourismPage({ ...options, province: "Indonesia" })).total, 0);
    assert.equal((await db.getPublicTourismPage({ ...options, province: "Papua Pegunungan" })).total, 0);
    assert.equal((await db.getPublicTourismPage({ ...options, category: "QA Cave" })).total, 3);
    assert.equal((await db.getPublicTourismPage({ ...options, search: `QA_100%_${run}` })).total, 1);
    assert.equal((await db.getPublicTourismPage({ ...options, search: "QA-no-match-" + run })).total, 0);
    assert.equal((await db.getPublicTourismPage({ ...options, page: 999 })).page, 2);
    const filters = await db.getPublicTourismFilters("tenant-b");
    assert.ok(filters.categories.includes("QA Cave"));
    assert.equal(filters.categories.includes(`QA Private Category ${run}`), false);
    assert.equal(filters.categories.includes(`QA Private DTW ${run}`), false);
    assert.deepEqual(filters.provinces, [...INDONESIAN_PROVINCES]);
    assert.equal(filters.provinces.some((province) => String(province) === "Indonesia"), false);
    const query = new URLSearchParams({ q: prefix, jenis: "destinasi", kategori: "QA Nature", provinsi: "Nusa Tenggara Timur" });
    const response = await fetch(new URL(`/web-b?${query}`, base));
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes('name="q"'));
    assert.ok(html.includes('name="jenis"'));
    assert.ok(html.includes('name="kategori"'));
    assert.ok(html.includes('name="provinsi"'));
    assert.equal(html.includes('name="kota"'), false);
    assert.ok(html.includes("halaman=2"));
    assert.ok(html.includes("kategori=QA+Nature"));
    assert.ok(html.includes("provinsi=Nusa+Tenggara+Timur"), "Pagination retains the province filter");
    const browse = await (await fetch(new URL("/web-b?q=&jenis=semua", base))).text();
    assert.ok(browse.includes("hasil ditemukan"), "Submitting an empty search browses all public results");
    assert.equal(html.includes(`${prefix} Coast 8`), false);
    assert.equal(html.includes(`${prefix} Coast 9`), false);
    assert.equal(html.includes(`${prefix} Coast 10`), false);
    const dtwHtml = await (await fetch(new URL(`/web-b?q=QACave${run}&jenis=dtw&provinsi=Nusa+Tenggara+Timur`, base))).text();
    assert.ok(dtwHtml.includes(`/web-b/destinasi/${ids[0]}#dtw-${attractionId}`));
    const detail = await (await fetch(new URL(`/web-b/destinasi/${ids[0]}`, base))).text();
    assert.ok(detail.includes(`id="dtw-${attractionId}"`));
    await db.updateTenantFeature("tenant-b", "destinations", false);
    const disabled = await (await fetch(new URL(`/web-b?q=${prefix}`, base))).text();
    assert.equal(disabled.includes('name="q"'), false);
    assert.equal(disabled.includes(`${prefix} Coast 0`), false);
  } finally {
    await db.updateTenantFeature("tenant-b", "destinations", originalTenant!.features.destinations !== false);
    await client.destination.deleteMany({ where: { id: { in: ids } } });
    await client.$disconnect();
  }
});

const storage = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
};
test("public guides include every active spreadsheet account for the website, not demo or manual users", () => {
  const base = INITIAL_USERS.find((user) => user.id === "user-author-a")!;
  const first = { ...base, id: "user-9900001", username: "9900001", name: "Imported One" };
  const second = { ...base, id: "user-9900002", username: "changed-username", email: "updated@example.invalid", name: "Imported Two" };
  const other = { ...base, id: "user-9900003", tenantMemberships: [{ tenantId: "tenant-b", role: "CONTENT_MANAGER" as const }] };
  const inactive = { ...base, id: "user-9900004", status: "INACTIVE" as const };
  const manual = { ...base, id: "manually-created", username: "9900005" };
  const superadmin = { ...base, id: "user-9900006", isSuperadmin: true };
  const users = [...INITIAL_USERS, first, second, other, inactive, manual, superadmin];
  assert.deepEqual(getSpreadsheetGuideUsers(users, "tenant-a").map((user) => user.id), [first.id, second.id]);
  assert.deepEqual(getSpreadsheetGuideUsers(users, "tenant-b").map((user) => user.id), [other.id]);
  assert.deepEqual(getSpreadsheetGuideUsers(users, "tenant-c"), []);
});
test("draft survives remount, keeps photos and attractions, clears after success", () => {
  const memory = storage();
  const initial = { name: "", photos: [] as string[], attractions: [] as { name: string }[] };
  const first = createDraftStore("user-a:destination:new", initial, () => memory);
  first.setValue({ name: "Draft", photos: ["https://example.invalid/photo"], attractions: [{ name: "DTW" }] });
  const restored = createDraftStore("user-a:destination:new", initial, () => memory);
  assert.deepEqual(restored.getSnapshot(), first.getSnapshot());
  const other = createDraftStore("user-b:destination:new", initial, () => memory);
  assert.deepEqual(other.getSnapshot(), initial);
  restored.clear();
  assert.equal(memory.getItem("user-a:destination:new"), null);
});
test("corrupt, expired and disabled drafts are ignored; storage failure keeps inputs", () => {
  const memory = storage();
  memory.setItem("bad", "{invalid");
  assert.deepEqual(createDraftStore("bad", { name: "" }, () => memory).getSnapshot(), { name: "" });
  memory.setItem("old", JSON.stringify({ version: 1, savedAt: Date.now() - 2 * 86400000, value: { name: "Old" } }));
  assert.deepEqual(createDraftStore("old", { name: "" }, () => memory).getSnapshot(), { name: "" });
  const disabled = createDraftStore("readonly", { name: "" }, () => memory, false);
  disabled.setValue({ name: "No storage" });
  assert.equal(memory.getItem("readonly"), null);
  const unavailable = createDraftStore("blocked", { name: "" }, () => { throw new Error("Storage blocked"); });
  unavailable.setValue({ name: "Still here" });
  assert.deepEqual(unavailable.getSnapshot(), { name: "Still here" });
});

test("GET/prefetch cannot log out; renewal validates tokens; POST logs out", { skip: !process.env.TEST_BASE_URL }, async () => {
  const base = new URL(process.env.TEST_BASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname), "HTTP checks must run against an isolated local server");
  const login = await fetch(new URL("/api/auth/login", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base.origin },
    body: JSON.stringify({ identifier: "ahmad@wisata-a.com", password: "password123", web: "web-a" }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  const sessionValue = cookie.slice(cookie.indexOf("=") + 1);
  const session = readSessionToken(sessionValue)!;
  assert.ok(session);
  const logoutGet = await fetch(new URL("/api/auth/logout?web=web-a", base), {
    headers: { Cookie: cookie, "Next-Router-Prefetch": "1" }, redirect: "manual",
  });
  assert.equal(logoutGet.headers.get("set-cookie"), null);
  const refresh = (value: string, origin = base.origin) => fetch(new URL("/api/auth/session", base), {
    method: "POST", headers: { Cookie: `tourism_cms_session=${value}`, Origin: origin },
  });
  const nearExpiry = token(Math.floor(Date.now() / 1000) + 60, session);
  const renewed = await refresh(nearExpiry);
  assert.equal(renewed.status, 200);
  const renewedValue = renewed.headers.get("set-cookie")!.split(";")[0].split("=")[1];
  assert.equal(readSessionToken(renewedValue, Date.now() + 6 * 86400000)?.userId, session.userId);
  assert.equal((await refresh(token(Math.floor(Date.now() / 1000) - 1, session))).status, 401);
  assert.equal((await refresh("tampered.token")).status, 401);
  assert.equal((await refresh(sessionValue, "https://foreign.invalid")).status, 403);
  const logout = await fetch(new URL("/api/auth/logout", base), {
    method: "POST", headers: { Cookie: cookie, Origin: base.origin },
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie")!, /expires=Thu, 01 Jan 1970/i);
});

test("uploaded guide photos remain visible alongside spreadsheet accounts", {
  skip: !process.env.TEST_BASE_URL || !process.env.DATABASE_URL,
}, async () => {
  const base = new URL(process.env.TEST_BASE_URL!);
  const database = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  assert.ok(["localhost", "127.0.0.1"].includes(database.hostname), "Use an isolated local database");
  const { PrismaClient } = await import("@prisma/client");
  const client = new PrismaClient();
  const nim = String(Date.now());
  const userId = `user-${nim}`;
  const memberIds = [userId, ...Array.from({ length: 12 }, (_, index) => `user-${nim}${String(index).padStart(2, "0")}`)];
  const profileIds = Array.from({ length: 9 }, (_, index) => `qa-guide-${nim}-${index}`);
  const memberName = `QA Spreadsheet Member ${nim}`;
  const photo = "/images/seed/wanita-1.webp";
  try {
    const role = await client.role.findFirstOrThrow({ where: { name: "CONTENT_MANAGER" } });
    await client.user.create({ data: {
      id: userId, name: memberName, username: nim, email: `${nim}@mahasiswa.invalid`,
      passwordHash: INITIAL_USERS[0].passwordHash, avatarUrl: null,
      socialLinks: { instagram: "https://www.instagram.com/qa.guide", tiktok: "https://www.tiktok.com/@qa.guide" },
    } });
    await client.userTenant.create({ data: { userId, tenantId: "tenant-b", roleId: role.id } });
    await client.user.createMany({ data: memberIds.slice(1).map((id, index) => ({
      id, name: `ZZ QA Member ${String(index).padStart(2, "0")}`, username: id.slice(5),
      email: `${id.slice(5)}@mahasiswa.invalid`, passwordHash: INITIAL_USERS[0].passwordHash,
    })) });
    await client.userTenant.createMany({ data: memberIds.slice(1).map((id) => ({ userId: id, tenantId: "tenant-b", roleId: role.id })) });
    await client.tourGuide.createMany({ data: profileIds.map((id, index) => ({
      id, tenantId: "tenant-b", name: `QA Uploaded Profile ${nim} ${index}`,
      profileImage: photo, description: "A user-uploaded guide profile, independent of the account avatar.",
      experienceYears: 6, languages: ["Bahasa Indonesia", "English"], expertise: "QA Expertise",
      portfolio: "QA Portfolio", location: "QA Location", whatsappNumber: "081234567890",
      status: index === 7 ? "DRAFT" : "PUBLISHED", deletedAt: index === 8 ? new Date() : null,
      createdById: userId, updatedById: userId, createdAt: new Date(Date.now() + index),
    })) });
    const stored = await client.tourGuide.findMany({ where: { id: { in: profileIds } }, orderBy: { id: "asc" } });
    const response = await fetch(new URL("/web-b/tour-guides", base));
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(photo) || html.includes(encodeURIComponent(photo)), "The uploaded photo must render even with no account avatar");
    for (const text of [memberName, nim, "QA Expertise", "QA Portfolio", "QA Location", "Tahun Pengalaman"]) {
      assert.ok(html.includes(text), text);
    }
    assert.equal(html.includes(`QA Uploaded Profile ${nim} 0`), false, "Six profiles per page");
    assert.equal(html.includes(`QA Uploaded Profile ${nim} 7`), false, "Draft profiles stay private");
    assert.equal(html.includes(`QA Uploaded Profile ${nim} 8`), false, "Deleted profiles stay hidden");
    const second = await (await fetch(new URL("/web-b/tour-guides?halaman=2", base))).text();
    assert.ok(second.includes(`QA Uploaded Profile ${nim} 0`));
    assert.ok(second.includes(memberName), "Spreadsheet accounts remain on every page");
    assert.ok(html.includes("Navigasi halaman pemandu"));
    assert.ok(html.includes("Navigasi halaman anggota tim"));
    assert.equal(html.includes("ZZ QA Member 11"), false, "Members paginate independently at 12 per page");
    const teamSecond = await (await fetch(new URL("/web-b/tour-guides?halaman=2&anggota=2", base))).text();
    assert.ok(teamSecond.includes("ZZ QA Member 11"));
    assert.ok(teamSecond.includes(`QA Uploaded Profile ${nim} 0`), "Profile page is retained when changing member pages");
    const memberBack = await (await fetch(new URL(`/web-b/tour-guides/${memberIds[memberIds.length - 1]}?halaman=2&anggota=2`, base))).text();
    assert.ok(memberBack.includes("halaman=2&amp;anggota=2#anggota-tim"));
    const memberDetail = await fetch(new URL(`/web-b/tour-guides/${userId}`, base));
    assert.equal(memberDetail.status, 200);
    const memberHtml = await memberDetail.text();
    assert.ok(memberHtml.includes(memberName));
    assert.ok(memberHtml.includes(nim));
    const memberContact = memberHtml.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "";
    assert.ok(memberContact.includes("Media Sosial Pemandu"), "Guide social links appear in contact even without WhatsApp");
    assert.ok(memberContact.includes('href="https://www.instagram.com/qa.guide"'));
    assert.ok(memberContact.includes('href="https://www.tiktok.com/@qa.guide"'));
    assert.equal(memberHtml.includes(`${nim}@mahasiswa.invalid`), false, "Member emails stay private");
    assert.equal((await fetch(new URL(`/web-a/tour-guides/${userId}`, base))).status, 404);
    const other = await (await fetch(new URL("/web-a/tour-guides", base))).text();
    assert.equal(other.includes(memberName), false);
    assert.equal(other.includes(`QA Uploaded Profile ${nim}`), false);
    assert.deepEqual(await client.tourGuide.findMany({ where: { id: { in: profileIds } }, orderBy: { id: "asc" } }), stored);
    await client.tourGuide.update({ where: { id: profileIds[0] }, data: { deletedAt: new Date() } });
    const singlePage = await (await fetch(new URL("/web-b/tour-guides", base))).text();
    assert.ok(singlePage.includes("Navigasi halaman pemandu"), "Profile pagination remains visible for six profiles");
  } finally {
    await client.tourGuide.deleteMany({ where: { id: { in: profileIds } } });
    await client.user.deleteMany({ where: { id: { in: memberIds } } });
    await client.$disconnect();
  }
});

test("every public feature has linked details with tenant and publication checks", {
  skip: !process.env.TEST_BASE_URL || !process.env.DATABASE_URL,
}, async () => {
  const base = new URL(process.env.TEST_BASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname));
  const { PrismaClient } = await import("@prisma/client");
  const { CONTENT_MODULES } = await import("../lib/content-modules");
  const { CONTENT_STORES } = await import("../lib/content-module-db");
  const { db } = await import("../lib/db");
  const client = new PrismaClient();
  const run = String(Date.now());
  const ids: string[] = [];
  const lecturerId = `qa-detail-lecturer-${run}`;
  const uploaderId = `qa-detail-uploader-${run}`;
  const destinationId = `qa-detail-destination-${run}`;
  const socialLinks = {
    instagram: "https://www.instagram.com/qa.uploader",
    tiktok: "https://www.tiktok.com/@qa.uploader",
    facebook: "https://www.facebook.com/qa.uploader",
    youtube: "https://www.youtube.com/@qa.uploader",
    x: "https://x.com/qa.uploader",
    linkedin: "https://www.linkedin.com/in/qa.uploader",
    github: "https://github.com/qa.uploader",
  };
  const assertContactSocialLinks = (html: string) => {
    assert.ok(html.includes("Media Sosial Pengunggah"));
    for (const url of Object.values(socialLinks)) assert.ok(html.includes(`href="${url}"`), url);
    assert.ok(html.includes('target="_blank" rel="noopener noreferrer"'));
    assert.ok(html.includes('title="Instagram - QA Social Uploader"'));
  };
  const originalTenant = await db.getTenantById("tenant-b");
  try {
    await client.user.create({ data: {
      id: uploaderId, name: "QA Social Uploader", email: `qa-social-${run}@example.invalid`,
      passwordHash: INITIAL_USERS[0].passwordHash, socialLinks,
    } });
    for (const config of Object.values(CONTENT_MODULES)) {
      const publicModule = PUBLIC_MODULES.find((item) => item.feature === config.feature)!;
      const data: Record<string, unknown> = { tenantId: "tenant-b", status: "PUBLISHED" };
      for (const field of config.fields) {
        data[field.key] = field.type === "images" ? ["/images/seed/pulau-1.webp", "/images/seed/bukit-1.webp"]
          : field.type === "image" ? "/images/seed/wanita-1.webp"
          : field.type === "list" ? ["QA First", "QA Second"]
          : field.type === "number" ? 125000 : field.type === "integer" ? 4
          : field.type === "phone" ? "081234567890" : field.type === "date" ? "2026-12-06"
          : field.type === "link" ? "https://example.invalid/media" : `QA ${field.key} ${run}`;
      }
      data[config.titleField] = `QA Detail ${config.label} ${run}`;
      if (config.hasSlug) data.slug = `qa-detail-${run}-${config.key}`;
      const item = await CONTENT_STORES[config.key].create(data, uploaderId);
      ids.push(item.id);
      const path = `/web-b/${publicModule.slug}/${item.id}`;
      const detail = await fetch(new URL(path, base));
      assert.equal(detail.status, 200, config.label);
      const html = await detail.text();
      assert.ok(html.includes(String(data[config.titleField])), config.label);
      assert.ok(html.includes(String(data.description)), "Full description");
      assertContactSocialLinks(html.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "");
      if (config.key === "accommodations") {
        await client.accommodation.update({ where: { id: item.id }, data: { whatsappNumber: "" } });
        const withoutPhone = await (await fetch(new URL(path, base))).text();
        assertContactSocialLinks(withoutPhone.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "");
      }
      if (config.key === "accommodations") assert.equal((await fetch(new URL(`/akomodasi/${item.id}`, base), { headers: { "X-Web-Slug": "web-b" } })).status, 200, "Production-style clean URLs work");
      const list = await (await fetch(new URL(`/web-b/${publicModule.slug}`, base))).text();
      assert.ok(list.includes(path), `${config.label} card links to its detail`);
      assert.equal((await fetch(new URL(`/web-a/${publicModule.slug}/${item.id}`, base))).status, 404);
      await db.updateTenantFeature("tenant-b", config.feature, false);
      assert.equal((await fetch(new URL(path, base))).status, 404, "Disabled feature stays private");
      await db.updateTenantFeature("tenant-b", config.feature, originalTenant!.features[config.feature] !== false);
      await CONTENT_STORES[config.key].update(item.id, { status: "DRAFT" }, "user-superadmin");
      assert.equal((await fetch(new URL(path, base))).status, 404, "Draft stays private");
      await CONTENT_STORES[config.key].remove(item.id);
      assert.equal((await fetch(new URL(path, base))).status, 404, "Deleted record stays hidden");
    }
    await client.lecturer.create({ data: { id: lecturerId, name: `QA Dosen ${run}`, nidn: "9900000001", expertise: "QA Academic Expertise", photoUrl: "/images/seed/wanita-1.webp" } });
    const lecturerPath = `/web-b/dosen/${lecturerId}`;
    const lecturer = await fetch(new URL(lecturerPath, base));
    assert.equal(lecturer.status, 200);
    assert.ok((await lecturer.text()).includes("QA Academic Expertise"));
    assert.ok((await (await fetch(new URL("/web-b/dosen", base))).text()).includes(lecturerPath));
    assert.equal((await fetch(new URL(`/web-a/dosen/${lecturerId}`, base))).status, 200, "Dosen remain global");
    const destination = (await db.getDestinations({ tenantId: "tenant-b", status: "PUBLISHED" }))[0];
    if (destination) assert.equal((await fetch(new URL(`/web-b/destinasi/${destination.slug}`, base))).status, 200);
    await client.destination.create({ data: {
      id: destinationId, tenantId: "tenant-b", name: "QA Social Destination", slug: destinationId,
      category: "Wisata Alam", shortDescription: "QA social contact", description: "QA social contact details",
      address: "QA Address", city: "QA City", province: "Bali", mainImage: "/images/seed/pulau-1.webp",
      gallery: [], facilities: [], openingHours: "08:00 - 17:00", ticketPrice: 0,
      status: "PUBLISHED", createdById: uploaderId, updatedById: uploaderId,
    } });
    const destinationHtml = await (await fetch(new URL(`/web-b/destinasi/${destinationId}`, base))).text();
    assertContactSocialLinks(destinationHtml.split("</main>")[0]);
    assert.equal((await fetch(new URL("/web-b/unknown-feature/missing", base))).status, 404);
    assert.equal((await fetch(new URL("/web-b/akomodasi/missing", base))).status, 404);
  } finally {
    if (originalTenant) for (const config of Object.values(CONTENT_MODULES)) {
      await db.updateTenantFeature("tenant-b", config.feature, originalTenant.features[config.feature] !== false);
    }
    const where = { id: { in: ids } };
    await client.accommodation.deleteMany({ where });
    await client.culinary.deleteMany({ where });
    await client.vehicle.deleteMany({ where });
    await client.fashion.deleteMany({ where });
    await client.tourGuide.deleteMany({ where });
    await client.grocery.deleteMany({ where });
    await client.documentation.deleteMany({ where });
    await client.lecturer.deleteMany({ where: { id: lecturerId } });
    await client.destination.deleteMany({ where: { id: destinationId } });
    await client.user.deleteMany({ where: { id: uploaderId } });
    await client.$disconnect();
  }
});