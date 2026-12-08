import type { Direction } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prisma } from "@/db/prisma";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import {
  getLeaderCycleSummary,
  getSurveyState,
  restartCycle,
  saveAnswer,
  startCycle,
  submitSurvey,
} from "./service";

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
      version: `it-${label}`,
      title: `Интеграционный шаблон ${label}`,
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
  extraUserIds: string[];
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
      key: `it-survey-theme-${label}`,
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
    name: `Команда опроса ${label}`,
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
    extraUserIds: [],
  };
}

async function cleanup(fixture: TeamFixture): Promise<void> {
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.surveyTemplate.deleteMany({ where: { id: fixture.templateId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({
    where: {
      id: { in: [fixture.leaderId, ...fixture.memberIds, ...fixture.extraUserIds] },
    },
  });
}

async function answerAll(
  userId: string,
  cycleId: string,
  questionIds: string[],
  value: number,
  now: Date,
): Promise<void> {
  for (const questionId of questionIds) {
    const result = await saveAnswer(userId, { cycleId, questionId, value }, now);
    expect(result.ok).toBe(true);
  }
}

describeDb("опросы и циклы на реальной БД", () => {
  it("запускает цикл идемпотентно, разводит 12 и 8 вопросов, автосохраняет и считает баллы", async () => {
    const fixture = await setupTeam(4);
    const now = new Date();

    try {
      // Участник без псевдонима (как после отзыва согласия) в цикл не попадает.
      const noAliasUser = await createUser(fixture.label, "no-alias");
      fixture.extraUserIds.push(noAliasUser.id);
      await prisma.membership.create({
        data: {
          teamId: fixture.teamId,
          userId: noAliasUser.id,
          role: "MEMBER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      });

      const [first, second] = await Promise.all([
        startCycle(fixture.leaderId, now),
        startCycle(fixture.leaderId, now),
      ]);

      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      if (!first.ok || !second.ok) throw new Error("Не удалось запустить цикл");

      expect(first.data.cycleId).toBe(second.data.cycleId);
      expect([first.data.created, second.data.created].filter(Boolean)).toHaveLength(1);
      expect(first.data.submissions).toBe(5);

      const cycles = await prisma.surveyCycle.findMany({
        where: { teamId: fixture.teamId },
      });
      expect(cycles).toHaveLength(1);
      expect(cycles[0]?.status).toBe("ACTIVE");

      const submissions = await prisma.submission.findMany({
        where: { cycleId: first.data.cycleId },
        select: { id: true, membershipId: true, isLeaderSelf: true },
      });
      expect(submissions).toHaveLength(5);
      expect(submissions.filter((submission) => submission.isLeaderSelf)).toHaveLength(1);

      const leaderMembership = await prisma.membership.findUnique({
        where: {
          teamId_userId: { teamId: fixture.teamId, userId: fixture.leaderId },
        },
        select: { id: true },
      });
      const noAliasMembership = await prisma.membership.findUnique({
        where: {
          teamId_userId: { teamId: fixture.teamId, userId: noAliasUser.id },
        },
        select: { id: true },
      });

      expect(
        submissions.some(
          (submission) => submission.membershipId === noAliasMembership?.id,
        ),
      ).toBe(false);
      expect(
        submissions.find((submission) => submission.membershipId === leaderMembership?.id)
          ?.isLeaderSelf,
      ).toBe(true);

      const memberId = fixture.memberIds[0] ?? "";
      const memberMembershipId = await membershipId(memberId);
      const memberSubmissionId = submissions.find(
        (submission) => submission.membershipId === memberMembershipId,
      )?.id;

      const memberState = await getSurveyState(memberId, first.data.cycleId, now);
      expect(memberState.ok).toBe(true);
      if (!memberState.ok || !memberState.data) throw new Error("Нет состояния сотрудника");

      expect(memberState.data.isLeaderSelf).toBe(false);
      expect(memberState.data.questions).toHaveLength(12);
      expect(memberState.data.progress).toEqual({
        answered: 0,
        total: 12,
        percent: 0,
        complete: false,
      });
      expect(memberState.data.currentIndex).toBe(0);

      const leaderState = await getSurveyState(fixture.leaderId, first.data.cycleId, now);
      expect(leaderState.ok).toBe(true);
      if (!leaderState.ok || !leaderState.data) throw new Error("Нет состояния руководителя");

      expect(leaderState.data.isLeaderSelf).toBe(true);
      expect(leaderState.data.questions).toHaveLength(8);
      expect(
        leaderState.data.questions.every((question) => question.direction !== "LEADER"),
      ).toBe(true);

      const leaderQuestion = await prisma.question.findFirst({
        where: { templateId: fixture.templateId, direction: "LEADER" },
        select: { id: true },
      });
      const forbidden = await saveAnswer(
        fixture.leaderId,
        {
          cycleId: first.data.cycleId,
          questionId: leaderQuestion?.id ?? "",
          value: 3,
        },
        now,
      );
      expect(forbidden.ok).toBe(false);
      if (!forbidden.ok) expect(forbidden.code).toBe("QUESTION_NOT_ALLOWED");

      const firstQuestionId = memberState.data.questions[0]?.id ?? "";
      const saved = await saveAnswer(
        memberId,
        { cycleId: first.data.cycleId, questionId: firstQuestionId, value: 4 },
        now,
      );
      expect(saved.ok).toBe(true);
      if (saved.ok) {
        expect(saved.data.progress.answered).toBe(1);
        expect(saved.data.progress.total).toBe(12);
      }

      const overwritten = await saveAnswer(
        memberId,
        { cycleId: first.data.cycleId, questionId: firstQuestionId, value: 5 },
        now,
      );
      expect(overwritten.ok).toBe(true);
      if (overwritten.ok) expect(overwritten.data.progress.answered).toBe(1);

      const storedAnswers = await prisma.answer.findMany({
        where: { submissionId: memberSubmissionId ?? "", questionId: firstQuestionId },
      });
      expect(storedAnswers).toHaveLength(1);
      expect(storedAnswers[0]?.value).toBe(5);

      const incomplete = await submitSurvey(memberId, { cycleId: first.data.cycleId }, now);
      expect(incomplete.ok).toBe(false);
      if (!incomplete.ok) expect(incomplete.code).toBe("INCOMPLETE");

      const memberQuestionIds = memberState.data.questions.map((question) => question.id);
      for (const id of fixture.memberIds) {
        await answerAll(id, first.data.cycleId, memberQuestionIds, 4, now);

        const submitted = await submitSurvey(id, { cycleId: first.data.cycleId }, now);
        expect(submitted.ok).toBe(true);
        if (submitted.ok) {
          expect(submitted.data.submitted).toBe(true);
          expect(submitted.data.totalSeconds).toBeGreaterThanOrEqual(0);
          expect(submitted.data.directions).toBe(3);
        }
      }

      const leaderQuestionIds = leaderState.data.questions.map((question) => question.id);
      await answerAll(fixture.leaderId, first.data.cycleId, leaderQuestionIds, 2, now);

      const leaderSubmitted = await submitSurvey(
        fixture.leaderId,
        { cycleId: first.data.cycleId },
        now,
      );
      expect(leaderSubmitted.ok).toBe(true);
      if (leaderSubmitted.ok) expect(leaderSubmitted.data.directions).toBe(2);

      const submittedMember = await getSurveyState(memberId, first.data.cycleId, now);
      expect(submittedMember.ok).toBe(true);
      if (submittedMember.ok && submittedMember.data) {
        expect(submittedMember.data.status).toBe("SUBMITTED");
        expect(submittedMember.data.progress.percent).toBe(100);
        expect(submittedMember.data.currentIndex).toBeNull();
      }

      const scores = await prisma.score.findMany({
        where: { submissionId: memberSubmissionId ?? "" },
      });
      expect(scores).toHaveLength(3);
      expect(scores.map((score) => score.direction).sort()).toEqual([
        "LEADER",
        "TASKS",
        "TEAM",
      ]);

      const leaderScores = await prisma.score.findMany({
        where: { submissionId: submissions.find((s) => s.isLeaderSelf)?.id ?? "" },
      });
      expect(leaderScores).toHaveLength(2);
      expect(leaderScores.every((score) => score.direction !== "LEADER")).toBe(true);

      const ratings = await prisma.leaderRating.findMany({
        where: { cycleId: first.data.cycleId },
        orderBy: { direction: "asc" },
      });
      expect(ratings).toHaveLength(3);
      expect(ratings.every((rating) => rating.answersCount === 4)).toBe(true);
      expect(ratings.every((rating) => rating.avgScore === 4)).toBe(true);

      const summary = await getLeaderCycleSummary(fixture.leaderId, now);
      expect(summary).not.toBeNull();
      expect(summary?.submittedCount).toBe(5);
      expect(summary?.inProgressCount).toBe(0);

      const serialized = JSON.stringify(summary);
      expect(serialized).not.toContain("userId");
      expect(serialized).not.toContain("membershipId");
      expect(serialized).not.toContain("alias");
      expect(serialized).not.toContain("example.ru");
    } finally {
      await cleanup(fixture);
    }
  }, 60_000);

  it("не запускает цикл без принятых приглашений", async () => {
    const fixture = await setupTeam(0);

    try {
      const result = await startCycle(fixture.leaderId);

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe("TEAM_NOT_READY");
      expect(await prisma.surveyCycle.count({ where: { teamId: fixture.teamId } })).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  }, 30_000);

  it("отклоняет позднюю отправку, закрывает цикл и не считает баллы", async () => {
    const fixture = await setupTeam(4);
    const startedAt = new Date("2026-11-30T07:00:00.000Z");
    const late = new Date("2026-12-03T07:00:00.000Z");

    try {
      const started = await startCycle(fixture.leaderId, startedAt);
      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error(started.message);

      const memberId = fixture.memberIds[0] ?? "";
      const state = await getSurveyState(memberId, started.data.cycleId, startedAt);
      expect(state.ok).toBe(true);
      if (!state.ok || !state.data) throw new Error("Нет состояния сотрудника");

      const questionId = state.data.questions[0]?.id ?? "";

      const lateSave = await saveAnswer(
        memberId,
        { cycleId: started.data.cycleId, questionId, value: 5 },
        late,
      );
      expect(lateSave.ok).toBe(false);
      if (!lateSave.ok) expect(lateSave.code).toBe("WINDOW_CLOSED");

      const lateSubmit = await submitSurvey(
        memberId,
        { cycleId: started.data.cycleId },
        late,
      );
      expect(lateSubmit.ok).toBe(false);
      if (!lateSubmit.ok) expect(lateSubmit.code).toBe("WINDOW_CLOSED");

      const cycle = await prisma.surveyCycle.findUnique({
        where: { id: started.data.cycleId },
      });
      expect(cycle?.status).toBe("CLOSED");

      const submission = await prisma.submission.findFirst({
        where: { cycleId: started.data.cycleId, membershipId: await membershipId(memberId) },
      });
      expect(submission?.status).toBe("IN_PROGRESS");
      expect(submission?.submittedAt).toBeNull();

      expect(await prisma.score.count({ where: { submissionId: submission?.id ?? "" } })).toBe(
        0,
      );
      expect(
        await prisma.leaderRating.count({ where: { cycleId: started.data.cycleId } }),
      ).toBe(0);

      const afterClose = await getSurveyState(memberId, started.data.cycleId, late);
      expect(afterClose.ok).toBe(true);
      if (afterClose.ok && afterClose.data) expect(afterClose.data.windowOpen).toBe(false);
    } finally {
      await cleanup(fixture);
    }
  }, 30_000);

  it("выдаёт опрос участнику, который присоединился после старта цикла", async () => {
    // Готовность команды — 2 принятых приглашения, поэтому стартуем с двумя.
    const fixture = await setupTeam(2);
    const now = new Date("2026-12-01T07:00:00.000Z");

    try {
      const started = await startCycle(fixture.leaderId, now);
      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error(started.message);

      // Поздний участник принимает приглашение уже после старта цикла.
      const lateUser = await createUser(fixture.label, "late");
      fixture.extraUserIds.push(lateUser.id);

      const issued = await issueInvite(fixture.leaderId);
      if (!issued.ok) throw new Error(issued.message);

      const accepted = await acceptInvite({ userId: lateUser.id, token: issued.data.token });
      expect(accepted.ok).toBe(true);

      // Пока опрос не открыт самим участником, анкеты у него нет.
      expect(
        await prisma.submission.findFirst({
          where: {
            cycleId: started.data.cycleId,
            membershipId: await membershipId(lateUser.id),
          },
        }),
      ).toBeNull();

      // При открытии опроса анкета создаётся лениво и доступна.
      const state = await getSurveyState(lateUser.id, started.data.cycleId, now);
      expect(state.ok).toBe(true);
      if (!state.ok || !state.data) throw new Error("Нет состояния позднего участника");
      expect(state.data.questions.length).toBeGreaterThan(0);

      const submission = await prisma.submission.findFirst({
        where: {
          cycleId: started.data.cycleId,
          membershipId: await membershipId(lateUser.id),
        },
      });
      expect(submission).not.toBeNull();
      expect(submission?.status).toBe("IN_PROGRESS");
    } finally {
      await cleanup(fixture);
    }
  }, 30_000);

  it("счётчик цикла учитывает сотрудника, присоединившегося после старта", async () => {
    const fixture = await setupTeam(2);
    const now = new Date("2026-12-01T07:00:00.000Z");

    try {
      const started = await startCycle(fixture.leaderId, now);
      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error(started.message);

      // На старте: руководитель + 2 сотрудника.
      const before = await getLeaderCycleSummary(fixture.leaderId, now);
      expect(before?.totalSubmissions).toBe(3);

      // Третий сотрудник присоединяется уже после старта цикла.
      const lateUser = await createUser(fixture.label, "late-counter");
      fixture.extraUserIds.push(lateUser.id);
      const issued = await issueInvite(fixture.leaderId);
      if (!issued.ok) throw new Error(issued.message);
      const accepted = await acceptInvite({ userId: lateUser.id, token: issued.data.token });
      expect(accepted.ok).toBe(true);

      // Сводка сразу отражает актуальный состав, не дожидаясь открытия опроса.
      const afterJoin = await getLeaderCycleSummary(fixture.leaderId, now);
      expect(afterJoin?.totalSubmissions).toBe(4);
      expect(afterJoin?.submittedCount).toBe(0);
      expect(afterJoin?.inProgressCount).toBe(4);

      // Все четверо отправляют — счётчик не «застревает» на старом значении.
      for (const userId of [fixture.leaderId, ...fixture.memberIds, lateUser.id]) {
        const state = await getSurveyState(userId, started.data.cycleId, now);
        if (!state.ok || !state.data) throw new Error("Нет состояния участника");

        await answerAll(
          userId,
          started.data.cycleId,
          state.data.questions.map((question) => question.id),
          4,
          now,
        );

        const submitted = await submitSurvey(userId, { cycleId: started.data.cycleId }, now);
        expect(submitted.ok).toBe(true);
      }

      const finalSummary = await getLeaderCycleSummary(fixture.leaderId, now);
      expect(finalSummary?.submittedCount).toBe(4);
      expect(finalSummary?.totalSubmissions).toBe(4);
      expect(finalSummary?.inProgressCount).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  }, 30_000);

  it("перезапускает цикл: закрывает текущий и создаёт новый со всеми участниками", async () => {
    const fixture = await setupTeam(2);
    const first = new Date("2026-12-01T07:00:00.000Z");
    const second = new Date("2026-12-02T07:00:00.000Z");

    try {
      const started = await startCycle(fixture.leaderId, first);
      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error(started.message);

      const restarted = await restartCycle(fixture.leaderId, second);
      expect(restarted.ok).toBe(true);
      if (!restarted.ok) throw new Error(restarted.message);

      expect(restarted.data.created).toBe(true);
      expect(restarted.data.cycleId).not.toBe(started.data.cycleId);

      const oldCycle = await prisma.surveyCycle.findUnique({
        where: { id: started.data.cycleId },
      });
      expect(oldCycle?.status).toBe("CLOSED");

      const newCycle = await prisma.surveyCycle.findUnique({
        where: { id: restarted.data.cycleId },
      });
      expect(newCycle?.status).toBe("ACTIVE");

      // Новый цикл включает всех текущих участников: лидер + 2 сотрудника.
      const submissions = await prisma.submission.count({
        where: { cycleId: restarted.data.cycleId },
      });
      expect(submissions).toBe(3);
    } finally {
      await cleanup(fixture);
    }
  }, 30_000);
});

async function membershipId(userId: string): Promise<string | undefined> {
  const membership = await prisma.membership.findFirst({
    where: { userId },
    select: { id: true },
  });

  return membership?.id;
}
