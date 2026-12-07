import type { InstrumentAxis } from "./types";

/**
 * Карта ролей команды для руководителя. Собирается только из открытых профилей
 * (тех, что сотрудник сам показал) и показывается при 4+ открытых профилях.
 * Только псевдонимы, без имён и без персональных данных.
 */

export interface RoleProfileInput {
  aliasLabel: string;
  emoji: string | null;
  axes: { axis: string; normalized: number }[];
}

export interface TeamRoleProfile {
  aliasLabel: string;
  emoji: string | null;
  topAxisKey: string;
  topAxisLabel: string;
  topNormalized: number;
}

export interface TeamRoleAxisCount {
  axis: string;
  label: string;
  count: number;
}

export type TeamRoleMapView =
  | { status: "INSUFFICIENT_DATA"; sharedCount: number; required: number }
  | {
      status: "OK";
      sharedCount: number;
      profiles: TeamRoleProfile[];
      distribution: TeamRoleAxisCount[];
    };

/** Ведущая ось профиля: максимальный балл, при равенстве — порядок каталога. */
function topAxis(
  axes: readonly { axis: string; normalized: number }[],
  orderIndex: ReadonlyMap<string, number>,
): { axis: string; normalized: number } | null {
  let best: { axis: string; normalized: number } | null = null;

  for (const item of axes) {
    if (!best) {
      best = item;
      continue;
    }

    if (item.normalized > best.normalized) {
      best = item;
      continue;
    }

    if (
      item.normalized === best.normalized &&
      (orderIndex.get(item.axis) ?? 0) < (orderIndex.get(best.axis) ?? 0)
    ) {
      best = item;
    }
  }

  return best;
}

/**
 * Строит карту ролей. При числе открытых профилей меньше порога возвращает
 * `INSUFFICIENT_DATA` — без частичных подсказок и без разбивки.
 */
export function buildTeamRoleMap(input: {
  profiles: readonly RoleProfileInput[];
  axes: readonly InstrumentAxis[];
  minRespondents: number;
}): TeamRoleMapView {
  const { profiles, axes } = input;
  const required = Math.max(1, input.minRespondents);

  if (profiles.length < required) {
    return { status: "INSUFFICIENT_DATA", sharedCount: profiles.length, required };
  }

  const labelByKey = new Map(axes.map((axis) => [axis.key, axis.label]));
  const orderIndex = new Map(axes.map((axis, index) => [axis.key, index]));

  const mapped: TeamRoleProfile[] = profiles.map((profile) => {
    const top = topAxis(profile.axes, orderIndex);
    const key = top?.axis ?? "";

    return {
      aliasLabel: profile.aliasLabel,
      emoji: profile.emoji,
      topAxisKey: key,
      topAxisLabel: labelByKey.get(key) ?? key,
      topNormalized: top?.normalized ?? 0,
    };
  });

  const distribution: TeamRoleAxisCount[] = axes
    .map((axis) => ({
      axis: axis.key,
      label: axis.label,
      count: mapped.filter((profile) => profile.topAxisKey === axis.key).length,
    }))
    .filter((item) => item.count > 0);

  return { status: "OK", sharedCount: profiles.length, profiles: mapped, distribution };
}
