import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/db/prisma";
import { seedInstruments } from "@/db/instrument/seed";
import { FakeProvider } from "../llm/fake-provider";
import { grantConsent, revokeConsent } from "../consent/service";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import { ensureInstrumentAdviceForAttempt } from "./advice";
import {
  completeInstrumentAttempt,
  getAccountSharing,
  getInstrumentAttemptState,
  getInstrumentCatalog,
  getInstrumentResult,
  getLeaderRoleMap,
  getLeaderSharedProfiles,
  getLeaderTeamProfile,
  getLeaderTeamRoles,
  saveInstrumentAnswer,
  setAccountSharing,
  setInstrumentShare,
} from "./service";

process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum-value";
process.env.IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
process.env.IDENTITY_KEY_VERSION = "v1-test";
process.env.APP_URL = "http://localhost:3000";

const describeDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

function suffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface Fixture {
  themeId: string;
  teamId: string;
  leaderId: string;
  memberId: string;
}

async function setup(): Promise<Fixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-instr-theme-${label}`,
      title: `Набор ${label}`,
      labels: Array.from({ length: 10 }, (_, index) => `Псевдоним-${label}-${index}`),
    },
  });

  const leader = await prisma.user.create({ data: { email: `leader-${label}@example.ru` } });
  const member = await prisma.user.create({ data: { email: `member-${label}@example.ru` } });

  const created = await createTeam({
    userId: leader.id,
    name: `Команда тестов ${label}`,
    aliasThemeId: theme.id,
    frequency: "MONTH",
  });

  if (!created.ok) throw new Error(created.message);

  const issued = await issueInvite(leader.id);

  if (!issued.ok) throw new Error(issued.message);

  const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });

  if (!accepted.ok) throw new Error(accepted.message);

  await grantConsent(leader.id);
  await grantConsent(member.id);

  return { themeId: theme.id, teamId: created.data.teamId, leaderId: leader.id, memberId: member.id };
}

async function cleanup(fixture: Fixture): Promise<void> {
  const userIds = [fixture.leaderId, fixture.memberId];

  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

async function answerAll(userId: string, instrumentKey: string, value: number): Promise<string> {
  const state = await getInstrumentAttemptState(userId, instrumentKey);

  if (!state.ok) throw new Error(state.message);

  for (const question of state.data.questions) {
    const saved = await saveInstrumentAnswer(userId, {
      attemptId: state.data.attemptId,
      questionId: question.id,
      value,
    });

    if (!saved.ok) throw new Error(saved.message);
  }

  return state.data.attemptId;
}

interface TeamFixture {
  themeId: string;
  teamId: string;
  leaderId: string;
  memberIds: string[];
}

async function setupTeam(memberCount: number): Promise<TeamFixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-instr-roles-${label}`,
      title: `Набор ${label}`,
      labels: Array.from({ length: 10 }, (_, index) => `Псевдоним-${label}-${index}`),
    },
  });

  const leader = await prisma.user.create({ data: { email: `roles-leader-${label}@example.ru` } });
  const members = await Promise.all(
    Array.from({ length: memberCount }, (_, index) =>
      prisma.user.create({ data: { email: `roles-member-${index}-${label}@example.ru` } }),
    ),
  );

  const created = await createTeam({
    userId: leader.id,
    name: `Команда ролей ${label}`,
    aliasThemeId: theme.id,
    frequency: "MONTH",
  });

  if (!created.ok) throw new Error(created.message);

  const issued = await issueInvite(leader.id);

  if (!issued.ok) throw new Error(issued.message);

  for (const member of members) {
    const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
    if (!accepted.ok) throw new Error(accepted.message);
    await grantConsent(member.id);
  }

  await grantConsent(leader.id);

  return {
    themeId: theme.id,
    teamId: created.data.teamId,
    leaderId: leader.id,
    memberIds: members.map((member) => member.id),
  };
}

async function cleanupTeam(fixture: TeamFixture): Promise<void> {
  const userIds = [fixture.leaderId, ...fixture.memberIds];

  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

async function shareBigFive(userId: string): Promise<void> {
  await shareInstrument(userId, "big-five-ipip");
}

async function shareInstrument(userId: string, instrumentKey: string): Promise<void> {
  const attemptId = await answerAll(userId, instrumentKey, 3);
  const completed = await completeInstrumentAttempt(userId, attemptId);

  if (!completed.ok) throw new Error(completed.message);

  const shared = await setInstrumentShare(userId, instrumentKey, true);

  if (!shared.ok) throw new Error(shared.message);
}

describeDb("психологические тесты на реальной БД", () => {
  beforeAll(async () => {
    await seedInstruments(prisma);
  }, 60_000);

  it("каталог показывает методики и состояние прохождения", async () => {
    const fixture = await setup();

    try {
      const catalog = await getInstrumentCatalog(fixture.memberId);

      expect(catalog.ok).toBe(true);
      if (!catalog.ok) throw new Error(catalog.message);

      const bigFive = catalog.data.find((item) => item.key === "big-five-ipip");

      expect(bigFive).toBeDefined();
      expect(bigFive?.status).toBe("NOT_STARTED");
      expect(bigFive?.visibility).toBe("SELF_OR_SHARED");
      expect(bigFive?.axisCount).toBe(5);
      expect(bigFive?.sharedWithLeader).toBe(false);

      // Сотрудник не видит методики руководителя.
      expect(catalog.data.find((item) => item.key === "leadership-style")).toBeUndefined();
      expect(catalog.data.find((item) => item.key === "management-style")).toBeUndefined();
      expect(catalog.data.find((item) => item.key === "team-roles")).toBeDefined();

      const leaderCatalog = await getInstrumentCatalog(fixture.leaderId);

      if (!leaderCatalog.ok) throw new Error(leaderCatalog.message);

      const leadership = leaderCatalog.data.find((item) => item.key === "leadership-style");
      expect(leadership?.leaderOnly).toBe(true);

      const management = leaderCatalog.data.find((item) => item.key === "management-style");
      expect(management?.leaderOnly).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("без активного согласия тесты недоступны", async () => {
    const fixture = await setup();

    try {
      await revokeConsent(fixture.memberId);

      const catalog = await getInstrumentCatalog(fixture.memberId);

      expect(catalog.ok).toBe(false);
      if (catalog.ok) throw new Error("ожидался отказ без согласия");
      expect(catalog.code).toBe("NO_CONSENT");
    } finally {
      await cleanup(fixture);
    }
  });

  it("проходит Big Five, считает баллы и отдаёт профиль осей", async () => {
    const fixture = await setup();

    try {
      const attemptId = await answerAll(fixture.memberId, "big-five-ipip", 4);

      const completed = await completeInstrumentAttempt(fixture.memberId, attemptId);
      expect(completed.ok).toBe(true);

      const result = await getInstrumentResult(fixture.memberId, "big-five-ipip");

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.message);

      expect(result.data.axes).toHaveLength(5);
      expect(result.data.shareable).toBe(true);
      expect(result.data.sharedWithLeader).toBe(false);

      // В каждом факторе по 2 прямых и 2 обратных вопроса: ответ 4 даёт
      // среднее 3 и нормализованные 50% по всем осям.
      for (const axis of result.data.axes) {
        expect(axis.rawScore).toBe(3);
        expect(axis.normalized).toBe(50);
        expect(axis.interpretation).not.toBeNull();
        expect(axis.needsReview).toBe(true);
      }
    } finally {
      await cleanup(fixture);
    }
  });

  it("нельзя завершить неполный тест", async () => {
    const fixture = await setup();

    try {
      const state = await getInstrumentAttemptState(fixture.memberId, "climate-burnout");

      if (!state.ok) throw new Error(state.message);

      const first = state.data.questions[0];
      if (!first) throw new Error("нет вопросов");

      await saveInstrumentAnswer(fixture.memberId, {
        attemptId: state.data.attemptId,
        questionId: first.id,
        value: 3,
      });

      const completed = await completeInstrumentAttempt(fixture.memberId, state.data.attemptId);

      expect(completed.ok).toBe(false);
      if (completed.ok) throw new Error("ожидалась ошибка незавершённости");
      expect(completed.code).toBe("INCOMPLETE");
    } finally {
      await cleanup(fixture);
    }
  });

  it("leaderOnly-тест недоступен сотруднику, но доступен руководителю", async () => {
    const fixture = await setup();

    try {
      const memberAttempt = await getInstrumentAttemptState(
        fixture.memberId,
        "leadership-style",
      );

      expect(memberAttempt.ok).toBe(false);
      if (memberAttempt.ok) throw new Error("сотрудник не должен проходить тест руководителя");
      expect(memberAttempt.code).toBe("LEADER_ONLY");

      const leaderAttempt = await getInstrumentAttemptState(
        fixture.leaderId,
        "leadership-style",
      );

      expect(leaderAttempt.ok).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("шаринг открывает и закрывает результат; для SELF-методики недоступен", async () => {
    const fixture = await setup();

    try {
      const attemptId = await answerAll(fixture.memberId, "big-five-ipip", 3);
      await completeInstrumentAttempt(fixture.memberId, attemptId);

      const opened = await setInstrumentShare(fixture.memberId, "big-five-ipip", true);
      expect(opened.ok).toBe(true);

      const openedResult = await getInstrumentResult(fixture.memberId, "big-five-ipip");
      if (!openedResult.ok) throw new Error(openedResult.message);
      expect(openedResult.data.sharedWithLeader).toBe(true);

      const closed = await setInstrumentShare(fixture.memberId, "big-five-ipip", false);
      expect(closed.ok).toBe(true);

      const closedResult = await getInstrumentResult(fixture.memberId, "big-five-ipip");
      if (!closedResult.ok) throw new Error(closedResult.message);
      expect(closedResult.data.sharedWithLeader).toBe(false);

      // Климат — SELF: открыть руководителю нельзя.
      const burnoutAttempt = await answerAll(fixture.memberId, "climate-burnout", 3);
      await completeInstrumentAttempt(fixture.memberId, burnoutAttempt);

      const deniedShare = await setInstrumentShare(fixture.memberId, "climate-burnout", true);

      expect(deniedShare.ok).toBe(false);
      if (deniedShare.ok) throw new Error("SELF-методику нельзя открыть");
      expect(deniedShare.code).toBe("NOT_SHAREABLE");
    } finally {
      await cleanup(fixture);
    }
  });

  it("нельзя сохранить ответ в чужую попытку", async () => {
    const fixture = await setup();

    try {
      const state = await getInstrumentAttemptState(fixture.memberId, "big-five-ipip");
      if (!state.ok) throw new Error(state.message);

      const question = state.data.questions[0];
      if (!question) throw new Error("нет вопросов");

      const result = await saveInstrumentAnswer(fixture.leaderId, {
        attemptId: state.data.attemptId,
        questionId: question.id,
        value: 5,
      });

      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("чужая попытка недоступна");
      expect(result.code).toBe("FORBIDDEN");
    } finally {
      await cleanup(fixture);
    }
  });

  it("карьерные советы появляются в результате теста", async () => {
    const fixture = await setup();

    try {
      const attemptId = await answerAll(fixture.memberId, "big-five-ipip", 3);
      await completeInstrumentAttempt(fixture.memberId, attemptId);

      const result = await getInstrumentResult(fixture.memberId, "big-five-ipip");
      if (!result.ok) throw new Error(result.message);

      expect(result.data.advice.length).toBeGreaterThanOrEqual(2);

      for (const item of result.data.advice) {
        expect(item.axisLabel.length).toBeGreaterThan(0);
        expect(item.text.length).toBeGreaterThan(0);
      }
    } finally {
      await cleanup(fixture);
    }
  });

  it("при сбое модели советы берутся из фолбэка", async () => {
    const fixture = await setup();

    try {
      const attemptId = await answerAll(fixture.memberId, "big-five-ipip", 3);
      await completeInstrumentAttempt(fixture.memberId, attemptId);

      const advice = await ensureInstrumentAdviceForAttempt(attemptId, {
        provider: new FakeProvider("error"),
      });

      expect(advice.length).toBeGreaterThanOrEqual(2);
      expect(advice.every((item) => item.model === "fallback")).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("отзыв согласия удаляет попытки, ответы и шаринг", async () => {
    const fixture = await setup();

    try {
      await shareBigFive(fixture.memberId);

      const attemptsBefore = await prisma.instrumentAttempt.count({
        where: { userId: fixture.memberId },
      });
      const sharesBefore = await prisma.instrumentShare.count({
        where: { userId: fixture.memberId },
      });

      expect(attemptsBefore).toBeGreaterThan(0);
      expect(sharesBefore).toBeGreaterThan(0);

      await revokeConsent(fixture.memberId);

      const attemptsAfter = await prisma.instrumentAttempt.count({
        where: { userId: fixture.memberId },
      });
      const sharesAfter = await prisma.instrumentShare.count({
        where: { userId: fixture.memberId },
      });
      const answersAfter = await prisma.instrumentAnswer.count({
        where: { attempt: { userId: fixture.memberId } },
      });

      expect(attemptsAfter).toBe(0);
      expect(sharesAfter).toBe(0);
      expect(answersAfter).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  });

  it("карта ролей скрыта при 1 открытом профиле и видна при 2", async () => {
    const fixture = await setupTeam(3);

    try {
      const first = fixture.memberIds[0];
      const second = fixture.memberIds[1];
      if (!first || !second) throw new Error("нет участников");

      await shareBigFive(first);

      const one = await getLeaderRoleMap(fixture.leaderId);
      expect(one.ok).toBe(true);
      if (!one.ok) throw new Error(one.message);
      expect(one.data.status).toBe("INSUFFICIENT_DATA");

      await shareBigFive(second);

      const two = await getLeaderRoleMap(fixture.leaderId);
      if (!two.ok) throw new Error(two.message);
      expect(two.data.status).toBe("OK");
      if (two.data.status !== "OK") throw new Error("ожидалась карта ролей");
      expect(two.data.sharedCount).toBe(2);
      expect(two.data.profiles).toHaveLength(2);

      // Закрытие одного профиля снова уводит карту ниже порога.
      const closed = await setInstrumentShare(second, "big-five-ipip", false);
      expect(closed.ok).toBe(true);

      const back = await getLeaderRoleMap(fixture.leaderId);
      if (!back.ok) throw new Error(back.message);
      expect(back.data.status).toBe("INSUFFICIENT_DATA");

      // Сотрудник не получает карту ролей.
      const memberView = await getLeaderRoleMap(first);
      expect(memberView.ok).toBe(false);
      if (memberView.ok) throw new Error("сотруднику карта недоступна");
      expect(memberView.code).toBe("FORBIDDEN");
    } finally {
      await cleanupTeam(fixture);
    }
  });

  it("проходит тест командных ролей и отдаёт восемь осей", async () => {
    const fixture = await setup();

    try {
      const attemptId = await answerAll(fixture.memberId, "team-roles", 4);
      const completed = await completeInstrumentAttempt(fixture.memberId, attemptId);
      expect(completed.ok).toBe(true);

      const result = await getInstrumentResult(fixture.memberId, "team-roles");

      if (!result.ok) throw new Error(result.message);

      expect(result.data.axes).toHaveLength(8);
      expect(result.data.shareable).toBe(true);
      expect(result.data.sharedWithLeader).toBe(false);
    } finally {
      await cleanup(fixture);
    }
  });

  it("leaderOnly-методика «Свои ограничения» недоступна сотруднику", async () => {
    const fixture = await setup();

    try {
      const memberAttempt = await getInstrumentAttemptState(
        fixture.memberId,
        "leadership-limits",
      );

      expect(memberAttempt.ok).toBe(false);
      if (memberAttempt.ok) throw new Error("сотрудник не должен проходить тест руководителя");
      expect(memberAttempt.code).toBe("LEADER_ONLY");

      const leaderAttempt = await getInstrumentAttemptState(
        fixture.leaderId,
        "leadership-limits",
      );

      expect(leaderAttempt.ok).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("bulk-переключатель открывает только завершённые методики и не работает без результатов", async () => {
    const fixture = await setup();

    try {
      // Без завершённых тестов открывать нечего — UI покажет подсказку.
      const empty = await getAccountSharing(fixture.memberId);
      if (!empty.ok) throw new Error(empty.message);
      expect(empty.data.total).toBe(0);
      expect(empty.data.hasCompleted).toBe(false);

      // Незавершённая попытка не считается открываемой.
      await getInstrumentAttemptState(fixture.memberId, "big-five-ipip");

      const stillEmpty = await getAccountSharing(fixture.memberId);
      if (!stillEmpty.ok) throw new Error(stillEmpty.message);
      expect(stillEmpty.data.hasCompleted).toBe(false);

      // Завершаем и закрываем две shareable-методики, чтобы проверить bulk.
      await shareInstrument(fixture.memberId, "big-five-ipip");
      await shareInstrument(fixture.memberId, "team-roles");
      await setInstrumentShare(fixture.memberId, "big-five-ipip", false);
      await setInstrumentShare(fixture.memberId, "team-roles", false);

      const before = await getAccountSharing(fixture.memberId);
      if (!before.ok) throw new Error(before.message);
      expect(before.data.hasCompleted).toBe(true);
      expect(before.data.total).toBeGreaterThanOrEqual(2);
      expect(before.data.allShared).toBe(false);

      const opened = await setAccountSharing(fixture.memberId, true);
      if (!opened.ok) throw new Error(opened.message);
      expect(opened.data.allShared).toBe(true);
      expect(opened.data.shared).toBe(opened.data.total);

      const shares = await prisma.instrumentShare.findMany({
        where: { userId: fixture.memberId, sharedWithLeader: true },
      });
      expect(shares).toHaveLength(opened.data.total);

      const closed = await setAccountSharing(fixture.memberId, false);
      if (!closed.ok) throw new Error(closed.message);
      expect(closed.data.anyShared).toBe(false);

      const after = await prisma.instrumentShare.findMany({
        where: { userId: fixture.memberId },
      });
      expect(after.every((share) => !share.sharedWithLeader)).toBe(true);
    } finally {
      await cleanup(fixture);
    }
  });

  it("руководитель не может открыть или закрыть шаринг", async () => {
    const fixture = await setup();

    try {
      const perInstrument = await setInstrumentShare(fixture.leaderId, "big-five-ipip", true);
      expect(perInstrument.ok).toBe(false);
      if (perInstrument.ok) throw new Error("руководитель не должен открывать профиль");
      expect(perInstrument.code).toBe("NOT_APPLICABLE");

      const bulk = await setAccountSharing(fixture.leaderId, true);
      expect(bulk.ok).toBe(false);
      if (bulk.ok) throw new Error("руководитель не должен открывать профиль");
      expect(bulk.code).toBe("NOT_APPLICABLE");

      const shares = await prisma.instrumentShare.count({ where: { userId: fixture.leaderId } });
      expect(shares).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  });

  it("профиль команды и командные роли скрыты при 1 и видны при 2 открытых профилях", async () => {
    const fixture = await setupTeam(3);

    try {
      const first = fixture.memberIds[0];
      const second = fixture.memberIds[1];
      if (!first || !second) throw new Error("нет участников");

      await shareBigFive(first);
      await shareInstrument(first, "team-roles");

      const oneProfile = await getLeaderTeamProfile(fixture.leaderId);
      if (!oneProfile.ok) throw new Error(oneProfile.message);
      expect(oneProfile.data.status).toBe("INSUFFICIENT_DATA");

      const oneRoles = await getLeaderTeamRoles(fixture.leaderId);
      if (!oneRoles.ok) throw new Error(oneRoles.message);
      expect(oneRoles.data.status).toBe("INSUFFICIENT_DATA");

      await shareBigFive(second);
      await shareInstrument(second, "team-roles");

      const twoProfile = await getLeaderTeamProfile(fixture.leaderId);
      if (!twoProfile.ok) throw new Error(twoProfile.message);
      expect(twoProfile.data.status).toBe("OK");
      if (twoProfile.data.status !== "OK") throw new Error("ожидался профиль команды");
      expect(twoProfile.data.sharedCount).toBe(2);
      expect(twoProfile.data.axes).toHaveLength(5);
      expect(JSON.stringify(twoProfile.data)).not.toMatch(/email|userId|aliasLabel/i);

      const twoRoles = await getLeaderTeamRoles(fixture.leaderId);
      if (!twoRoles.ok) throw new Error(twoRoles.message);
      expect(twoRoles.data.status).toBe("OK");

      // Сотруднику профиль команды и командные роли недоступны.
      const memberProfile = await getLeaderTeamProfile(first);
      expect(memberProfile.ok).toBe(false);
      if (memberProfile.ok) throw new Error("сотруднику профиль команды недоступен");
      expect(memberProfile.code).toBe("FORBIDDEN");
    } finally {
      await cleanupTeam(fixture);
    }
  });

  it("открытый профиль сотрудника виден руководителю и исчезает при закрытии", async () => {
    const fixture = await setupTeam(2);

    try {
      const first = fixture.memberIds[0];
      const second = fixture.memberIds[1];
      if (!first || !second) throw new Error("нет участников");

      // Активного цикла опроса нет: прохождение тестов и открытие профиля от него
      // не зависят. Руководитель всё равно должен видеть открытые профили.
      expect(await prisma.surveyCycle.count({ where: { teamId: fixture.teamId } })).toBe(0);

      await shareBigFive(first);

      const one = await getLeaderSharedProfiles(fixture.leaderId);
      expect(one.ok).toBe(true);
      if (!one.ok) throw new Error(one.message);
      expect(one.data).toHaveLength(1);
      expect(one.data[0]?.instruments[0]?.key).toBe("big-five-ipip");
      expect(one.data[0]?.instruments[0]?.axes).toHaveLength(5);
      expect(JSON.stringify(one.data)).not.toMatch(/email|userId|membershipId/i);

      await shareBigFive(second);

      const two = await getLeaderSharedProfiles(fixture.leaderId);
      if (!two.ok) throw new Error(two.message);
      expect(two.data).toHaveLength(2);

      // Закрытие убирает участника из открытых профилей.
      await setInstrumentShare(first, "big-five-ipip", false);

      const afterClose = await getLeaderSharedProfiles(fixture.leaderId);
      if (!afterClose.ok) throw new Error(afterClose.message);
      expect(afterClose.data).toHaveLength(1);

      // Сотрудник не получает открытые профили.
      const memberView = await getLeaderSharedProfiles(first);
      expect(memberView.ok).toBe(false);
      if (memberView.ok) throw new Error("сотруднику открытые профили недоступны");
      expect(memberView.code).toBe("FORBIDDEN");
    } finally {
      await cleanupTeam(fixture);
    }
  });

  it("руководитель не видит открытые профили чужой команды", async () => {
    const teamA = await setupTeam(1);
    const teamB = await setupTeam(1);

    try {
      const memberA = teamA.memberIds[0];
      if (!memberA) throw new Error("нет участника");

      await shareBigFive(memberA);

      const viewB = await getLeaderSharedProfiles(teamB.leaderId);
      expect(viewB.ok).toBe(true);
      if (!viewB.ok) throw new Error(viewB.message);
      expect(viewB.data).toHaveLength(0);

      const viewA = await getLeaderSharedProfiles(teamA.leaderId);
      if (!viewA.ok) throw new Error(viewA.message);
      expect(viewA.data).toHaveLength(1);
    } finally {
      await cleanupTeam(teamA);
      await cleanupTeam(teamB);
    }
  });
});
