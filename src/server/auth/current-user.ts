import { cache } from "react";
import { getSessionTokenFromCookies } from "./cookies";
import { getSessionUser } from "./service";

/**
 * Текущий пользователь на время одного запроса.
 * Реальная проверка сессии — только по БД, cookie сама по себе ничего не даёт.
 */
export const getCurrentUser = cache(async () => {
  const token = await getSessionTokenFromCookies();
  if (!token) return null;

  return getSessionUser(token);
});
