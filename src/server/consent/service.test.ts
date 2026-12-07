import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma, tx } = vi.hoisted(() => {
  const tx = {
    membership: { findMany: vi.fn(), updateMany: vi.fn() },
    submission: { findMany: vi.fn(), deleteMany: vi.fn() },
    consent: { updateMany: vi.fn() },
    aliasAssignment: { deleteMany: vi.fn() },
    helpSignal: { deleteMany: vi.fn() },
    notification: { deleteMany: vi.fn() },
    notificationPreference: { deleteMany: vi.fn() },
    instrumentAttempt: { deleteMany: vi.fn() },
    instrumentShare: { deleteMany: vi.fn() },
    session: { deleteMany: vi.fn() },
    otpCode: { deleteMany: vi.fn() },
    score: { groupBy: vi.fn() },
    leaderRating: { upsert: vi.fn(), deleteMany: vi.fn() },
    auditLog: { create: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
  };

  const mockPrisma = {
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };

  return { mockPrisma, tx };
});

vi.mock("@/db/prisma", () => ({ prisma: mockPrisma }));

import { deleteAccount, revokeConsent } from "./service";

beforeEach(() => {
  vi.resetAllMocks();
  mockPrisma.$transaction.mockImplementation(async (callback) => callback(tx));

  tx.membership.findMany.mockResolvedValue([{ id: "membership-1" }]);
  tx.submission.findMany.mockResolvedValue([{ cycleId: "cycle-1" }]);
  tx.consent.updateMany.mockResolvedValue({ count: 1 });
  tx.score.groupBy.mockResolvedValue([]);
  tx.user.findUnique.mockResolvedValue({
    id: "user-1",
    email: "user@example.ru",
    deletedAt: null,
  });
});

describe("revokeConsent", () => {
  it("отзывает согласие и удаляет персональные данные в одной транзакции", async () => {
    const result = await revokeConsent("user-1");

    expect(result).toEqual({ revoked: true, affectedCycles: 1 });
    expect(tx.consent.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.aliasAssignment.deleteMany).toHaveBeenCalledWith({
      where: { membershipId: { in: ["membership-1"] } },
    });
    expect(tx.helpSignal.deleteMany).toHaveBeenCalledWith({
      where: { membershipId: { in: ["membership-1"] } },
    });
    expect(tx.submission.deleteMany).toHaveBeenCalledWith({
      where: { membershipId: { in: ["membership-1"] } },
    });
    expect(tx.notification.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("пересчитывает агрегаты после удаления ответов", async () => {
    await revokeConsent("user-1");

    const deletionOrder = tx.submission.deleteMany.mock.invocationCallOrder[0];
    const recomputeOrder = tx.score.groupBy.mock.invocationCallOrder[0];
    expect(deletionOrder).toBeDefined();
    expect(recomputeOrder).toBeDefined();
    expect(deletionOrder ?? 0).toBeLessThan(recomputeOrder ?? 0);

    // По одному направлению данных нет — строка удаляется.
    expect(tx.leaderRating.deleteMany).toHaveBeenCalledTimes(3);
  });

  it("создаёт аудит без почты и других ПДн", async () => {
    await revokeConsent("user-1");

    const audit = tx.auditLog.create.mock.calls[0]?.[0]?.data;
    expect(audit.event).toBe("consent.revoked");
    expect(audit.actorId).toBe("user-1");
    expect(JSON.stringify(audit.meta)).not.toContain("user@example.ru");
    expect(JSON.stringify(audit.meta)).not.toContain("membership-1");
  });

  it("сохраняет агрегат, если после удаления осталось 4+ ответа", async () => {
    tx.score.groupBy.mockResolvedValue([
      { direction: "TASKS", _avg: { rawScore: 4.2 }, _count: { _all: 5 } },
    ]);

    await revokeConsent("user-1");

    expect(tx.leaderRating.upsert).toHaveBeenCalledWith({
      where: { cycleId_direction: { cycleId: "cycle-1", direction: "TASKS" } },
      update: { avgScore: 4.2, answersCount: 5 },
      create: { cycleId: "cycle-1", direction: "TASKS", avgScore: 4.2, answersCount: 5 },
    });
    expect(tx.leaderRating.deleteMany).toHaveBeenCalledTimes(2);
  });
});

describe("deleteAccount", () => {
  it("удаляет сессии, OTP и данные, а почту анонимизирует", async () => {
    const result = await deleteAccount("user-1");

    expect(result).toEqual({ deleted: true, affectedCycles: 1 });
    expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(tx.otpCode.deleteMany).toHaveBeenCalledWith({ where: { email: "user@example.ru" } });
    expect(tx.notificationPreference.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.aliasAssignment.deleteMany).toHaveBeenCalledWith({
      where: { membershipId: { in: ["membership-1"] } },
    });
    expect(tx.membership.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["membership-1"] } },
      data: { status: "REVOKED", revokedAt: expect.any(Date) },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        email: "deleted-user-1@deleted.invalid",
        emailVerifiedAt: null,
        deletedAt: expect.any(Date),
      },
    });
  });

  it("не удаляет повторно уже удалённый аккаунт", async () => {
    tx.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "deleted-user-1@deleted.invalid",
      deletedAt: new Date("2026-11-01T00:00:00Z"),
    });

    const result = await deleteAccount("user-1");

    expect(result).toEqual({ deleted: false, affectedCycles: 0 });
    expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("не падает, если пользователя уже нет", async () => {
    tx.user.findUnique.mockResolvedValue(null);

    await expect(deleteAccount("missing")).resolves.toEqual({
      deleted: false,
      affectedCycles: 0,
    });
  });
});
