import { afterEach, describe, expect, it } from "vitest";
import type { Direction } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";
import { getSurveyState, saveAnswer, startCycle, submitSurvey } from "../survey/service";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import { getLeaderDashboard, setLeaderStepFeedback, toggleLeaderStepDone } from "./service";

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
      version: `it-leader-${label}`,
      title: `Интеграционный шаблон руководителя ${label}`,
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
  return prisma.user.create({ data: { email: `${role}-${label}@example.ru` } });
}

async function setupTeam(memberCount: number): Promise<TeamFixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-leader-theme-${label}`,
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
    name: `Команда руководителя ${label}`,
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
    const saved = await saveAnswer(userId, { cycleId, questionId: question.id, value }, now);
    expect(saved.ok).toBe(true);
  }

  const submitted = await submitSurvey(userId, { cycleId }, now);
  expect(submitted.ok).toBe(true);
}

async function startAndSubmit(
  fixture: TeamFixture,
  count: number,
  value: number,
  now: Date,
): Promise<string> {
  const started = await startCycle(fixture.leaderId, now);

  if (!started.ok) throw new Error("Не удалось запустить цикл");

  for (const memberId of fixture.memberIds.slice(0, count)) {
    await completeSurvey(memberId, started.data.cycleId, value, now);
  }

  return started.data.cycleId;
}

/** Шаг чужой команды для проверки владельца. */
async function createForeignStep(
  themeId: string,
  templateId: string,
): Promise<{ stepId: string; cleanup: () => Promise<void> }> {
  const label = suffix();
  const user = await createUser(label, "foreign");
  const team = await prisma.team.create({
    data: {
      name: `Чужая команда ${label}`,
      ownerUserId: user.id,
      aliasThemeId: themeId,
      frequency: "WEEK",
    },
  });
  const cycle = await prisma.surveyCycle.create({
    data: {
      teamId: team.id,
      templateId,
      startsAt: new Date(),
      windowEndsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      status: "ACTIVE",
    },
  });
  const step = await prisma.leaderStep.create({
    data: { cycleId: cycle.id, direction: "TASKS", sortOrder: 1, text: "Чужой шаг" },
  });

  return {
    stepId: step.id,
    cleanup: async () => {
      await prisma.team.deleteMany({ where: { id: team.id } });
      await prisma.user.deleteMany({ where: { id: user.id } });
    },
  };
}

afterEach(async () => {
  await prisma.llmLog.deleteMany({});
});

describeDb("кабинет руководителя на реальной БД", () => {
  it("при 4 ответивших показывает светофор, alias-цвета и среднюю оценку", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const cycleId = await startAndSubmit(fixture, 4, 4, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      expect(dashboard).not.toBeNull();
      if (!dashboard) throw new Error("Кабинет не собран");

      expect(dashboard.cycleId).toBe(cycleId);
      expect(dashboard.traffic.status).toBe("OK");

      if (dashboard.traffic.status !== "OK") throw new Error("ожидался светофор");

      expect(dashboard.traffic.respondents).toBe(4);
      expect(dashboard.traffic.members).toHaveLength(4);
      expect(dashboard.traffic.teamColor).toBe("GREEN");
      expect(dashboard.traffic.weakestDirection).toBe("TASKS");
      expect(dashboard.steps).toHaveLength(3);
      expect(dashboard.steps.every((step) => step.text.length > 0)).toBe(true);

      expect(dashboard.leaderRating.status).toBe("OK");

      if (dashboard.leaderRating.status !== "OK") throw new Error("ожидалась оценка");

      expect(dashboard.leaderRating.avgScore).toBeCloseTo(4, 5);
      expect(dashboard.leaderRating.answersCount).toBe(4);
    } finally {
      await cleanup(fixture);
    }
  });

  it("при двух ответивших показывает светофор и среднюю оценку (порог 2)", async () => {
    const fixture = await setupTeam(2);
    const now = new Date();

    try {
      await startAndSubmit(fixture, 2, 4, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      if (!dashboard) throw new Error("Кабинет не собран");

      expect(dashboard.traffic.status).toBe("OK");

      if (dashboard.traffic.status !== "OK") throw new Error("ожидался светофор");

      expect(dashboard.traffic.respondents).toBe(2);
      expect(dashboard.traffic.members).toHaveLength(2);
      expect(dashboard.traffic.teamColor).toBe("GREEN");

      expect(dashboard.leaderRating.status).toBe("OK");

      if (dashboard.leaderRating.status !== "OK") throw new Error("ожидалась оценка");

      expect(dashboard.leaderRating.answersCount).toBe(2);
      expect(dashboard.leaderRating.avgScore).toBeCloseTo(4, 5);
    } finally {
      await cleanup(fixture);
    }
  });

  it("при одном ответившем не показывает цветов и средней оценки", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      await startAndSubmit(fixture, 1, 4, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      if (!dashboard) throw new Error("Кабинет не собран");

      expect(dashboard.traffic).toEqual({
        status: "INSUFFICIENT_DATA",
        respondents: 1,
        required: 2,
      });
      expect(dashboard.leaderRating).toEqual({ status: "INSUFFICIENT_DATA", required: 2 });
      expect(dashboard.steps).toHaveLength(0);
    } finally {
      await cleanup(fixture);
    }
  });

  it("не включает результат руководителя в цвет команды и число ответивших", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const cycleId = await startAndSubmit(fixture, 4, 4, now);

      // Руководитель тоже отправляет анкету, но она не входит в агрегат.
      await completeSurvey(fixture.leaderId, cycleId, 1, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      if (!dashboard) throw new Error("Кабинет не собран");
      if (dashboard.traffic.status !== "OK") throw new Error("ожидался светофор");

      expect(dashboard.traffic.respondents).toBe(4);
      expect(dashboard.traffic.members).toHaveLength(4);
      expect(dashboard.traffic.teamColor).toBe("GREEN");

      const leaderAlias = await prisma.aliasAssignment.findFirst({
        where: {
          membership: { teamId: fixture.teamId, userId: fixture.leaderId },
        },
        select: { alias: { select: { label: true } } },
      });

      const labels = dashboard.traffic.members.map((member) => member.aliasLabel);
      expect(labels).not.toContain(leaderAlias?.alias.label);

      // Своё состояние: «Я и задачи» + «Я и команда» = 1 → красная зона.
      expect(dashboard.ownState?.color).toBe("RED");
    } finally {
      await cleanup(fixture);
    }
  });

  it("сохраняет отметки шага и отклоняет чужой шаг", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();
    const foreign = await createForeignStep(fixture.themeId, fixture.templateId);

    try {
      await startAndSubmit(fixture, 4, 4, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      if (!dashboard) throw new Error("Кабинет не собран");

      const stepId = dashboard.steps[0]?.id ?? "";
      expect(stepId).not.toBe("");

      const done = await toggleLeaderStepDone(fixture.leaderId, stepId);
      expect(done).toEqual({ ok: true, data: { done: true } });

      const afterDone = await getLeaderDashboard(fixture.leaderId, now);
      expect(afterDone?.steps[0]?.doneAt).not.toBeNull();

      const undone = await toggleLeaderStepDone(fixture.leaderId, stepId);
      expect(undone).toEqual({ ok: true, data: { done: false } });

      const useful = await setLeaderStepFeedback(fixture.leaderId, stepId, "USEFUL");
      expect(useful).toEqual({ ok: true, data: { feedback: "USEFUL" } });

      const afterFeedback = await getLeaderDashboard(fixture.leaderId, now);
      expect(afterFeedback?.steps[0]?.feedback).toBe("USEFUL");

      const cleared = await setLeaderStepFeedback(fixture.leaderId, stepId, null);
      expect(cleared).toEqual({ ok: true, data: { feedback: null } });

      const foreignResult = await toggleLeaderStepDone(fixture.leaderId, foreign.stepId);
      expect(foreignResult.ok).toBe(false);

      if (foreignResult.ok) throw new Error("чужой шаг не должен быть доступен");

      expect(foreignResult.code).toBe("STEP_NOT_FOUND");
    } finally {
      await foreign.cleanup();
      await cleanup(fixture);
    }
  });

  it("не отдаёт персональные данные и не пускает сотрудника", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      await startAndSubmit(fixture, 4, 4, now);

      const dashboard = await getLeaderDashboard(fixture.leaderId, now);

      if (!dashboard) throw new Error("Кабинет не собран");

      const serialized = JSON.stringify(dashboard);

      expect(serialized).not.toContain("@example.ru");
      expect(serialized).not.toContain("membershipId");
      expect(serialized).not.toContain("userId");
      expect(serialized).not.toContain("email");
      expect(serialized).not.toContain(fixture.leaderId);
      expect(serialized).not.toContain(fixture.memberIds[0] ?? "нет-такого-ида");

      const memberDashboard = await getLeaderDashboard(fixture.memberIds[0] ?? "", now);
      expect(memberDashboard).toBeNull();
    } finally {
      await cleanup(fixture);
    }
  });
});
