import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    const user = session ? await db.getUserById(session.userId) : null;
    if (!session || !user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (newPassword.length < 8) {
      return NextResponse.json({ error: "Kata sandi baru minimal 8 karakter." }, { status: 400 });
    }
    // bcrypt ignores everything after the first 72 bytes.
    if (Buffer.byteLength(newPassword, "utf8") > 72) {
      return NextResponse.json({ error: "Kata sandi baru terlalu panjang (maksimal 72 karakter)." }, { status: 400 });
    }
    if (newPassword === currentPassword) {
      return NextResponse.json({ error: "Kata sandi baru harus berbeda dari kata sandi saat ini." }, { status: 400 });
    }

    const currentHash = await db.getPasswordHash(user.id);
    if (!currentHash || !(await bcrypt.compare(currentPassword, currentHash))) {
      return NextResponse.json({ error: "Kata sandi saat ini salah." }, { status: 400 });
    }

    await db.updatePasswordHash(user.id, await bcrypt.hash(newPassword, 10));
    await db.logActivity({
      tenantId: user.tenantMemberships[0]?.tenantId,
      actorUserId: user.id,
      action: "CHANGE_PASSWORD",
      entityType: "User",
      entityId: user.id,
      description: `${user.name} mengganti kata sandi akunnya`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
  }
}
