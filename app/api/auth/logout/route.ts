import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";
import { WEB_SLUG_HEADER, isWebSlug } from "@/lib/tenant/web-slugs";

export async function GET(request: Request) {
  await clearSession();
  const web = new URL(request.url).searchParams.get("web") ?? "";
  // On a website's own domain /login is that website's login page.
  const target = request.headers.get(WEB_SLUG_HEADER) ? "/login" : `/${isWebSlug(web) ? web : "web-a"}/login`;
  // Relative Location: behind nginx request.url may not carry the public scheme/host.
  return new NextResponse(null, { status: 307, headers: { Location: target } });
}

export async function POST() {
  await clearSession();
  return NextResponse.json({ success: true });
}
