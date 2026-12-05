import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";
import { WEB_SLUG_HEADER, isWebSlug } from "@/lib/tenant/web-slugs";

export async function GET(request: Request) {
  const web = new URL(request.url).searchParams.get("web") ?? "";
  // On a website's own domain /login is that website's login page.
  const target = request.headers.get(WEB_SLUG_HEADER) ? "/login" : `/${isWebSlug(web) ? web : "web-a"}/login`;
  // Relative Location: behind nginx request.url may not carry the public scheme/host.
  return new NextResponse(null, { status: 307, headers: { Location: target } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  await clearSession();
  if (request.headers.get("accept")?.includes("text/html")) {
    const web = new URL(request.url).searchParams.get("web") ?? "";
    const target = request.headers.get(WEB_SLUG_HEADER) ? "/login" : `/${isWebSlug(web) ? web : "web-a"}/login`;
    return new NextResponse(null, { status: 303, headers: { Location: target } });
  }
  return NextResponse.json({ success: true });
}
