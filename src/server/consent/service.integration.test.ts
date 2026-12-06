import { describe, expect, it } from "vitest";
import { prisma } from "@/db/prisma";
import { deleteAccount, revokeConsent } from "./service";

/**
 * Интеграционный тест на реальной БД.
 * По умолчанию пропускается, чтобы CI без PostgreSQL оставался зелёным.
 * Запуск: RUN_DB_TESTS=1 npx vitest run src/server/consent/service.integration.test.ts
 */
const describeDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

describeDb("каскад отзыва согласия на реальной БД", () => {
  it("удаляет ответы, результаты, связку, сигналы и уведомления", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const owner = await prisma.user.create({
      data: { email: `it-owner-${suffix}@example.ru` },
    });
    const member = await prisma.user.create({
      data: { email: `it-member-${suffix}@example.ru` },
    });

    const team = await prisma.team.create({
      data: { name: "Интеграционная команда", ownerUserId: owner.id },
    });
    const template = await prisma.surveyTemplate.create({
      data: { version: `it-${suffix}`, title: "Интеграционный шаблон" },
    });
    const question = await prisma.question.create({
      data: {
        templateId: template.id,
        direction: "TASKS",
        sortOrder: 1,
        text: "Мне хватало сил на задачи",
      },
    });
    const cycle = await prisma.surveyCycle.create({
      data: {
        teamId: team.id,
        templateId: template.id,
        startsAt: new Date(),
        windowEndsAt: new Date(Date.now() + 86_400_000),
      },
    });
    const alias = await prisma.alias.create({
      data: { teamId: team.id, label: `Псевдоним ${suffix}` },
    });
    const membership = await prisma.membership.create({
      data: { teamId: team.id, userId: member.id, status: "ACTIVE" },
    });

    await prisma.aliasAssignment.create({
      data: {
        aliasId: alias.id,
        membershipId: membership.id,
        encryptedUserId: "encrypted",
        keyVersion: "v1",
      },
    });
    const submission = await prisma.submission.create({
      data: {
        cycleId: cycle.id,
        membershipId: membership.id,
        aliasId: alias.id,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });
    await prisma.answer.create({
      data: { submissionId: submission.id, questionId: question.id, value: 4 },
    });
    await prisma.score.create({
      data: {
        submissionId: submission.id,
        direction: "TASKS",
        rawScore: 4,
        normalized: 75,
        color: "GREEN",
      },
    });
    await prisma.helpSignal.create({
      data: { teamId: team.id, membershipId: membership.id, aliasId: alias.id },
    });
    await prisma.notification.create({
      data: {
        userId: member.id,
        type: "SURVEY_NEW",
        channel: "EMAIL",
        payload: {},
      },
    });
    await prisma.consent.create({
      data: { userId: member.id, docVersion: "1.0.0", docHash: "a".repeat(64) },
    });

    try {
      const result = await revokeConsent(member.id);

      expect(result).toEqual({ revoked: true, affectedCycles: 1 });
      expect(await prisma.submission.count({ where: { membershipId: membership.id } })).toBe(0);
      expect(await prisma.answer.count({ where: { submissionId: submission.id } })).toBe(0);
      expect(await prisma.score.count({ where: { submissionId: submission.id } })).toBe(0);
      expect(
        await prisma.aliasAssignment.count({ where: { membershipId: membership.id } }),
      ).toBe(0);
      expect(await prisma.helpSignal.count({ where: { membershipId: membership.id } })).toBe(0);
      expect(await prisma.notification.count({ where: { userId: member.id } })).toBe(0);

      const consent = await prisma.consent.findFirst({ where: { userId: member.id } });
      expect(consent?.revokedAt).not.toBeNull();
    } finally {
      await prisma.team.delete({ where: { id: team.id } });
      await prisma.surveyTemplate.delete({ where: { id: template.id } });
      await prisma.user.deleteMany({ where: { id: { in: [owner.id, member.id] } } });
    }
  });

  it("удаляет аккаунт, сессии, OTP и персональные данные, анонимизируя почту", async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const owner = await prisma.user.create({
      data: { email: `del-owner-${suffix}@example.ru` },
    });
    const member = await prisma.user.create({
      data: { email: `del-member-${suffix}@example.ru` },
    });

    const team = await prisma.team.create({
      data: { name: "Команда для удаления", ownerUserId: owner.id },
    });
    const template = await prisma.surveyTemplate.create({
      data: { version: `del-${suffix}`, title: "Шаблон для удаления" },
    });
    const question = await prisma.question.create({
      data: {
        templateId: template.id,
        direction: "TEAM",
        sortOrder: 1,
        text: "Мне было комфортно в команде",
      },
    });
    const cycle = await prisma.surveyCycle.create({
      data: {
        teamId: team.id,
        templateId: template.id,
        startsAt: new Date(),
        windowEndsAt: new Date(Date.now() + 86_400_000),
      },
    });
    const alias = await prisma.alias.create({
      data: { teamId: team.id, label: `Удаляемый ${suffix}` },
    });
    const membership = await prisma.membership.create({
      data: { teamId: team.id, userId: member.id, status: "ACTIVE" },
    });

    await prisma.aliasAssignment.create({
      data: {
        aliasId: alias.id,
        membershipId: membership.id,
        encryptedUserId: "encrypted",
        keyVersion: "v1",
      },
    });
    const submission = await prisma.submission.create({
      data: {
        cycleId: cycle.id,
        membershipId: membership.id,
        aliasId: alias.id,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });
    await prisma.answer.create({
      data: { submissionId: submission.id, questionId: question.id, value: 3 },
    });
    await prisma.score.create({
      data: {
        submissionId: submission.id,
        direction: "TEAM",
        rawScore: 3,
        normalized: 50,
        color: "YELLOW",
      },
    });
    await prisma.helpSignal.create({
      data: { teamId: team.id, membershipId: membership.id, aliasId: alias.id },
    });
    await prisma.notification.create({
      data: {
        userId: member.id,
        type: "SURVEY_REMINDER",
        channel: "EMAIL",
        payload: {},
      },
    });
    await prisma.notificationPreference.create({ data: { userId: member.id } });
    await prisma.session.create({
      data: {
        userId: member.id,
        tokenHash: `session-${suffix}`,
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    await prisma.otpCode.create({
      data: {
        email: member.email,
        codeHash: "hash",
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    await prisma.consent.create({
      data: { userId: member.id, docVersion: "1.0.0", docHash: "a".repeat(64) },
    });

    try {
      const result = await deleteAccount(member.id);

      expect(result).toEqual({ deleted: true, affectedCycles: 1 });

      const user = await prisma.user.findUnique({ where: { id: member.id } });
      expect(user?.deletedAt).not.toBeNull();
      expect(user?.email).toBe(`deleted-${member.id}@deleted.invalid`);

      expect(await prisma.session.count({ where: { userId: member.id } })).toBe(0);
      expect(await prisma.otpCode.count({ where: { email: member.email } })).toBe(0);
      expect(
        await prisma.notificationPreference.count({ where: { userId: member.id } }),
      ).toBe(0);
      expect(await prisma.submission.count({ where: { membershipId: membership.id } })).toBe(0);
      expect(await prisma.answer.count({ where: { submissionId: submission.id } })).toBe(0);
      expect(await prisma.score.count({ where: { submissionId: submission.id } })).toBe(0);
      expect(await prisma.helpSignal.count({ where: { membershipId: membership.id } })).toBe(0);
      expect(
        await prisma.aliasAssignment.count({ where: { membershipId: membership.id } }),
      ).toBe(0);

      const revokedMembership = await prisma.membership.findUnique({
        where: { id: membership.id },
      });
      expect(revokedMembership?.status).toBe("REVOKED");

      const consent = await prisma.consent.findFirst({ where: { userId: member.id } });
      expect(consent?.revokedAt).not.toBeNull();
    } finally {
      await prisma.team.delete({ where: { id: team.id } });
      await prisma.surveyTemplate.delete({ where: { id: template.id } });
      await prisma.user.deleteMany({ where: { id: { in: [owner.id, member.id] } } });
    }
  });
});
