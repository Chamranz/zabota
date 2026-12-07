import type {
  EmployeeAdviceRequest,
  InstrumentAdviceRequest,
  LeaderStepsRequest,
} from "@/core/llm/types";
import { PROMPT_VERSION } from "@/core/llm/types";
import {
  SYSTEM_PROMPT_V1,
  buildEmployeeAdviceUserPromptV1,
  buildLeaderStepsUserPromptV1,
} from "./system-v1";
import { SYSTEM_PROMPT_V2, buildInstrumentAdviceUserPromptV2 } from "./system-v2";

/** Набор инструкций одной версии: системный промпт и сборка пользовательского. */
export interface PromptBundle {
  version: string;
  system: string;
  buildEmployeeAdviceUserPrompt(request: EmployeeAdviceRequest): string;
  buildLeaderStepsUserPrompt(request: LeaderStepsRequest): string;
  buildInstrumentAdviceUserPrompt(request: InstrumentAdviceRequest): string;
}

/**
 * Реестр версий промпта. Старые версии не удаляем: по ним можно разобрать,
 * что именно отправлялось модели для сохранённых рекомендаций.
 */
export const PROMPTS: Record<string, PromptBundle> = {
  v1: {
    version: "v1",
    system: SYSTEM_PROMPT_V1,
    buildEmployeeAdviceUserPrompt: buildEmployeeAdviceUserPromptV1,
    buildLeaderStepsUserPrompt: buildLeaderStepsUserPromptV1,
    buildInstrumentAdviceUserPrompt: buildInstrumentAdviceUserPromptV2,
  },
  v2: {
    version: "v2",
    system: SYSTEM_PROMPT_V2,
    buildEmployeeAdviceUserPrompt: buildEmployeeAdviceUserPromptV1,
    buildLeaderStepsUserPrompt: buildLeaderStepsUserPromptV1,
    buildInstrumentAdviceUserPrompt: buildInstrumentAdviceUserPromptV2,
  },
};

/** Промпт по версии. По умолчанию — актуальная. */
export function getPromptBundle(version: string = PROMPT_VERSION): PromptBundle {
  const bundle = PROMPTS[version];

  if (!bundle) {
    throw new Error(`Неизвестная версия промпта: ${version}`);
  }

  return bundle;
}
