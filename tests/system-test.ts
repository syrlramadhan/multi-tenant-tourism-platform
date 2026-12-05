import assert from "node:assert";
import bcrypt from "bcryptjs";
import { db, prisma } from "../lib/db";
import { authenticate, canEditContent, type SessionPayload } from "../lib/auth";
import { normalizeWhatsAppNumber, getWhatsAppUrl } from "../lib/utils";
import { getWebSlugFromTenantId, resolveTenantFromWebParam } from "../lib/tenant/resolver";
import { parseLecturerInput } from "../lib/lecturer-input";
import { parseSocialLinks, toSocialUrl } from "../lib/social-links";
import { parseAttractions } from "../lib/attraction-input";
import { DEFAULT_DESTINATION_IMAGE, canOptimizeImage, parseDestinationImages, toDirectImageUrl } from "../lib/destination-images";
import {
  CONTENT_MODULES,
  CONTENT_MODULE_KEYS,
  getContentModule,
  parseContentInput,
  toContentFormValues,
  type ContentModuleKey,
} from "../lib/content-modules";
import { CONTENT_STORES } from "../lib/content-module-db";
import { DEVELOPER_USER_ID, INITIAL_TENANTS } from "../lib/db/mock-data";

// The suite runs against a real database: rows it writes get a per-run suffix and are removed afterwards.
const runId = Date.now().toString(36);
const cleanupIds = {
  tenantIds: [] as string[],
  userIds: [] as string[],
  destinationIds: [] as string[],
  approvalIds: [] as string[],
  logIds: [] as string[],
  logEntityIds: [] as string[],
  lecturerIds: [] as string[],
  contentItems: [] as { key: ContentModuleKey; id: string }[],
};

async function cleanup() {
  await prisma.activityLog.deleteMany({
    where: { OR: [{ id: { in: cleanupIds.logIds } }, { entityId: { in: cleanupIds.logEntityIds } }] },
  });
  await prisma.lecturer.deleteMany({ where: { id: { in: cleanupIds.lecturerIds } } });
  await prisma.contentApproval.deleteMany({ where: { id: { in: cleanupIds.approvalIds } } });
  await prisma.destination.deleteMany({ where: { id: { in: cleanupIds.destinationIds } } });
  const contentIds = (key: ContentModuleKey) => ({
    where: { id: { in: cleanupIds.contentItems.filter((item) => item.key === key).map((item) => item.id) } },
  });
  await prisma.accommodation.deleteMany(contentIds("accommodations"));
  await prisma.culinary.deleteMany(contentIds("culinary"));
  await prisma.vehicle.deleteMany(contentIds("vehicles"));
  await prisma.fashion.deleteMany(contentIds("fashion"));
  await prisma.tourGuide.deleteMany(contentIds("tour-guides"));
  await prisma.grocery.deleteMany(contentIds("groceries"));
  await prisma.documentation.deleteMany(contentIds("documentations"));
  await prisma.user.deleteMany({ where: { id: { in: cleanupIds.userIds } } });
  await prisma.tenant.deleteMany({ where: { id: { in: cleanupIds.tenantIds } } });
}

async function runTestSuite() {
  console.log("==========================================================");
  console.log("🚀 MEMULAI SYSTEM TEST SUITE: MULTI-TENANT TOURISM CMS");
  console.log("==========================================================\n");

  let passed = 0;
  let total = 0;

  function test(name: string, fn: () => void | Promise<void>) {
    total++;
    try {
      fn();
      console.log(`  ✓ [TEST ${total}] ${name}`);
      passed++;
    } catch (err: unknown) {
      console.error(`  ✗ [FAIL ${total}] ${name}:`, err);
      throw err;
    }
  }

  async function testAsync(name: string, fn: () => Promise<void>) {
    total++;
    try {
      await fn();
      console.log(`  ✓ [TEST ${total}] ${name}`);
      passed++;
    } catch (err: unknown) {
      console.error(`  ✗ [FAIL ${total}] ${name}:`, err);
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // 1. WhatsApp Normalization & URL Generation
  // ---------------------------------------------------------------------------
  test("1. WhatsApp Normalization: Indonesian formats", () => {
    assert.strictEqual(normalizeWhatsAppNumber("081234567890"), "6281234567890");
    assert.strictEqual(normalizeWhatsAppNumber("+62 812-3456-7890"), "6281234567890");
    assert.strictEqual(normalizeWhatsAppNumber("0813-9876-5432"), "6281398765432");
    assert.strictEqual(normalizeWhatsAppNumber("8123456789"), "628123456789");
    assert.strictEqual(normalizeWhatsAppNumber("invalid-number"), null);
    assert.strictEqual(normalizeWhatsAppNumber(""), null);

    const waUrl = getWhatsAppUrl("081234567890", "Halo Wisata");
    assert.strictEqual(waUrl, "https://wa.me/6281234567890?text=Halo%20Wisata");
    for (const tenant of INITIAL_TENANTS) {
      assert.strictEqual(tenant.settings.contactPhone, "+62 858-4020-0305");
      assert.strictEqual(getWhatsAppUrl(tenant.settings.contactPhone), "https://wa.me/6285840200305");
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Authentication & Bcrypt Verification
  // ---------------------------------------------------------------------------
  await testAsync("2. Authentication: Superadmin & Website Admin login", async () => {
    const superLogin = await authenticate("superadmin@tourism.id", "password123");
    assert.strictEqual(superLogin.success, true);
    assert.strictEqual(superLogin.user?.isSuperadmin, true);

    const developerLogin = await authenticate("developer@tourism.id", "password123");
    assert.strictEqual(developerLogin.success, true);
    assert.strictEqual(developerLogin.user?.isSuperadmin, true);

    // The developer account can log in but never shows up in user lists.
    assert.ok(!(await db.getUsers()).some((u) => u.id === DEVELOPER_USER_ID || u.email === "developer@tourism.id"));
    assert.ok((await db.getUsers()).some((u) => u.email === "superadmin@tourism.id"));
    assert.ok(await db.getUserById(DEVELOPER_USER_ID));

    const adminLogin = await authenticate("syahrul@wisata-a.com", "password123");
    assert.strictEqual(adminLogin.success, true);
    assert.strictEqual(adminLogin.user?.tenantMemberships[0]?.role, "WEBSITE_ADMIN");

    const failLogin = await authenticate("syahrul@wisata-a.com", "wrongpassword");
    assert.strictEqual(failLogin.success, false);
  });

  // ---------------------------------------------------------------------------
  // 3. Tenant Resolution & Domain Matching
  // ---------------------------------------------------------------------------
  await testAsync("3. Tenant Resolution: Resolve tenant by hostname & web endpoints", async () => {
    const tenantA = await db.getTenantByDomain("wisata-a.localhost:3000");
    assert.strictEqual(tenantA?.slug, "wisata-a");

    const tenantB = await db.getTenantByDomain("wisata-b.localhost:3000");
    assert.strictEqual(tenantB?.slug, "wisata-b");

    const tenantC = await db.getTenantByDomain("wisata-c.localhost:3000");
    assert.strictEqual(tenantC?.slug, "wisata-c");

    // Endpoint parameter resolution: web-a … web-e
    assert.strictEqual(resolveTenantFromWebParam("web-a"), "tenant-a");
    assert.strictEqual(resolveTenantFromWebParam("web-b"), "tenant-b");
    assert.strictEqual(resolveTenantFromWebParam("web-c"), "tenant-c");
    assert.strictEqual(resolveTenantFromWebParam("web-d"), "tenant-d");
    assert.strictEqual(resolveTenantFromWebParam("web-e"), "tenant-e");
    assert.strictEqual(resolveTenantFromWebParam("web-z"), "tenant-a");
    assert.strictEqual(getWebSlugFromTenantId("tenant-e"), "web-e");

    const tenantE = await db.getTenantById("tenant-e");
    assert.strictEqual(tenantE?.name, "Navigaratours");
    for (const initialTenant of INITIAL_TENANTS) {
      const tenant = await db.getTenantById(initialTenant.id);
      assert.strictEqual(tenant?.settings.contactPhone, "+62 858-4020-0305");
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Tenant Isolation: Data isolation between tenants
  // ---------------------------------------------------------------------------
  await testAsync("4. Tenant Isolation: Contents isolated by tenant_id", async () => {
    const destA = await db.getDestinations({ tenantId: "tenant-a" });
    const destB = await db.getDestinations({ tenantId: "tenant-b" });

    // Assert items belong strictly to their tenant
    assert.ok(destA.length > 0);
    assert.ok(destA.every((d) => d.tenantId === "tenant-a"));

    assert.ok(destB.length > 0);
    assert.ok(destB.every((d) => d.tenantId === "tenant-b"));

    // Check no cross-contamination
    const overlap = destA.some((a) => destB.some((b) => b.id === a.id));
    assert.strictEqual(overlap, false);
  });

  // ---------------------------------------------------------------------------
  // 5. User Quota Limit (Strict MAX 30 Users per Tenant)
  // ---------------------------------------------------------------------------
  await testAsync("5. User Quota: Rejects 31st user when tenant quota is full", async () => {
    const quotaTenant = await db.createTenant({
      name: "Tenant Kuota Test",
      slug: `quota-test-${runId}`,
      description: "Test",
      status: "ACTIVE",
      brandColor: "#533afd",
      domains: [{ domain: `quota-${runId}.localhost`, isPrimary: true }],
      settings: {
        siteName: "Quota Test",
        heroTitle: "Title",
        heroSubtitle: "Sub",
        heroBannerUrl: "",
        contactPhone: "",
        contactEmail: "",
        contactAddress: "",
        seoTitle: "",
        seoDescription: "",
        approvalActive: false,
      },
      features: {},
    });
    cleanupIds.tenantIds.push(quotaTenant.id);
    const testTenantId = quotaTenant.id;

    // Populate exactly 30 users
    for (let i = 1; i <= 30; i++) {
      const res = await db.createUser({
        name: `User ${i}`,
        email: `quota_user_${i}_${runId}@test.com`,
        passwordHash: "hash",
        phone: "081",
        avatarUrl: "",
        isSuperadmin: false,
        status: "ACTIVE",
        tenantMemberships: [{ tenantId: testTenantId, role: "CONTENT_MANAGER" }],
      });
      assert.strictEqual(res.success, true);
      cleanupIds.userIds.push(res.user!.id);
    }

    const count = await db.countTenantUsers(testTenantId);
    assert.strictEqual(count, 30);

    // Attempt to create the 31st user -> MUST BE REJECTED!
    const overflowAttempt = await db.createUser({
      name: "User Ke-31",
      email: `quota_user_31_${runId}@test.com`,
      passwordHash: "hash",
      phone: "081",
      avatarUrl: "",
      isSuperadmin: false,
      status: "ACTIVE",
      tenantMemberships: [{ tenantId: testTenantId, role: "CONTENT_MANAGER" }],
    });

    assert.strictEqual(overflowAttempt.success, false);
    assert.ok(overflowAttempt.error?.includes("30 pengguna"));
  });

  // ---------------------------------------------------------------------------
  // 6. Content Uploader Attribution & Immutable CreatedBy
  // ---------------------------------------------------------------------------
  await testAsync("6. Uploader Attribution: createdById immutable upon edit", async () => {
    const originalAuthorId = "user-author-a";
    const newEditorId = "user-admin-a";

    // 1. Create content
    const created = await db.createDestination(
      {
        tenantId: "tenant-a",
        name: "Pantai Eksotis Baru",
        slug: `pantai-eksotis-baru-${runId}`,
        category: "Pantai",
        shortDescription: "Pantai indah",
        description: "Deskripsi lengkap",
        address: "Jl. Pantai",
        city: "Pesisir",
        province: "Nusantara",
        ticketPrice: 20000,
        openingHours: "08:00 - 17:00",
        facilities: ["Parkir", "Toilet"],
        mainImage: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e",
        gallery: [],
        whatsappNumber: "081234567890",
        status: "DRAFT",
        isFeatured: false,
      },
      originalAuthorId
    );
    cleanupIds.destinationIds.push(created.id);

    assert.strictEqual(created.createdById, originalAuthorId);
    assert.strictEqual(created.updatedById, originalAuthorId);

    // 2. Edit content by a different user
    const updated = await db.updateDestination(
      created.id,
      { name: "Pantai Eksotis Baru (Edited)", ticketPrice: 35000 },
      newEditorId
    );

    // Assert: createdById MUST NEVER CHANGE!
    assert.strictEqual(updated?.createdById, originalAuthorId);
    // Assert: updatedById is updated to the new editor
    assert.strictEqual(updated?.updatedById, newEditorId);
    assert.strictEqual(updated?.name, "Pantai Eksotis Baru (Edited)");
  });

  // ---------------------------------------------------------------------------
  // 7. Content Approval Workflow
  // ---------------------------------------------------------------------------
  await testAsync("7. Content Approval: Workflow pending -> approve/reject", async () => {
    const entityId = `dest-test-appr-${runId}`;
    cleanupIds.logEntityIds.push(entityId);
    const approval = await db.requestApproval(
      {
        tenantId: "tenant-a",
        entityType: "destinations",
        entityId,
        title: "Kawasan Konservasi Laut",
      },
      "user-author-a"
    );
    cleanupIds.approvalIds.push(approval.id);

    assert.strictEqual(approval.status, "PENDING");
    assert.strictEqual(approval.requestedById, "user-author-a");

    // Website Admin reviews and approves
    const reviewed = await db.reviewApproval(
      approval.id,
      "APPROVED",
      undefined,
      "user-admin-a"
    );

    assert.strictEqual(reviewed?.status, "APPROVED");
    assert.strictEqual(reviewed?.reviewedById, "user-admin-a");
  });

  // ---------------------------------------------------------------------------
  // 8. Feature Management Matrix (ON / OFF)
  // ---------------------------------------------------------------------------
  await testAsync("8. Feature Management: Dynamic module enable/disable", async () => {
    const tenantId = "tenant-a";
    const originallyEnabled = await db.isFeatureEnabled(tenantId, "fashion");

    // Disable fashion module
    await db.updateTenantFeature(tenantId, "fashion", false);
    let isFashionEnabled = await db.isFeatureEnabled(tenantId, "fashion");
    assert.strictEqual(isFashionEnabled, false);

    // Re-enable fashion module
    await db.updateTenantFeature(tenantId, "fashion", true);
    isFashionEnabled = await db.isFeatureEnabled(tenantId, "fashion");
    assert.strictEqual(isFashionEnabled, true);

    await db.updateTenantFeature(tenantId, "fashion", originallyEnabled);
  });

  // ---------------------------------------------------------------------------
  // 9. Activity Audit Logs
  // ---------------------------------------------------------------------------
  await testAsync("9. Activity Audit Logs: Logging mutations with actor identity", async () => {
    const log = await db.logActivity({
      tenantId: "tenant-a",
      actorUserId: "user-admin-a",
      action: "SECURITY_TEST_AUDIT",
      entityType: "System",
      description: "Verifikasi pencatatan audit log sistem",
    });
    cleanupIds.logIds.push(log.id);

    assert.ok(log.id);
    const logs = await db.getActivityLogs("tenant-a", 10);
    assert.ok(logs.some((l) => l.action === "SECURITY_TEST_AUDIT"));
  });

  // ---------------------------------------------------------------------------
  // 10. Endpoint-Isolated Login & Superadmin Multi-Access
  // ---------------------------------------------------------------------------
  await testAsync("10. Endpoint-Isolated Login: /web-[a/b/c]/login isolation & Superadmin access", async () => {
    // Helper function matching login route authorization logic
    const checkLoginAccess = async (email: string, pass: string, web: string) => {
      const authRes = await authenticate(email, pass);
      if (!authRes.success || !authRes.user) return { status: 401, error: "Invalid credentials" };
      const user = authRes.user;
      if (user.isSuperadmin) {
        return { status: 200, redirectTo: "/superadmin" };
      }
      const targetTenantId = resolveTenantFromWebParam(web);
      const hasAccess = user.tenantMemberships.some((m) => m.tenantId === targetTenantId);
      if (!hasAccess) {
        return { status: 403, error: `Akses ditolak untuk endpoint ${web}` };
      }
      return { status: 200, redirectTo: `/${web}/dashboard` };
    };

    // Web A user logs in at /web-a/login -> 200 to /web-a/dashboard
    const userAAtWebA = await checkLoginAccess("syahrul@wisata-a.com", "password123", "web-a");
    assert.strictEqual(userAAtWebA.status, 200);
    assert.strictEqual(userAAtWebA.redirectTo, "/web-a/dashboard");

    // Web A user attempts to log in at /web-b/login -> 403 Forbidden!
    const userAAtWebB = await checkLoginAccess("syahrul@wisata-a.com", "password123", "web-b");
    assert.strictEqual(userAAtWebB.status, 403);

    // Web B user logs in at /web-b/login -> 200 to /web-b/dashboard
    const userBAtWebB = await checkLoginAccess("rahma@wisata-b.com", "password123", "web-b");
    assert.strictEqual(userBAtWebB.status, 200);
    assert.strictEqual(userBAtWebB.redirectTo, "/web-b/dashboard");

    // Web B user attempts to log in at /web-c/login -> 403 Forbidden!
    const userBAtWebC = await checkLoginAccess("rahma@wisata-b.com", "password123", "web-c");
    assert.strictEqual(userBAtWebC.status, 403);

    // Superadmin logs in via /web-a/login -> 200 to /superadmin
    const superAtWebA = await checkLoginAccess("superadmin@tourism.id", "password123", "web-a");
    assert.strictEqual(superAtWebA.status, 200);
    assert.strictEqual(superAtWebA.redirectTo, "/superadmin");

    // Superadmin logs in via /web-b/login -> 200 to /superadmin
    const superAtWebB = await checkLoginAccess("superadmin@tourism.id", "password123", "web-b");
    assert.strictEqual(superAtWebB.status, 200);
    assert.strictEqual(superAtWebB.redirectTo, "/superadmin");

    // Superadmin logs in via /web-c/login -> 200 to /superadmin
    const superAtWebC = await checkLoginAccess("superadmin@tourism.id", "password123", "web-c");
    assert.strictEqual(superAtWebC.status, 200);
    assert.strictEqual(superAtWebC.redirectTo, "/superadmin");
  });

  // ---------------------------------------------------------------------------
  // 11. Login with NIM (username) & changing the password
  // ---------------------------------------------------------------------------
  await testAsync("11. NIM Login & Ganti Kata Sandi", async () => {
    const nim = `99${Date.now().toString().slice(-8)}`;
    const created = await db.createUser({
      name: "Mahasiswa Uji",
      email: `${nim}@mahasiswa.invalid`,
      username: nim,
      passwordHash: bcrypt.hashSync("Sementara123!", 8),
      phone: "",
      avatarUrl: "",
      isSuperadmin: false,
      status: "ACTIVE",
      tenantMemberships: [],
    });
    assert.strictEqual(created.success, true);
    cleanupIds.userIds.push(created.user!.id);
    cleanupIds.logEntityIds.push(created.user!.id);

    assert.strictEqual((await authenticate(` ${nim} `, "Sementara123!")).success, true);
    assert.strictEqual((await authenticate(nim, "salah-sandi")).success, false);
    assert.strictEqual((await authenticate(`${nim}@mahasiswa.invalid`, "Sementara123!")).success, false);

    const duplicate = await db.createUser({ ...created.user!, email: `lain-${nim}@mahasiswa.invalid`, passwordHash: "x" });
    assert.strictEqual(duplicate.success, false);

    const hash = await db.getPasswordHash(created.user!.id);
    assert.ok(hash && bcrypt.compareSync("Sementara123!", hash));
    await db.updatePasswordHash(created.user!.id, bcrypt.hashSync("SandiBaru2026", 8));
    assert.strictEqual((await authenticate(nim, "SandiBaru2026")).success, true);
    assert.strictEqual((await authenticate(nim, "Sementara123!")).success, false);
  });

  // ---------------------------------------------------------------------------
  // 12. Lecturers: global list (no tenant), validated input
  // ---------------------------------------------------------------------------
  await testAsync("12. Data Dosen: CRUD global & validasi input", async () => {
    assert.strictEqual(parseLecturerInput({ name: "  " }).error, "Nama dosen wajib diisi.");
    assert.ok(parseLecturerInput({ name: "A", email: "bukan-email" }).error);
    assert.ok(parseLecturerInput({ name: "A", photoUrl: "javascript:alert(1)" }).error);
    assert.ok(parseLecturerInput({ name: "A", photoUrl: "//evil.example/x.jpg" }).error);
    assert.ok(parseLecturerInput({ name: "A".repeat(121) }).error);

    const { data } = parseLecturerInput({ name: ` Dosen Uji ${runId} `, nidn: "0912345678", email: "dosen@kampus.ac.id" });
    assert.strictEqual(data?.name, `Dosen Uji ${runId}`);

    const created = await db.createLecturer(data!);
    cleanupIds.lecturerIds.push(created.id);
    assert.strictEqual(created.position, undefined);
    assert.ok((await db.getLecturers()).some((l) => l.id === created.id));

    const updated = await db.updateLecturer(created.id, { ...data!, position: "Dosen Pengampu", email: "" });
    assert.strictEqual(updated?.position, "Dosen Pengampu");
    assert.strictEqual(updated?.email, undefined);

    assert.ok(await db.deleteLecturer(created.id));
    assert.strictEqual(await db.deleteLecturer(created.id), null);
    assert.strictEqual(await db.updateLecturer(created.id, data!), null);
  });

  // ---------------------------------------------------------------------------
  // 13. Public profile: social links must point to the platform's own https domain
  // ---------------------------------------------------------------------------
  await testAsync("13. Profil Publik: validasi link media sosial", async () => {
    assert.strictEqual(toSocialUrl("instagram", "@aline.b"), "https://www.instagram.com/aline.b");
    assert.strictEqual(toSocialUrl("tiktok", "aline_b"), "https://www.tiktok.com/@aline_b");
    assert.strictEqual(
      toSocialUrl("facebook", "facebook.com/profile.php?id=100012345"),
      "https://facebook.com/profile.php?id=100012345"
    );
    assert.strictEqual(toSocialUrl("x", "http://twitter.com/aline"), "https://twitter.com/aline");
    assert.strictEqual(toSocialUrl("instagram", "https://evil.example/instagram.com"), null);
    assert.strictEqual(toSocialUrl("instagram", "https://instagram.com.evil.example/x"), null);
    assert.strictEqual(toSocialUrl("github", "javascript:alert(1)"), null);
    assert.ok(parseSocialLinks({ instagram: "https://evil.example/x" }).error);

    const nim = `98${Date.now().toString().slice(-8)}`;
    const created = await db.createUser({
      name: "Profil Uji",
      email: `${nim}@mahasiswa.invalid`,
      username: nim,
      passwordHash: "x",
      phone: "",
      avatarUrl: "",
      isSuperadmin: false,
      status: "ACTIVE",
      tenantMemberships: [],
    });
    cleanupIds.userIds.push(created.user!.id);

    const { data } = parseSocialLinks({ instagram: "aline.b", youtube: " " });
    await db.updateUserProfile(created.user!.id, { phone: "081234567890", socialLinks: data! });
    const user = await db.getUserById(created.user!.id);
    assert.deepStrictEqual(user?.socialLinks, { instagram: "https://www.instagram.com/aline.b" });
    assert.strictEqual(user?.phone, "081234567890");
  });

  // ---------------------------------------------------------------------------
  // 14. DTW (Daya Tarik Wisata) belong to a destination and keep their order
  // ---------------------------------------------------------------------------
  await testAsync("14. DTW: daya tarik wisata per destinasi", async () => {
    assert.ok(parseAttractions("bukan-daftar").error);
    assert.ok(parseAttractions([{ name: " " }]).error);
    assert.ok(parseAttractions([{ name: "A", image: "javascript:alert(1)" }]).error);
    assert.ok(parseAttractions([{ name: "A", ticketPrice: -1 }]).error);

    const { data } = parseAttractions([
      { name: " Pantai Uji ", category: "Pantai & Pesisir", ticketPrice: "15000" },
      { name: "Air Terjun Uji", image: "/images/seed/air-terjun-1.webp" },
    ]);
    assert.strictEqual(data?.[0].name, "Pantai Uji");
    assert.strictEqual(data?.[0].ticketPrice, 15000);

    const name = `Kawasan Uji ${runId}`;
    const destination = await db.createDestination(
      {
        tenantId: "tenant-a",
        name,
        slug: `kawasan-uji-${runId}`,
        category: "Wisata Bahari & Pesisir",
        shortDescription: "Kawasan uji",
        description: "Kawasan uji",
        address: "",
        city: "Pesisir",
        province: "Nusantara",
        ticketPrice: 0,
        openingHours: "24 Jam",
        facilities: [],
        mainImage: "/images/seed/pulau-1.webp",
        gallery: [],
        whatsappNumber: "",
        status: "PUBLISHED",
        isFeatured: false,
      },
      "user-admin-a",
      data
    );
    cleanupIds.destinationIds.push(destination.id);

    const attractions = await db.getAttractions(destination.id);
    assert.deepStrictEqual(attractions.map((a) => a.name), ["Pantai Uji", "Air Terjun Uji"]);
    assert.strictEqual(attractions[1].ticketPrice, 0);
    const page = await db.getDestinationsPage({ tenantId: "tenant-a", search: name, page: 1, pageSize: 5 });
    assert.strictEqual(page.items[0]?.attractionCount, 2);

    // Saving without a DTW list keeps it; saving with one replaces it.
    await db.updateDestination(destination.id, { shortDescription: "Diperbarui" }, "user-admin-a");
    assert.strictEqual((await db.getAttractions(destination.id)).length, 2);
    await db.updateDestination(destination.id, {}, "user-admin-a", [data![1]]);
    assert.deepStrictEqual((await db.getAttractions(destination.id)).map((a) => a.name), ["Air Terjun Uji"]);
  });

  // ---------------------------------------------------------------------------
  // 15. Destination photo slider: main photo + gallery links
  // ---------------------------------------------------------------------------
  test("15. Foto Destinasi: validasi link gambar slider", () => {
    const ok = parseDestinationImages(" https://example.com/a.jpg ", ["/images/seed/pulau-1.webp", "", "https://example.com/b.jpg"]);
    assert.deepStrictEqual(ok.data, {
      mainImage: "https://example.com/a.jpg",
      gallery: ["/images/seed/pulau-1.webp", "https://example.com/b.jpg"],
    });
    assert.ok(parseDestinationImages("http://example.com/a.jpg", []).error);
    assert.ok(parseDestinationImages("https://example.com/a.jpg", ["//evil.example/x.jpg"]).error);
    assert.ok(parseDestinationImages("", Array(11).fill("/images/seed/pulau-1.webp")).error);
    assert.strictEqual(parseDestinationImages("", []).data?.mainImage, DEFAULT_DESTINATION_IMAGE);

    assert.strictEqual(canOptimizeImage("https://images.unsplash.com/photo-1?w=800"), true);
    assert.strictEqual(canOptimizeImage("/images/seed/pulau-1.webp"), true);
    assert.strictEqual(canOptimizeImage("https://example.com/a.jpg"), false);

    // Google Drive share links become direct image links (the preview page is HTML, not an image).
    const driveImage = "https://lh3.googleusercontent.com/d/1AbCdEfGhIjK-lmno_PQ";
    assert.strictEqual(toDirectImageUrl("https://drive.google.com/file/d/1AbCdEfGhIjK-lmno_PQ/view?usp=sharing"), driveImage);
    assert.strictEqual(toDirectImageUrl("https://drive.google.com/open?id=1AbCdEfGhIjK-lmno_PQ"), driveImage);
    assert.strictEqual(toDirectImageUrl("https://drive.google.com/uc?export=view&id=1AbCdEfGhIjK-lmno_PQ"), driveImage);
    assert.strictEqual(toDirectImageUrl("https://example.com/drive.google.com/file/d/x"), "https://example.com/drive.google.com/file/d/x");
    assert.deepStrictEqual(
      parseDestinationImages("https://drive.google.com/file/d/1AbCdEfGhIjK-lmno_PQ/view?pli=1", []).data?.mainImage,
      driveImage
    );
    assert.strictEqual(
      parseAttractions([{ name: "A", image: "https://drive.google.com/file/d/1AbCdEfGhIjK-lmno_PQ/view" }]).data?.[0].image,
      driveImage
    );
  });

  // ---------------------------------------------------------------------------
  // 16. Content ownership: only the uploader edits/deletes, everyone else only views
  // ---------------------------------------------------------------------------
  test("16. Kepemilikan Konten: hanya pengunggah yang bisa mengedit", () => {
    const member = (userId: string, role: "WEBSITE_ADMIN" | "CONTENT_MANAGER", tenantId = "tenant-a"): SessionPayload => ({
      userId,
      email: `${userId}@test`,
      name: userId,
      isSuperadmin: false,
      tenantMemberships: [{ tenantId, role }],
    });
    const byAhmad = { tenantId: "tenant-a", createdById: "user-author-a" };

    assert.strictEqual(canEditContent(member("user-author-a", "CONTENT_MANAGER"), byAhmad), true);
    assert.strictEqual(canEditContent(member("user-other-a", "CONTENT_MANAGER"), byAhmad), false);
    assert.strictEqual(canEditContent(member("user-admin-a", "WEBSITE_ADMIN"), byAhmad), false);
    // Same user id but no membership in the content's website.
    assert.strictEqual(canEditContent(member("user-author-a", "CONTENT_MANAGER", "tenant-b"), byAhmad), false);
    assert.strictEqual(
      canEditContent({ ...member("user-superadmin", "WEBSITE_ADMIN"), isSuperadmin: true, tenantMemberships: [] }, byAhmad),
      true
    );
  });

  // ---------------------------------------------------------------------------
  // 17. Content modules other than destinations: one form definition, validated on the server
  // ---------------------------------------------------------------------------
  await testAsync("17. Modul Konten: validasi form, tambah, edit & hapus", async () => {
    const accommodation = CONTENT_MODULES.accommodations;
    const accommodationBody = { name: " Resor Uji ", accommodationType: "Resor", description: "Uji" };
    assert.ok(parseContentInput(accommodation, { name: "Resor Uji", accommodationType: "Resor" }).error);
    const parsed = parseContentInput(accommodation, {
      ...accommodationBody,
      facilities: "Wi-Fi, , Kolam Renang",
      images: ["https://drive.google.com/file/d/1AbCdEfGhIjK-lmno_PQ/view", ""],
      whatsappNumber: "0812-3456-7890",
    });
    assert.strictEqual(parsed.data?.name, "Resor Uji");
    assert.deepStrictEqual(parsed.data?.facilities, ["Wi-Fi", "Kolam Renang"]);
    assert.deepStrictEqual(parsed.data?.images, ["https://lh3.googleusercontent.com/d/1AbCdEfGhIjK-lmno_PQ"]);
    assert.strictEqual(parsed.data?.priceRange, "");
    assert.ok(parseContentInput(accommodation, { ...accommodationBody, whatsappNumber: "<b>0812</b>" }).error);
    assert.ok(parseContentInput(accommodation, { ...accommodationBody, images: ["javascript:alert(1)"] }).error);
    assert.ok(parseContentInput(accommodation, { ...accommodationBody, name: { $ne: "" } }).error);

    const vehicles = CONTENT_MODULES.vehicles;
    const vehicleBody = { serviceName: "Sewa Uji", vehicleType: "Mobil", description: "Uji", rentalPrice: "350000", capacity: "7" };
    assert.strictEqual(parseContentInput(vehicles, vehicleBody).data?.capacity, 7);
    assert.ok(parseContentInput(vehicles, { ...vehicleBody, capacity: "2.5" }).error);
    assert.ok(parseContentInput(vehicles, { ...vehicleBody, rentalPrice: "-1" }).error);

    const docs = CONTENT_MODULES.documentations;
    const docBody = { title: "Dok Uji", documentationType: "Foto", description: "Uji", mediaUrl: "/images/seed/perahu-1.webp" };
    assert.strictEqual(parseContentInput(docs, { ...docBody, eventDate: "2026-11-10" }).data?.eventDate, "2026-11-10");
    assert.ok(parseContentInput(docs, { ...docBody, eventDate: "10/11/2026" }).error);
    assert.ok(parseContentInput(docs, { ...docBody, socialMediaLink: "/\\evil.example" }).error);
    assert.strictEqual(getContentModule("constructor"), undefined);

    // Every module can be added, opened in the form, edited and deleted through its store.
    for (const key of CONTENT_MODULE_KEYS) {
      const contentModule = CONTENT_MODULES[key];
      const body: Record<string, string> = {};
      for (const field of contentModule.fields) {
        if (!field.required) continue;
        body[field.key] =
          field.type === "number" || field.type === "integer"
            ? "1"
            : field.type === "link"
              ? "/images/seed/perahu-1.webp"
              : `Uji ${key} ${runId}`;
      }
      const { data, error } = parseContentInput(contentModule, body);
      assert.ok(data, `${key}: ${error}`);

      const store = CONTENT_STORES[key];
      const created = await store.create(
        {
          ...data,
          ...(contentModule.hasSlug && { slug: `uji-${key}-${runId}` }),
          tenantId: "tenant-a",
          status: "PUBLISHED",
        },
        "user-author-a"
      );
      cleanupIds.contentItems.push({ key, id: created.id });

      const values = toContentFormValues(contentModule, created);
      assert.strictEqual(values[contentModule.titleField], `Uji ${key} ${runId}`);

      const edited = parseContentInput(contentModule, { ...values, [contentModule.titleField]: `Diubah ${runId}` });
      assert.ok(edited.data, `${key}: ${edited.error}`);
      const updated = await store.update(created.id, { ...edited.data, status: "PUBLISHED" }, "user-admin-a");
      assert.strictEqual(toContentFormValues(contentModule, updated!)[contentModule.titleField], `Diubah ${runId}`);
      assert.strictEqual(updated!.createdById, "user-author-a");
      assert.strictEqual(updated!.updatedById, "user-admin-a");

      assert.strictEqual(await store.remove(created.id), true);
      assert.strictEqual(await store.getById(created.id), null);
    }
  });

  // ---------------------------------------------------------------------------
  // 18. Dashboard list tabs: own uploads vs. uploads by others
  // ---------------------------------------------------------------------------
  await testAsync("18. Tab Unggahan: unggahan sendiri vs. unggahan orang lain", async () => {
    const counts = await db.countUploads("destinations", "tenant-a", "user-author-a");
    const all = await db.getDestinationsPage({ tenantId: "tenant-a", page: 1, pageSize: 1 });
    assert.ok(counts.mine > 0 && counts.others > 0);
    assert.strictEqual(counts.mine + counts.others, all.total);

    const mine = await db.getDestinationsPage({ tenantId: "tenant-a", createdBy: "user-author-a", page: 1, pageSize: 100 });
    const others = await db.getDestinationsPage({ tenantId: "tenant-a", notCreatedBy: "user-author-a", page: 1, pageSize: 100 });
    assert.strictEqual(mine.total, counts.mine);
    assert.strictEqual(others.total, counts.others);
    assert.ok(mine.items.every((d) => d.createdById === "user-author-a"));
    assert.ok(others.items.every((d) => d.createdById !== "user-author-a"));
  });

  console.log("\n==========================================================");
  console.log(`🎉 HASIL PENGUJIAN: ${passed}/${total} PENGUJIAN BERHASIL (100% PASS)`);
  console.log("==========================================================");
}

runTestSuite()
  .catch((err) => {
    console.error("Test failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
  });
