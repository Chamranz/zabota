import { Prisma, type SurveyFrequency } from "@prisma/client";
import { encryptIdentity } from "@/core/privacy/identity-crypto";
import { pickAvailableAlias } from "@/core/team/aliases";
import {
  buildInviteUrl,
  generateInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  inviteStatus,
} from "@/core/team/invite";
import { canAcceptMember, teamReadiness } from "@/core/team/rules";
import type { MemberTeamRosterView, MemberTeamView, TeamOverview } from "@/core/team/types";
import {
  findActiveMemberTeam,
  findMemberTeam,
  findMemberTeamRoster,
} from "@/db/team/member-repository";
import { findLeaderTeamOverview } from "@/db/team/leader-repository";
import { prisma } from "@/db/prisma";
import { getEnv } from "../env";
import { getIdentityKey } from "../privacy/identity-key";
import { recomputeLeaderRatings } from "../survey/leader-ratings";

export type TeamErrorCode =
  | "INVALID_SETTINGS"
  | "ALIAS_THEME_NOT_FOUND"
  | "TEAM_EXISTS"
  | "TEAM_NOT_FOUND"
  | "INVITE_INVALID"
  | "INVITE_EXPIRED"
  | "INVITE_REVOKED"
  | "TEAM_FULL"
  | "ALIAS_UNAVAILABLE"
  | "ALREADY_IN_TEAM"
  | "LEADER_CANNOT_LEAVE"
  | "NOT_IN_TEAM"
  | "INTERNAL";

export interface TeamError {
  ok: false;
  code: TeamErrorCode;
  message: string;
}

export type TeamResult<T> = { ok: true; data: T } | TeamError;

class TeamServiceError extends Error {
  readonly code: TeamErrorCode;

  constructor(code: TeamErrorCode, message: string) {
    super(message);
    this.name = "TeamServiceError";
    this.code = code;
  }
}

function ok<T>(data: T): TeamResult<T> {
  return { ok: true, data };
}

function fail(code: TeamErrorCode, message: string): TeamError {
  return { ok: false, code, message };
}

function toTeamError(error: unknown): TeamError {
  if (error instanceof TeamServiceError) {
    return fail(error.code, error.message);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return fail(
        "TEAM_EXISTS",
        "Такая запись уже существует. Обнови страницу и попробуй ещё раз.",
      );
    }
  }

  return fail("INTERNAL", "Не удалось выполнить действие. Попробуй ещё раз.");
}

function isRetryable(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" || error.code === "P2034")
  );
}

function validateName(name: string): string | null {
  const trimmed = name.trim();

  if (trimmed.length < 2 || trimmed.length > 60) {
    return "Название команды должно быть от 2 до 60 символов";
  }

  return null;
}

export interface CreateTeamInput {
  userId: string;
  name: string;
  aliasThemeId: string;
  frequency: SurveyFrequency;
}

export async function createTeam(
  input: CreateTeamInput,
): Promise<TeamResult<{ teamId: string }>> {
  const nameError = validateName(input.name);
  if (nameError) return fail("INVALID_SETTINGS", nameError);

  const theme = await prisma.aliasTheme.findUnique({
    where: { id: input.aliasThemeId },
    select: { id: true, labels: true },
  });

  if (!theme || theme.labels.length === 0) {
    return fail("ALIAS_THEME_NOT_FOUND", "Выбери набор псевдонимов");
  }

  const existing = await prisma.team.findUnique({
    where: { ownerUserId: input.userId },
    select: { id: true },
  });

  if (existing) {
    return fail("TEAM_EXISTS", "У тебя уже есть команда");
  }

  const identity = getIdentityKey();

  try {
    const teamId = await prisma.$transaction(async (tx) => {
      const team = await tx.team.create({
        data: {
          name: input.name.trim(),
          ownerUserId: input.userId,
          aliasThemeId: theme.id,
          frequency: input.frequency,
        },
        select: { id: true },
      });

      const membership = await tx.membership.create({
        data: {
          teamId: team.id,
          userId: input.userId,
          role: "LEADER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
        select: { id: true },
      });

      await tx.alias.createMany({
        data: theme.labels.map((label) => ({ teamId: team.id, label })),
      });

      const aliases = await tx.alias.findMany({
        where: { teamId: team.id },
        select: { id: true, label: true },
      });

      const alias = pickAvailableAlias(aliases, new Set());

      if (!alias) {
        throw new TeamServiceError("ALIAS_UNAVAILABLE", "В наборе нет свободных псевдонимов");
      }

      await tx.aliasAssignment.create({
        data: {
          aliasId: alias.id,
          membershipId: membership.id,
          encryptedUserId: encryptIdentity(input.userId, identity.key, {
            teamId: team.id,
            membershipId: membership.id,
          }),
          keyVersion: identity.keyVersion,
        },
      });

      await tx.auditLog.create({
        data: {
          event: "team.created",
          actorId: input.userId,
          entity: "Team",
          meta: { teamId: team.id },
        },
      });

      return team.id;
    });

    return ok({ teamId });
  } catch (error) {
    return toTeamError(error);
  }
}

export interface UpdateTeamSettingsInput {
  userId: string;
  name: string;
  frequency: SurveyFrequency;
}

export async function updateTeamSettings(
  input: UpdateTeamSettingsInput,
): Promise<TeamResult<{ teamId: string }>> {
  const nameError = validateName(input.name);
  if (nameError) return fail("INVALID_SETTINGS", nameError);

  const team = await prisma.team.findUnique({
    where: { ownerUserId: input.userId },
    select: { id: true },
  });

  if (!team) return fail("TEAM_NOT_FOUND", "Команда не найдена");

  await prisma.team.update({
    where: { id: team.id },
    data: { name: input.name.trim(), frequency: input.frequency },
  });

  await prisma.auditLog.create({
    data: {
      event: "team.settings_updated",
      actorId: input.userId,
      entity: "Team",
      meta: { teamId: team.id },
    },
  });

  return ok({ teamId: team.id });
}

export interface IssuedInvite {
  token: string;
  url: string;
  expiresAt: Date;
}

export async function issueInvite(userId: string): Promise<TeamResult<IssuedInvite>> {
  const team = await prisma.team.findUnique({
    where: { ownerUserId: userId },
    select: { id: true },
  });

  if (!team) return fail("TEAM_NOT_FOUND", "Сначала создай команду");

  const token = generateInviteToken();
  const tokenHash = hashInviteToken(token);
  const expiresAt = inviteExpiresAt();
  const now = new Date();

  await prisma.$transaction([
    prisma.teamInvite.updateMany({
      where: { teamId: team.id, revokedAt: null },
      data: { revokedAt: now },
    }),
    prisma.teamInvite.create({
      data: {
        teamId: team.id,
        tokenHash,
        createdByUserId: userId,
        expiresAt,
      },
    }),
    prisma.auditLog.create({
      data: {
        event: "team.invite_issued",
        actorId: userId,
        entity: "Team",
        meta: { teamId: team.id },
      },
    }),
  ]);

  return ok({
    token,
    url: buildInviteUrl(getEnv().APP_URL, token),
    expiresAt,
  });
}

export async function revokeInvite(
  userId: string,
  inviteId: string,
): Promise<TeamResult<{ revoked: boolean }>> {
  const result = await prisma.teamInvite.updateMany({
    where: {
      id: inviteId,
      revokedAt: null,
      team: { ownerUserId: userId },
    },
    data: { revokedAt: new Date() },
  });

  if (result.count === 0) {
    return fail("INVITE_INVALID", "Ссылка не найдена или уже отозвана");
  }

  await prisma.auditLog.create({
    data: {
      event: "team.invite_revoked",
      actorId: userId,
      entity: "TeamInvite",
      meta: { inviteId },
    },
  });

  return ok({ revoked: true });
}

export interface AcceptInviteResult {
  teamId: string;
  alreadyMember: boolean;
  aliasLabel: string | null;
}

async function bumpInvite(
  tx: Prisma.TransactionClient,
  inviteId: string,
): Promise<void> {
  await tx.teamInvite.update({
    where: { id: inviteId },
    data: {
      acceptedCount: { increment: 1 },
      lastAcceptedAt: new Date(),
    },
  });
}

/**
 * Принятие приглашения идемпотентно:
 * - активный участник получает alreadyMember без новых записей;
 * - REVOKED/INVITED реактивируется и получает псевдоним, если его нет;
 * - новый участник создаётся только при наличии свободного места и псевдонима.
 */
export async function acceptInvite(input: {
  userId: string;
  token: string;
}): Promise<TeamResult<AcceptInviteResult>> {
  const tokenHash = hashInviteToken(input.token);
  const identity = getIdentityKey();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const invite = await tx.teamInvite.findUnique({
            where: { tokenHash },
            select: {
              id: true,
              teamId: true,
              expiresAt: true,
              revokedAt: true,
            },
          });

          if (!invite) {
            throw new TeamServiceError("INVITE_INVALID", "Ссылка не найдена");
          }

          if (invite.revokedAt) {
            throw new TeamServiceError("INVITE_REVOKED", "Ссылка отозвана");
          }

          if (invite.expiresAt.getTime() <= Date.now()) {
            throw new TeamServiceError("INVITE_EXPIRED", "Срок действия ссылки истёк");
          }

          const team = await tx.team.findUnique({
            where: { id: invite.teamId },
            select: { id: true },
          });

          if (!team) {
            throw new TeamServiceError("TEAM_NOT_FOUND", "Команда не найдена");
          }

          const existing = await tx.membership.findUnique({
            where: {
              teamId_userId: { teamId: team.id, userId: input.userId },
            },
            select: { id: true, status: true },
          });

          if (existing?.status === "ACTIVE") {
            const assignment = await tx.aliasAssignment.findUnique({
              where: { membershipId: existing.id },
              select: { alias: { select: { label: true } } },
            });

            return {
              teamId: team.id,
              alreadyMember: true,
              aliasLabel: assignment?.alias.label ?? null,
            };
          }

          // Один человек — одна активная команда: чтобы вступить в новую,
          // нужно сначала покинуть текущую.
          const otherActive = await tx.membership.findFirst({
            where: {
              userId: input.userId,
              status: "ACTIVE",
              teamId: { not: team.id },
            },
            select: { id: true },
          });

          if (otherActive) {
            throw new TeamServiceError(
              "ALREADY_IN_TEAM",
              "Ты уже состоишь в команде. Сначала покинь её, чтобы вступить в новую",
            );
          }

          const activeCount = await tx.membership.count({
            where: { teamId: team.id, status: "ACTIVE" },
          });

          if (!existing && !canAcceptMember(activeCount)) {
            throw new TeamServiceError(
              "TEAM_FULL",
              "В команде уже 15 участников — больше пригласить нельзя",
            );
          }

          let membershipId: string;

          if (existing) {
            const updated = await tx.membership.update({
              where: { id: existing.id },
              data: { status: "ACTIVE", joinedAt: new Date(), revokedAt: null },
              select: { id: true },
            });
            membershipId = updated.id;
          } else {
            const created = await tx.membership.create({
              data: {
                teamId: team.id,
                userId: input.userId,
                role: "MEMBER",
                status: "ACTIVE",
                joinedAt: new Date(),
              },
              select: { id: true },
            });
            membershipId = created.id;
          }

          const currentAssignment = await tx.aliasAssignment.findUnique({
            where: { membershipId },
            select: { alias: { select: { label: true } } },
          });

          if (currentAssignment) {
            await bumpInvite(tx, invite.id);

            return {
              teamId: team.id,
              alreadyMember: false,
              aliasLabel: currentAssignment.alias.label,
            };
          }

          const takenAssignments = await tx.aliasAssignment.findMany({
            where: { alias: { teamId: team.id } },
            select: { alias: { select: { label: true } } },
          });
          const takenLabels = new Set(
            takenAssignments.map((assignment) => assignment.alias.label),
          );

          const aliases = await tx.alias.findMany({
            where: { teamId: team.id },
            select: { id: true, label: true },
          });

          const alias = pickAvailableAlias(aliases, takenLabels);

          if (!alias) {
            throw new TeamServiceError(
              "ALIAS_UNAVAILABLE",
              "Свободные псевдонимы закончились",
            );
          }

          await tx.aliasAssignment.create({
            data: {
              aliasId: alias.id,
              membershipId,
              encryptedUserId: encryptIdentity(input.userId, identity.key, {
                teamId: team.id,
                membershipId,
              }),
              keyVersion: identity.keyVersion,
            },
          });

          await bumpInvite(tx, invite.id);

          await tx.auditLog.create({
            data: {
              event: "team.invite_accepted",
              actorId: input.userId,
              entity: "Team",
              meta: { teamId: team.id },
            },
          });

          return {
            teamId: team.id,
            alreadyMember: false,
            aliasLabel: alias.label,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      return ok(result);
    } catch (error) {
      if (isRetryable(error) && attempt < 2) continue;

      return toTeamError(error);
    }
  }

  return fail("INTERNAL", "Не удалось завершить вступление. Попробуй ещё раз.");
}

export interface LeaveTeamResult {
  left: boolean;
  teamId: string;
}

/**
 * Выход сотрудника из команды, чтобы вступить в новую.
 *
 * - только для `MEMBER`: руководитель владеет командой и не может её покинуть;
 * - удаляет связку «имя ↔ псевдоним» (псевдоним освобождается, участник
 *   исчезает из состава и открытых профилей) и его сигналы помощи;
 * - помечает участие `REVOKED` — так `getActorContext` перестаёт считать эту
 *   команду текущей, и человек может принять новое приглашение;
 * - пересчитывает `LeaderRating`, чтобы средняя оценка отражала текущий состав.
 *
 * Ответы и личные результаты сотрудника не удаляются: агрегаты и счётчики
 * руководителя отбираются только по `ACTIVE`-участникам.
 */
export async function leaveTeam(userId: string): Promise<TeamResult<LeaveTeamResult>> {
  const membership = await prisma.membership.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, teamId: true, role: true },
  });

  if (!membership) {
    return fail("NOT_IN_TEAM", "Ты не состоишь в команде");
  }

  if (membership.role === "LEADER") {
    return fail(
      "LEADER_CANNOT_LEAVE",
      "Руководитель не может покинуть свою команду",
    );
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Связка «имя ↔ псевдоним» — персональные данные: при выходе удаляется,
    // псевдоним возвращается в набор и может достаться новому участнику.
    await tx.aliasAssignment.deleteMany({ where: { membershipId: membership.id } });
    await tx.helpSignal.deleteMany({ where: { membershipId: membership.id } });

    await tx.membership.update({
      where: { id: membership.id },
      data: { status: "REVOKED", revokedAt: now },
    });

    const submissions = await tx.submission.findMany({
      where: { membershipId: membership.id },
      select: { cycleId: true },
    });
    const cycleIds = [...new Set(submissions.map((submission) => submission.cycleId))];

    await recomputeLeaderRatings(tx, cycleIds);

    await tx.auditLog.create({
      data: {
        event: "team.member_left",
        actorId: userId,
        entity: "Membership",
        meta: { teamId: membership.teamId },
      },
    });
  });

  return ok({ left: true, teamId: membership.teamId });
}

/**
 * Восстанавливает связку после повторной выдачи согласия:
 * Membership остаётся ACTIVE, но AliasAssignment был удалён при отзыве.
 * Псевдоним берём свободный из набора команды.
 */
export async function ensureAliasForUser(userId: string): Promise<void> {
  const identity = getIdentityKey();
  const memberships = await prisma.membership.findMany({
    where: {
      userId,
      status: "ACTIVE",
      aliasAssignment: { is: null },
    },
    select: { id: true, teamId: true },
  });

  for (const membership of memberships) {
    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.aliasAssignment.findUnique({
          where: { membershipId: membership.id },
          select: { id: true },
        });

        if (existing) return;

        const takenAssignments = await tx.aliasAssignment.findMany({
          where: { alias: { teamId: membership.teamId } },
          select: { alias: { select: { label: true } } },
        });
        const takenLabels = new Set(
          takenAssignments.map((assignment) => assignment.alias.label),
        );

        const aliases = await tx.alias.findMany({
          where: { teamId: membership.teamId },
          select: { id: true, label: true },
        });

        const alias = pickAvailableAlias(aliases, takenLabels);

        if (!alias) return;

        await tx.aliasAssignment.create({
          data: {
            aliasId: alias.id,
            membershipId: membership.id,
            encryptedUserId: encryptIdentity(userId, identity.key, {
              teamId: membership.teamId,
              membershipId: membership.id,
            }),
            keyVersion: identity.keyVersion,
          },
        });
      });
    } catch {
      // Свободных псевдонимов может не быть; согласие от этого не страдает.
    }
  }
}

export async function getTeamOverview(userId: string): Promise<TeamOverview | null> {
  return findLeaderTeamOverview(userId);
}

export async function getMemberTeamView(userId: string): Promise<MemberTeamView | null> {
  return findMemberTeam(userId);
}

/**
 * Состав команды для сотрудника: название, размер и участники под псевдонимами.
 * Без диагностики (цветов, баллов, светофора, ответов) и без ПДн. Доступно
 * только тому, кто сам состоит в команде — репозиторий читает команду через его
 * собственный `Membership`.
 */
export async function getMemberTeamRoster(
  userId: string,
): Promise<MemberTeamRosterView | null> {
  return findMemberTeamRoster(userId);
}

export async function getActiveMemberTeamView(
  userId: string,
): Promise<MemberTeamView | null> {
  return findActiveMemberTeam(userId);
}

export interface InvitePageData {
  status: "ACTIVE" | "EXPIRED" | "REVOKED" | "INVALID";
  teamId: string | null;
  teamName: string | null;
  themeTitle: string | null;
  sampleLabels: string[];
  expiresAt: Date | null;
}

export async function resolveInvite(token: string): Promise<InvitePageData> {
  const trimmed = token.trim();

  if (!trimmed) {
    return {
      status: "INVALID",
      teamId: null,
      teamName: null,
      themeTitle: null,
      sampleLabels: [],
      expiresAt: null,
    };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { tokenHash: hashInviteToken(trimmed) },
    select: {
      teamId: true,
      expiresAt: true,
      revokedAt: true,
      team: {
        select: {
          name: true,
          aliasTheme: { select: { title: true } },
          aliases: {
            orderBy: { label: "asc" },
            take: 3,
            select: { label: true },
          },
        },
      },
    },
  });

  if (!invite) {
    return {
      status: "INVALID",
      teamId: null,
      teamName: null,
      themeTitle: null,
      sampleLabels: [],
      expiresAt: null,
    };
  }

  return {
    status: inviteStatus(invite),
    teamId: invite.teamId,
    teamName: invite.team.name,
    themeTitle: invite.team.aliasTheme?.title ?? null,
    sampleLabels: invite.team.aliases.map((alias) => alias.label),
    expiresAt: invite.expiresAt,
  };
}

export { teamReadiness };
