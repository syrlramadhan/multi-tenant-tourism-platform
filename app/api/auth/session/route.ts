import { NextResponse } from "next/server";
import { refreshSession } from "@/lib/auth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const user = await refreshSession();
  return NextResponse.json(
    user ? { userId: user.userId } : { error: "Sesi berakhir. Silakan masuk kembali." },
    { status: user ? 200 : 401, headers: { "Cache-Control": "no-store" } }
  );
}