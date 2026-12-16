import { NextRequest, NextResponse } from "next/server";

const ADMIN_ALLOWED_EXACT = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
]);

function isStaticOrInternal(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/api/")
  );
}

export function middleware(req: NextRequest) {
  const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const host = rawHost.split(":")[0].trim().toLowerCase();
  const adminHost = (process.env.ADMIN_SUBDOMAIN_HOST || "").trim().toLowerCase();
  const { pathname, search } = req.nextUrl;

  const isAdminHost =
    (Boolean(adminHost) && host === adminHost) || host.startsWith("admin.");

  if (isAdminHost) {
    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/admin", req.url));
    }

    if (
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      ADMIN_ALLOWED_EXACT.has(pathname) ||
      isStaticOrInternal(pathname)
    ) {
      return NextResponse.next();
    }

    const publicBase = process.env.APP_URL || "";
    if (publicBase && !publicBase.includes(host)) {
      return NextResponse.redirect(new URL(`${pathname}${search}`, publicBase));
    }
    return NextResponse.redirect(new URL("/admin", req.url));
  }

  // If ADMIN_SUBDOMAIN_HOST is configured (production), keep /admin off the main public domain
  if (adminHost && host !== adminHost) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const protocol = req.headers.get("x-forwarded-proto") || "https";
      return NextResponse.redirect(new URL(`${protocol}://${adminHost}${pathname}${search}`));
    }
    if (pathname.startsWith("/api/admin/")) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
