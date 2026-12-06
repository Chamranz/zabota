import { NextResponse, type NextRequest } from "next/server";

/** Имя cookie дублируем строкой: middleware работает в edge без node:crypto. */
const SESSION_COOKIE_NAME = "zabota_session";

export function middleware(request: NextRequest) {
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (hasSessionCookie) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", request.nextUrl.pathname);

  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/profile/:path*",
    "/consent/:path*",
    "/team/:path*",
    "/survey/:path*",
    "/result/:path*",
    "/help/:path*",
    "/leader/:path*",
  ],
};
