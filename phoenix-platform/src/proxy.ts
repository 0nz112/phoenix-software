import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate only: bounces visitors without a session cookie away from private areas.
 * The real authorization happens on the server (DAL) and in the database (RLS).
 */
const PRIVATE = ["/admin", "/sales", "/portal", "/account"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PRIVATE.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    const has = request.cookies.has("__Host-phx_session") || request.cookies.has("phx_session");
    if (!has) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/sales/:path*", "/portal/:path*", "/account/:path*", "/admin", "/sales", "/portal", "/account"],
};
