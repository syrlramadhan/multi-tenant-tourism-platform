import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseLecturerInput } from "@/lib/lecturer-input";

type Context = { params: Promise<{ id: string }> };

const forbidden = () =>
  NextResponse.json({ error: "Hanya Superadmin yang dapat mengelola data dosen." }, { status: 403 });
const notFound = () => NextResponse.json({ error: "Data dosen tidak ditemukan." }, { status: 404 });

export async function PUT(request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user?.isSuperadmin) return forbidden();

    const { data, error } = parseLecturerInput(await request.json().catch(() => null));
    if (!data) return NextResponse.json({ error }, { status: 400 });

    const { id } = await params;
    const lecturer = await db.updateLecturer(id, data);
    if (!lecturer) return notFound();

    await db.logActivity({
      actorUserId: user.userId,
      action: "UPDATE_LECTURER",
      entityType: "Lecturer",
      entityId: id,
      description: `Memperbarui data dosen: ${lecturer.name}`,
    });
    return NextResponse.json({ success: true, lecturer });
  } catch (error) {
    console.error("Update lecturer error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user?.isSuperadmin) return forbidden();

    const { id } = await params;
    const lecturer = await db.deleteLecturer(id);
    if (!lecturer) return notFound();

    await db.logActivity({
      actorUserId: user.userId,
      action: "DELETE_LECTURER",
      entityType: "Lecturer",
      entityId: id,
      description: `Menghapus data dosen: ${lecturer.name}`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete lecturer error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
  }
}
