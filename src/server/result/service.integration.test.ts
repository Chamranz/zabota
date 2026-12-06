import { afterEach, describe, expect, it, vi } from "vitest";
import type { Direction } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import {
  getSurveyState,
  saveAnswer,
  startCycle,
  submitSurvey,
} from "../survey/service";
import { getPersonalResult } from "./service";

process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum-value";
process.env.IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.IDENTITY_KEY_VERSION = "v1-test";
process.env.APP_URL = "http://localhost:3000";

const describeDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

const templateDirections: Direction[] = [
  "TASKS",
  "TASKS",
  "TASKS",
  "TASKS",
  "TEAM",
  "TEAM",
  "TEAM",
  "TEAM",
  "LEADER",
  "LEADER",
  "LEADER",
  "LEADER",
];

function suffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function createTemplate(label: string) {
  const template = await prisma.surveyTemplate.create({
    data: {
      version: `it-result-${label}`,
      title: `Интеграционный шаблон результата ${label}`,
      isActive: true,
    },
  });

  await prisma.question.createMany({
    data: templateDirections.map((direction, index) => ({
      templateId: template.id,
      direction,
      sortOrder: index + 1,
      text: `Вопрос ${index + 1}`,
      reverseScored: false,
    })),
  });

  return template;
}

interface TeamFixture {
  label: string;
  themeId: string;
  templateId: string;
  teamId: string;
  leaderId: string;
  memberIds: string[];
}

async function createUser(label: string, role: string) {
  return prisma.user.create({
    data: { email: `${role}-${label}@example.ru` },
  });
}

async function setupTeam(memberCount: number): Promise<TeamFixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-result-theme-${label}`,
      title: `Набор ${label}`,
      labels: Array.from({ length: 10 }, (_, index) => `Псевдоним-${label}-${index}`),
    },
  });

  const leader = await createUser(label, "leader");
  const members = await Promise.all(
    Array.from({ length: memberCount }, (_, index) => createUser(label, `member-${index}`)),
  );

  const created = await createTeam({
    userId: leader.id,
    name: `Команда результата ${label}`,
    aliasThemeId: theme.id,
    frequency: "WEEK",
  });

  if (!created.ok) throw new Error(created.message);

  const issued = await issueInvite(leader.id);

  if (!issued.ok) throw new Error(issued.message);

  for (const member of members) {
    const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
    expect(accepted.ok).toBe(true);
  }

  const template = await createTemplate(label);

  return {
    label,
    themeId: theme.id,
    templateId: template.id,
    teamId: created.data.teamId,
    leaderId: leader.id,
    memberIds: members.map((member) => member.id),
  };
}

async function cleanup(fixture: TeamFixture): Promise<void> {
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.surveyTemplate.deleteMany({ where: { id: fixture.templateId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({
    where: { id: { in: [fixture.leaderId, ...fixture.memberIds] } },
  });
}

async function completeSurvey(
  userId: string,
  cycleId: string,
  value: number,
  now: Date,
): Promise<void> {
  const state = await getSurveyState(userId, cycleId, now);

  expect(state.ok).toBe(true);

  if (!state.ok || !state.data) throw new Error("Не удалось получить состояние опроса");

  for (const question of state.data.questions) {
    const saved = await saveAnswer(
      userId,
      { cycleId, questionId: question.id, value },
      now,
    );
    expect(saved.ok).toBe(true);
  }

  const submitted = await submitSurvey(userId, { cycleId }, now);
  expect(submitted.ok).toBe(true);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describeDb("личный результат на реальной БД", () => {
  it("показывает результат только по своим SUBMITTED, без LEADER у руководителя и с помощью при красном", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const started = await startCycle(fixture.leaderId, now);

      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error("Не удалось запустить цикл");

      const cycleId = started.data.cycleId;
      const memberA = fixture.memberIds[0] ?? "";
      const memberB = fixture.memberIds[1] ?? "";

      // Пока анкета IN_PROGRESS, результата нет.
      expect((await getPersonalResult(memberA)).status).toBe("NO_RESULT");

      await completeSurvey(memberA, cycleId, 5, now);
      const resultA = await getPersonalResult(memberA);

      expect(resultA.status).toBe("RESULT");
      if (resultA.status !== "RESULT") throw new Error("Ожидался результат");

      expect(resultA.view.personalColor).toBe("GREEN");
      expect(resultA.view.directions).toHaveLength(3);
      expect(resultA.view.helpRequired).toBe(false);
      expect(resultA.view.helpContacts).toEqual([]);

      await completeSurvey(memberB, cycleId, 1, now);
      const resultB = await getPersonalResult(memberB);

      expect(resultB.status).toBe("RESULT");
      if (resultB.status !== "RESULT") throw new Error("Ожидался результат");

      expect(resultB.view.personalColor).toBe("RED");
      expect(resultB.view.helpRequired).toBe(true);
      expect(resultB.view.helpContacts.length).toBeGreaterThan(0);

      // Чужой красный результат не меняет мой зелёный.
      const resultAAgain = await getPersonalResult(memberA);
      expect(resultAAgain.status).toBe("RESULT");
      if (resultAAgain.status === "RESULT") {
        expect(resultAAgain.view.personalColor).toBe("GREEN");
      }

      await completeSurvey(fixture.leaderId, cycleId, 1, now);
      const leaderResult = await getPersonalResult(fixture.leaderId);

      expect(leaderResult.status).toBe("RESULT");
      if (leaderResult.status !== "RESULT") throw new Error("Ожидался результат");

      expect(leaderResult.view.directions.map((item) => item.direction)).toEqual([
        "TASKS",
        "TEAM",
      ]);
      expect(
        leaderResult.view.directions.some((item) => item.direction === "LEADER"),
      ).toBe(false);
      expect(leaderResult.view.personalColor).toBe("RED");
      expect(leaderResult.view.helpRequired).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("берёт последний отправленный цикл", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const first = await startCycle(fixture.leaderId, now);

      expect(first.ok).toBe(true);
      if (!first.ok) throw new Error("Не удалось запустить первый цикл");

      const member = fixture.memberIds[0] ?? "";
      await completeSurvey(member, first.data.cycleId, 1, now);

      const firstResult = await getPersonalResult(member);
      expect(firstResult.status).toBe("RESULT");
      if (firstResult.status === "RESULT") {
        expect(firstResult.view.personalColor).toBe("RED");
      }

      await prisma.surveyCycle.update({
        where: { id: first.data.cycleId },
        data: { status: "CLOSED" },
      });

      const now2 = new Date(now.getTime() + 60_000);
      const second = await startCycle(fixture.leaderId, now2);

      expect(second.ok).toBe(true);
      if (!second.ok) throw new Error("Не удалось запустить второй цикл");

      await completeSurvey(member, second.data.cycleId, 5, now2);

      const secondResult = await getPersonalResult(member);
      expect(secondResult.status).toBe("RESULT");
      if (secondResult.status !== "RESULT") throw new Error("Ожидался результат");

      expect(secondResult.view.personalColor).toBe("GREEN");
      expect(secondResult.view.cycleStartsAt.getTime()).toBe(now2.getTime());
      expect(secondResult.view.submittedAt.getTime()).toBe(now2.getTime());
    } finally {
      await cleanup(fixture);
    }
  });

  it("возвращает NO_RESULT без участия в команде", async () => {
    expect((await getPersonalResult("missing-user-id")).status).toBe("NO_RESULT");
  });

  it("не пишет баллы и ответы в логи", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const started = await startCycle(fixture.leaderId, now);

      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error("Не удалось запустить цикл");

      const member = fixture.memberIds[0] ?? "";
      await completeSurvey(member, started.data.cycleId, 3, now);

      const spies = [
        vi.spyOn(console, "log"),
        vi.spyOn(console, "info"),
        vi.spyOn(console, "warn"),
        vi.spyOn(console, "error"),
      ].map((spy) => spy.mockImplementation(() => {}));

      await getPersonalResult(member);

      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
    } finally {
      await cleanup(fixture);
    }
  });
});
