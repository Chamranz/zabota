import { deriveIdentityKey, parseIdentityKey } from "@/core/privacy/identity-crypto";
import { getEnv, isProduction } from "../env";

export interface IdentityKey {
  key: Buffer;
  keyVersion: string;
}

/**
 * Ключ AES-256-GCM для связки «имя ↔ псевдоним».
 *
 * В production требуется явный IDENTITY_ENCRYPTION_KEY (base64, 32 байта).
 * В локальной разработке допустим производный ключ от SESSION_SECRET,
 * чтобы не блокировать сценарии без KMS.
 */
export function getIdentityKey(): IdentityKey {
  const env = getEnv();
  const keyVersion = env.IDENTITY_KEY_VERSION;

  if (env.IDENTITY_ENCRYPTION_KEY) {
    try {
      return {
        key: parseIdentityKey(env.IDENTITY_ENCRYPTION_KEY),
        keyVersion,
      };
    } catch {
      if (isProduction()) {
        throw new Error(
          "IDENTITY_ENCRYPTION_KEY должен быть задан в base64 и давать ровно 32 байта",
        );
      }
    }
  }

  if (isProduction()) {
    throw new Error("IDENTITY_ENCRYPTION_KEY обязателен в production");
  }

  return {
    key: deriveIdentityKey(env.SESSION_SECRET),
    keyVersion: `${keyVersion}-derived`,
  };
}
