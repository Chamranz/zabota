import { PSYCHOLOGIST_REVIEW_NOTE } from "./index";

/**
 * Тексты экранов тестов. Отдельный словарь, чтобы формулировки правились
 * без изменения логики. Обращение на «ты», без диагнозов и обещаний.
 */
export const INSTRUMENT_TEXTS = {
  catalogEyebrow: "Тесты",
  catalogTitle: "Тесты для самопознания",
  catalogIntro:
    "Разовые и периодические тесты. Результат каждого виден только тебе; открыть его руководителю можно по желанию и в любой момент закрыть.",
  catalogEmpty: "Пока нет доступных тестов. Загляни позже.",
  catalogLeaderHint: "Тест «Стиль управления» доступен только руководителю.",
  visibilitySelf: "Результат виден только тебе",
  visibilityShareable: "Результат виден только тебе; открыть руководителю можно по желанию",
  leaderOnlyBadge: "Только для руководителя",
  recurringBadge: "Периодический",
  recurringMonthly: "раз в месяц",
  recurringQuarterly: "раз в квартал",
  statusNotStarted: "Не начат",
  statusInProgress: "В процессе",
  statusCompleted: "Пройден",
  startCta: "Пройти",
  continueCta: "Продолжить",
  resultCta: "Открыть результат",
  reviewNote: PSYCHOLOGIST_REVIEW_NOTE,

  attemptEyebrow: "Прохождение теста",
  attemptUnavailable: "Тест недоступен",
  attemptQuestionsMissing: "Вопросы теста не заполнены. Сообщи руководителю.",
  attemptSubmitTitle: "Всё готово к завершению",
  attemptSubmitIncomplete: "Осталось ответить",
  attemptSubmitHint:
    "После завершения изменить ответы будет нельзя. Баллы считаются на сервере, в логи ответы не попадают.",
  attemptSubmitCta: "Завершить тест",
  attemptSubmitting: "Завершаем…",
  attemptBackToQuestions: "Вернуться к вопросам",
  attemptNext: "Дальше",
  attemptToSubmit: "К завершению",
  attemptBack: "Назад",
  attemptAutosaveHint:
    "Ответы сохраняются автоматически. Можно закрыть страницу и продолжить с этого же вопроса.",

  resultEyebrow: "Результат теста",
  resultEmptyTitle: "Результат появится после теста",
  resultEmptyDescription: "Пройди тест, чтобы увидеть профиль осей и интерпретации.",
  resultEmptyCta: "К тестам",
  resultAxisTitle: "Профиль осей",
  resultAdviceTitle: "Карьерные советы",
  resultAdviceIntro:
    "Опирайся на сильные стороны: вот что можно попробовать на этой неделе. Это необязательные шаги.",
  resultScoreLabel: "Балл",
  resultReviewNote: PSYCHOLOGIST_REVIEW_NOTE,
  resultDisclaimer:
    "Это не диагноз и не оценка тебя. Профиль показывает особенности, а не «хорошо» или «плохо».",
  shareTitle: "Показать руководителю",
  shareDescription:
    "По умолчанию результат виден только тебе. Открытие — только для этой методики, закрыть можно в любой момент.",
  shareOn: "Открыть руководителю",
  shareOff: "Закрыть от руководителя",
  shareEnabled: "Результат открыт руководителю",
  shareDisabled: "Результат закрыт: виден только тебе",
  shareNotAvailable: "Эту методику нельзя открыть руководителю.",
  shareError: "Не удалось изменить настройку. Попробуй ещё раз.",
  resultBackToCatalog: "К тестам",
} as const;

/**
 * Тексты карты ролей команды (кабинет руководителя). Только открытые профили,
 * только псевдонимы; при меньшем числе профилей — без разбивки.
 */
export const ROLE_MAP_TEXTS = {
  title: "Карта ролей команды",
  hint:
    "Здесь только те, кто сам открыл свой профиль. Показываются сильные стороны по «Большой пятёрке», без имён — под псевдонимами.",
  insufficient:
    "Пока недостаточно открытых профилей, чтобы показать карту без риска узнать автора. Нужно минимум {required}.",
  distributionTitle: "Ведущие сильные стороны",
  sharedCountLabel: "Открытых профилей",
  unavailable: "Карта ролей сейчас недоступна.",
  testsCta: "Перейти к тестам",
} as const;
