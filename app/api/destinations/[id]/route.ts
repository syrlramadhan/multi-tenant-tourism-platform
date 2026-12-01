import { NextResponse } from "next/server";
import { NOT_CONTENT_OWNER_MESSAGE, canEditContent, getCurrentUser, hasTenantAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseAttractions } from "@/lib/attraction-input";
import { parseDestinationImages } from "@/lib/destination-images";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = await db.getDestinationById(id);
    if (!item) {
      return NextResponse.json({ error: "Destinasi tidak ditemukan" }, { status: 404 });
    }
    // Unpublished content is only visible to the tenant's own staff
    if (item.status !== "PUBLISHED") {
      const user = await getCurrentUser();
      if (!user || !hasTenantAccess(user, item.tenantId)) {
        return NextResponse.json({ error: "Destinasi tidak ditemukan" }, { status: 404 });
      }
    }
    return NextResponse.json(item);
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const existing = await db.getDestinationById(id);
    if (!existing) {
      return NextResponse.json({ error: "Destinasi tidak ditemukan" }, { status: 404 });
    }

    if (!hasTenantAccess(sessionUser, existing.tenantId)) {
      return NextResponse.json({ error: "Anda tidak memiliki akses ke website ini." }, { status: 403 });
    }
    if (!canEditContent(sessionUser, existing)) {
      return NextResponse.json({ error: NOT_CONTENT_OWNER_MESSAGE }, { status: 403 });
    }

    // Requests without `attractions` leave the DTW list untouched.
    let attractions;
    if (body.attractions !== undefined) {
      const parsed = parseAttractions(body.attractions);
      if (!parsed.data) return NextResponse.json({ error: parsed.error }, { status: 400 });
      attractions = parsed.data;
    }

    const images = parseDestinationImages(body.mainImage ?? existing.mainImage, body.gallery ?? existing.gallery);
    if (!images.data) return NextResponse.json({ error: images.error }, { status: 400 });

    // Server-side update: updatedById is the session user; there is no review step, so saved content is published.
    const updated = await db.updateDestination(
      id,
      { ...body, ...images.data, status: "PUBLISHED" },
      sessionUser.userId,
      attractions
    );

    // Activity log
    await db.logActivity({
      tenantId: existing.tenantId,
      actorUserId: sessionUser.userId,
      action: "UPDATE_DESTINATION",
      entityType: "Destination",
      entityId: id,
      description: `Memperbarui destinasi wisata: ${updated?.name || existing.name}`,
    });

    return NextResponse.json({ success: true, destination: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.getDestinationById(id);
    if (!existing) {
      return NextResponse.json({ error: "Destinasi tidak ditemukan" }, { status: 404 });
    }

    if (!hasTenantAccess(sessionUser, existing.tenantId)) {
      return NextResponse.json({ error: "Anda tidak memiliki akses ke website ini." }, { status: 403 });
    }
    if (!canEditContent(sessionUser, existing)) {
      return NextResponse.json({ error: NOT_CONTENT_OWNER_MESSAGE }, { status: 403 });
    }

    await db.deleteDestination(id);

    await db.logActivity({
      tenantId: existing.tenantId,
      actorUserId: sessionUser.userId,
      action: "DELETE_DESTINATION",
      entityType: "Destination",
      entityId: id,
      description: `Menghapus destinasi wisata: ${existing.name}`,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
