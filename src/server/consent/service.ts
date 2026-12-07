import { MembershipStatus, type Consent, type Prisma } from "@prisma/client";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/content/consent";
import { hashConsentDocument, hashIp } from "@/core/consent/hash";
import { canTakeSurvey, type SurveyAccess } from "@/core/consent/rules";
import { prisma } from "@/db/prisma";
import { getEnv } from "../env";
import { recomputeLeaderRatings } from "../survey/leader-ratings";

export interface ConsentMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export interface ConsentState {
  /** Последнее согласие, включая отозванное: нужно для точного статуса. */
  consent: Consent | null;
  access: SurveyAccess;
}

export interface RevokeConsentResult {
  revoked: boolean;
  affectedCycles: number;
}

export interface DeleteAccountResult {
  deleted: boolean;
  affectedCycles: number;
}

function ipPepper(): string {
  const env = getEnv();
  return env.CONSENT_IP_PEPPER ?? `consent-ip:${env.SESSION_SECRET}`;
}

/** IP не хранится и не логируется в открытом виде — только необратимый хеш. */
export function hashClientIp(ip: string | null | undefined): string | null {
  const value = ip?.trim();
  if (!value) return null;

  return hashIp(value, ipPepper());
}

export async function getLatestConsent(userId: string): Promise<Consent | null> {
  return prisma.consent.findFirst({
    where: { userId },
    orderBy: { grantedAt: "desc" },
  });
}

export async function getActiveConsent(userId: string): Promise<Consent | null> {
  return prisma.consent.findFirst({
    where: { userId, revokedAt: null },
    orderBy: { grantedAt: "desc" },
  });
}

export async function getConsentState(
  userId: string,
  now: Date = new Date(),
): Promise<ConsentState> {
  const consent = await getLatestConsent(userId);

  return {
    consent,
    access: canTakeSurvey(consent, CONSENT_VERSION, now),
  };
}

/**
 * Фиксация согласия. Идемпотентна: повторный вызов при действующем
 * согласии актуальной версии не создаёт дубль.
 */
export async function grantConsent(
  userId: string,
  meta: ConsentMeta = {},
): Promise<Consent> {
  const existing = await prisma.consent.findFirst({
    where: { userId, revokedAt: null, docVersion: CONSENT_VERSION },
    orderBy: { grantedAt: "desc" },
  });

  if (existing) return existing;

  return prisma.consent.create({
    data: {
      userId,
      docVersion: CONSENT_VERSION,
      docHash: hashConsentDocument(CONSENT_TEXT),
      ipHash: hashClientIp(meta.ip),
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
    },
  });
}

/**
 * Отзыв согласия: разрывает связку «имя ↔ псевдоним», удаляет ответы,
 * результаты, сигналы помощи и уведомления, пересчитывает агрегаты.
 */
export async function revokeConsent(userId: string): Promise<RevokeConsentResult> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const membershipIds = await getMembershipIds(tx, userId);
    const cycleIds = await getAffectedCycleIds(tx, membershipIds);

    const revoked = await tx.consent.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });

    await deletePersonalData(tx, userId, membershipIds);
    await recomputeLeaderRatings(tx, cycleIds);

    await tx.auditLog.create({
      data: {
        event: "consent.revoked",
        actorId: userId,
        entity: "Consent",
        meta: { affectedCycles: cycleIds.length },
      },
    });

    return { revoked: revoked.count > 0, affectedCycles: cycleIds.length };
  });
}

/**
 * Удаление аккаунта: soft-delete пользователя, удаление сессий, OTP,
 * персональных данных и анонимизация почты, чтобы адрес можно было
 * использовать для новой регистрации.
 */
export async function deleteAccount(userId: string): Promise<DeleteAccountResult> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, deletedAt: true },
    });

    if (!user) return { deleted: false, affectedCycles: 0 };
    if (user.deletedAt) {
      await tx.session.deleteMany({ where: { userId } });
      return { deleted: false, affectedCycles: 0 };
    }

    const membershipIds = await getMembershipIds(tx, userId);
    const cycleIds = await getAffectedCycleIds(tx, membershipIds);

    await tx.consent.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });

    await deletePersonalData(tx, userId, membershipIds);

    if (membershipIds.length > 0) {
      await tx.membership.updateMany({
        where: { id: { in: membershipIds } },
        data: { status: MembershipStatus.REVOKED, revokedAt: now },
      });
    }

    await tx.notificationPreference.deleteMany({ where: { userId } });
    await tx.session.deleteMany({ where: { userId } });
    await tx.otpCode.deleteMany({ where: { email: user.email } });

    await recomputeLeaderRatings(tx, cycleIds);

    await tx.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${userId}@deleted.invalid`,
        emailVerifiedAt: null,
        deletedAt: now,
      },
    });

    await tx.auditLog.create({
      data: {
        event: "account.deleted",
        actorId: userId,
        entity: "User",
        meta: { affectedCycles: cycleIds.length },
      },
    });

    return { deleted: true, affectedCycles: cycleIds.length };
  });
}

async function getMembershipIds(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<string[]> {
  const memberships = await tx.membership.findMany({
    where: { userId },
    select: { id: true },
  });

  return memberships.map((membership) => membership.id);
}

async function getAffectedCycleIds(
  tx: Prisma.TransactionClient,
  membershipIds: readonly string[],
): Promise<string[]> {
  if (membershipIds.length === 0) return [];

  const submissions = await tx.submission.findMany({
    where: { membershipId: { in: [...membershipIds] } },
    select: { cycleId: true },
  });

  return [...new Set(submissions.map((submission) => submission.cycleId))];
}

async function deletePersonalData(
  tx: Prisma.TransactionClient,
  userId: string,
  membershipIds: readonly string[],
): Promise<void> {
  if (membershipIds.length > 0) {
    const ids = [...membershipIds];

    // Связка «имя ↔ псевдоним» — персональные данные, при отзыве удаляется.
    await tx.aliasAssignment.deleteMany({ where: { membershipId: { in: ids } } });
    await tx.helpSignal.deleteMany({ where: { membershipId: { in: ids } } });

    // Каскадно удаляются Answer, Score и персональные Recommendation.
    await tx.submission.deleteMany({ where: { membershipId: { in: ids } } });
  }

  // Тесты: попытки (каскадом ответы и баллы) и переключатель «показать руководителю».
  await tx.instrumentAttempt.deleteMany({ where: { userId } });
  await tx.instrumentShare.deleteMany({ where: { userId } });

  await tx.notification.deleteMany({ where: { userId } });
  await tx.notificationPreference.deleteMany({ where: { userId } });
}

