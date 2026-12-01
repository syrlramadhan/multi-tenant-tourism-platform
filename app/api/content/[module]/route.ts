import { NextResponse } from "next/server";
import { getCurrentUser, hasTenantAccess } from "@/lib/auth";
import { resolveCurrentTenant } from "@/lib/tenant/resolver";
import { db } from "@/lib/db";
import { getContentModule, parseContentInput, slugify } from "@/lib/content-modules";
import { CONTENT_STORES } from "@/lib/content-module-db";

/** Adds an item to one of the content modules (see lib/content-modules.ts) of the current website. */
export async function POST(request: Request, { params }: { params: Promise<{ module: string }> }) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contentModule = getContentModule((await params).module);
    if (!contentModule) {
      return NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }
    const input = body as Record<string, unknown>;

    // The dashboard sends its web segment (web-a/web-b/web-c); host/cookie resolution is the fallback.
    const tenant = await resolveCurrentTenant(typeof input.web === "string" ? input.web : undefined);
    if (!tenant) {
      return NextResponse.json({ error: "Tenant tidak ditemukan" }, { status: 404 });
    }
    if (!hasTenantAccess(sessionUser, tenant.id)) {
      return NextResponse.json({ error: "Anda tidak memiliki akses ke website ini." }, { status: 403 });
    }
    if (!(await db.isFeatureEnabled(tenant.id, contentModule.feature))) {
      return NextResponse.json(
        { error: `Modul ${contentModule.label} sedang dinonaktifkan oleh Superadmin pada website ini.` },
        { status: 403 }
      );
    }

    const { data, error } = parseContentInput(contentModule, input);
    if (!data) {
      return NextResponse.json({ error }, { status: 400 });
    }

    const title = String(data[contentModule.titleField]);
    // The uploader is always the session user, and there is no review step: new content goes live immediately.
    const item = await CONTENT_STORES[contentModule.key].create(
      {
        ...data,
        ...(contentModule.hasSlug && { slug: `${slugify(title)}-${Date.now().toString(36)}` }),
        tenantId: tenant.id,
        status: "PUBLISHED",
      },
      sessionUser.userId
    );

    await db.logActivity({
      tenantId: tenant.id,
      actorUserId: sessionUser.userId,
      action: `CREATE_${contentModule.logAction}`,
      entityType: contentModule.entityType,
      entityId: item.id,
      description: `Menambahkan ${contentModule.noun}: ${title}`,
    });

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error: unknown) {
    console.error("Create content error:", error);
    return NextResponse.json({ error: "Gagal menyimpan data." }, { status: 500 });
  }
}
