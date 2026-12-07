import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/db/prisma";

/**
 * Получатели уведомлений — единственное место, где читаются адреса почты и
 * связка `Membership → User`.
 *
 * Это системный контекст доставки пользователю его собственных уведомлений,
 * а не контекст руководителя: здесь нет агрегатов команды, баллов и чужих
 * данных. Логирование получателей запрещено.
 */
export type RecipientsDb = Pick<PrismaClient, "membership" | "submission" | "team">;

const contactSelect = {
  id: true,
  email: true,
  notificationPreference: {
    select: { emailEnabled: true, telegramEnabled: true, telegramChatId: true },
  },
} satisfies Prisma.UserSelect;

interface ContactUser {
  id: string;
  email: string;
  notificationPreference: {
    emailEnabled: boolean;
    telegramEnabled: boolean;
    telegramChatId: string | null;
  } | null;
}

export interface RecipientContact {
  userId: string;
  email: string;
  emailEnabled: boolean;
  telegramEnabled: boolean;
  telegramChatId: string | null;
}

function toContact(user: ContactUser): RecipientContact {
  const pref = user.notificationPreference;

  return {
    userId: user.id,
    email: user.email,
    emailEnabled: pref?.emailEnabled ?? true,
    telegramEnabled: pref?.telegramEnabled ?? false,
    telegramChatId: pref?.telegramChatId ?? null,
  };
}

/** Участники команды с согласием (есть псевдоним) — получатели нового опроса. */
export async function findCycleMemberContacts(
  teamId: string,
  db: RecipientsDb = prisma,
): Promise<RecipientContact[]> {
  const memberships = await db.membership.findMany({
    where: { teamId, status: "ACTIVE", aliasAssignment: { isNot: null } },
    select: { user: { select: contactSelect } },
  });

  return memberships.map((membership) => toContact(membership.user));
}

/** Участники, не отправившие анкету в цикле, — получатели напоминания. */
export async function findCyclePendingContacts(
  cycleId: string,
  db: RecipientsDb = prisma,
): Promise<RecipientContact[]> {
  const submissions = await db.submission.findMany({
    where: { cycleId, status: "IN_PROGRESS" },
    select: { membership: { select: { user: { select: contactSelect } } } },
  });

  return submissions.map((submission) => toContact(submission.membership.user));
}

/** Руководитель команды (владелец) — получатель смены цвета и сигнала помощи. */
export async function findTeamLeaderContact(
  teamId: string,
  db: RecipientsDb = prisma,
): Promise<RecipientContact | null> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    select: { owner: { select: contactSelect } },
  });

  return team ? toContact(team.owner) : null;
}
