import { BIG_FIVE_CONTENT } from "./big-five";
import { BURNOUT_MBI_CONTENT } from "./burnout-mbi";
import { CAREER_ANCHORS_CONTENT } from "./career-anchors";
import {
  CLIMATE_BURNOUT_CONTENT,
  CLIMATE_COHESION_CONTENT,
  CLIMATE_JUSTICE_CONTENT,
} from "./climate";
import { LEADERSHIP_STYLE_CONTENT } from "./leadership";
import { LIMITS_CONTENT } from "./limits";
import { MANAGEMENT_STYLE_CONTENT } from "./management-style";
import { TEAM_ROLES_CONTENT } from "./team-roles";
import type { InstrumentContent } from "./types";
import { WELLBEING_CONTENT } from "./wellbeing";

export type {
  InstrumentContent,
  InstrumentInterpretationContent,
  InstrumentQuestionContent,
} from "./types";

export { BAND_HIGH, BAND_LOW, BAND_MID } from "./types";

/**
 * Пометка контента. Тексты интерпретаций и формулировки вопросов — черновик
 * команды и требуют подтверждения психолога до пилота. Флаг держим в контенте,
 * а не в БД: интерпретации и так версионируются, а баннер нужен на экране.
 */
export const NEEDS_PSYCHOLOGIST_REVIEW = true;

export const PSYCHOLOGIST_REVIEW_NOTE =
  "Черновик. Формулировки и интерпретации требуют подтверждения психолога.";

/** Контент всех методик каталога, ключ — `Instrument.key`. */
export const INSTRUMENT_CONTENT: readonly InstrumentContent[] = [
  BIG_FIVE_CONTENT,
  CLIMATE_BURNOUT_CONTENT,
  CLIMATE_JUSTICE_CONTENT,
  CLIMATE_COHESION_CONTENT,
  LEADERSHIP_STYLE_CONTENT,
  TEAM_ROLES_CONTENT,
  CAREER_ANCHORS_CONTENT,
  WELLBEING_CONTENT,
  BURNOUT_MBI_CONTENT,
  MANAGEMENT_STYLE_CONTENT,
  LIMITS_CONTENT,
];

export function findInstrumentContent(key: string): InstrumentContent | null {
  return INSTRUMENT_CONTENT.find((content) => content.key === key) ?? null;
}
