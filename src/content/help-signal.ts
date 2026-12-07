import type { HelpReasonKey } from "@/core/help-signal/types";

/**
 * Тексты экрана 5 «Нужна помощь» и секции сигналов у руководителя.
 *
 * Голос — спокойный, на «ты», без эмодзи. Сигнал не передаёт ответы и баллы,
 * а имя показывается руководителю только по выбору сотрудника.
 */
export const HELP_REASON_LABELS: Record<HelpReasonKey, string> = {
  workload: "Слишком много задач",
  priorities: "Непонятны приоритеты",
  team: "Сложности в команде",
  feedback: "Не хватает обратной связи",
  personal: "Личные обстоятельства",
  other: "Хочу поговорить",
};

export const HELP_SIGNAL_TEXTS = {
  eyebrow: "Экран 5 · Нужна помощь",
  title: "Нужна помощь",
  intro:
    "Если сейчас тяжело, ты можешь дать руководителю короткий сигнал. Он увидит повод и время, а имя — только если ты сам его откроешь.",
  formIdentityLegend: "Как подписать сигнал",
  formIdentityAlias: "Под псевдонимом",
  formIdentityAliasHint: "Руководитель увидит только твой псевдоним.",
  formIdentityName: "С именем",
  formIdentityNameHint: "Руководитель увидит имя, которое ты укажешь.",
  formNameLabel: "Как к тебе обращаться",
  formNamePlaceholder: "Имя",
  formReasonLabel: "Короткий повод",
  formReasonPlaceholder: "Выбери повод",
  formSubmit: "Отправить сигнал",
  formCancel: "Отмена",
  formPrivacy:
    "Сигнал не передаёт твои ответы и баллы. Имя показывается только по твоему выбору.",
  formError: "Не удалось отправить. Попробуй ещё раз.",
  formReasonRequired: "Выбери повод",
  formNameRequired: "Укажи имя или выбери псевдоним",
  currentTitle: "Твой сигнал",
  currentStatusNew: "Отправлен",
  currentStatusAcknowledged: "Принят руководителем",
  currentWithName: "С именем",
  currentWithAlias: "Под псевдонимом",
  currentReasonPrefix: "Повод",
  currentSentPrefix: "Отправлен",
  currentAcknowledgedPrefix: "Принят",
  currentUpdateHint:
    "Если передумаешь, можешь отправить сигнал заново — он обновится, а не задвоится.",
  backToResult: "Мой результат",
  leader: {
    title: "Запросы помощи",
    hint: "Участники могут попросить поддержку. Имя видно только тем, кто открыл его сам.",
    empty: "Новых запросов помощи нет.",
    newBadge: "Новый",
    acknowledgedBadge: "Принят",
    acknowledge: "Принял к работе",
    acknowledgedAtPrefix: "Принято",
    reasonPrefix: "Повод",
    namePrefix: "Имя",
    scenarioTitle: "Как начать разговор",
    scenarioHint:
      "Это подсказка, а не сценарий наизусть. Спроси, что сейчас важнее всего, и предложи помощь.",
  },
} as const;

export interface HelpConversationStep {
  title: string;
  text: string;
}

/**
 * Сценарий первого разговора для руководителя.
 * Структура — наблюдение → объяснение → действие, без давления и оценок.
 */
export const HELP_CONVERSATION_SCENARIO: readonly HelpConversationStep[] = [
  {
    title: "Начни с благодарности",
    text: "Скажи, что ценишь то, что человек попросил поддержку. Это смелый и полезный шаг.",
  },
  {
    title: "Спроси без давления",
    text: "Уточни, что сейчас забирает больше всего сил. Дай время ответить и не перебивай.",
  },
  {
    title: "Уточни, чем помочь",
    text: "Спроси, какая поддержка была бы полезна: пересмотреть приоритеты, снять часть задач или просто выслушать.",
  },
  {
    title: "Договорись о следующем шаге",
    text: "Выберите одно конкретное действие и договоритесь, когда вернётесь к разговору.",
  },
];
