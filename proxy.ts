import { NextResponse, type NextRequest } from "next/server";
import { WEB_SLUG_HEADER, isWebSlug } from "@/lib/tenant/web-slugs";

// On a website's own domain (nginx sends X-Web-Slug, e.g. web-a for nusavista.upw26.com) URLs carry no
// /web-a prefix: /login is served by /web-a/login. Without the header, routing stays path-based (/web-a/...).
export function proxy(request: NextRequest) {
  const web = request.headers.get(WEB_SLUG_HEADER) ?? "";
  if (!isWebSlug(web)) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname === `/${web}` || pathname.startsWith(`/${web}/`)) {
    // Links rendered by the app still include the prefix. Next.js turns same-host redirects into relative
    // Location headers, so the public scheme behind nginx does not matter.
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(web.length + 1) || "/";
    return NextResponse.redirect(url, 307);
  }

  // Another website's pages (superadmin managing several sites) and the superadmin console stay as they are.
  if (isWebSlug(pathname.split("/")[1]) || pathname === "/superadmin" || pathname.startsWith("/superadmin/")) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? `/${web}` : `/${web}${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Pages only: no API routes, Next.js internals or files (anything with a dot, e.g. /images/seed/x.webp).
  matcher: ["/((?!api/|_next/|.*\\.).*)"],
};
