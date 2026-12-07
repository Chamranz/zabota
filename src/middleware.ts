import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, isLoginEntryPath } from "@/core/auth/routes";

/** Имя cookie дублируем строкой: middleware работает в edge без node:crypto. */
const SESSION_COOKIE_NAME = "zabota_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // На странице входа снимаем недействительную куку: сюда уводит страница при
  // просроченной/отозванной сессии. Один редирект на /login, без цикла.
  if (isLoginEntryPath(pathname)) {
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (hasSessionCookie) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = LOGIN_PATH;
  url.searchParams.set("next", pathname);

  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/login",
    "/profile/:path*",
    "/consent/:path*",
    "/team/:path*",
    "/survey/:path*",
    "/result/:path*",
    "/help/:path*",
    "/leader/:path*",
    "/tests/:path*",
  ],
};
