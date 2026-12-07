import { afterEach, describe, expect, it, vi } from "vitest";
import { PROMPT_VERSION } from "@/core/llm/types";
import type { Direction } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";
import { deleteExpiredLlmLogs } from "@/db/recommendation/repository";
import { getPersonalResult } from "../result/service";
import {
  getSurveyState,
  saveAnswer,
  startCycle,
  submitSurvey,
} from "../survey/service";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import { FakeProvider } from "./fake-provider";
import { ensureLeaderStepsForCycle } from "./leader-steps";
import { ensureRecommendationsForSubmission, setAdviceFeedback } from "./service";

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
      version: `it-llm-${label}`,
      title: `Интеграционный шаблон LLM ${label}`,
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
      key: `it-llm-theme-${label}`,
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
    name: `Команда LLM ${label}`,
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

async function latestSubmissionId(
  cycleId: string,
  userId: string,
  teamId: string,
): Promise<string> {
  const membership = await prisma.membership.findFirst({
    where: { teamId, userId },
    select: { id: true },
  });

  if (!membership) throw new Error("Участник не найден");

  const submission = await prisma.submission.findFirst({
    where: { cycleId, membershipId: membership.id },
    select: { id: true },
  });

  if (!submission) throw new Error("Анкета не найдена");

  return submission.id;
}

async function startAndSubmitOne(fixture: TeamFixture, now: Date) {
  const started = await startCycle(fixture.leaderId, now);

  if (!started.ok) throw new Error("Не удалось запустить цикл");

  const member = fixture.memberIds[0] ?? "";
  await completeSurvey(member, started.data.cycleId, 3, now);

  const submissionId = await latestSubmissionId(started.data.cycleId, member, fixture.teamId);

  return { cycleId: started.data.cycleId, member, submissionId };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await prisma.llmLog.deleteMany({});
});

describeDb("советы LLM на реальной БД", () => {
  it("сохраняет 2–3 рекомендации с practiceId, model и promptVersion и отдаёт их в результате", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const { submissionId, member } = await startAndSubmitOne(fixture, now);

      const recommendations = await prisma.recommendation.findMany({
        where: { submissionId },
      });

      expect(recommendations.length).toBeGreaterThanOrEqual(2);
      expect(recommendations.length).toBeLessThanOrEqual(3);

      for (const recommendation of recommendations) {
        expect(recommendation.practiceId).toBeTruthy();
        expect(recommendation.model).toBe("fake");
        expect(recommendation.promptVersion).toBe(PROMPT_VERSION);
        expect(recommendation.ownerType).toBe("SUBMISSION");
        expect(recommendation.feedback).toBeNull();
      }

      const result = await getPersonalResult(member);

      expect(result.status).toBe("RESULT");
      if (result.status === "RESULT") {
        expect(result.view.recommendations.length).toBe(recommendations.length);
        expect(result.view.recommendations[0]?.feedback).toBeNull();
      }
    } finally {
      await cleanup(fixture);
    }
  });

  it("уходит в фолбэк из практик при сбое провайдера", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const { submissionId } = await startAndSubmitOne(fixture, now);

      await prisma.recommendation.deleteMany({ where: { submissionId } });

      const ensured = await ensureRecommendationsForSubmission(submissionId, {
        provider: new FakeProvider("error"),
      });

      expect(ensured.status).toBe("CREATED");
      expect(ensured.fallback).toBe(true);
      expect(ensured.recommendations.length).toBeGreaterThanOrEqual(2);

      for (const recommendation of ensured.recommendations) {
        expect(recommendation.model).toBe("fallback");
        expect(recommendation.practiceId).toBeTruthy();
      }
    } finally {
      await cleanup(fixture);
    }
  });

  it("уходит в фолбэк при невалидном JSON модели", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const { submissionId } = await startAndSubmitOne(fixture, now);

      await prisma.recommendation.deleteMany({ where: { submissionId } });

      const ensured = await ensureRecommendationsForSubmission(submissionId, {
        provider: new FakeProvider("invalid-json"),
      });

      expect(ensured.fallback).toBe(true);
      expect(ensured.recommendations.length).toBeGreaterThanOrEqual(2);
    } finally {
      await cleanup(fixture);
    }
  });

  it("отбрасывает запрещённый текст модели пост-фильтром", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const { submissionId } = await startAndSubmitOne(fixture, now);

      await prisma.recommendation.deleteMany({ where: { submissionId } });

      const ensured = await ensureRecommendationsForSubmission(submissionId, {
        provider: new FakeProvider("forbidden"),
      });

      expect(ensured.recommendations.length).toBeGreaterThanOrEqual(2);
      expect(ensured.recommendations.every((item) => !/диагноз|лекарств/i.test(item.text))).toBe(
        true,
      );
    } finally {
      await cleanup(fixture);
    }
  });

  it("пишет оценку только в свою рекомендацию", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const started = await startCycle(fixture.leaderId, now);

      if (!started.ok) throw new Error("Не удалось запустить цикл");

      const cycleId = started.data.cycleId;
      const memberA = fixture.memberIds[0] ?? "";
      const memberB = fixture.memberIds[1] ?? "";

      await completeSurvey(memberA, cycleId, 3, now);
      await completeSurvey(memberB, cycleId, 3, now);

      const submissionA = await latestSubmissionId(cycleId, memberA, fixture.teamId);
      const recommendation = await prisma.recommendation.findFirst({
        where: { submissionId: submissionA },
      });

      if (!recommendation) throw new Error("Рекомендация не найдена");

      const okA = await setAdviceFeedback(memberA, {
        recommendationId: recommendation.id,
        feedback: "USEFUL",
      });

      expect(okA.ok).toBe(true);

      const afterA = await prisma.recommendation.findUnique({ where: { id: recommendation.id } });
      expect(afterA?.feedback).toBe("USEFUL");

      const okB = await setAdviceFeedback(memberB, {
        recommendationId: recommendation.id,
        feedback: "NOT_USEFUL",
      });

      expect(okB.ok).toBe(false);

      const afterB = await prisma.recommendation.findUnique({ where: { id: recommendation.id } });
      expect(afterB?.feedback).toBe("USEFUL");
    } finally {
      await cleanup(fixture);
    }
  });

  it("генерирует три шага руководителю при 4+ и ничего при меньшем числе", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      const started = await startCycle(fixture.leaderId, now);

      if (!started.ok) throw new Error("Не удалось запустить цикл");

      const cycleId = started.data.cycleId;

      await completeSurvey(fixture.memberIds[0] ?? "", cycleId, 3, now);
      await completeSurvey(fixture.memberIds[1] ?? "", cycleId, 3, now);
      await completeSurvey(fixture.memberIds[2] ?? "", cycleId, 3, now);

      expect(await prisma.leaderStep.count({ where: { cycleId } })).toBe(0);

      const insufficient = await ensureLeaderStepsForCycle(cycleId);
      expect(insufficient.status).toBe("INSUFFICIENT");
      expect(insufficient.steps).toEqual([]);

      await completeSurvey(fixture.memberIds[3] ?? "", cycleId, 3, now);

      const steps = await prisma.leaderStep.findMany({
        where: { cycleId },
        orderBy: { sortOrder: "asc" },
      });

      expect(steps).toHaveLength(3);
      expect(steps.map((step) => step.sortOrder)).toEqual([1, 2, 3]);
      expect(steps.every((step) => step.text.length > 0)).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("пишет журнал LLM без идентификаторов и чистит по TTL", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      await startAndSubmitOne(fixture, now);

      const logs = await prisma.llmLog.findMany({ orderBy: { createdAt: "desc" }, take: 5 });

      expect(logs.length).toBeGreaterThan(0);

      for (const log of logs) {
        const serialized = JSON.stringify(log.response);
        expect(serialized).not.toContain(fixture.memberIds[0] ?? "нет-такого-ида");
        expect(serialized).not.toContain("membershipId");
        expect(serialized).not.toContain("@example.ru");
        expect(log.requestHash).toMatch(/^[0-9a-f]{64}$/);
        expect(log.promptVersion).toBe(PROMPT_VERSION);
      }

      const old = await prisma.llmLog.create({
        data: {
          requestHash: "it-llm-old-hash",
          promptVersion: "v1",
          response: { provider: "fake", ok: true },
          createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
        },
      });

      const removed = await deleteExpiredLlmLogs(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

      expect(removed).toBeGreaterThanOrEqual(1);
      expect(await prisma.llmLog.findUnique({ where: { id: old.id } })).toBeNull();
    } finally {
      await cleanup(fixture);
    }
  });
});
