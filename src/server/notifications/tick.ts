import { isReminderDue } from "@/core/notifications/rules";
import type { TrafficColorValue } from "@/core/notifications/types";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import { aggregateTeam } from "@/core/scoring/scoring";
import { findLeaderMemberScores } from "@/db/leader/repository";
import { prisma } from "@/db/prisma";
import { closeExpiredCycles } from "../survey/service";
import { notifyColorChanged, notifySurveyReminder, type NotifyOptions } from "./service";

export interface NotificationTickResult {
  closed: number;
  reminders: number;
  colors: number;
}

/** Цвет команды по баллам участников; null, если ответивших меньше 2. */
async function resolveTeamColor(cycleId: string): Promise<TrafficColorValue | null> {
  const members = await findLeaderMemberScores(cycleId);
  const aggregate = aggregateTeam(
    members.map((member) => ({ scores: member.scores, isLeaderSelf: member.isLeaderSelf })),
    DEFAULT_SCORING_CONFIG,
  );

  return aggregate.status === "OK" ? aggregate.teamColor : null;
}

export interface NotificationTickOptions extends NotifyOptions {
  /** Ограничить обработку одной командой (оппортунистический вызов). */
  teamId?: string;
}

/**
 * Оппортунистический тик уведомлений: напоминания через 2 дня и смена цвета
 * команды. Worker/cron появится в задаче 17; здесь тик вызывается из сервисов
 * и защищённого эндпоинта `GET /api/cron/notifications`.
 *
 * Идемпотентен: повторный вызов не создаёт дублей (дедуп по ключу на канал).
 */
export async function runNotificationTick(
  now: Date = new Date(),
  options: NotificationTickOptions = {},
): Promise<NotificationTickResult> {
  const closed = await closeExpiredCycles(now);

  const cycles = await prisma.surveyCycle.findMany({
    where: { status: "ACTIVE", ...(options.teamId ? { teamId: options.teamId } : {}) },
    select: { id: true, teamId: true, startsAt: true, windowEndsAt: true, status: true },
  });

  let reminders = 0;
  let colors = 0;

  for (const cycle of cycles) {
    if (isReminderDue(cycle, now)) {
      reminders += await notifySurveyReminder(cycle.id, { channels: options.channels });
    }

    const color = await resolveTeamColor(cycle.id);

    colors += await notifyColorChanged(
      { cycleId: cycle.id, teamId: cycle.teamId, color },
      { channels: options.channels },
    );
  }

  return { closed: closed.closed, reminders, colors };
}
