import { describe, expect, it } from "vitest";
import { pickAvailableAlias } from "./aliases";
import {
  INVITE_TOKEN_BYTES,
  buildInviteUrl,
  generateInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  inviteStatus,
  isInviteActive,
} from "./invite";
import {
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
  TEAM_READY_MIN_ACCEPTED,
  canAcceptMember,
  isValidTeamSize,
  teamReadiness,
} from "./rules";

describe("правила команды", () => {
  it("считает готовность после двух принятых", () => {
    expect(teamReadiness(0)).toEqual({
      accepted: 0,
      required: TEAM_READY_MIN_ACCEPTED,
      remaining: 2,
      ready: false,
    });
    expect(teamReadiness(1)).toEqual({
      accepted: 1,
      required: TEAM_READY_MIN_ACCEPTED,
      remaining: 1,
      ready: false,
    });
    expect(teamReadiness(2)).toEqual({
      accepted: 2,
      required: TEAM_READY_MIN_ACCEPTED,
      remaining: 0,
      ready: true,
    });
    expect(teamReadiness(7).remaining).toBe(0);
  });

  it("не принимает больше пятнадцати участников", () => {
    expect(canAcceptMember(TEAM_MAX_MEMBERS - 1)).toBe(true);
    expect(canAcceptMember(TEAM_MAX_MEMBERS)).toBe(false);
  });

  it("проверяет границы размера команды", () => {
    expect(isValidTeamSize(TEAM_MIN_MEMBERS - 1)).toBe(false);
    expect(isValidTeamSize(TEAM_MIN_MEMBERS)).toBe(true);
    expect(isValidTeamSize(TEAM_MAX_MEMBERS)).toBe(true);
    expect(isValidTeamSize(TEAM_MAX_MEMBERS + 1)).toBe(false);
  });
});

describe("ссылка-приглашение", () => {
  it("генерирует токен нужной длины и хеширует его", () => {
    const token = generateInviteToken();
    const hash = hashInviteToken(token);

    expect(Buffer.from(token, "base64url")).toHaveLength(INVITE_TOKEN_BYTES);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashInviteToken(token)).toBe(hash);
    expect(hashInviteToken(`${token}x`)).not.toBe(hash);
  });

  it("ставит срок жизни и различает статусы", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const expiresAt = inviteExpiresAt(now, 14);

    expect(expiresAt.toISOString()).toBe("2026-01-15T00:00:00.000Z");
    expect(inviteStatus({ expiresAt, revokedAt: null }, now)).toBe("ACTIVE");
    expect(isInviteActive({ expiresAt, revokedAt: null }, now)).toBe(true);
    expect(inviteStatus({ expiresAt, revokedAt: now }, now)).toBe("REVOKED");
    expect(inviteStatus({ expiresAt, revokedAt: null }, expiresAt)).toBe("EXPIRED");
  });

  it("собирает ссылку без двойного слэша", () => {
    expect(buildInviteUrl("https://zabota.ru/", "abc")).toBe("https://zabota.ru/invite/abc");
  });
});

describe("выбор псевдонима", () => {
  const aliases = [
    { id: "a1", label: "Выдра" },
    { id: "a2", label: "Тигр" },
    { id: "a3", label: "Сова" },
  ];

  it("пропускает занятые псевдонимы", () => {
    const picked = pickAvailableAlias(aliases, new Set(["Выдра", "Тигр"]), () => 0);

    expect(picked).toEqual({ id: "a3", label: "Сова" });
  });

  it("возвращает null, если свободных нет", () => {
    const taken = new Set(aliases.map((alias) => alias.label));

    expect(pickAvailableAlias(aliases, taken)).toBeNull();
  });

  it("не выходит за границы при случайном значении 1", () => {
    expect(pickAvailableAlias(aliases, new Set(), () => 1)).toEqual(aliases[2]);
  });
});
