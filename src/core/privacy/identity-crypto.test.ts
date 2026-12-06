import { describe, expect, it } from "vitest";
import {
  IdentityCryptoError,
  decryptIdentity,
  deriveIdentityKey,
  encryptIdentity,
  isIdentityEnvelope,
  parseIdentityKey,
} from "./identity-crypto";

const key = Buffer.alloc(32, 7);
const context = { teamId: "team-1", membershipId: "membership-1" };
const userId = "user-secret-1";

describe("identity-crypto", () => {
  it("шифрует и расшифровывает userId", () => {
    const envelope = encryptIdentity(userId, key, context);

    expect(isIdentityEnvelope(envelope)).toBe(true);
    expect(envelope.startsWith("v1.")).toBe(true);
    expect(envelope).not.toContain(userId);
    expect(decryptIdentity(envelope, key, context)).toBe(userId);
  });

  it("даёт разный шифротекст при одинаковых входах", () => {
    const first = encryptIdentity(userId, key, context);
    const second = encryptIdentity(userId, key, context);

    expect(first).not.toBe(second);
  });

  it("не расшифровывает чужим ключом", () => {
    const envelope = encryptIdentity(userId, key, context);

    expect(() => decryptIdentity(envelope, Buffer.alloc(32, 9), context)).toThrow(
      IdentityCryptoError,
    );
  });

  it("не расшифровывает при другом teamId или membershipId", () => {
    const envelope = encryptIdentity(userId, key, context);

    expect(() =>
      decryptIdentity(envelope, key, { teamId: "team-2", membershipId: context.membershipId }),
    ).toThrow(IdentityCryptoError);
    expect(() =>
      decryptIdentity(envelope, key, { teamId: context.teamId, membershipId: "membership-2" }),
    ).toThrow(IdentityCryptoError);
  });

  it("не принимает повреждённый конверт", () => {
    const envelope = encryptIdentity(userId, key, context);
    const parts = envelope.split(".");
    const ciphertext = parts[3] ?? "";
    const tampered = [...parts.slice(0, 3), `${ciphertext.slice(0, -2)}AA`].join(".");

    expect(() => decryptIdentity(tampered, key, context)).toThrow(IdentityCryptoError);
    expect(() => decryptIdentity("not-an-envelope", key, context)).toThrow(IdentityCryptoError);
  });

  it("проверяет длину ключа из env", () => {
    expect(parseIdentityKey(Buffer.alloc(32, 3).toString("base64"))).toHaveLength(32);
    expect(() => parseIdentityKey("")).toThrow(IdentityCryptoError);
    expect(() => parseIdentityKey("short-key")).toThrow(IdentityCryptoError);
  });

  it("строит детерминированный резервный ключ", () => {
    const first = deriveIdentityKey("session-secret-for-tests");
    const second = deriveIdentityKey("session-secret-for-tests");

    expect(first).toHaveLength(32);
    expect(first.equals(second)).toBe(true);
    expect(first.equals(deriveIdentityKey("another-secret-for-tests"))).toBe(false);
  });
});
