import type { Direction } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prisma } from "@/db/prisma";
import type { ChannelRecipient, NotificationChannel, NotificationMessage } from "./channel";
import { grantConsent, revokeConsent } from "../consent/service";
import { acceptInvite, createTeam, issueInvite } from "../team/service";
import {
  confirmTelegramLink,
  createTelegramLink,
  getNotificationSettings,
  notifyColorChanged,
  notifyHelpSignal,
  notifySurveyNew,
  notifySurveyReminder,
  saveNotificationSettings,
  unlinkTelegram,
} from "./service";

process.env.SESSION_SECRET = "test-session-secret-32-bytes-minimum-value";
process.env.IDENTITY_ENCRYPTION_KEY = Buffer.alloc(32, 5).toString("base64");
process.env.IDENTITY_KEY_VERSION = "v1-test";
process.env.APP_URL = "http://localhost:3000";
process.env.TELEGRAM_BOT_USERNAME = "zabota_test_bot";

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

async function createUser(label: string, role: string) {
  return prisma.user.create({ data: { email: `${role}-${label}@example.ru` } });
}

interface NotifyFixture {
  label: string;
  themeId: string;
  templateId: string;
  teamId: string;
  leaderId: string;
  memberIds: string[];
}

async function setupTeam(memberCount: number): Promise<NotifyFixture> {
  const label = suffix();
  const theme = await prisma.aliasTheme.create({
    data: {
      key: `it-notify-theme-${label}`,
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
    name: `Команда уведомлений ${label}`,
    aliasThemeId: theme.id,
    frequency: "WEEK",
  });

  if (!created.ok) throw new Error(created.message);

  const issued = await issueInvite(leader.id);

  if (!issued.ok) throw new Error(issued.message);

  for (const member of members) {
    const accepted = await acceptInvite({ userId: member.id, token: issued.data.token });
    expect(accepted.ok).toBe(true);
    await grantConsent(member.id);
  }

  const template = await prisma.surveyTemplate.create({
    data: {
      version: `it-notify-${label}`,
      title: `Интеграционный шаблон уведомлений ${label}`,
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

  return {
    label,
    themeId: theme.id,
    templateId: template.id,
    teamId: created.data.teamId,
    leaderId: leader.id,
    memberIds: members.map((member) => member.id),
  };
}

async function cleanup(fixture: NotifyFixture): Promise<void> {
  const userIds = [fixture.leaderId, ...fixture.memberIds];

  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.team.deleteMany({ where: { id: fixture.teamId } });
  await prisma.surveyTemplate.deleteMany({ where: { id: fixture.templateId } });
  await prisma.aliasTheme.deleteMany({ where: { id: fixture.themeId } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

/** Активный цикл со submission для всех активных участников с псевдонимом. */
async function createActiveCycle(fixture: NotifyFixture, now: Date = new Date()) {
  const cycle = await prisma.surveyCycle.create({
    data: {
      teamId: fixture.teamId,
      templateId: fixture.templateId,
      startsAt: now,
      windowEndsAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
      status: "ACTIVE",
    },
  });

  const memberships = await prisma.membership.findMany({
    where: { teamId: fixture.teamId, status: "ACTIVE", aliasAssignment: { isNot: null } },
    select: { id: true, aliasAssignment: { select: { aliasId: true } } },
  });

  await prisma.submission.createMany({
    data: memberships.flatMap((membership) =>
      membership.aliasAssignment
        ? [
            {
              cycleId: cycle.id,
              membershipId: membership.id,
              aliasId: membership.aliasAssignment.aliasId,
            },
          ]
        : [],
    ),
  });

  return cycle;
}

async function activeContactCount(teamId: string): Promise<number> {
  return prisma.membership.count({
    where: { teamId, status: "ACTIVE", aliasAssignment: { isNot: null } },
  });
}

interface Capture {
  channel: NotificationChannel;
  sent: Array<{ recipient: ChannelRecipient; message: NotificationMessage }>;
}

function captureChannel(kind: "EMAIL" | "TELEGRAM"): Capture {
  const sent: Capture["sent"] = [];

  return {
    sent,
    channel: {
      kind,
      async send(recipient, message) {
        sent.push({ recipient, message });
      },
    },
  };
}

describeDb("уведомления на реальной БД", () => {
  it("новый опрос уходит активным участникам и пишется в Notification", async () => {
    const fixture = await setupTeam(4);

    try {
      const cycle = await createActiveCycle(fixture);
      const email = captureChannel("EMAIL");

      const sent = await notifySurveyNew(
        { cycleId: cycle.id, teamId: fixture.teamId },
        { channels: { EMAIL: email.channel } },
      );

      const expected = await activeContactCount(fixture.teamId);

      expect(sent).toBe(expected);
      expect(email.sent).toHaveLength(expected);

      const rows = await prisma.notification.findMany({
        where: { type: "SURVEY_NEW", channel: "EMAIL" },
      });

      expect(rows).toHaveLength(expected);
      expect(rows.every((row) => row.sentAt !== null)).toBe(true);
      expect(rows.every((row) => row.dedupeKey === `SURVEY_NEW:${cycle.id}`)).toBe(true);

      // Payload без персональных данных.
      const serialized = JSON.stringify(rows.map((row) => row.payload));
      expect(serialized).not.toContain("@example.ru");
      expect(serialized).not.toContain("email");
      expect(serialized).not.toContain("userId");
    } finally {
      await cleanup(fixture);
    }
  });

  it("дедуп: повторный триггер не создаёт дубль", async () => {
    const fixture = await setupTeam(3);

    try {
      const cycle = await createActiveCycle(fixture);
      const email = captureChannel("EMAIL");
      const channels = { EMAIL: email.channel };

      const first = await notifySurveyNew(
        { cycleId: cycle.id, teamId: fixture.teamId },
        { channels },
      );
      const second = await notifySurveyNew(
        { cycleId: cycle.id, teamId: fixture.teamId },
        { channels },
      );

      expect(first).toBeGreaterThan(0);
      expect(second).toBe(0);

      const rows = await prisma.notification.count({
        where: { type: "SURVEY_NEW", dedupeKey: `SURVEY_NEW:${cycle.id}` },
      });

      expect(rows).toBe(first);
    } finally {
      await cleanup(fixture);
    }
  });

  it("уважает настройки каналов: выключенный канал не отправляет", async () => {
    const fixture = await setupTeam(2);

    try {
      const cycle = await createActiveCycle(fixture);
      const email = captureChannel("EMAIL");
      const telegram = captureChannel("TELEGRAM");

      const [muted, linked] = fixture.memberIds;

      await prisma.notificationPreference.create({
        data: { userId: muted ?? "", emailEnabled: false, telegramEnabled: false },
      });
      await prisma.notificationPreference.create({
        data: {
          userId: linked ?? "",
          emailEnabled: true,
          telegramEnabled: true,
          telegramChatId: "555",
        },
      });

      await notifySurveyNew(
        { cycleId: cycle.id, teamId: fixture.teamId },
        { channels: { EMAIL: email.channel, TELEGRAM: telegram.channel } },
      );

      const mutedRows = await prisma.notification.count({
        where: { userId: muted ?? "", type: "SURVEY_NEW" },
      });
      expect(mutedRows).toBe(0);

      const linkedTelegram = await prisma.notification.count({
        where: { userId: linked ?? "", type: "SURVEY_NEW", channel: "TELEGRAM" },
      });
      expect(linkedTelegram).toBe(1);
    } finally {
      await cleanup(fixture);
    }
  });

  it("напоминание уходит только не отправившим анкету", async () => {
    const fixture = await setupTeam(3);

    try {
      const cycle = await createActiveCycle(fixture);
      const email = captureChannel("EMAIL");

      const submitted = fixture.memberIds[0] ?? "";
      const membership = await prisma.membership.findFirst({
        where: { userId: submitted, teamId: fixture.teamId },
        select: { id: true },
      });

      // Одна анкета отправлена — этот участник напоминание не получает.
      await prisma.submission.updateMany({
        where: { cycleId: cycle.id, membershipId: membership?.id ?? "" },
        data: { status: "SUBMITTED", submittedAt: new Date() },
      });

      const sent = await notifySurveyReminder(cycle.id, { channels: { EMAIL: email.channel } });
      const pending = await prisma.submission.count({
        where: { cycleId: cycle.id, status: "IN_PROGRESS" },
      });

      expect(sent).toBe(pending);
      expect(sent).toBeLessThan(await activeContactCount(fixture.teamId));

      const submittedRows = await prisma.notification.count({
        where: { userId: submitted, type: "SURVEY_REMINDER" },
      });
      expect(submittedRows).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  });

  it("смена цвета — только жёлтый/красный и раз за цикл", async () => {
    const fixture = await setupTeam(1);

    try {
      const cycle = await createActiveCycle(fixture);
      const email = captureChannel("EMAIL");
      const channels = { EMAIL: email.channel };

      const green = await notifyColorChanged(
        { cycleId: cycle.id, teamId: fixture.teamId, color: "GREEN" },
        { channels },
      );
      expect(green).toBe(0);

      const yellow = await notifyColorChanged(
        { cycleId: cycle.id, teamId: fixture.teamId, color: "YELLOW" },
        { channels },
      );
      expect(yellow).toBe(1);

      const again = await notifyColorChanged(
        { cycleId: cycle.id, teamId: fixture.teamId, color: "RED" },
        { channels },
      );
      expect(again).toBe(0);

      const rows = await prisma.notification.count({
        where: { type: "COLOR_CHANGED", dedupeKey: `COLOR_CHANGED:${cycle.id}` },
      });
      expect(rows).toBe(1);
    } finally {
      await cleanup(fixture);
    }
  });

  it("сигнал помощи уходит руководителю один раз на сигнал", async () => {
    const fixture = await setupTeam(1);

    try {
      const email = captureChannel("EMAIL");
      const channels = { EMAIL: email.channel };
      const signalId = "signal-it-1";

      const first = await notifyHelpSignal({ signalId, teamId: fixture.teamId }, { channels });
      const second = await notifyHelpSignal({ signalId, teamId: fixture.teamId }, { channels });

      expect(first).toBe(1);
      expect(second).toBe(0);

      const rows = await prisma.notification.findMany({
        where: { type: "HELP_SIGNAL", dedupeKey: `HELP_SIGNAL:${signalId}` },
      });

      expect(rows).toHaveLength(1);
      expect(rows[0]?.userId).toBe(fixture.leaderId);
    } finally {
      await cleanup(fixture);
    }
  });

  it("привязка Telegram: код, подтверждение, срок жизни и отвязка", async () => {
    const fixture = await setupTeam(1);
    const userId = fixture.memberIds[0] ?? "";

    try {
      const link = await createTelegramLink(userId);
      expect(link.code.length).toBeGreaterThan(0);

      const stored = await prisma.notificationPreference.findUnique({ where: { userId } });
      expect(stored?.telegramLinkCode).toBe(link.code);

      const confirmed = await confirmTelegramLink(link.code, "999");
      expect(confirmed).toEqual({ linked: true });

      const after = await prisma.notificationPreference.findUnique({ where: { userId } });
      expect(after?.telegramChatId).toBe("999");
      expect(after?.telegramEnabled).toBe(true);
      expect(after?.telegramLinkCode).toBeNull();

      // Код одноразовый.
      const reused = await confirmTelegramLink(link.code, "1000");
      expect(reused.linked).toBe(false);

      // Просроченный код не подтверждается.
      const past = new Date(Date.now() - 20 * 60 * 1000);
      const expired = await createTelegramLink(userId, past);
      const expiredResult = await confirmTelegramLink(expired.code, "1001");
      expect(expiredResult).toEqual({ linked: false, reason: "EXPIRED" });

      await unlinkTelegram(userId);
      const unlinked = await prisma.notificationPreference.findUnique({ where: { userId } });
      expect(unlinked?.telegramChatId).toBeNull();
      expect(unlinked?.telegramEnabled).toBe(false);
    } finally {
      await cleanup(fixture);
    }
  });

  it("настройки: значения по умолчанию и сохранение", async () => {
    const fixture = await setupTeam(1);
    const userId = fixture.memberIds[0] ?? "";

    try {
      const defaults = await getNotificationSettings(userId);
      expect(defaults).toEqual({ emailEnabled: true, telegramEnabled: false, telegramLinked: false });

      const saved = await saveNotificationSettings(userId, {
        emailEnabled: false,
        telegramEnabled: false,
      });
      expect(saved.emailEnabled).toBe(false);
    } finally {
      await cleanup(fixture);
    }
  });

  it("каскад: отзыв согласия удаляет уведомления и настройки", async () => {
    const fixture = await setupTeam(1);
    const userId = fixture.memberIds[0] ?? "";

    try {
      const cycle = await createActiveCycle(fixture);
      await notifySurveyNew({ cycleId: cycle.id, teamId: fixture.teamId }, {
        channels: { EMAIL: captureChannel("EMAIL").channel },
      });
      await saveNotificationSettings(userId, { emailEnabled: true, telegramEnabled: false });

      expect(await prisma.notification.count({ where: { userId } })).toBeGreaterThan(0);
      expect(await prisma.notificationPreference.count({ where: { userId } })).toBe(1);

      await revokeConsent(userId);

      expect(await prisma.notification.count({ where: { userId } })).toBe(0);
      expect(await prisma.notificationPreference.count({ where: { userId } })).toBe(0);
    } finally {
      await cleanup(fixture);
    }
  });
});
