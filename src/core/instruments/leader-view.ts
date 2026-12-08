import type { InstrumentAxis } from "./types";

/**
 * Карта ролей команды для руководителя. Собирается только из открытых профилей
 * (тех, что сотрудник сам показал) и показывается при 2+ открытых профилях.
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

export interface TeamProfileAxis {
  axis: string;
  label: string;
  mean: number;
}

export type TeamProfileView =
  | { status: "INSUFFICIENT_DATA"; sharedCount: number; required: number }
  | {
      status: "OK";
      sharedCount: number;
      axes: TeamProfileAxis[];
      strongest: TeamProfileAxis | null;
      weakest: TeamProfileAxis | null;
    };

/**
 * Психологический профиль команды: средний балл по каждой оси открытых профилей.
 * Только агрегат при 2+ профилях; при меньшем числе — `INSUFFICIENT_DATA` без
 * разбивки. Имена и псевдонимы не возвращаются.
 */
export function buildTeamProfileView(input: {
  profiles: readonly RoleProfileInput[];
  axes: readonly InstrumentAxis[];
  minRespondents: number;
}): TeamProfileView {
  const { profiles, axes } = input;
  const required = Math.max(1, input.minRespondents);

  if (profiles.length < required) {
    return { status: "INSUFFICIENT_DATA", sharedCount: profiles.length, required };
  }

  const aggregated: TeamProfileAxis[] = axes.map((axis) => {
    const values: number[] = [];

    for (const profile of profiles) {
      const item = profile.axes.find((entry) => entry.axis === axis.key);

      if (item) values.push(item.normalized);
    }

    const mean = values.length === 0 ? 0 : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

    return { axis: axis.key, label: axis.label, mean };
  });

  const withValues = aggregated.filter((item) =>
    profiles.some((profile) => profile.axes.some((entry) => entry.axis === item.axis)),
  );

  const strongest = withValues.reduce<TeamProfileAxis | null>(
    (best, item) => (best === null || item.mean > best.mean ? item : best),
    null,
  );
  const weakest = withValues.reduce<TeamProfileAxis | null>(
    (worst, item) => (worst === null || item.mean < worst.mean ? item : worst),
    null,
  );

  return { status: "OK", sharedCount: profiles.length, axes: aggregated, strongest, weakest };
}
