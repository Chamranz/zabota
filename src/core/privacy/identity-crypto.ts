import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Шифрование связки «имя ↔ псевдоним» (AES-256-GCM).
 *
 * В БД попадает только конверт `v1.<iv>.<tag>.<ciphertext>`.
 * Открытый userId не логируется и не сохраняется рядом с псевдонимом.
 * AAD привязывает шифротекст к команде и членству: перестановка конверта
 * между записями не пройдёт проверку тега.
 */

export const IDENTITY_KEY_BYTES = 32;
export const IDENTITY_ENVELOPE_VERSION = "v1";

const IV_BYTES = 12;

export interface IdentityContext {
  teamId: string;
  membershipId: string;
}

export class IdentityCryptoError extends Error {
  readonly code = "IDENTITY_CRYPTO_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "IdentityCryptoError";
  }
}

function assertKey(key: Buffer): void {
  if (!Buffer.isBuffer(key) || key.length !== IDENTITY_KEY_BYTES) {
    throw new IdentityCryptoError(
      `Ключ identity должен быть ${IDENTITY_KEY_BYTES} байт, получено ${key?.length ?? 0}`,
    );
  }
}

/** Ключ из env: base64, ровно 32 байта. */
export function parseIdentityKey(encoded: string): Buffer {
  const normalized = encoded.trim();
  if (!normalized) {
    throw new IdentityCryptoError("Ключ шифрования identity не задан");
  }

  const key = Buffer.from(normalized, "base64");

  if (key.length !== IDENTITY_KEY_BYTES) {
    throw new IdentityCryptoError(
      `Ключ identity в base64 должен давать ${IDENTITY_KEY_BYTES} байт, получено ${key.length}`,
    );
  }

  return key;
}

/**
 * Резервный ключ для локальной разработки, если IDENTITY_ENCRYPTION_KEY
 * не задан. В production сервис требует явный ключ из env/KMS.
 */
export function deriveIdentityKey(secret: string): Buffer {
  if (!secret || secret.length < 16) {
    throw new IdentityCryptoError("Секрет для производного ключа identity слишком короткий");
  }

  return createHash("sha256").update(`zabota:identity:${secret}`, "utf8").digest();
}

function buildAad(context: IdentityContext): Buffer {
  if (!context.teamId || !context.membershipId) {
    throw new IdentityCryptoError("Для шифрования identity нужны teamId и membershipId");
  }

  return Buffer.from(`${context.teamId}:${context.membershipId}`, "utf8");
}

export function isIdentityEnvelope(value: string): boolean {
  const parts = value.split(".");
  return parts.length === 4 && parts[0] === IDENTITY_ENVELOPE_VERSION;
}

export function encryptIdentity(
  userId: string,
  key: Buffer,
  context: IdentityContext,
): string {
  assertKey(key);

  if (!userId) {
    throw new IdentityCryptoError("Нельзя зашифровать пустой userId");
  }

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(buildAad(context));

  const ciphertext = Buffer.concat([cipher.update(userId, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    IDENTITY_ENVELOPE_VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptIdentity(
  envelope: string,
  key: Buffer,
  context: IdentityContext,
): string {
  assertKey(key);

  const parts = envelope.split(".");
  if (parts.length !== 4 || parts[0] !== IDENTITY_ENVELOPE_VERSION) {
    throw new IdentityCryptoError("Неизвестный формат конверта identity");
  }

  const ivPart = parts[1];
  const tagPart = parts[2];
  const dataPart = parts[3];

  if (!ivPart || !tagPart || !dataPart) {
    throw new IdentityCryptoError("Конверт identity заполнен не полностью");
  }

  try {
    const iv = Buffer.from(ivPart, "base64url");
    const tag = Buffer.from(tagPart, "base64url");
    const data = Buffer.from(dataPart, "base64url");

    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(buildAad(context));
    decipher.setAuthTag(tag);

    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    throw new IdentityCryptoError("Не удалось расшифровать связку identity");
  }
}
