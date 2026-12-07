import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => {
  const prisma = {
    session: { findUnique: vi.fn(), update: vi.fn() },
  };
  return { prisma };
});

vi.mock("@/db/prisma", () => ({ prisma }));

import { getSessionUser } from "./service";
import { hashSessionToken, slidingSessionExpiresAt } from "@/core/auth/token";

const DAY_MS = 24 * 60 * 60_000;
const NOW = new Date("2026-12-07T12:00:00Z");
const TOKEN = "token-abc";
const TOKEN_HASH = hashSessionToken(TOKEN);

function sessionRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "session-1",
    createdAt: new Date(NOW.getTime() - 5 * DAY_MS),
    expiresAt: new Date(NOW.getTime() + 1_000),
    user: { id: "user-1", deletedAt: null },
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getSessionUser", () => {
  it("ищет сессию по хешу токена", async () => {
    prisma.session.findUnique.mockResolvedValue(sessionRecord());

    await getSessionUser(TOKEN);

    expect(prisma.session.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: TOKEN_HASH },
      include: { user: true },
    });
  });

  it("продлевает валидную сессию до скользящего срока", async () => {
    const record = sessionRecord();
    prisma.session.findUnique.mockResolvedValue(record);

    const user = await getSessionUser(TOKEN);

    expect(user).toEqual({ id: "user-1", deletedAt: null });
    expect(prisma.session.update).toHaveBeenCalledWith({
      where: { id: "session-1" },
      data: { expiresAt: slidingSessionExpiresAt(record.createdAt, NOW) },
    });
  });

  it("не продлевает, если прирост меньше порога", async () => {
    const createdAt = new Date(NOW.getTime() - 5 * DAY_MS);
    prisma.session.findUnique.mockResolvedValue(
      sessionRecord({ createdAt, expiresAt: slidingSessionExpiresAt(createdAt, NOW) }),
    );

    await getSessionUser(TOKEN);

    expect(prisma.session.update).not.toHaveBeenCalled();
  });

  it("возвращает null для истёкшей сессии и не продлевает", async () => {
    prisma.session.findUnique.mockResolvedValue(
      sessionRecord({ expiresAt: new Date(NOW.getTime() - 1_000) }),
    );

    await expect(getSessionUser(TOKEN)).resolves.toBeNull();
    expect(prisma.session.update).not.toHaveBeenCalled();
  });

  it("возвращает null, если сессии нет", async () => {
    prisma.session.findUnique.mockResolvedValue(null);

    await expect(getSessionUser(TOKEN)).resolves.toBeNull();
  });

  it("возвращает null для удалённого пользователя", async () => {
    prisma.session.findUnique.mockResolvedValue(
      sessionRecord({ user: { id: "user-1", deletedAt: new Date() } }),
    );

    await expect(getSessionUser(TOKEN)).resolves.toBeNull();
    expect(prisma.session.update).not.toHaveBeenCalled();
  });
});
