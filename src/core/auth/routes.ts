/** Точка входа логина. Здесь middleware снимает недействительную куку сессии. */
export const LOGIN_PATH = "/login";

/**
 * Отличает страницу ввода почты от шага ввода кода: чистим куку только на
 * точке входа, чтобы не мешать установке куки после успешной верификации.
 */
export function isLoginEntryPath(pathname: string): boolean {
  return pathname === LOGIN_PATH;
}
