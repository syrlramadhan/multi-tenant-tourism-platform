import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseLecturerInput } from "@/lib/lecturer-input";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.isSuperadmin) {
      return NextResponse.json({ error: "Hanya Superadmin yang dapat mengelola data dosen." }, { status: 403 });
    }

    const { data, error } = parseLecturerInput(await request.json().catch(() => null));
    if (!data) return NextResponse.json({ error }, { status: 400 });

    const lecturer = await db.createLecturer(data);
    await db.logActivity({
      actorUserId: user.userId,
      action: "CREATE_LECTURER",
      entityType: "Lecturer",
      entityId: lecturer.id,
      description: `Menambahkan data dosen: ${lecturer.name}`,
    });
    return NextResponse.json({ success: true, lecturer });
  } catch (error) {
    console.error("Create lecturer error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
  }
}
