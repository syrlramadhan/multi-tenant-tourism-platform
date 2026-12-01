import { NextResponse } from "next/server";
import { NOT_CONTENT_OWNER_MESSAGE, canEditContent, getCurrentUser, hasTenantAccess, type SessionPayload } from "@/lib/auth";
import { db } from "@/lib/db";
import { getContentModule, parseContentInput, type ContentModule } from "@/lib/content-modules";
import { CONTENT_STORES, type ContentRecord } from "@/lib/content-module-db";

type Params = { params: Promise<{ module: string; id: string }> };

/** Loads the item and checks that the session user uploaded it (superadmins may moderate). */
async function loadOwnItem(
  { params }: Params
): Promise<
  | { response: NextResponse }
  | { sessionUser: SessionPayload; contentModule: ContentModule; existing: ContentRecord & Record<string, unknown> }
> {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { module, id } = await params;
  const contentModule = getContentModule(module);
  const existing = contentModule ? await CONTENT_STORES[contentModule.key].getById(id) : null;
  if (!contentModule || !existing) {
    return { response: NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 }) };
  }

  if (!hasTenantAccess(sessionUser, existing.tenantId)) {
    return { response: NextResponse.json({ error: "Anda tidak memiliki akses ke website ini." }, { status: 403 }) };
  }
  if (!canEditContent(sessionUser, existing)) {
    return { response: NextResponse.json({ error: NOT_CONTENT_OWNER_MESSAGE }, { status: 403 }) };
  }

  return { sessionUser, contentModule, existing: existing as ContentRecord & Record<string, unknown> };
}

export async function PUT(request: Request, context: Params) {
  try {
    const loaded = await loadOwnItem(context);
    if ("response" in loaded) return loaded.response;
    const { sessionUser, contentModule, existing } = loaded;

    if (!(await db.isFeatureEnabled(existing.tenantId, contentModule.feature))) {
      return NextResponse.json(
        { error: `Modul ${contentModule.label} sedang dinonaktifkan oleh Superadmin pada website ini.` },
        { status: 403 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }
    const { data, error } = parseContentInput(contentModule, body as Record<string, unknown>);
    if (!data) {
      return NextResponse.json({ error }, { status: 400 });
    }

    // updatedById is the session user; there is no review step, so saved content is published.
    const item = await CONTENT_STORES[contentModule.key].update(
      existing.id,
      { ...data, status: "PUBLISHED" },
      sessionUser.userId
    );

    await db.logActivity({
      tenantId: existing.tenantId,
      actorUserId: sessionUser.userId,
      action: `UPDATE_${contentModule.logAction}`,
      entityType: contentModule.entityType,
      entityId: existing.id,
      description: `Memperbarui ${contentModule.noun}: ${String(data[contentModule.titleField])}`,
    });

    return NextResponse.json({ success: true, item });
  } catch (error: unknown) {
    console.error("Update content error:", error);
    return NextResponse.json({ error: "Gagal menyimpan perubahan." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Params) {
  try {
    const loaded = await loadOwnItem(context);
    if ("response" in loaded) return loaded.response;
    const { sessionUser, contentModule, existing } = loaded;

    await CONTENT_STORES[contentModule.key].remove(existing.id);

    await db.logActivity({
      tenantId: existing.tenantId,
      actorUserId: sessionUser.userId,
      action: `DELETE_${contentModule.logAction}`,
      entityType: contentModule.entityType,
      entityId: existing.id,
      description: `Menghapus ${contentModule.noun}: ${String(existing[contentModule.titleField] ?? "")}`,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Delete content error:", error);
    return NextResponse.json({ error: "Gagal menghapus data." }, { status: 500 });
  }
}
