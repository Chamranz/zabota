import type { InstrumentAxis } from "./types";

/**
 * Вид «Открытые профили участников» для руководителя.
 *
 * Это добровольно открытые профили: сотрудник сам показал результат, поэтому
 * порог агрегатов здесь НЕ применяется. В виде только псевдоним (+ emoji),
 * оси, нормализованный балл и интерпретация; никаких `userId`/`email`/
 * `membershipId` и никаких ответов. Без диагнозов — только интерпретации.
 */

export interface SharedMemberAxisInput {
  axis: string;
  normalized: number;
  band: string | null;
  bandText: string | null;
}

export interface SharedMemberInstrumentInput {
  key: string;
  title: string;
  kind: string;
  axes: SharedMemberAxisInput[];
}

export interface SharedMemberProfileInput {
  aliasLabel: string;
  emoji: string | null;
  instruments: SharedMemberInstrumentInput[];
}

export interface SharedMemberAxisView {
  axis: string;
  label: string;
  normalized: number;
  band: string | null;
  bandText: string | null;
}

export interface SharedMemberInstrumentView {
  key: string;
  title: string;
  axes: SharedMemberAxisView[];
}

export interface SharedMemberProfileView {
  aliasLabel: string;
  emoji: string | null;
  instruments: SharedMemberInstrumentView[];
}

/**
 * Приводит записи открытых профилей к виду с человекочитаемыми названиями осей.
 * Названия берутся из дескрипторов каталога по ключу методики.
 */
export function buildSharedMemberProfilesView(input: {
  profiles: readonly SharedMemberProfileInput[];
  axesByInstrumentKey: ReadonlyMap<string, readonly InstrumentAxis[]>;
}): SharedMemberProfileView[] {
  const { profiles, axesByInstrumentKey } = input;

  return profiles.map((profile) => ({
    aliasLabel: profile.aliasLabel,
    emoji: profile.emoji,
    instruments: profile.instruments.map((instrument) => {
      const axisLabels = new Map(
        (axesByInstrumentKey.get(instrument.key) ?? []).map((axis) => [axis.key, axis.label]),
      );

      return {
        key: instrument.key,
        title: instrument.title,
        axes: instrument.axes.map((axis) => ({
          axis: axis.axis,
          label: axisLabels.get(axis.axis) ?? axis.axis,
          normalized: axis.normalized,
          band: axis.band,
          bandText: axis.bandText,
        })),
      };
    }),
  }));
}
