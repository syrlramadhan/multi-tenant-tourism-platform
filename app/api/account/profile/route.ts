import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/utils";
import { parseSocialLinks } from "@/lib/social-links";

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    const user = session ? await db.getUserById(session.userId) : null;
    if (!session || !user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (phone && (phone.length > 20 || !normalizeWhatsAppNumber(phone))) {
      return NextResponse.json({ error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." }, { status: 400 });
    }
    const { data: socialLinks, error } = parseSocialLinks(body.socialLinks);
    if (!socialLinks) return NextResponse.json({ error }, { status: 400 });

    await db.updateUserProfile(user.id, { phone, socialLinks });
    await db.logActivity({
      tenantId: user.tenantMemberships[0]?.tenantId,
      actorUserId: user.id,
      action: "UPDATE_PROFILE",
      entityType: "User",
      entityId: user.id,
      description: `${user.name} memperbarui profil publiknya`,
    });

    return NextResponse.json({ success: true, phone, socialLinks });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
  }
}
